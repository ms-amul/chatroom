import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

const favoriteSchema = z.object({ userId: z.string(), starred: z.boolean() });

interface ContactRecord {
  _id: mongoose.Types.ObjectId;
  username: string;
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const search = new URL(request.url).searchParams.get('search')?.trim();
    const query: Record<string, unknown> = { _id: { $ne: currentUser._id } };
    if (search) query.username = { $regex: search.slice(0, 40), $options: 'i' };

    const users = await User.find(query).select('_id username profileImage badges dateOfBirth birthdayVisible role').sort({ username: 1 }).lean() as unknown as Array<ContactRecord & { profileImage?: string; badges?: string[]; dateOfBirth?: Date | null; birthdayVisible?: boolean; role?: 'user' | 'admin' }>;
    const starredIds = new Set(currentUser.starredUserIds.map((id: mongoose.Types.ObjectId) => id.toString()));

    return NextResponse.json({
      success: true,
      users: users.map(user => ({
        id: user._id.toString(),
        username: user.username,
        starred: starredIds.has(user._id.toString()),
        profileImage: user.profileImage || '',
        badges: user.badges || [],
        role: user.role || 'user',
        birthday: user.birthdayVisible && user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().slice(5, 10) : null
      }))
    });
  } catch (error) {
    console.error('Chatroom contacts error:', error);
    return NextResponse.json({ error: 'Unable to load people.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = favoriteSchema.safeParse(await request.json());
    if (!parsed.success || !mongoose.isValidObjectId(parsed.data.userId)) {
      return NextResponse.json({ error: 'Invalid favorite.' }, { status: 400 });
    }
    if (parsed.data.userId === currentUser._id.toString()) {
      return NextResponse.json({ error: 'You cannot favorite yourself.' }, { status: 400 });
    }

    const target = new mongoose.Types.ObjectId(parsed.data.userId);
    const exists = await User.exists({ _id: target });
    if (!exists) return NextResponse.json({ error: 'User not found.' }, { status: 404 });

    await User.updateOne({ _id: currentUser._id }, parsed.data.starred
      ? { $addToSet: { starredUserIds: target } }
      : { $pull: { starredUserIds: target } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chatroom favorite error:', error);
    return NextResponse.json({ error: 'Unable to update favorite.' }, { status: 500 });
  }
}
