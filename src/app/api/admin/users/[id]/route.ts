import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { canViewIpInfo } from '@/lib/badges';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { deleteUsersAndChats } from '@/lib/deleteUserData';
import User from '@/models/User';
import { MEMBER_BADGES } from '@/lib/badges';
import { computeAge } from '@/lib/profile';
import { hasLocationDetails, lookupIpLocation, type IpLocationDetails } from '@/lib/networkInfo';
import LiveBot from '@/models/LiveBot';
import { isIP } from 'node:net';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await getRequestUser(request);
    if (!viewer || (!getAdminForViewer(viewer) && !canViewIpInfo(viewer))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid account.' }, { status: 400 });
    await connectDB();
    const fullAccess = Boolean(getAdminForViewer(viewer));
    const liveBot = fullAccess ? await LiveBot.findOne({ userId: id }).select('_id').lean() : null;
    const person = await User.findById(id).select('_id username role createdAt lastActive profileImage gender status badges dateOfBirth isGuest lastIpLocation adminIpOverride adminIpOverrideEnabled adminIpLocation +lastIp').lean() as {
      _id: mongoose.Types.ObjectId;
      username: string;
      role: 'user' | 'admin';
      createdAt: Date;
      lastActive?: Date | null;
      profileImage?: string;
      gender?: string;
      isGuest?: boolean;
      status?: 'free' | 'offline' | 'dnd';
      badges?: string[];
      dateOfBirth?: Date | null;
      lastIp?: string;
      adminIpOverride?: string;
      adminIpOverrideEnabled?: boolean;
      adminIpLocation?: Partial<IpLocationDetails>;
      lastIpLocation?: { city?: string; region?: string; country?: string; latitude?: string; longitude?: string };
    } | null;
    if (!person) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    const isGuest = Boolean(person.isGuest);
    const hasAdminIpOverride = Boolean(person.adminIpOverrideEnabled && person.adminIpOverride);
    const effectiveIp = hasAdminIpOverride ? person.adminIpOverride || '' : person.lastIp || '';
    let resolvedLocation: Partial<IpLocationDetails> = hasAdminIpOverride
      ? person.adminIpLocation || {}
      : person.lastIpLocation || {};
    if (hasAdminIpOverride && !hasLocationDetails(resolvedLocation)) {
      const lookedUp = await lookupIpLocation(effectiveIp);
      if (lookedUp) {
        resolvedLocation = lookedUp;
        await User.collection.updateOne({ _id: person._id }, { $set: { adminIpLocation: lookedUp } });
      }
    }
    return NextResponse.json({
      success: true,
      user: {
        id: person._id.toString(), username: person.username, role: person.role,
        ...(fullAccess ? { isGuest, isLiveBot: Boolean(liveBot), liveBotId: liveBot?._id.toString() || null } : {}),
        createdAt: person.createdAt, lastActive: person.lastActive,
        profileImage: person.profileImage || '', gender: person.gender || '', status: person.status || 'free', badges: person.badges || [],
        ...(fullAccess ? { age: computeAge(person.dateOfBirth), dateOfBirth: person.dateOfBirth || null } : {}),
        ip: effectiveIp,
        location: {
          city: resolvedLocation.city || '',
          region: resolvedLocation.region || '',
          country: resolvedLocation.country || '',
          latitude: resolvedLocation.latitude || '',
          longitude: resolvedLocation.longitude || '',
          organization: resolvedLocation.organization || ''
        }
      }
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    console.error('Chatroom admin profile details error:', error);
    return NextResponse.json({ error: 'Unable to load account details.' }, { status: 500 });
  }
}

function getAdminForViewer(viewer: { role?: string | null; badges?: string[] | null }) {
  return viewer.role === 'admin' || Boolean(viewer.badges?.includes('queen'));
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id) || id === admin._id.toString()) {
      return NextResponse.json({ error: 'Invalid account.' }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();
    const updates: Record<string, unknown> = {};
    const managesIpOverride = body.adminIpOverride !== undefined || body.adminIpOverrideEnabled !== undefined;
    if (managesIpOverride && admin.role !== 'admin' && !admin.badges?.includes('queen')) {
      return NextResponse.json({ error: 'Admin access is required to change profile IP display.' }, { status: 403 });
    }
    if (body.adminIpOverride !== undefined) {
      if (typeof body.adminIpOverride !== 'string' || body.adminIpOverride.length > 64) {
        return NextResponse.json({ error: 'Enter a valid IPv4 or IPv6 address.' }, { status: 400 });
      }
      const adminIpOverride = body.adminIpOverride.trim();
      if (adminIpOverride && isIP(adminIpOverride) === 0) return NextResponse.json({ error: 'Enter a valid IPv4 or IPv6 address.' }, { status: 400 });
      updates.adminIpOverride = adminIpOverride;
    }
    if (body.adminIpOverrideEnabled !== undefined) {
      if (typeof body.adminIpOverrideEnabled !== 'boolean') return NextResponse.json({ error: 'IP display toggle must be enabled or disabled.' }, { status: 400 });
      if (body.adminIpOverrideEnabled && typeof body.adminIpOverride !== 'string') {
        const existing = await User.collection.findOne(
          { _id: new mongoose.Types.ObjectId(id) },
          { projection: { adminIpOverride: 1 } }
        ) as { adminIpOverride?: string } | null;
        const nextIp = updates.adminIpOverride as string | undefined;
        if (!nextIp && !existing?.adminIpOverride) return NextResponse.json({ error: 'Set an IP address before enabling the display override.' }, { status: 400 });
      }
      updates.adminIpOverrideEnabled = body.adminIpOverrideEnabled;
    }
    if (managesIpOverride) {
      let ipForLookup = typeof updates.adminIpOverride === 'string' ? updates.adminIpOverride : undefined;
      if (ipForLookup === undefined && updates.adminIpOverrideEnabled === true) {
        const existing = await User.collection.findOne(
          { _id: new mongoose.Types.ObjectId(id) },
          { projection: { adminIpOverride: 1 } }
        ) as { adminIpOverride?: string } | null;
        ipForLookup = existing?.adminIpOverride || '';
      }
      if (typeof ipForLookup === 'string') {
        if (ipForLookup) {
          const lookedUp = await lookupIpLocation(ipForLookup);
          updates.adminIpLocation = lookedUp || {
            city: '',
            region: '',
            country: '',
            latitude: '',
            longitude: '',
            organization: '',
          };
        } else {
          updates.adminIpLocation = {
            city: '',
            region: '',
            country: '',
            latitude: '',
            longitude: '',
            organization: '',
          };
        }
      }
    }
    if (body.role !== undefined) {
      if (body.role !== 'admin' && body.role !== 'user') return NextResponse.json({ error: 'Role must be user or admin.' }, { status: 400 });
      updates.role = body.role;
    }
    if (body.badges !== undefined) {
      if (!Array.isArray(body.badges) || body.badges.length > 1 || body.badges.some((badge: unknown) => typeof badge !== 'string' || !MEMBER_BADGES.includes(badge as typeof MEMBER_BADGES[number]))) {
        return NextResponse.json({ error: 'Choose at most one valid badge.' }, { status: 400 });
      }
      updates.badges = [...new Set(body.badges)];
    }
    if (!Object.keys(updates).length) return NextResponse.json({ error: 'No account changes provided.' }, { status: 400 });
    const targetId = new mongoose.Types.ObjectId(id);
    const writeResult = await User.collection.updateOne({ _id: targetId }, { $set: updates });
    if (!writeResult.matchedCount) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    const updatedUser = await User.collection.findOne(
      { _id: targetId },
      { projection: { username: 1, role: 1, badges: 1, adminIpOverride: 1, adminIpOverrideEnabled: 1 } }
    ) as {
      _id: mongoose.Types.ObjectId;
      username: string;
      role: 'user' | 'admin';
      badges?: string[];
      adminIpOverride?: string;
      adminIpOverrideEnabled?: boolean;
    } | null;
    if (!updatedUser) return NextResponse.json({ error: 'User update could not be confirmed.' }, { status: 500 });
    const savedAdminIpOverride = updatedUser.adminIpOverride || '';
    const savedAdminIpOverrideEnabled = updatedUser.adminIpOverrideEnabled === true;
    if (
      (typeof updates.adminIpOverride === 'string' && savedAdminIpOverride !== updates.adminIpOverride) ||
      (typeof updates.adminIpOverrideEnabled === 'boolean' && savedAdminIpOverrideEnabled !== updates.adminIpOverrideEnabled)
    ) {
      throw new Error('The profile IP display update could not be confirmed in the database.');
    }
    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser._id.toString(),
        username: updatedUser.username,
        role: updatedUser.role,
        badges: updatedUser.badges,
        adminIpOverride: savedAdminIpOverride,
        adminIpOverrideEnabled: savedAdminIpOverrideEnabled,
        displayedIp: savedAdminIpOverrideEnabled ? savedAdminIpOverride : undefined,
      },
    });
  } catch (error) {
    console.error('Chatroom admin role update error:', error);
    return NextResponse.json({ error: 'Unable to update account.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id) || id === admin._id.toString()) {
      return NextResponse.json({ error: 'You cannot delete the account currently in use.' }, { status: 400 });
    }

    await connectDB();
    const deletedCount = await deleteUsersAndChats([id]);
    if (!deletedCount) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chatroom admin delete error:', error);
    return NextResponse.json({ error: 'Unable to delete account.' }, { status: 500 });
  }
}
