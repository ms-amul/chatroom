import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';

export async function ensureLoungeMembership(userId: string) {
  await connectDB();
  const memberId = new mongoose.Types.ObjectId(userId);
  let lounge = await ChatRoom.findOne({ isDefault: true });
  if (!lounge) {
    try {
      lounge = await ChatRoom.create({ name: 'Lounge', description: 'A room for everyone.', visibility: 'public', members: [memberId], createdBy: memberId, isDefault: true });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      lounge = await ChatRoom.findOne({ isDefault: true });
    }
  }
  if (!lounge) throw new Error('Unable to initialize the default Lounge.');
  await ChatRoom.updateOne({ _id: lounge._id }, { $addToSet: { members: memberId } });
  return lounge;
}
