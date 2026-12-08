import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { deleteStoredMediaAssets } from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { broadcastDirectViewOnceConsumed, broadcastRoomViewOnceConsumed } from '@/lib/realtimeHub';
import ChatMessage from '@/models/ChatMessage';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import MediaAsset from '@/models/MediaAsset';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: 'Invalid media id.' }, { status: 400 });
    }

    await connectDB();
    const asset = await MediaAsset.findById(id).select('_id ownerId roomId recipientId viewOnce').lean() as {
      _id: mongoose.Types.ObjectId;
      ownerId: mongoose.Types.ObjectId;
      roomId?: mongoose.Types.ObjectId | null;
      recipientId?: mongoose.Types.ObjectId | null;
      viewOnce?: boolean;
    } | null;

    if (!asset) {
      return NextResponse.json({ success: true, alreadyConsumed: true });
    }

    if (!asset.viewOnce) {
      return NextResponse.json({ error: 'This media is not a view-once item.' }, { status: 400 });
    }

    const userId = currentUser._id.toString();
    if (asset.roomId) {
      const isMember = await ChatRoom.exists({ _id: asset.roomId, deletedAt: null, members: currentUser._id });
      if (!isMember) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else if (asset.recipientId?.toString() !== userId && asset.ownerId.toString() !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await deleteStoredMediaAssets({ _id: asset._id });

    if (asset.roomId) {
      await ChatRoomMessage.updateMany(
        { roomId: asset.roomId, 'media.id': id },
        { $set: { 'media.viewOnceConsumed': true } }
      );
      broadcastRoomViewOnceConsumed(asset.roomId.toString(), id);
    } else if (asset.recipientId) {
      await ChatMessage.updateMany(
        { 'media.id': id },
        { $set: { 'media.viewOnceConsumed': true } }
      );
      broadcastDirectViewOnceConsumed(asset.ownerId.toString(), asset.recipientId.toString(), id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chatroom view-once consume error:', error);
    return NextResponse.json({ error: 'Unable to consume view-once media.' }, { status: 500 });
  }
}
