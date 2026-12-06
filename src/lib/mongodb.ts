import mongoose from 'mongoose';

const mongoUri = process.env.MONGODB_URI ?? '';

interface MongooseCache {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var chatroomMongoose: MongooseCache | undefined;
}

const cache = global.chatroomMongoose ?? { connection: null, promise: null };
if (!global.chatroomMongoose) global.chatroomMongoose = cache;

export async function connectDB() {
  if (!mongoUri) throw new Error('MONGODB_URI must be configured in the project environment.');
  if (cache.connection) return cache.connection;
  if (!cache.promise) {
    cache.promise = mongoose.connect(mongoUri, { bufferCommands: false });
  }
  try {
    cache.connection = await cache.promise;
  } catch (error) {
    cache.promise = null;
    throw error;
  }
  return cache.connection;
}
