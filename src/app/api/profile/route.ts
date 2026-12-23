import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { invalidateRosterCache } from '@/lib/presenceCache';
import { computeAge, dateOfBirthSchema, dateOnly, genderSchema, profileImageSchema, statusSchema } from '@/lib/profile';
import { broadcastUserStatus } from '@/lib/realtimeHub';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

const profileSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/).optional(),
  profileImage: profileImageSchema.optional(),
  gender: genderSchema.optional(),
  status: statusSchema.optional(),
  dateOfBirth: z.union([dateOfBirthSchema, z.literal(''), z.null()]).optional(),
  allowAdultBotReplies: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const current = await getRequestUser(request);
    if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await connectDB();
    const user = await User.findById(current._id).select('username role profileImage gender status badges dateOfBirth allowAdultBotReplies');
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    return NextResponse.json({
      success: true,
      profile: {
        id: user._id.toString(), username: user.username, role: user.role,
        profileImage: user.profileImage || '', gender: user.gender || '', status: user.status || 'free', badges: user.badges || [],
        age: computeAge(user.dateOfBirth),
        dateOfBirth: dateOnly(user.dateOfBirth),
        allowAdultBotReplies: Boolean(user.allowAdultBotReplies),
      }
    });
  } catch {
    return NextResponse.json({ error: 'Unable to load profile.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const current = await getRequestUser(request);
    if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = profileSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid profile.' }, { status: 400 });
    const updates: Record<string, unknown> = {};
    if (parsed.data.username !== undefined) {
      const username = parsed.data.username;
      const usernamePattern = new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      await connectDB();
      if (await User.exists({ _id: { $ne: current._id }, username: usernamePattern })) {
        return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });
      }
      updates.username = username;
      updates.usernameLower = username.toLowerCase();
    }
    if (parsed.data.allowAdultBotReplies === true) {
      await connectDB();
      const currentProfile = await User.findById(current._id).select('dateOfBirth');
      const effectiveDateOfBirth = parsed.data.dateOfBirth === undefined
        ? currentProfile?.dateOfBirth
        : parsed.data.dateOfBirth || null;
      if ((computeAge(effectiveDateOfBirth) ?? 0) < 18) {
        return NextResponse.json({ error: 'Set a birth date showing you are 18 or older before enabling adult bot replies.' }, { status: 403 });
      }
      updates.allowAdultBotReplies = true;
    } else if (parsed.data.allowAdultBotReplies === false) {
      updates.allowAdultBotReplies = false;
    }
    if (parsed.data.profileImage !== undefined) updates.profileImage = parsed.data.profileImage;
    if (parsed.data.gender !== undefined) updates.gender = parsed.data.gender;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.dateOfBirth !== undefined) {
      updates.dateOfBirth = parsed.data.dateOfBirth ? new Date(parsed.data.dateOfBirth + 'T00:00:00.000Z') : null;
      if ((computeAge(parsed.data.dateOfBirth) ?? 0) < 18 && parsed.data.allowAdultBotReplies !== true) {
        updates.allowAdultBotReplies = false;
      }
    }
    await connectDB();
    const user = await User.findByIdAndUpdate(current._id, { $set: updates }, { new: true })
      .select('username role profileImage gender status badges dateOfBirth allowAdultBotReplies');
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    if (parsed.data.status !== undefined || parsed.data.username !== undefined || parsed.data.profileImage !== undefined || parsed.data.gender !== undefined) {
      invalidateRosterCache();
    }
    if (parsed.data.status !== undefined) {
      broadcastUserStatus(user._id.toString(), user.status || 'free');
    }
    return NextResponse.json({
      success: true,
      profile: {
        id: user._id.toString(), username: user.username, role: user.role,
        profileImage: user.profileImage || '', gender: user.gender || '', status: user.status || 'free', badges: user.badges || [],
        age: computeAge(user.dateOfBirth),
        dateOfBirth: dateOnly(user.dateOfBirth),
        allowAdultBotReplies: Boolean(user.allowAdultBotReplies),
      }
    });
  } catch {
    return NextResponse.json({ error: 'Unable to save profile.' }, { status: 500 });
  }
}
