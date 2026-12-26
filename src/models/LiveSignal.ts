import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ILiveRoomPeer extends Document {
  roomId: string;
  socketId: string;
  userId: string;
  username: string;
  audio: boolean;
  video: boolean;
  screen: boolean;
  isCreator?: boolean;
  joinedAt?: Date;
  updatedAt: Date;
  expiresAt: Date;
}

const LiveRoomPeerSchema = new Schema<ILiveRoomPeer>(
  {
    roomId: { type: String, required: true, index: true },
    socketId: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    username: { type: String, required: true },
    audio: { type: Boolean, default: true },
    video: { type: Boolean, default: false },
    screen: { type: Boolean, default: false },
    isCreator: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false }
);

LiveRoomPeerSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
LiveRoomPeerSchema.index({ roomId: 1, userId: 1 }, { unique: true });
LiveRoomPeerSchema.index({ roomId: 1, expiresAt: 1 });

export const LiveRoomPeer: Model<ILiveRoomPeer> =
  mongoose.models.LiveRoomPeer || mongoose.model<ILiveRoomPeer>('LiveRoomPeer', LiveRoomPeerSchema);

export interface ILiveSignalEvent extends Document {
  roomId: string;
  fromSocketId: string;
  fromUserId: string;
  fromUsername: string;
  targetSocketId: string | null;
  type: 'rtc:signal' | 'watch:sync' | 'dm:youtube:sync' | 'live:bubble' | 'wb:event' | 'wb:toggle' | 'game:state' | 'game:action';
  payload: unknown;
  createdAt: Date;
  expiresAt: Date;
}

const LiveSignalEventSchema = new Schema<ILiveSignalEvent>(
  {
    roomId: { type: String, required: true },
    fromSocketId: { type: String, required: true },
    fromUserId: { type: String, required: true },
    fromUsername: { type: String, required: true },
    targetSocketId: { type: String, default: null },
    type: {
      type: String,
      enum: ['rtc:signal', 'watch:sync', 'dm:youtube:sync', 'live:bubble', 'wb:event', 'wb:toggle', 'game:state', 'game:action'],
      required: true,
    },
    payload: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false, minimize: false }
);

LiveSignalEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
LiveSignalEventSchema.index({ roomId: 1, createdAt: 1 });

export const LiveSignalEvent: Model<ILiveSignalEvent> =
  mongoose.models.LiveSignalEvent ||
  mongoose.model<ILiveSignalEvent>('LiveSignalEvent', LiveSignalEventSchema);
