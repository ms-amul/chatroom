import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import ChatMessage from '@/models/ChatMessage';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();

    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const [users, activeUsers, messagesToday, newUsersToday] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastActive: { $gte: new Date(now.getTime() - 5 * 60 * 1000) } }),
      ChatMessage.countDocuments({ sentAt: { $gte: dayStart } }),
      User.countDocuments({ createdAt: { $gte: dayStart } })
    ]);

    return NextResponse.json({ success: true, stats: { users, activeUsers, messagesToday, newUsersToday } });
  } catch (error) {
    console.error('Chatroom admin overview error:', error);
    return NextResponse.json({ error: 'Unable to load overview.' }, { status: 500 });
  }
}
