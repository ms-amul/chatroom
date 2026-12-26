import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import ChatMessage from '@/models/ChatMessage';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const currentUserId = new mongoose.Types.ObjectId(currentUser._id.toString());
    const conversations = await ChatMessage.aggregate([
      { $match: { expiresAt: { $gt: new Date() }, $or: [{ senderId: currentUserId }, { recipientId: currentUserId }] } },
      {
        $set: {
          peerId: { $cond: [{ $eq: ['$senderId', currentUserId] }, '$recipientId', '$senderId'] },
          unread: { $cond: [{ $and: [{ $eq: ['$recipientId', currentUserId] }, { $eq: ['$readAt', null] }] }, 1, 0] }
        }
      },
      { $sort: { sentAt: -1 } },
      { $group: { _id: '$peerId', latest: { $first: '$$ROOT' }, unreadCount: { $sum: '$unread' } } },
      { $lookup: { from: 'chatroom_users', localField: '_id', foreignField: '_id', as: 'peer' } },
      { $unwind: { path: '$peer', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          userId: { $toString: '$_id' },
          username: { $ifNull: ['$peer.username', '$latest.senderUsername'] },
          unreadCount: 1,
          lastMessage: {
            id: { $toString: '$latest._id' },
            senderId: { $toString: '$latest.senderId' },
            recipientId: { $toString: '$latest.recipientId' },
            senderUsername: '$latest.senderUsername',
            text: {
              $cond: [
                { $ne: [{ $ifNull: ['$latest.text', ''] }, ''] },
                '$latest.text',
                {
                  $cond: [
                    { $eq: ['$latest.media.kind', 'audio'] },
                    'Voice message',
                    {
                      $cond: [
                        { $eq: ['$latest.media.kind', 'image'] },
                        'Shared an image',
                        { $ifNull: ['$latest.effect', ''] }
                      ]
                    }
                  ]
                }
              ]
            },
            sentAt: '$latest.sentAt'
          }
        }
      },
      { $sort: { 'lastMessage.sentAt': -1 } }
    ]);

    return NextResponse.json({
      success: true,
      conversations,
      unreadTotal: conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Chatroom conversations error:', error);
    return NextResponse.json({ error: 'Unable to load conversations.' }, { status: 500 });
  }
}
