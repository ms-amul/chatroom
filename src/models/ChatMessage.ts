import mongoose from 'mongoose';

const MediaMetaSchema = new mongoose.Schema(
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

const ChatMessageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  senderUsername: { type: String, required: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  text: { type: String, default: '', maxlength: 2000 },
  effect: { type: String, default: '', maxlength: 16 },
  media: { type: MediaMetaSchema, default: null },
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
  readAt: { type: Date, default: null },
  expiresAt: {
    type: Date,
    expires: 0,
    default: () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
  },
});

ChatMessageSchema.index({ senderId: 1, recipientId: 1, sentAt: -1 });
ChatMessageSchema.index({ recipientId: 1, senderId: 1, readAt: 1, sentAt: -1 });
// Cross-instance realtime polling queries each user's sent and received rows independently.
ChatMessageSchema.index({ senderId: 1, sentAt: 1 });
ChatMessageSchema.index({ recipientId: 1, sentAt: 1 });
ChatMessageSchema.index({ senderId: 1, _id: 1 });
ChatMessageSchema.index({ recipientId: 1, _id: 1 });
ChatMessageSchema.index({ 'media.id': 1 }, { sparse: true });
ChatMessageSchema.index({ sentAt: 1 }, { expireAfterSeconds: 3 * 24 * 60 * 60 });

export default mongoose.models.ChatroomMessage || mongoose.model('ChatroomMessage', ChatMessageSchema);
