import mongoose from 'mongoose';
import ChatMessage from '@/models/ChatMessage';
import User from '@/models/User';

export async function deleteUsersAndChats(userIds: string[]) {
  const objectIds = userIds.map(id => new mongoose.Types.ObjectId(id));
  if (!objectIds.length) return 0;

  await Promise.all([
    ChatMessage.deleteMany({ $or: [{ senderId: { $in: objectIds } }, { recipientId: { $in: objectIds } }] }),
    User.updateMany(
      { starredUserIds: { $in: objectIds } },
      { $pull: { starredUserIds: { $in: objectIds } } }
    )
  ]);

  const result = await User.deleteMany({ _id: { $in: objectIds } });
  return result.deletedCount || 0;
}
