import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { deleteStoredMediaAssets } from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { broadcastAllDirectCleared } from '@/lib/realtimeHub';
import ChatMessage from '@/models/ChatMessage';

export const dynamic = 'force-dynamic';

export async function DELETE(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();
    await deleteStoredMediaAssets({ recipientId: { $ne: null } });
    const result = await ChatMessage.deleteMany({});
    broadcastAllDirectCleared();
    return NextResponse.json({ success: true, deletedCount: result.deletedCount || 0 });
  } catch (error) {
    console.error('Chatroom admin clear direct messages error:', error);
    return NextResponse.json({ error: 'Unable to clear personal chats.' }, { status: 500 });
  }
}
