import mongoose from 'mongoose';

const AdminBroadcastSchema = new mongoose.Schema({
  title: { type: String, trim: true, maxlength: 80, default: 'Goszip Announcement' },
  body: { type: String, required: true, trim: true, maxlength: 240 },
  sentById: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  sentByUsername: { type: String, required: true },
  sentAt: { type: Date, default: Date.now },
  expiresAt: {
    type: Date,
    expires: 0,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
  },
});

AdminBroadcastSchema.index({ expiresAt: 1, _id: 1 });

export default mongoose.models.ChatroomAdminBroadcast ||
  mongoose.model('ChatroomAdminBroadcast', AdminBroadcastSchema, 'chatroom_admin_broadcasts');
