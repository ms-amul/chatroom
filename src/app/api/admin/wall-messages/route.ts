import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { deleteStoredMediaAssets } from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { broadcastWallCleared } from '@/lib/realtimeHub';
import ChatRoomMessage from '@/models/ChatRoomMessage';

export const dynamic = 'force-dynamic';

export async function DELETE(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();
    await deleteStoredMediaAssets({ roomId: { $ne: null } });
    const result = await ChatRoomMessage.deleteMany({});
    broadcastWallCleared();
    return NextResponse.json({ success: true, deletedCount: result.deletedCount || 0 });
  } catch (error) {
    console.error('Chatroom admin clear wall messages error:', error);
    return NextResponse.json({ error: 'Unable to clear wall messages.' }, { status: 500 });
  }
}
