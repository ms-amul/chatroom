import mongoose from 'mongoose';
const ChatRoomMessageSchema = new mongoose.Schema({ roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomRoom', required: true, index: true }, senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true }, senderUsername: { type: String, required: true }, text: { type: String, required: true, maxlength: 2000 }, sentAt: { type: Date, default: Date.now }, expiresAt: { type: Date, expires: 0, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } });
ChatRoomMessageSchema.index({ roomId: 1, sentAt: -1 });
export default mongoose.models.ChatroomRoomMessage || mongoose.model('ChatroomRoomMessage', ChatRoomMessageSchema, 'chatroom_room_messages');
