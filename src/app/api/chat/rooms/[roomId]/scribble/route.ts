import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';
import { hasValidRoomPass } from '@/lib/chatRooms';
import { connectDB } from '@/lib/mongodb';
import { getCachedPresenceSnapshot } from '@/lib/presenceCache';
import { broadcastRoomScribbleStatus, broadcastScribbleEvent } from '@/lib/realtimeHub';
import {
  SCRIBBLE_ROUND_MS,
  buildWordHint,
  pickScribbleWord,
  serializeScribbleState,
  type ScribbleScoreEntry,
  type ScribbleStroke,
} from '@/lib/scribble';
import ChatRoom from '@/models/ChatRoom';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ roomId: string }> };

async function authorizeScribble(request: NextRequest, roomId: string) {
  const current = await getRequestUser(request);
  if (!current) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!mongoose.isValidObjectId(roomId)) return { response: NextResponse.json({ error: 'Invalid room.' }, { status: 400 }) };
  await connectDB();
  const room = await ChatRoom.findOne({ _id: roomId, deletedAt: null }).select(
    '_id members isStaff roomType passwordHash passwordUpdatedAt passwordPasses scribble'
  );
  if (!room || room.roomType !== 'scribble') {
    return { response: NextResponse.json({ error: 'Scribble room not found.' }, { status: 404 }) };
  }
  if (!hasValidRoomPass(room, current._id.toString())) {
    return { response: NextResponse.json({ error: 'Join this room before playing.' }, { status: 403 }) };
  }
  return { current, room };
}

export async function GET(request: NextRequest, { params }: Context) {
  try {
    const { roomId } = await params;
    const access = await authorizeScribble(request, roomId);
    if (access.response) return access.response;
    const room = access.room!;
    const state = serializeScribbleState(room.scribble, access.current!._id.toString());
    const memberIds = (room.members || []).map((id: mongoose.Types.ObjectId) => id.toString());
    const [snapshot, members] = await Promise.all([
      getCachedPresenceSnapshot(),
      User.find({ _id: { $in: memberIds } }).select('_id username').sort({ username: 1 }).lean() as unknown as Promise<
        Array<{ _id: mongoose.Types.ObjectId; username: string }>
      >,
    ]);
    const players = members
      .map(m => ({
        id: m._id.toString(),
        username: m.username,
        online: snapshot.onlineSet.has(m._id.toString()),
      }))
      .sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username));
    return NextResponse.json({ success: true, scribble: state, players });
  } catch (error) {
    console.error('Chatroom scribble GET error:', error);
    return NextResponse.json({ error: 'Unable to load Scribble room.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const { roomId } = await params;
    const access = await authorizeScribble(request, roomId);
    if (access.response) return access.response;

  const current = access.current!;
  const room = access.room!;
  const userId = current._id.toString();
  const isAdmin = hasAdminAccess(current);
  const body = await request.json().catch(() => ({}));
  const action = typeof body.action === 'string' ? body.action : '';

  const currentScribble = (room.scribble || {}) as Record<string, unknown>;

  if (action === 'start') {
    if (!isAdmin) return NextResponse.json({ error: 'Only admins can start Scribble.' }, { status: 403 });
    if (currentScribble.status === 'playing') {
      return NextResponse.json({ error: 'A Scribble game is already in progress.' }, { status: 400 });
    }
    const snapshot = await getCachedPresenceSnapshot();
    const memberIds = (room.members || []).map((id: mongoose.Types.ObjectId) => id.toString());
    const onlineMembers = memberIds.filter((id: string) => snapshot.onlineSet.has(id) || id === userId);
    const playerIds = onlineMembers.length ? onlineMembers : [userId];
    const players = (await User.find({ _id: { $in: playerIds } }).select('_id username').lean()) as unknown as Array<{
      _id: mongoose.Types.ObjectId;
      username: string;
    }>;

    const scores: Record<string, ScribbleScoreEntry> = {};
    for (const p of players) {
      scores[p._id.toString()] = { username: p.username, score: 0 };
    }
    if (!scores[userId]) scores[userId] = { username: current.username, score: 0 };

    const firstDrawer = players[0] ? { id: players[0]._id.toString(), username: players[0].username } : { id: userId, username: current.username };
    const word = pickScribbleWord();
    const maxRounds = Math.min(8, Math.max(2, Number(body.maxRounds) || Math.max(3, players.length)));
    const nextState = {
      status: 'playing',
      round: 1,
      maxRounds,
      roundEndsAt: new Date(Date.now() + SCRIBBLE_ROUND_MS),
      currentDrawerId: firstDrawer.id,
      currentDrawerName: firstDrawer.username,
      currentWord: word,
      wordLength: word.length,
      wordHint: buildWordHint(word),
      guessedUserIds: [],
      scores,
      strokes: [],
      guesses: [],
    };
    room.scribble = nextState;
    room.markModified('scribble');
    await room.save();

    const publicState = serializeScribbleState(nextState, '');
    broadcastScribbleEvent(roomId, { event: 'state', scribble: publicState });
    broadcastRoomScribbleStatus(roomId, 'playing');
    return NextResponse.json({ success: true, scribble: serializeScribbleState(nextState, userId) });
  }

  if (action === 'stop') {
    if (!isAdmin) return NextResponse.json({ error: 'Only admins can stop Scribble.' }, { status: 403 });
    const nextState = {
      ...currentScribble,
      status: 'ended',
      roundEndsAt: null,
      currentWord: '',
      strokes: [],
    };
    room.scribble = nextState;
    room.markModified('scribble');
    await room.save();
    const publicState = serializeScribbleState(nextState, '');
    broadcastScribbleEvent(roomId, { event: 'state', scribble: publicState });
    broadcastRoomScribbleStatus(roomId, 'ended');
    return NextResponse.json({ success: true, scribble: publicState });
  }

  if (action === 'next_round') {
    if (!isAdmin && currentScribble.currentDrawerId !== userId) {
      return NextResponse.json({ error: 'Only the admin or current drawer can advance the round.' }, { status: 403 });
    }
    if (currentScribble.status !== 'playing') {
      return NextResponse.json({ error: 'Game is not running.' }, { status: 400 });
    }
    const round = (typeof currentScribble.round === 'number' ? currentScribble.round : 1) + 1;
    const maxRounds = typeof currentScribble.maxRounds === 'number' ? currentScribble.maxRounds : 3;
    if (round > maxRounds) {
      const endedState = {
        ...currentScribble,
        status: 'ended',
        roundEndsAt: null,
        currentWord: '',
        strokes: [],
      };
      room.scribble = endedState;
      room.markModified('scribble');
      await room.save();
      const publicState = serializeScribbleState(endedState, '');
      broadcastScribbleEvent(roomId, { event: 'state', scribble: publicState });
      broadcastRoomScribbleStatus(roomId, 'ended');
      return NextResponse.json({ success: true, scribble: publicState });
    }

    const scores = (currentScribble.scores || {}) as Record<string, ScribbleScoreEntry>;
    const playerEntries = Object.entries(scores);
    const currentIdx = playerEntries.findIndex(([id]) => id === currentScribble.currentDrawerId);
    const nextEntry = playerEntries.length
      ? playerEntries[(currentIdx + 1) % playerEntries.length]
      : [userId, { username: current.username, score: 0 }];
    const word = pickScribbleWord(typeof currentScribble.currentWord === 'string' ? currentScribble.currentWord : undefined);
    const nextState = {
      ...currentScribble,
      status: 'playing',
      round,
      roundEndsAt: new Date(Date.now() + SCRIBBLE_ROUND_MS),
      currentDrawerId: nextEntry[0],
      currentDrawerName: (nextEntry[1] as ScribbleScoreEntry).username,
      currentWord: word,
      wordLength: word.length,
      wordHint: buildWordHint(word),
      guessedUserIds: [],
      strokes: [],
      guesses: [],
    };
    room.scribble = nextState;
    room.markModified('scribble');
    await room.save();
    const publicState = serializeScribbleState(nextState, '');
    broadcastScribbleEvent(roomId, { event: 'state', scribble: publicState });
    return NextResponse.json({ success: true, scribble: serializeScribbleState(nextState, userId) });
  }

  if (action === 'stroke') {
    if (currentScribble.status !== 'playing' || currentScribble.currentDrawerId !== userId) {
      return NextResponse.json({ error: 'Only the active drawer can draw.' }, { status: 403 });
    }
    const incoming = Array.isArray(body.strokes) ? (body.strokes as ScribbleStroke[]) : [];
    const sanitized = incoming
      .filter(s => s && typeof s.color === 'string' && typeof s.width === 'number' && Array.isArray(s.points) && s.points.length > 0)
      .slice(0, 20)
      .map(s => ({
        color: s.color.slice(0, 24),
        width: Math.min(24, Math.max(1, Math.round(s.width))),
        points: s.points.slice(0, 120).map(pt => [Math.round(Number(pt[0]) || 0), Math.round(Number(pt[1]) || 0)] as [number, number]),
      }));
    if (!sanitized.length) return NextResponse.json({ success: true });

    const existing = Array.isArray(currentScribble.strokes) ? (currentScribble.strokes as ScribbleStroke[]) : [];
    const merged = [...existing, ...sanitized].slice(-260);
    await ChatRoom.updateOne({ _id: room._id }, { $set: { 'scribble.strokes': merged } });
    broadcastScribbleEvent(roomId, { event: 'stroke', strokes: sanitized });
    return NextResponse.json({ success: true });
  }

  if (action === 'clear') {
    if (currentScribble.status !== 'playing' || currentScribble.currentDrawerId !== userId) {
      return NextResponse.json({ error: 'Only the active drawer can clear.' }, { status: 403 });
    }
    await ChatRoom.updateOne({ _id: room._id }, { $set: { 'scribble.strokes': [] } });
    broadcastScribbleEvent(roomId, { event: 'clear' });
    return NextResponse.json({ success: true });
  }

  if (action === 'guess') {
    if (currentScribble.status !== 'playing') {
      return NextResponse.json({ error: 'Game is not active.' }, { status: 400 });
    }
    if (currentScribble.currentDrawerId === userId) {
      return NextResponse.json({ error: 'The drawer cannot guess!' }, { status: 400 });
    }
    const rawGuess = typeof body.guess === 'string' ? body.guess.trim().slice(0, 60) : '';
    if (!rawGuess) return NextResponse.json({ error: 'Enter a guess.' }, { status: 400 });

    const secret = (typeof currentScribble.currentWord === 'string' ? currentScribble.currentWord : '').trim().toLowerCase();
    const guessedUserIds = Array.isArray(currentScribble.guessedUserIds) ? [...(currentScribble.guessedUserIds as string[])] : [];
    if (guessedUserIds.includes(userId)) {
      return NextResponse.json({ error: 'You already guessed this round!' }, { status: 400 });
    }

    const scores = { ...((currentScribble.scores || {}) as Record<string, ScribbleScoreEntry>) };
    if (!scores[userId]) scores[userId] = { username: current.username, score: 0 };

    const isCorrect = Boolean(secret && rawGuess.toLowerCase() === secret);
    const guesses = Array.isArray(currentScribble.guesses) ? [...currentScribble.guesses] : [];

    if (isCorrect) {
      const endsAtMs = currentScribble.roundEndsAt ? new Date(currentScribble.roundEndsAt as string | Date).getTime() : Date.now();
      const timeBonus = Math.max(10, Math.min(65, Math.round((endsAtMs - Date.now()) / 1000)));
      scores[userId] = { username: current.username, score: (scores[userId]?.score || 0) + 100 + timeBonus };
      const drawerId = typeof currentScribble.currentDrawerId === 'string' ? currentScribble.currentDrawerId : '';
      if (drawerId && scores[drawerId]) {
        scores[drawerId] = { ...scores[drawerId], score: (scores[drawerId].score || 0) + 25 };
      }
      guessedUserIds.push(userId);
      guesses.push({ id: crypto.randomUUID(), userId, username: current.username, text: 'guessed the word!', correct: true });
      const nextState = {
        ...currentScribble,
        scores,
        guessedUserIds,
        guesses: guesses.slice(-18),
      };
      room.scribble = nextState;
      room.markModified('scribble');
      await room.save();
      const publicState = serializeScribbleState(nextState, '');
      broadcastScribbleEvent(roomId, { event: 'state', scribble: publicState });
      return NextResponse.json({ success: true, correct: true, scribble: serializeScribbleState(nextState, userId) });
    }

    const guessEntry = { id: crypto.randomUUID(), userId, username: current.username, text: rawGuess, correct: false };
    const nextGuesses = [...guesses, guessEntry].slice(-18);
    await ChatRoom.updateOne(
      { _id: room._id },
      { $set: { 'scribble.guesses': nextGuesses, [`scribble.scores.${userId}`]: scores[userId] } }
    );
    broadcastScribbleEvent(roomId, { event: 'guess', guess: guessEntry });
    return NextResponse.json({ success: true, correct: false, guess: guessEntry });
  }

    return NextResponse.json({ error: 'Unknown scribble action.' }, { status: 400 });
  } catch (error) {
    console.error('Chatroom scribble POST error:', error);
    return NextResponse.json({ error: 'Unable to update Scribble room.' }, { status: 500 });
  }
}
