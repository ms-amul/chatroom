import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { getAdminStorageUsage, purgeAllStoredMedia } from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();
    const storage = await getAdminStorageUsage();
    return NextResponse.json({ success: true, storage });
  } catch (error) {
    console.error('Chatroom admin storage usage error:', error);
    return NextResponse.json({ error: 'Unable to load storage usage.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();
    const appId = new URL(request.url).searchParams.get('appId')?.trim() || undefined;
    const purged = await purgeAllStoredMedia(appId);
    const storage = await getAdminStorageUsage();
    return NextResponse.json({ success: true, ...purged, storage });
  } catch (error) {
    console.error('Chatroom admin storage purge error:', error);
    return NextResponse.json({ error: 'Unable to purge storage.' }, { status: 500 });
  }
}
