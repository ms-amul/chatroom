import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import { broadcastAdminAnnouncement } from '@/lib/realtimeHub';
import AdminBroadcast from '@/models/AdminBroadcast';

export const dynamic = 'force-dynamic';

const broadcastSchema = z.object({
  title: z.string().trim().max(80).optional(),
  body: z.string().trim().min(1, 'Enter a notification message.').max(240, 'Keep broadcast messages under 240 characters.'),
});

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const parsed = broadcastSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid broadcast payload.' }, { status: 400 });
    }

    await connectDB();
    const title = parsed.data.title || 'Goszip Announcement';
    const created = await AdminBroadcast.create({
      title,
      body: parsed.data.body,
      sentById: admin._id,
      sentByUsername: admin.username,
    });

    const broadcast = {
      id: created._id.toString(),
      title: created.title,
      body: created.body,
      sentByUsername: created.sentByUsername,
      sentAt: created.sentAt.toISOString(),
    };

    broadcastAdminAnnouncement(broadcast);
    return NextResponse.json({ success: true, broadcast }, { status: 201 });
  } catch (error) {
    console.error('Chatroom admin broadcast error:', error);
    return NextResponse.json({ error: 'Unable to send broadcast.' }, { status: 500 });
  }
}
