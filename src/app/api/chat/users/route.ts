import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { sortUsersByRank } from '@/lib/badges';
import { isLiveBotOnline } from '@/lib/liveBots';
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

    const search = new URL(request.url).searchParams.get('search')?.trim();
    const query: Record<string, unknown> = { _id: { $ne: currentUser._id } };
    if (search) query.username = { $regex: search.slice(0, 40), $options: 'i' };

    const users = await User.find(query).select('_id username profileImage gender status badges dateOfBirth role lastActive').sort({ username: 1 }).lean() as unknown as Array<ContactRecord & { profileImage?: string; gender?: string; status?: 'free' | 'offline' | 'dnd'; badges?: string[]; dateOfBirth?: Date | null; role?: 'user' | 'admin' }>;
    const bots = await LiveBot.find({ userId: { $in: users.map(user => user._id) } })
      .select('userId availability onlineUntil dailyStart dailyEnd timezone')
      .lean();
    const botsByUserId = new Map(bots.map(bot => [bot.userId.toString(), bot]));
    const mapped = sortUsersByRank(users.map(user => ({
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
      users: mapped
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Chatroom contacts error:', error);
    return NextResponse.json({ error: 'Unable to load people.' }, { status: 500 });
  }
}
