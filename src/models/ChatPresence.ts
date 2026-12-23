import mongoose from 'mongoose';

const ChatPresenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  socketId: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  activeRoomId: { type: String, default: '' },
  activeConversationId: { type: String, default: '' },
  inLiveGame: { type: Boolean, default: false },
  updatedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, expires: 0 },
});

ChatPresenceSchema.index({ userId: 1, activeConversationId: 1, expiresAt: 1 });

export default mongoose.models.ChatroomPresence || mongoose.model('ChatroomPresence', ChatPresenceSchema, 'chatroom_presence');
