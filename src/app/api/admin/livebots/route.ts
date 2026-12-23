import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import { dateOfBirthSchema, genderSchema, profileImageSchema } from '@/lib/profile';
import { isLiveBotOnline } from '@/lib/liveBots';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

const usernameSchema = z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/);
const clockSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const timezoneSchema = z.string().min(1).max(80).refine(value => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'Choose a valid timezone.');

const scheduleFields = {
  availability: z.enum(['always', 'duration', 'daily']),
  durationHours: z.union([z.literal(6), z.literal(12)]).optional(),
  dailyStart: clockSchema.optional(),
  dailyEnd: clockSchema.optional(),
  timezone: timezoneSchema.optional(),
  autoReplyEnabled: z.boolean().optional(),
};

const createSchema = z.object({
  username: usernameSchema,
  profileImage: profileImageSchema.default(''),
  gender: genderSchema.default(''),
  dateOfBirth: dateOfBirthSchema.nullable().optional(),
  ...scheduleFields,
});

function isValidDailySchedule(start?: string, end?: string) {
  return !start || !end || start !== end;
}

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();
    const bots = await LiveBot.find().sort({ createdAt: -1 }).lean();
    const users = await User.find({ _id: { $in: bots.map(bot => bot.userId) } })
      .select('_id username profileImage gender dateOfBirth createdAt')
      .lean();
    const usersById = new Map(users.map(user => [user._id.toString(), user]));
    return NextResponse.json({
      success: true,
      bots: bots.flatMap(bot => {
        const user = usersById.get(bot.userId.toString());
        if (!user) return [];
        return [{
          id: bot._id.toString(),
          userId: user._id.toString(),
          username: user.username,
          profileImage: user.profileImage || '',
          gender: user.gender || '',
          dateOfBirth: user.dateOfBirth || null,
          createdAt: user.createdAt,
          availability: bot.availability,
          durationHours: bot.durationHours,
          onlineUntil: bot.onlineUntil || null,
          dailyStart: bot.dailyStart,
          dailyEnd: bot.dailyEnd,
          timezone: bot.timezone,
          autoReplyEnabled: bot.autoReplyEnabled,
          online: isLiveBotOnline(bot),
        }];
      }),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Admin live bots GET failed:', error);
    return NextResponse.json({ error: 'Unable to load live bots.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid bot details.' }, { status: 400 });
    if (!isValidDailySchedule(parsed.data.dailyStart, parsed.data.dailyEnd)) {
      return NextResponse.json({ error: 'Daily start and end times must be different.' }, { status: 400 });
    }

    await connectDB();
    const { username, profileImage, gender, dateOfBirth, ...schedule } = parsed.data;
    const existing = await User.exists({ username: { $regex: `^${username}$`, $options: 'i' } });
    if (existing) return NextResponse.json({ error: 'That username is already in use.' }, { status: 409 });

    const user = await User.create({
      username,
      usernameLower: username.toLowerCase(),
      passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 12),
      profileImage,
      gender,
      dateOfBirth: dateOfBirth ? new Date(`${dateOfBirth}T00:00:00.000Z`) : null,
      status: 'free',
    });

    try {
      const bot = await LiveBot.create({
        userId: user._id,
        ownerAdminId: admin._id,
        availability: schedule.availability,
        durationHours: schedule.durationHours || 6,
        onlineUntil: schedule.availability === 'duration'
          ? new Date(Date.now() + (schedule.durationHours || 6) * 60 * 60 * 1000)
          : null,
        dailyStart: schedule.dailyStart || '09:00',
        dailyEnd: schedule.dailyEnd || '21:00',
        timezone: schedule.timezone || 'UTC',
        autoReplyEnabled: schedule.autoReplyEnabled ?? true,
      });
      return NextResponse.json({
        success: true,
        bot: {
          id: bot._id.toString(),
          userId: user._id.toString(),
          username: user.username,
          profileImage: user.profileImage,
          gender: user.gender,
          dateOfBirth: user.dateOfBirth,
          availability: bot.availability,
          durationHours: bot.durationHours,
          onlineUntil: bot.onlineUntil,
          dailyStart: bot.dailyStart,
          dailyEnd: bot.dailyEnd,
          timezone: bot.timezone,
          autoReplyEnabled: bot.autoReplyEnabled,
          online: isLiveBotOnline(bot),
        },
      }, { status: 201 });
    } catch (error) {
      await User.deleteOne({ _id: user._id });
      throw error;
    }
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ error: 'That username is already in use.' }, { status: 409 });
    }
    console.error('Admin live bot creation failed:', error);
    return NextResponse.json({ error: 'Unable to create live bot.' }, { status: 500 });
  }
}
