import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';
import User from '@/models/User';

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

export async function ensureStaffRoomMembership(userId: string, isAdmin: boolean) {
  await connectDB();
  const memberId = new mongoose.Types.ObjectId(userId);
  let staffRoom = await ChatRoom.findOne({ isStaff: true });
  if (!staffRoom) {
    const adminIds = await User.find({ role: 'admin' }).distinct('_id');
    const initialMembers = adminIds.length ? adminIds : isAdmin ? [memberId] : [];
    const createdBy = adminIds[0] || memberId;
    try {
      staffRoom = await ChatRoom.create({
        name: 'Staff Room',
        description: 'Private workspace for staff members.',
        visibility: 'private',
        icon: 'sparkles',
        members: initialMembers,
        invitedMembers: initialMembers,
        createdBy,
        isStaff: true
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      staffRoom = await ChatRoom.findOne({ isStaff: true });
    }
  }
  if (staffRoom && isAdmin) {
    await ChatRoom.updateOne({ _id: staffRoom._id }, { $addToSet: { members: memberId } });
  }
  return staffRoom;
}
