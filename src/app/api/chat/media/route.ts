import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { hasValidRoomPass } from '@/lib/chatRooms';
import {
  DM_MEDIA_TTL_MS,
  MAX_MEDIA_BYTES,
  ROOM_MEDIA_TTL_MS,
  hydrateMessageMedia,
  normalizeMediaMime,
  pruneExpiredAndEnforceCap,
  sanitizeMediaName,
} from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { isR2Configured, uploadToR2 } from '@/lib/r2Storage';
import { isUploadThingConfigured, uploadToUploadThing } from '@/lib/uploadthingStorage';
import ChatRoom from '@/models/ChatRoom';
import MediaAsset from '@/models/MediaAsset';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const formData = await request.formData();
    const file = formData.get('file');
    const roomId = typeof formData.get('roomId') === 'string' ? String(formData.get('roomId')).trim() : '';
    const recipientId = typeof formData.get('recipientId') === 'string' ? String(formData.get('recipientId')).trim() : '';
    const rawViewOnce = formData.get('viewOnce') === 'true';

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Select an image or record audio first.' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
      return NextResponse.json({ error: 'Media must be smaller than 1 MB.' }, { status: 400 });
    }

    const mimeInfo = normalizeMediaMime(file.type || '');
    if (!mimeInfo) {
      return NextResponse.json({ error: 'Unsupported image or audio format.' }, { status: 400 });
    }

    if (Boolean(roomId) === Boolean(recipientId)) {
      return NextResponse.json({ error: 'Choose either a valid room or personal chat.' }, { status: 400 });
    }

    await connectDB();

    if (roomId) {
      if (!mongoose.isValidObjectId(roomId)) {
        return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
      }
      const room = await ChatRoom.findOne({ _id: roomId, deletedAt: null, members: currentUser._id })
        .select('_id members isStaff passwordHash passwordUpdatedAt passwordPasses')
        .lean();
      if (!room || !hasValidRoomPass(room, currentUser._id.toString())) {
        return NextResponse.json({ error: 'Join this room before sharing media.' }, { status: 403 });
      }
    } else {
      if (!mongoose.isValidObjectId(recipientId) || recipientId === currentUser._id.toString()) {
        return NextResponse.json({ error: 'Invalid recipient.' }, { status: 400 });
      }
      const peerExists = await User.exists({ _id: recipientId });
      if (!peerExists) {
        return NextResponse.json({ error: 'Recipient not found.' }, { status: 404 });
      }
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    await pruneExpiredAndEnforceCap(buffer.length);

    const ttlMs = roomId ? ROOM_MEDIA_TTL_MS : DM_MEDIA_TTL_MS;
    const expiresAt = new Date(Date.now() + ttlMs);
    const viewOnce = rawViewOnce && mimeInfo.kind === 'image';
    const name = sanitizeMediaName(file.name, mimeInfo.kind === 'audio' ? 'Voice message' : 'Shared image');
    const assetId = new mongoose.Types.ObjectId();

    const useUploadThing = isUploadThingConfigured();
    const useR2 = !useUploadThing && isR2Configured();
    let storageType: 'uploadthing' | 'r2' | 'mongo' = 'mongo';
    let r2Key: string | null = null;
    let remoteKey: string | null = null;
    let remoteAppId: string | null = null;
    let remoteUrl: string | null = null;

    if (useUploadThing) {
      storageType = 'uploadthing';
      const uploaded = await uploadToUploadThing(buffer, name, mimeInfo.mimeType);
      remoteKey = uploaded.key;
      remoteAppId = uploaded.appId;
      remoteUrl = uploaded.url;
    } else if (useR2) {
      storageType = 'r2';
      const scope = roomId
        ? `rooms/${roomId}`
        : `dm/${[currentUser._id.toString(), recipientId].sort().join('_')}`;
      r2Key = `chat/${scope}/${assetId.toString()}`;
      await uploadToR2(r2Key, buffer, mimeInfo.mimeType);
    }

    const stored = await MediaAsset.create({
      _id: assetId,
      ownerId: currentUser._id,
      roomId: roomId ? new mongoose.Types.ObjectId(roomId) : null,
      recipientId: recipientId ? new mongoose.Types.ObjectId(recipientId) : null,
      kind: mimeInfo.kind,
      mimeType: mimeInfo.mimeType,
      name,
      size: buffer.length,
      viewOnce,
      storage: storageType,
      r2Key,
      remoteKey,
      remoteAppId,
      remoteUrl,
      ...(storageType === 'mongo' ? { data: buffer } : {}),
      expiresAt,
    });

    const media = hydrateMessageMedia({
      id: stored._id.toString(),
      kind: mimeInfo.kind,
      mimeType: mimeInfo.mimeType,
      name,
      expiresAt,
      viewOnce,
      viewOnceConsumed: false,
    });

    return NextResponse.json({ success: true, media, storage: storageType }, { status: 201 });
  } catch (error) {
    console.error('Chatroom media upload error:', error);
    return NextResponse.json({ error: 'Unable to store media.' }, { status: 500 });
  }
}
