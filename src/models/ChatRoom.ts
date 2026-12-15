import mongoose from 'mongoose';
const ChatRoomSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 48 },
  description: { type: String, trim: true, maxlength: 180, default: '' },
  visibility: { type: String, enum: ['public', 'private'], default: 'public', index: true },
  icon: { type: String, enum: ['hash', 'code', 'game', 'music', 'coffee', 'book', 'sparkles', 'heart'], default: 'hash' },
  bannerText: { type: String, trim: true, maxlength: 180, default: '' },
  bannerImageUrl: { type: String, trim: true, maxlength: 500, default: '' },
  passwordHash: { type: String, default: '', select: false },
  passwordUpdatedAt: { type: Date, default: null },
  passwordPasses: [
    {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
      grantedAt: { type: Date, required: true, default: Date.now },
      _id: false,
    },
  ],
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser' }],
  invitedMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser' }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  isDefault: { type: Boolean, default: false },
  isStaff: { type: Boolean, default: false },
  isAdult: { type: Boolean, default: false },
  profanityFilterEnabled: { type: Boolean, default: false },
  roomType: { type: String, enum: ['chat', 'scribble', 'video', 'voice', 'watch'], default: 'chat' },
  scribble: {
    status: { type: String, enum: ['waiting', 'playing', 'ended'], default: 'waiting' },
    round: { type: Number, default: 0 },
    maxRounds: { type: Number, default: 3 },
    roundEndsAt: { type: Date, default: null },
    currentDrawerId: { type: String, default: '' },
    currentDrawerName: { type: String, default: '' },
    currentWord: { type: String, default: '' },
    wordLength: { type: Number, default: 0 },
    wordHint: { type: String, default: '' },
    guessedUserIds: { type: [String], default: [] },
    scores: { type: mongoose.Schema.Types.Mixed, default: {} },
    strokes: { type: [mongoose.Schema.Types.Mixed], default: [] },
    guesses: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  notificationsEnabled: { type: Boolean, default: false },
  expiresAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null, index: true }
}, { timestamps: true });
ChatRoomSchema.index({ name: 1, visibility: 1 });
ChatRoomSchema.index({ deletedAt: 1, members: 1 });
ChatRoomSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
ChatRoomSchema.index({ isDefault: 1 }, { unique: true, partialFilterExpression: { isDefault: true } });
ChatRoomSchema.index({ isStaff: 1 }, { unique: true, partialFilterExpression: { isStaff: true } });
ChatRoomSchema.index({ isAdult: 1 }, { unique: true, partialFilterExpression: { isAdult: true } });
export default mongoose.models.ChatroomRoom || mongoose.model('ChatroomRoom', ChatRoomSchema, 'chatroom_rooms');
