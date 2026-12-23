import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import { getInactiveGuestFilter } from '@/lib/guestAccountPolicy';
import { deleteInactiveGuestAccounts } from '@/lib/guestAccountCleanup';
import User from '@/models/User';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();

    const inactiveGuestFilter = getInactiveGuestFilter();
    const [guests, totalInactive] = await Promise.all([
      User.find(inactiveGuestFilter)
        .select('_id username createdAt lastActive profileImage gender')
        .sort({ lastActive: 1, createdAt: 1 })
        .limit(250)
        .lean(),
      User.countDocuments(inactiveGuestFilter),
    ]);

    return NextResponse.json({
      success: true,
      totalInactive,
      guests: guests.map(guest => ({
        id: guest._id.toString(),
        username: guest.username,
        createdAt: guest.createdAt,
        lastActive: guest.lastActive,
        profileImage: guest.profileImage || '',
        gender: guest.gender || '',
      })),
    });
  } catch (error) {
    console.error('Chatroom admin inactive guests error:', error);
    return NextResponse.json({ error: 'Unable to load inactive guests.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const deletedUsers = await deleteInactiveGuestAccounts();
    const remainingInactive = await User.countDocuments(getInactiveGuestFilter());
    return NextResponse.json({ success: true, deletedUsers, remainingInactive });
  } catch (error) {
    console.error('Chatroom admin inactive guest cleanup error:', error);
    return NextResponse.json({ error: 'Unable to clear inactive guests.' }, { status: 500 });
  }
}
