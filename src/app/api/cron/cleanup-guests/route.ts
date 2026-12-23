import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { deleteInactiveGuestAccounts } from '@/lib/guestAccountCleanup';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET must be configured before guest cleanup can run.' }, { status: 503 });
  }

  const authorization = request.headers.get('authorization') || '';
  const expected = Buffer.from(`Bearer ${cronSecret}`);
  const received = Buffer.from(authorization);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 401 });
  }

  try {
    const deletedUsers = await deleteInactiveGuestAccounts();
    return NextResponse.json({ success: true, deletedUsers });
  } catch (error) {
    console.error('Inactive guest cleanup failed:', error);
    return NextResponse.json({ error: 'Unable to clean up inactive guests.' }, { status: 500 });
  }
}
