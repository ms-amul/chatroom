import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import User from '@/models/User';
import { dateOnly } from '@/lib/profile';

export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ user: null }, { status: 401 });
    await connectDB();
    const profile = await User.findById(user._id).select('profileImage badges dateOfBirth birthdayVisible');
    return NextResponse.json({
      user: {
        id: user._id.toString(), username: user.username, role: user.role,
        profileImage: profile?.profileImage || '', badges: profile?.badges || [],
        dateOfBirth: dateOnly(profile?.dateOfBirth), birthdayVisible: profile?.birthdayVisible || false
      }
    });
  } catch (error) {
    console.error('Chatroom session error:', error);
    return NextResponse.json({ error: 'Unable to load session.' }, { status: 500 });
  }
}
