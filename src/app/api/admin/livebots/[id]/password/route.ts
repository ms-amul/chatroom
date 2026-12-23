import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

const passwordSchema = z.object({
  password: z.string().min(8).max(72),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid bot.' }, { status: 400 });
    const parsed = passwordSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Password must be between 8 and 72 characters.' }, { status: 400 });
    }

    await connectDB();
    const bot = await LiveBot.findById(id).select('userId');
    if (!bot) return NextResponse.json({ error: 'Live bot not found.' }, { status: 404 });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await User.findByIdAndUpdate(bot.userId, { $set: { passwordHash } }, { new: true }).select('_id');
    if (!user) return NextResponse.json({ error: 'Bot profile not found.' }, { status: 404 });

    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Admin live bot password reset failed:', error);
    return NextResponse.json({ error: 'Unable to reset bot password.' }, { status: 500 });
  }
}
