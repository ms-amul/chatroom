const http = require('node:http');
const next = require('next');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
require('@next/env').loadEnvConfig(process.cwd());

const development = process.argv.includes('--development');
const port = Number(process.env.PORT) || 3001;
const mongoUri = process.env.MONGODB_URI;
const jwtSecret = process.env.JWT_SECRET;

if (!mongoUri || !jwtSecret) throw new Error('MONGODB_URI and JWT_SECRET are required.');

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, lowercase: true, minlength: 3, maxlength: 24 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  starredUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser' }],
  lastActive: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.models.ChatroomUser || mongoose.model('ChatroomUser', UserSchema, 'chatroom_users');

const ChatMessageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  senderUsername: { type: String, required: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatroomUser', required: true },
  text: { type: String, required: true, maxlength: 2000 },
  sentAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
  expiresAt: { type: Date, expires: 0, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
});
ChatMessageSchema.index({ senderId: 1, recipientId: 1, sentAt: -1 });
ChatMessageSchema.index({ recipientId: 1, senderId: 1, readAt: 1, sentAt: -1 });
const ChatMessage = mongoose.models.ChatroomMessage || mongoose.model('ChatroomMessage', ChatMessageSchema);

const onlineUsers = new Map();
const nextApp = next({ dev: development, hostname: '0.0.0.0', port });
const handle = nextApp.getRequestHandler();

function broadcastPresence(io) {
  io.emit('presence:list', [...onlineUsers.values()].map(({ id, username }) => ({ id, username })));
}

nextApp.prepare().then(async () => {
  await mongoose.connect(mongoUri, { bufferCommands: false });
  await User.init();
  await ChatMessage.init();

  const server = http.createServer((request, response) => handle(request, response));
  const io = new Server(server, {
    pingInterval: 25000,
    pingTimeout: 20000,
    maxHttpBufferSize: 16384
  });

  io.use(async (socket, nextSocket) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = jwt.verify(token, jwtSecret);
      if (!payload || typeof payload === 'string' || typeof payload.userId !== 'string') {
        return nextSocket(new Error('Unauthorized'));
      }

      const user = await User.findByIdAndUpdate(payload.userId, { lastActive: new Date() }).select('_id username');
      if (!user) return nextSocket(new Error('Unauthorized'));
      socket.data.user = { id: user._id.toString(), username: user.username };
      nextSocket();
    } catch {
      nextSocket(new Error('Unauthorized'));
    }
  });

  io.on('connection', socket => {
    const user = socket.data.user;
    const activeUser = onlineUsers.get(user.id) || { ...user, socketIds: new Set() };
    activeUser.socketIds.add(socket.id);
    onlineUsers.set(user.id, activeUser);
    socket.join(`user:${user.id}`);
    broadcastPresence(io);

    socket.on('chat:send', async (payload, acknowledge) => {
      const recipientId = typeof payload?.recipientId === 'string' ? payload.recipientId : '';
      const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
      const recipient = onlineUsers.get(recipientId);

      if (!recipient || recipientId === user.id) {
        acknowledge?.({ success: false, error: recipientId === user.id ? 'You cannot message yourself.' : 'This user is offline.' });
        return;
      }
      if (!text || text.length > 2000) {
        acknowledge?.({ success: false, error: 'Messages must be between 1 and 2000 characters.' });
        return;
      }

      try {
        const stored = await ChatMessage.create({ senderId: user.id, senderUsername: user.username, recipientId, text });
        const message = {
          id: stored._id.toString(),
          senderId: user.id,
          recipientId,
          senderUsername: user.username,
          text,
          sentAt: stored.sentAt.toISOString()
        };
        const unreadCount = await ChatMessage.countDocuments({
          senderId: user.id,
          recipientId,
          readAt: null,
          expiresAt: { $gt: new Date() }
        });
        io.to(`user:${recipientId}`).emit('chat:message', message);
        io.to(`user:${user.id}`).emit('chat:message', message);
        io.to(`user:${recipientId}`).emit('chat:unread', { userId: user.id, unreadCount });
        acknowledge?.({ success: true });
      } catch (error) {
        console.error('Unable to persist Chatroom message:', error);
        acknowledge?.({ success: false, error: 'Message could not be saved.' });
      }
    });

    socket.on('chat:read', async (payload, acknowledge) => {
      const senderId = typeof payload?.userId === 'string' ? payload.userId : '';
      if (!mongoose.isValidObjectId(senderId) || senderId === user.id) {
        acknowledge?.({ success: false });
        return;
      }
      try {
        await ChatMessage.updateMany({
          senderId,
          recipientId: user.id,
          readAt: null,
          expiresAt: { $gt: new Date() }
        }, { $set: { readAt: new Date() } });
        io.to(`user:${senderId}`).emit('chat:read-receipt', { userId: user.id });
        acknowledge?.({ success: true });
      } catch {
        acknowledge?.({ success: false });
      }
    });

    socket.on('disconnect', () => {
      const activeUser = onlineUsers.get(user.id);
      if (!activeUser) return;
      activeUser.socketIds.delete(socket.id);
      if (!activeUser.socketIds.size) onlineUsers.delete(user.id);
      broadcastPresence(io);
    });
  });

  server.listen(port, '0.0.0.0', () => console.log(`Chatroom ready on http://localhost:${port}`));
}).catch(error => {
  console.error('Unable to start Chatroom:', error);
  process.exit(1);
});
