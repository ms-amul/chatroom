import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createToken } from '@/lib/auth';
import { deleteUsersAndChats } from '@/lib/deleteUserData';
import { connectDB } from '@/lib/mongodb';
import { getRequestNetworkInfo } from '@/lib/networkInfo';
import { genderSchema, profileImageSchema } from '@/lib/profile';
import { ensureLoungeMembership } from '@/lib/chatRooms';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

const guestSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  profileImage: profileImageSchema.optional().default(''),
  gender: genderSchema.optional().default(''),
});

export async function POST(request: NextRequest) {
  try {
    const parsed = guestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Choose a 3–24 character username using letters, numbers, or underscores.' }, { status: 400 });
    }

    await connectDB();
    const username = parsed.data.username;
    const usernamePattern = new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (await User.exists({ username: usernamePattern })) {
      return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });
    }

    const network = getRequestNetworkInfo(request);
    const now = new Date();
    const user = await User.create({
      username,
      usernameLower: username.toLowerCase(),
      passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 12),
      profileImage: parsed.data.profileImage,
      gender: parsed.data.gender,
      isGuest: true,
      status: 'free',
      lastActive: now,
      lastIp: network.ip,
      lastIpLocation: {
        city: network.city || '',
        region: network.region || '',
        country: network.country || '',
        latitude: network.latitude || '',
        longitude: network.longitude || '',
      },
    });

    try {
      await ensureLoungeMembership(user._id.toString());
      const token = createToken(user._id.toString());
      return NextResponse.json({
        success: true,
        token,
        user: {
          id: user._id.toString(),
          username: user.username,
          role: user.role,
          profileImage: user.profileImage || '',
          gender: user.gender || '',
          status: user.status || 'free',
          badges: user.badges || [],
          dateOfBirth: null,
        },
      }, { status: 201 });
    } catch (error) {
      await deleteUsersAndChats([user._id.toString()]);
      throw error;
    }
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });
    }
    console.error('Guest account creation failed:', error);
    return NextResponse.json({ error: 'Unable to start a guest session.' }, { status: 500 });
  }
}
