import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { createManagedBotToken } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import LiveBot from '@/models/LiveBot';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid bot.' }, { status: 400 });
    await connectDB();
    const bot = await LiveBot.findById(id).select('userId');
    if (!bot) return NextResponse.json({ error: 'Live bot not found.' }, { status: 404 });
    return NextResponse.json({
      success: true,
      userId: bot.userId.toString(),
      token: createManagedBotToken(bot.userId.toString(), admin._id.toString()),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Admin live bot session creation failed:', error);
    return NextResponse.json({ error: 'Unable to open bot session.' }, { status: 500 });
  }
}
