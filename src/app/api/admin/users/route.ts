import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

interface AdminUserRecord {
  _id: mongoose.Types.ObjectId;
  username: string;
  role: 'user' | 'admin';
  createdAt: Date;
  lastActive?: Date | null;
  profileImage?: string;
  gender?: string;
  isGuest?: boolean;
  badges?: string[];
  dateOfBirth?: Date | null;
  adminIpOverride?: string;
  adminIpOverrideEnabled?: boolean;
}

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();

    const search = new URL(request.url).searchParams.get('search')?.trim().slice(0, 40);
    const query: Record<string, unknown> = {};
    if (search) query.username = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    const users = await User.find(query)
      .select('_id username role createdAt lastActive profileImage gender badges dateOfBirth isGuest adminIpOverride adminIpOverrideEnabled')
      .sort({ createdAt: -1 })
      .limit(250)
      .lean() as unknown as AdminUserRecord[];

    return NextResponse.json({
      success: true,
      users: users.map(user => ({
        id: user._id.toString(),
        username: user.username,
        role: user.role,
        createdAt: user.createdAt,
        lastActive: user.lastActive,
        profileImage: user.profileImage || '',
        gender: user.gender || '',
        isGuest: Boolean(user.isGuest),
        badges: user.badges || [],
        dateOfBirth: user.dateOfBirth || null,
        adminIpOverride: user.adminIpOverride || '',
        adminIpOverrideEnabled: Boolean(user.adminIpOverrideEnabled)
      }))
    });
  } catch (error) {
    console.error('Chatroom admin users error:', error);
    return NextResponse.json({ error: 'Unable to load users.' }, { status: 500 });
  }
}
