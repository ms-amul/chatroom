import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { canViewIpInfo, hasAdminAccess } from '@/lib/badges';
import { connectDB } from '@/lib/mongodb';
import { computeAge, dateOnly } from '@/lib/profile';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await getRequestUser(request);
    if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid profile.' }, { status: 400 });
    await connectDB();
    const canViewIp = canViewIpInfo(current);
    const person = await User.findById(id).select(
      'username role profileImage gender status badges dateOfBirth createdAt' +
        (canViewIp ? ' adminIpOverride adminIpOverrideEnabled lastIpLocation +lastIp' : '')
    );
    if (!person) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    const isSelf = person._id.toString() === current._id.toString();
    const dob = dateOnly(person.dateOfBirth);
    const hasAdminIpOverride = Boolean(person.adminIpOverrideEnabled && person.adminIpOverride);
    const privateNetwork = canViewIp
      ? {
          ip: hasAdminIpOverride ? person.adminIpOverride : person.get('lastIp') || '',
          ipIsAdminSet: hasAdminIpOverride,
          location: person.get('lastIpLocation') || {},
        }
      : {};
    return NextResponse.json({
      success: true,
      profile: {
        id: person._id.toString(), username: person.username, role: person.role,
        profileImage: person.profileImage || '', gender: person.gender || '', status: person.status || 'free', badges: person.badges || [],
        birthday: dob ? dob.slice(5) : null,
        age: computeAge(person.dateOfBirth),
        dateOfBirth: isSelf || hasAdminAccess(current) ? dob : null,
        createdAt: person.createdAt,
        ...privateNetwork
      }
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch {
    return NextResponse.json({ error: 'Unable to load profile.' }, { status: 500 });
  }
}
