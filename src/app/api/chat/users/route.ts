import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { sortUsersByRank } from '@/lib/badges';
import { isLiveBotOnline } from '@/lib/liveBots';
import { connectDB } from '@/lib/mongodb';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

interface ContactRecord {
  _id: mongoose.Types.ObjectId;
  username: string;
  lastActive?: Date | null;
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const rawLimit = Number(searchParams.get('limit'));
    const rawOffset = Number(searchParams.get('offset'));
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(200, Math.floor(rawLimit)) : 200;
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;

    await connectDB();
    const query: Record<string, unknown> = { _id: { $ne: currentUser._id } };
    if (search) query.username = { $regex: search.slice(0, 40), $options: 'i' };

    const users = await User.find(query)
      .select('_id username profileImage gender status badges dateOfBirth role lastActive')
      .sort({ username: 1 })
      .skip(offset)
      .limit(limit + 1)
      .lean() as unknown as Array<ContactRecord & { profileImage?: string; gender?: string; status?: 'free' | 'offline' | 'dnd'; badges?: string[]; dateOfBirth?: Date | null; role?: 'user' | 'admin' }>;

    const hasMore = users.length > limit;
    const pageUsers = hasMore ? users.slice(0, limit) : users;
    const bots = await LiveBot.find({ userId: { $in: pageUsers.map(user => user._id) } })
      .select('userId availability onlineUntil dailyStart dailyEnd timezone')
      .lean();
    const botsByUserId = new Map(bots.map(bot => [bot.userId.toString(), bot]));
    const mapped = sortUsersByRank(pageUsers.map(user => ({
      id: user._id.toString(),
      username: user.username,
      profileImage: user.profileImage || '',
      gender: user.gender || '',
      status: botsByUserId.has(user._id.toString())
        ? (isLiveBotOnline(botsByUserId.get(user._id.toString())!) ? 'free' : 'offline')
        : user.status || 'free',
      online: botsByUserId.has(user._id.toString()) && isLiveBotOnline(botsByUserId.get(user._id.toString())!),
      badges: user.badges || [],
      role: user.role || 'user',
      lastActive: user.lastActive?.toISOString() || null,
      birthday: user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().slice(5, 10) : null
    })));
    return NextResponse.json({
      success: true,
      users: mapped,
      hasMore,
      nextOffset: hasMore ? offset + limit : null,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Chatroom contacts error:', error);
    return NextResponse.json({ error: 'Unable to load people.' }, { status: 500 });
  }
}
