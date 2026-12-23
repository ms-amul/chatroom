import mongoose from 'mongoose';

const LiveBotSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true, unique: true, index: true },
    ownerAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
    availability: { type: String, enum: ['always', 'duration', 'daily'], required: true, default: 'always' },
    durationHours: { type: Number, enum: [6, 12], default: 6 },
    onlineUntil: { type: Date, default: null },
    dailyStart: { type: String, default: '09:00' },
    dailyEnd: { type: String, default: '21:00' },
    timezone: { type: String, default: 'UTC' },
    autoReplyEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.LiveBot || mongoose.model('LiveBot', LiveBotSchema, 'live_bots');
