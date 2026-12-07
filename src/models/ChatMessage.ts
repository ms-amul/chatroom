import mongoose from 'mongoose';

const ChatMessageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  senderUsername: { type: String, required: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  text: { type: String, required: true, maxlength: 2000 },
  replyTo: {
    type: {
      id: { type: String, default: '' },
      senderUsername: { type: String, default: '' },
      text: { type: String, maxlength: 200, default: '' }
    },
    _id: false,
    default: null
  },
  sentAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
  expiresAt: {
    type: Date,
    expires: 0,
    default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  }
});

ChatMessageSchema.index({ senderId: 1, recipientId: 1, sentAt: -1 });
ChatMessageSchema.index({ recipientId: 1, senderId: 1, readAt: 1, sentAt: -1 });
ChatMessageSchema.index({ sentAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export default mongoose.models.ChatroomMessage || mongoose.model('ChatroomMessage', ChatMessageSchema);
