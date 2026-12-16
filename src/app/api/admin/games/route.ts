import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import {
  bulkDeleteAdminGames,
  deleteAdminGameItem,
  getAdminGamesSnapshot,
  type AdminGameSource,
} from '@/lib/adminGames';
import { connectDB } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

const VALID_SOURCES = new Set<AdminGameSource>(['live', 'scribble', 'dm', 'room_msg']);

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();
    const snapshot = await getAdminGamesSnapshot();
    return NextResponse.json({ success: true, ...snapshot });
  } catch (error) {
    console.error('Chatroom admin games GET error:', error);
    return NextResponse.json({ error: 'Unable to load games tracker.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();

    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope');
    if (scope === 'stale' || scope === 'done' || scope === 'all') {
      const deletedCount = await bulkDeleteAdminGames(scope);
      const snapshot = await getAdminGamesSnapshot();
      return NextResponse.json({ success: true, deletedCount, ...snapshot });
    }

    const source = searchParams.get('source') as AdminGameSource | null;
    const id = searchParams.get('id')?.trim() || '';
    if (!source || !VALID_SOURCES.has(source) || !id) {
      return NextResponse.json({ error: 'Valid game source and id or cleanup scope required.' }, { status: 400 });
    }

    const deleted = await deleteAdminGameItem(source, id);
    if (!deleted) {
      return NextResponse.json({ error: 'Game not found or already removed.' }, { status: 404 });
    }
    const snapshot = await getAdminGamesSnapshot();
    return NextResponse.json({ success: true, deletedCount: 1, ...snapshot });
  } catch (error) {
    console.error('Chatroom admin games DELETE error:', error);
    return NextResponse.json({ error: 'Unable to delete game.' }, { status: 500 });
  }
}
