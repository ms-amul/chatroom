import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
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

    const users = await User.find(query).select('_id username profileImage badges dateOfBirth birthdayVisible role lastActive').sort({ username: 1 }).lean() as unknown as Array<ContactRecord & { profileImage?: string; badges?: string[]; dateOfBirth?: Date | null; birthdayVisible?: boolean; role?: 'user' | 'admin' }>;
    return NextResponse.json({
      success: true,
      users: users.map(user => ({
        id: user._id.toString(),
        username: user.username,
        profileImage: user.profileImage || '',
        badges: user.badges || [],
        role: user.role || 'user',
        lastActive: user.lastActive?.toISOString() || null,
        birthday: user.birthdayVisible && user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().slice(5, 10) : null
      }))
    });
  } catch (error) {
    console.error('Chatroom contacts error:', error);
    return NextResponse.json({ error: 'Unable to load people.' }, { status: 500 });
  }
}
