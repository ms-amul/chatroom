import mongoose from 'mongoose';

const MediaAssetSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true, index: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomRoom', default: null, index: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', default: null, index: true },
  kind: { type: String, enum: ['image', 'audio'], required: true },
  mimeType: { type: String, required: true },
  name: { type: String, default: 'Media', maxlength: 80 },
  size: { type: Number, required: true },
  viewOnce: { type: Boolean, default: false },
  storage: { type: String, enum: ['uploadthing', 'r2', 'mongo'], default: 'mongo' },
  r2Key: { type: String, default: null },
  remoteKey: { type: String, default: null },
  remoteAppId: { type: String, default: null },
  remoteUrl: { type: String, default: null },
  data: { type: Buffer, required: false },
  createdAt: { type: Date, default: Date.now, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

MediaAssetSchema.index({ expiresAt: 1, createdAt: 1 });

export default mongoose.models.ChatroomMediaAsset ||
  mongoose.model('ChatroomMediaAsset', MediaAssetSchema, 'chatroom_media_assets');
