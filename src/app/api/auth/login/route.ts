import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createToken } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import User from '@/models/User';
import { getRequestNetworkInfo } from '@/lib/networkInfo';
import { dateOnly } from '@/lib/profile';

const loginSchema = z.object({
  username: z.string().trim().min(3).max(24),
  password: z.string().min(1).max(72)
});

export async function POST(request: NextRequest) {
  try {
    const parsed = loginSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Enter your username and password.' }, { status: 400 });

    await connectDB();
    const normalizedUsername = parsed.data.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user = await User.findOne({ username: { $regex: `^${normalizedUsername}$`, $options: 'i' } }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: 'Incorrect username or password.' }, { status: 401 });
    }

    const network = getRequestNetworkInfo(request);
    user.lastActive = new Date();
    user.lastIp = network.ip;
    user.lastIpLocation = {
      city: network.city || '', region: network.region || '', country: network.country || '',
      latitude: network.latitude || '', longitude: network.longitude || ''
    };
    await user.save();
    return NextResponse.json({
      success: true,
      token: createToken(user._id.toString()),
      user: { id: user._id.toString(), username: user.username, role: user.role, profileImage: user.profileImage || '', gender: user.gender || '', status: user.status || 'free', badges: user.badges || [], dateOfBirth: dateOnly(user.dateOfBirth) }
    });
  } catch (error) {
    console.error('Chatroom login error:', error);
    return NextResponse.json({ error: 'Unable to sign in.' }, { status: 500 });
  }
}
