import mongoose from 'mongoose';
const ChatRoomSchema = new mongoose.Schema({ name: { type: String, required: true, trim: true, maxlength: 48 }, description: { type: String, trim: true, maxlength: 180, default: '' }, visibility: { type: String, enum: ['public', 'private'], default: 'public', index: true }, members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser' }], createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true }, isDefault: { type: Boolean, default: false } }, { timestamps: true });
ChatRoomSchema.index({ name: 1, visibility: 1 });
ChatRoomSchema.index({ isDefault: 1 }, { unique: true, partialFilterExpression: { isDefault: true } });
export default mongoose.models.ChatroomRoom || mongoose.model('ChatroomRoom', ChatRoomSchema, 'chatroom_rooms');
