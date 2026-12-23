import mongoose from 'mongoose';
import { deleteStoredMediaAssets } from '@/lib/mediaStorage';
import { ChatPresenceModel, invalidatePresenceCache, invalidateRosterCache } from '@/lib/presenceCache';
import ChatMessage from '@/models/ChatMessage';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';

export async function deleteUsersAndChats(userIds: string[]) {
  if (userIds.some(id => !mongoose.isValidObjectId(id))) {
    throw new Error('Cannot delete user data: one or more user IDs are invalid.');
  }
  const objectIds = userIds.map(id => new mongoose.Types.ObjectId(id));
  if (!objectIds.length) return 0;

  await deleteStoredMediaAssets({
    $or: [{ ownerId: { $in: objectIds } }, { recipientId: { $in: objectIds } }],
  });

  await Promise.all([
    ChatMessage.deleteMany({ $or: [{ senderId: { $in: objectIds } }, { recipientId: { $in: objectIds } }] }),
    ChatRoomMessage.deleteMany({ senderId: { $in: objectIds } }),
    ChatRoom.updateMany(
      {
        $or: [
          { members: { $in: objectIds } },
          { invitedMembers: { $in: objectIds } },
          { 'passwordPasses.userId': { $in: objectIds } },
        ],
      },
      {
        $pull: {
          members: { $in: objectIds },
          invitedMembers: { $in: objectIds },
          passwordPasses: { userId: { $in: objectIds } },
        },
      }
    ),
    ChatPresenceModel.deleteMany({ userId: { $in: objectIds } }),
    LiveBot.deleteMany({ userId: { $in: objectIds } }),
  ]);

  const result = await User.deleteMany({ _id: { $in: objectIds } });
  invalidatePresenceCache();
  invalidateRosterCache();
  return result.deletedCount || 0;
}
