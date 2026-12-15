import mongoose from 'mongoose';

const RoomMediaMetaSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: ['image', 'audio'], required: true },
    mimeType: { type: String, required: true },
    name: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    viewOnce: { type: Boolean, default: false },
    viewOnceConsumed: { type: Boolean, default: false },
  },
  { _id: false }
);

const ChatRoomMessageSchema = new mongoose.Schema({
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomRoom', required: true, index: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  senderUsername: { type: String, required: true },
  anonymous: { type: Boolean, default: false },
  text: { type: String, default: '', maxlength: 2000 },
  media: { type: RoomMediaMetaSchema, default: null },
  game: { type: mongoose.Schema.Types.Mixed, default: null },
  replyTo: {
    type: {
      id: { type: String, default: '' },
      senderUsername: { type: String, default: '' },
      text: { type: String, maxlength: 200, default: '' },
    },
    _id: false,
    default: null,
  },
  sentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, expires: 0, default: () => new Date(Date.now() + 1 * 24 * 60 * 60 * 1000) },
});

ChatRoomMessageSchema.index({ roomId: 1, sentAt: -1 });
ChatRoomMessageSchema.index({ roomId: 1, _id: 1 });
ChatRoomMessageSchema.index({ 'media.id': 1 }, { sparse: true });
ChatRoomMessageSchema.index({ sentAt: 1 }, { expireAfterSeconds: 1 * 24 * 60 * 60 });

export default mongoose.models.ChatroomRoomMessage ||
  mongoose.model('ChatroomRoomMessage', ChatRoomMessageSchema, 'chatroom_room_messages');
