import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { createToken } from '@/lib/auth';
import User from '@/models/User';
import { getRequestNetworkInfo } from '@/lib/networkInfo';
import { ensureLoungeMembership } from '@/lib/chatRooms';

const bootstrapSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(8).max(72)
});

export async function GET() {
  if (process.env.ENABLE_ADMIN_BOOTSTRAP !== 'true' || !process.env.ADMIN_SETUP_KEY) {
    return NextResponse.json({ available: false });
  }
  try {
    await connectDB();
    const available = !(await User.exists({ role: 'admin' }));
    return NextResponse.json({ available });
  } catch {
    return NextResponse.json({ available: false });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (process.env.ENABLE_ADMIN_BOOTSTRAP !== 'true') {
      return NextResponse.json({ error: 'Initial administrator setup is disabled.' }, { status: 403 });
    }
    const setupKey = process.env.ADMIN_SETUP_KEY;
    if (!setupKey || request.headers.get('x-admin-setup-key') !== setupKey) {
      return NextResponse.json({ error: 'Invalid setup key.' }, { status: 403 });
    }

    await connectDB();
    if (await User.exists({ role: 'admin' })) {
      return NextResponse.json({ error: 'An admin account has already been created.' }, { status: 409 });
    }

    const parsed = bootstrapSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Username must be 3–24 characters and password at least 8 characters.' }, { status: 400 });

    const username = parsed.data.username;
    const usernamePattern = new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (await User.exists({ username: usernamePattern })) return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const network = getRequestNetworkInfo(request);
    const admin = await User.create({
      username, usernameLower: username.toLowerCase(), passwordHash, role: 'admin', lastIp: network.ip,
      lastIpLocation: { city: network.city || '', region: network.region || '', country: network.country || '', latitude: network.latitude || '', longitude: network.longitude || '' }
    });
    await ensureLoungeMembership(admin._id.toString());

    return NextResponse.json({
      success: true,
      token: createToken(admin._id.toString()),
      user: { id: admin._id.toString(), username: admin.username, role: admin.role, profileImage: admin.profileImage || '', badges: admin.badges || [], dateOfBirth: null, birthdayVisible: false }
    }, { status: 201 });
  } catch (error) {
    console.error('Chatroom admin bootstrap error:', error);
    return NextResponse.json({ error: 'Unable to create the initial admin.' }, { status: 500 });
  }
}
