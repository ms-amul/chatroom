import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import { deleteUsersAndChats } from '@/lib/deleteUserData';
import { isLiveBotOnline } from '@/lib/liveBots';
import { dateOfBirthSchema, genderSchema, profileImageSchema } from '@/lib/profile';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/).optional(),
  profileImage: profileImageSchema.optional(),
  gender: genderSchema.optional(),
  dateOfBirth: dateOfBirthSchema.nullable().optional(),
  availability: z.enum(['always', 'duration', 'daily']).optional(),
  durationHours: z.union([z.literal(6), z.literal(12)]).optional(),
  dailyStart: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  dailyEnd: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  timezone: z.string().min(1).max(80).refine(value => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, 'Choose a valid timezone.').optional(),
  autoReplyEnabled: z.boolean().optional(),
  restartDuration: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid bot.' }, { status: 400 });
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid bot settings.' }, { status: 400 });
    if (!Object.keys(parsed.data).length) return NextResponse.json({ error: 'No bot changes provided.' }, { status: 400 });

    await connectDB();
    const bot = await LiveBot.findById(id);
    if (!bot) return NextResponse.json({ error: 'Live bot not found.' }, { status: 404 });
    const user = await User.findById(bot.userId);
    if (!user) return NextResponse.json({ error: 'Bot profile not found.' }, { status: 404 });
    const nextStart = parsed.data.dailyStart ?? bot.dailyStart;
    const nextEnd = parsed.data.dailyEnd ?? bot.dailyEnd;
    if (nextStart === nextEnd) {
      return NextResponse.json({ error: 'Daily start and end times must be different.' }, { status: 400 });
    }

    const {
      username,
      profileImage,
      gender,
      dateOfBirth,
      availability,
      durationHours,
      restartDuration,
      ...botUpdates
    } = parsed.data;
    const availabilityChanged = availability !== undefined && availability !== bot.availability;
    const durationChanged = durationHours !== undefined && durationHours !== bot.durationHours;
    if (username && username.toLowerCase() !== user.username.toLowerCase()) {
      const duplicate = await User.exists({ _id: { $ne: user._id }, username: { $regex: `^${username}$`, $options: 'i' } });
      if (duplicate) return NextResponse.json({ error: 'That username is already in use.' }, { status: 409 });
      user.username = username;
      user.usernameLower = username.toLowerCase();
    }
    if (profileImage !== undefined) user.profileImage = profileImage;
    if (gender !== undefined) user.gender = gender;
    if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth ? new Date(`${dateOfBirth}T00:00:00.000Z`) : null;
    await user.save();

    if (availability !== undefined) bot.availability = availability;
    if (durationHours !== undefined) bot.durationHours = durationHours;
    Object.assign(bot, botUpdates);
    if (bot.availability === 'duration' && (availabilityChanged || durationChanged || restartDuration || !bot.onlineUntil)) {
      bot.onlineUntil = new Date(Date.now() + bot.durationHours * 60 * 60 * 1000);
    } else if (availability === 'always' || availability === 'daily') {
      bot.onlineUntil = null;
    }
    await bot.save();
    return NextResponse.json({
      success: true,
      bot: {
        id: bot._id.toString(),
        userId: user._id.toString(),
        username: user.username,
        profileImage: user.profileImage || '',
        gender: user.gender || '',
        dateOfBirth: user.dateOfBirth || null,
        availability: bot.availability,
        durationHours: bot.durationHours,
        onlineUntil: bot.onlineUntil || null,
        dailyStart: bot.dailyStart,
        dailyEnd: bot.dailyEnd,
        timezone: bot.timezone,
        autoReplyEnabled: bot.autoReplyEnabled,
        online: isLiveBotOnline(bot),
      },
    });
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ error: 'That username is already in use.' }, { status: 409 });
    }
    console.error('Admin live bot update failed:', error);
    return NextResponse.json({ error: 'Unable to update live bot.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid bot.' }, { status: 400 });
    await connectDB();
    const bot = await LiveBot.findById(id).select('userId');
    if (!bot) return NextResponse.json({ error: 'Live bot not found.' }, { status: 404 });
    await deleteUsersAndChats([bot.userId.toString()]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin live bot deletion failed:', error);
    return NextResponse.json({ error: 'Unable to delete live bot.' }, { status: 500 });
  }
}
