import mongoose from 'mongoose';

const ChatroomUserSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true, minlength: 3, maxlength: 24 },
  usernameLower: { type: String, trim: true, lowercase: true, select: false },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  profileImage: { type: String, trim: true, maxlength: 500, default: '' },
  dateOfBirth: { type: Date, default: null },
  birthdayVisible: { type: Boolean, default: false },
  badges: { type: [String], enum: ['commander', 'king', 'queen', 'verified', 'vip', 'top_contributor', 'mentor', 'early_member', 'supporter'], default: [] },
  lastIp: { type: String, default: '', select: false },
  lastIpLocation: {
    city: { type: String, default: '' },
    region: { type: String, default: '' },
    country: { type: String, default: '' },
    latitude: { type: String, default: '' },
    longitude: { type: String, default: '' }
  },
  lastActive: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});

ChatroomUserSchema.index({ username: 1 }, { unique: true });
ChatroomUserSchema.index({ usernameLower: 1 }, { unique: true, sparse: true });

export default mongoose.models.ChatroomUser || mongoose.model('ChatroomUser', ChatroomUserSchema, 'chatroom_users');
