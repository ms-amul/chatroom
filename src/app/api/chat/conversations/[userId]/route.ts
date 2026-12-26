import mongoose from 'mongoose';
import { waitUntil } from '@vercel/functions';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';
import { createInitialGameState, isGameFinished, sanitizeGameForClient, type ChatGameKind, type ChatGameState } from '@/lib/games';
import { createLiveBotAutoReply } from '@/lib/liveBots';
import {
  ALLOWED_EFFECT_EMOJIS,
  EFFECT_MESSAGE_TTL_MS,
  deleteStoredMediaAssets,
  hydrateMessageMedia,
  type StoredMediaMeta,
} from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { broadcastDirectConversationCleared, broadcastDirectMessage, broadcastDirectMessageDeleted } from '@/lib/realtimeHub';
import { sanitizeReplyTo, type ReplyQuote } from '@/lib/reply';
import ChatMessage from '@/models/ChatMessage';
import MediaAsset from '@/models/MediaAsset';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

interface ChatMessageRecord {
  _id: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  recipientId: mongoose.Types.ObjectId;
  senderUsername: string;
  text: string;
  effect?: string;
  media?: StoredMediaMeta | null;
  game?: ChatGameState | null;
  replyTo?: ReplyQuote | null;
  sentAt: Date;
  expiresAt?: Date;
}

async function getConversationAccess(request: NextRequest, peerId: string) {
  const currentUser = await getRequestUser(request);
  if (!currentUser) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!mongoose.isValidObjectId(peerId) || currentUser._id.toString() === peerId) {
    return { response: NextResponse.json({ error: 'Invalid conversation.' }, { status: 400 }) };
  }

  await connectDB();
  const peer = await User.findById(peerId).select('_id status username');
  if (!peer) return { response: NextResponse.json({ error: 'User not found.' }, { status: 404 }) };
  return { currentUser, peer };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    const rawLimit = limitParam !== null ? Number(limitParam) : NaN;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 80;
    const beforeParam = searchParams.get('before');
    const beforeDate = beforeParam && !Number.isNaN(Date.parse(beforeParam)) ? new Date(beforeParam) : null;

    const currentId = access.currentUser!._id;
    const peerId = access.peer!._id;
    const now = new Date();
    const rows = (await ChatMessage.find({
      $or: [{ expiresAt: { $gt: now } }, { expiresAt: { $exists: false } }],
      ...(beforeDate ? { sentAt: { $lt: beforeDate } } : {}),
      $and: [
        {
          $or: [
            { senderId: currentId, recipientId: peerId },
            { senderId: peerId, recipientId: currentId },
          ],
        },
      ],
    })
      .sort({ sentAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean()) as unknown as ChatMessageRecord[];

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const ordered = pageRows.reverse();
    const nextCursor = hasMore && ordered[0]?.sentAt ? ordered[0].sentAt.toISOString() : null;

    return NextResponse.json({
      success: true,
      hasMore,
      nextCursor,
      messages: ordered.map(message => ({
        id: message._id.toString(),
        senderId: message.senderId.toString(),
        recipientId: message.recipientId.toString(),
        senderUsername: message.senderUsername,
        text: message.text || '',
        ...(message.effect ? { effect: message.effect } : {}),
        ...(message.media ? { media: hydrateMessageMedia(message.media) } : {}),
        ...(message.game ? { game: sanitizeGameForClient(message.game) } : {}),
        replyTo: sanitizeReplyTo(message.replyTo),
        sentAt: message.sentAt,
        ...(message.expiresAt ? { expiresAt: message.expiresAt.toISOString() } : {}),
      })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Chatroom history error:', error);
    return NextResponse.json({ error: 'Unable to load conversation.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;

    const body = await request.json().catch(() => ({}));
    if (access.peer!.status === 'dnd') {
      const peerSentFirst = await ChatMessage.exists({
        senderId: access.peer!._id,
        recipientId: access.currentUser!._id,
        expiresAt: { $gt: new Date() },
      });
      if (!peerSentFirst) {
        return NextResponse.json(
          {
            error:
              'This user is on DND. Ask them in the Lounge first — that is the only way to contact them until they message you here.',
          },
          { status: 403 }
        );
      }
    }
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const rawEffect = typeof body.effect === 'string' ? body.effect.trim() : '';
    const mediaId = typeof body.mediaId === 'string' ? body.mediaId.trim() : '';

    if (text.length > 2000) {
      return NextResponse.json({ error: 'Messages must be at most 2000 characters.' }, { status: 400 });
    }

    let validEffect = '';
    if (rawEffect) {
      if (!ALLOWED_EFFECT_EMOJIS.includes(rawEffect as (typeof ALLOWED_EFFECT_EMOJIS)[number])) {
        return NextResponse.json({ error: 'Unsupported chat effect.' }, { status: 400 });
      }
      validEffect = rawEffect;
    }

    let mediaMeta: StoredMediaMeta | null = null;
    if (mediaId) {
      if (!mongoose.isValidObjectId(mediaId)) {
        return NextResponse.json({ error: 'Invalid media attachment.' }, { status: 400 });
      }
      const asset = await MediaAsset.findOne({
        _id: mediaId,
        ownerId: access.currentUser!._id,
        recipientId: access.peer!._id,
        expiresAt: { $gt: new Date() },
      }).select('_id kind mimeType name expiresAt viewOnce');
      if (!asset) {
        return NextResponse.json({ error: 'Media attachment was not found or expired.' }, { status: 404 });
      }
      mediaMeta = {
        id: asset._id.toString(),
        kind: asset.kind,
        mimeType: asset.mimeType,
        name: asset.name,
        expiresAt: asset.expiresAt,
        viewOnce: Boolean(asset.viewOnce),
        viewOnceConsumed: false,
      };
    }

    let gameState: ChatGameState | null = null;
    if (
      body.game &&
      typeof body.game.kind === 'string' &&
      [
        'tictactoe',
        'rps',
        'dice',
        'coin',
        'bingo',
        'twotruths',
        'blackjack',
        'uno',
        'memory',
        'ludo',
        'checkers',
        'connect4',
        'reverseaudio',
      ].includes(body.game.kind)
    ) {
      let sourceAudio: ChatGameState['sourceAudio'];
      if (body.game.kind === 'reverseaudio') {
        const gameMediaId = typeof body.game.mediaId === 'string' ? body.game.mediaId.trim() : '';
        if (!mongoose.isValidObjectId(gameMediaId)) {
          return NextResponse.json({ error: 'Record a voice clue before starting this game.' }, { status: 400 });
        }
        const asset = await MediaAsset.findOne({
          _id: gameMediaId,
          ownerId: access.currentUser!._id,
          recipientId: access.peer!._id,
          kind: 'audio',
          expiresAt: { $gt: new Date() },
        }).select('_id kind mimeType name expiresAt');
        const audio = asset
          ? hydrateMessageMedia({
              id: asset._id.toString(),
              kind: 'audio',
              mimeType: asset.mimeType,
              name: asset.name,
              expiresAt: asset.expiresAt,
            })
          : undefined;
        if (!audio?.url) {
          return NextResponse.json({ error: 'Voice clue was not found or has expired.' }, { status: 404 });
        }
        sourceAudio = {
          id: audio.id,
          kind: 'audio',
          mimeType: audio.mimeType,
          name: audio.name,
          url: audio.url,
          expiresAt: audio.expiresAt,
        };
      }

      const existingGames = await ChatMessage.find({
        senderId: access.currentUser!._id,
        recipientId: access.peer!._id,
        game: { $ne: null },
        expiresAt: { $gt: new Date() },
      })
        .select('game')
        .lean();
      if (existingGames.some(item => !isGameFinished((item as { game?: ChatGameState }).game))) {
        return NextResponse.json(
          { error: 'Finish or delete your active game before starting a new one.' },
          { status: 400 }
        );
      }
      gameState = createInitialGameState(
        body.game.kind as ChatGameKind,
        { id: access.currentUser!._id.toString(), username: access.currentUser!.username },
        { id: access.peer!._id.toString(), username: access.peer!.username || 'Member' },
        {
          ...(Array.isArray(body.game.statements) ? { statements: body.game.statements } : {}),
          ...(typeof body.game.lieIndex === 'number' ? { lieIndex: body.game.lieIndex } : {}),
          ...(sourceAudio ? { sourceAudio } : {}),
        }
      );
    }

    if (!text && !validEffect && !mediaMeta && !gameState) {
      return NextResponse.json({ error: 'Messages must contain text, media, a game, or an effect.' }, { status: 400 });
    }

    const replyTo = sanitizeReplyTo(body.replyTo);
    const expiresAt = validEffect
      ? new Date(Date.now() + EFFECT_MESSAGE_TTL_MS)
      : gameState && isGameFinished(gameState)
        ? new Date(Date.now() + 90_000)
        : undefined;

    const stored = await ChatMessage.create({
      senderId: access.currentUser!._id,
      senderUsername: access.currentUser!.username,
      recipientId: access.peer!._id,
      text: validEffect ? validEffect : text,
      ...(validEffect ? { effect: validEffect } : {}),
      ...(mediaMeta ? { media: mediaMeta } : {}),
      ...(gameState ? { game: gameState } : {}),
      replyTo,
      ...(expiresAt ? { expiresAt } : {}),
    });

    const hydratedMedia = hydrateMessageMedia(stored.media);
    const messagePayload = {
      id: stored._id.toString(),
      senderId: stored.senderId.toString(),
      recipientId: stored.recipientId.toString(),
      senderUsername: stored.senderUsername,
      text: stored.text || '',
      ...(stored.effect ? { effect: stored.effect } : {}),
      ...(hydratedMedia ? { media: hydratedMedia } : {}),
      ...(stored.game ? { game: sanitizeGameForClient(stored.game) } : {}),
      replyTo: sanitizeReplyTo(stored.replyTo),
      sentAt: stored.sentAt.toISOString(),
      ...(stored.expiresAt ? { expiresAt: stored.expiresAt.toISOString() } : {}),
    };

    broadcastDirectMessage(messagePayload);
    if (text) {
      const autoReplyTask = createLiveBotAutoReply({
          botUserId: access.peer!._id.toString(),
          botUsername: access.peer!.username,
          recipientId: access.currentUser!._id.toString(),
          message: text,
        }).then(autoReply => {
          if (autoReply) broadcastDirectMessage(autoReply);
        }).catch(error => {
          console.error('Live bot greeting reply failed:', error);
        });
      waitUntil(autoReplyTask);
    }
    return NextResponse.json(
      {
        success: true,
        message: messagePayload,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Chatroom send message error:', error);
    return NextResponse.json({ error: 'Unable to send message.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;

    const result = await ChatMessage.updateMany(
      {
        senderId: access.peer!._id,
        recipientId: access.currentUser!._id,
        readAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { readAt: new Date() } }
    );
    return NextResponse.json({ success: true, markedRead: result.modifiedCount });
  } catch (error) {
    console.error('Chatroom read receipt error:', error);
    return NextResponse.json({ error: 'Unable to update read status.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;

    const currentId = access.currentUser!._id;
    const peerId = access.peer!._id;
    const messageId = new URL(request.url).searchParams.get('messageId');

    if (messageId) {
      if (!mongoose.isValidObjectId(messageId)) {
        return NextResponse.json({ error: 'Invalid message.' }, { status: 400 });
      }
      const target = await ChatMessage.findOne({
        _id: messageId,
        $or: [
          { senderId: currentId, recipientId: peerId },
          { senderId: peerId, recipientId: currentId },
        ],
      });
      if (!target) {
        return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
      }
      const isFinishedGame = Boolean(target.game && isGameFinished(target.game as ChatGameState));
      if (target.senderId.toString() !== currentId.toString() && !hasAdminAccess(access.currentUser) && !isFinishedGame) {
        return NextResponse.json({ error: 'You can only delete your own messages.' }, { status: 403 });
      }
      if (target.media?.id && mongoose.isValidObjectId(target.media.id)) {
        await deleteStoredMediaAssets({ _id: target.media.id });
      }
      await ChatMessage.deleteOne({ _id: target._id });
      broadcastDirectMessageDeleted(currentId.toString(), peerId.toString(), messageId);
      return NextResponse.json({ success: true, deletedMessageId: messageId });
    }

    await deleteStoredMediaAssets({
      $or: [
        { ownerId: currentId, recipientId: peerId },
        { ownerId: peerId, recipientId: currentId },
      ],
    });
    const result = await ChatMessage.deleteMany({
      $or: [
        { senderId: currentId, recipientId: peerId },
        { senderId: peerId, recipientId: currentId },
      ],
    });
    broadcastDirectConversationCleared(currentId.toString(), peerId.toString());
    return NextResponse.json({ success: true, cleared: true, deletedCount: result.deletedCount || 0 });
  } catch (error) {
    console.error('Chatroom delete conversation error:', error);
    return NextResponse.json({ error: 'Unable to delete messages.' }, { status: 500 });
  }
}
