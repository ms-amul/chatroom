import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { getAdminGamesSnapshot } from '@/lib/adminGames';
import { connectDB } from '@/lib/mongodb';
import ChatMessage from '@/models/ChatMessage';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await connectDB();

    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);
    const chartStart = new Date(dayStart);
    chartStart.setUTCDate(chartStart.getUTCDate() - 6);
    const staleRoomCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const dailyGroup = [
      { $match: { sentAt: { $gte: chartStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$sentAt' } }, count: { $sum: 1 } } }
    ];
    const [
      users,
      activeUsers,
      directMessagesToday,
      roomMessagesToday,
      wallMessages,
      directMessages,
      totalRooms,
      staleChatRooms,
      newUsersToday,
      newUsersByDay,
      directMessagesByDay,
      roomMessagesByDay,
      locations,
      gamesSnapshot,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastActive: { $gte: new Date(now.getTime() - 5 * 60 * 1000) } }),
      ChatMessage.countDocuments({ sentAt: { $gte: dayStart } }),
      ChatRoomMessage.countDocuments({ sentAt: { $gte: dayStart } }),
      ChatRoomMessage.countDocuments(),
      ChatMessage.countDocuments(),
      ChatRoom.countDocuments({ deletedAt: null }),
      ChatRoom.countDocuments({ deletedAt: null, isDefault: false, updatedAt: { $lt: staleRoomCutoff } }),
      User.countDocuments({ createdAt: { $gte: dayStart } }),
      User.aggregate([{ $match: { createdAt: { $gte: chartStart } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }]),
      ChatMessage.aggregate(dailyGroup),
      ChatRoomMessage.aggregate(dailyGroup),
      User.aggregate([{ $match: { 'lastIpLocation.country': { $type: 'string', $ne: '' } } }, { $group: { _id: '$lastIpLocation.country', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }, { $limit: 8 }]),
      getAdminGamesSnapshot(),
    ]);

    const counts = (rows: Array<{ _id: string; count: number }>) => new Map(rows.map(row => [row._id, row.count]));
    const signups = counts(newUsersByDay);
    const direct = counts(directMessagesByDay);
    const rooms = counts(roomMessagesByDay);
    const activity = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(chartStart);
      date.setUTCDate(date.getUTCDate() + index);
      const key = date.toISOString().slice(0, 10);
      return { date: key, newUsers: signups.get(key) || 0, messages: (direct.get(key) || 0) + (rooms.get(key) || 0) };
    });

    const messagesToday = directMessagesToday + roomMessagesToday;
    return NextResponse.json({
      success: true,
      stats: {
        users,
        activeUsers,
        messagesToday,
        directMessagesToday,
        roomMessagesToday,
        newUsersToday,
        wallMessages,
        directMessages,
        totalRooms,
        staleChatRooms,
        gamesSummary: gamesSnapshot.summary,
      },
      activity,
      locations: locations.map(item => ({ country: item._id, users: item.count })),
    });
  } catch (error) {
    console.error('Chatroom admin overview error:', error);
    return NextResponse.json({ error: 'Unable to load overview.' }, { status: 500 });
  }
}
