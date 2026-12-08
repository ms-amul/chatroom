import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createToken } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import User from '@/models/User';
import { getRequestNetworkInfo } from '@/lib/networkInfo';
import { genderSchema, profileImageSchema } from '@/lib/profile';
import { ensureLoungeMembership } from '@/lib/chatRooms';

const signupSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(8).max(72),
  profileImage: profileImageSchema.optional().default(''),
  gender: genderSchema.optional().default('')
});

export async function POST(request: NextRequest) {
  try {
    const parsed = signupSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Use a 3–24 character username and a password of at least 8 characters.' }, { status: 400 });

    await connectDB();
    const username = parsed.data.username;
    const usernamePattern = new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (await User.exists({ username: usernamePattern })) return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const network = getRequestNetworkInfo(request);
    const user = await User.create({
      username, usernameLower: username.toLowerCase(), passwordHash, profileImage: parsed.data.profileImage, gender: parsed.data.gender, lastIp: network.ip,
      lastIpLocation: { city: network.city || '', region: network.region || '', country: network.country || '', latitude: network.latitude || '', longitude: network.longitude || '' }
    });
    await ensureLoungeMembership(user._id.toString());
    return NextResponse.json({
      success: true,
      token: createToken(user._id.toString()),
      user: { id: user._id.toString(), username: user.username, role: user.role, profileImage: user.profileImage, gender: user.gender || '', status: user.status || 'free', badges: user.badges || [], dateOfBirth: null }
    }, { status: 201 });
  } catch (error) {
    console.error('Chatroom signup error:', error);
    return NextResponse.json({ error: 'Unable to create account.' }, { status: 500 });
  }
}
