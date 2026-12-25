import mongoose from 'mongoose';
import { GUEST_TTL_FALLBACK_SECONDS } from '@/lib/guestAccountPolicy';

const ChatroomUserSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true, minlength: 3, maxlength: 24 },
  usernameLower: { type: String, trim: true, lowercase: true, select: false },
  passwordHash: { type: String, required: true, select: false },
  isGuest: { type: Boolean, default: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  profileImage: { type: String, trim: true, maxlength: 500, default: '' },
  gender: { type: String, enum: ['male', 'female', 'trans', 'other', ''], default: '' },
  status: { type: String, enum: ['free', 'offline', 'dnd'], default: 'free' },
  dateOfBirth: { type: Date, default: null },
  badges: { type: [String], enum: ['commander', 'queen', 'verified', 'vip', 'top_contributor', 'mentor', 'early_member', 'assistant', 'moderator'], default: [] },
  autoReplyEnabled: { type: Boolean, default: false },
  lastIp: { type: String, default: '', select: false },
  adminIpOverride: { type: String, default: '', trim: true, maxlength: 64 },
  adminIpOverrideEnabled: { type: Boolean, default: false },
  adminIpLocation: {
    city: { type: String, default: '' },
    region: { type: String, default: '' },
    country: { type: String, default: '' },
    latitude: { type: String, default: '' },
    longitude: { type: String, default: '' },
    organization: { type: String, default: '' }
  },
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
ChatroomUserSchema.index({ lastActive: -1 });
ChatroomUserSchema.index({ isGuest: 1, lastActive: 1 });
ChatroomUserSchema.index(
  { lastActive: 1 },
  { expireAfterSeconds: GUEST_TTL_FALLBACK_SECONDS, partialFilterExpression: { isGuest: true } }
);
ChatroomUserSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: GUEST_TTL_FALLBACK_SECONDS, partialFilterExpression: { isGuest: true, lastActive: null } }
);
ChatroomUserSchema.index({ createdAt: -1 });

const cachedUserModel = mongoose.models.ChatroomUser;
if (cachedUserModel) {
  if (!cachedUserModel.schema.path('adminIpOverride')) {
    cachedUserModel.schema.add({
      adminIpOverride: { type: String, default: '', trim: true, maxlength: 64 },
    });
  }
  if (!cachedUserModel.schema.path('adminIpOverrideEnabled')) {
    cachedUserModel.schema.add({
      adminIpOverrideEnabled: { type: Boolean, default: false },
    });
  }
  if (!cachedUserModel.schema.path('adminIpLocation')) {
    cachedUserModel.schema.add({
      adminIpLocation: {
        city: { type: String, default: '' },
        region: { type: String, default: '' },
        country: { type: String, default: '' },
        latitude: { type: String, default: '' },
        longitude: { type: String, default: '' },
        organization: { type: String, default: '' },
      },
    });
  }
}

export default cachedUserModel || mongoose.model('ChatroomUser', ChatroomUserSchema, 'chatroom_users');
