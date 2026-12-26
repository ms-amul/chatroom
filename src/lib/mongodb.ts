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
  if (cache.connection && mongoose.connection.readyState === 1) {
    return cache.connection;
  }
  if (mongoose.connection.readyState !== 1 && mongoose.connection.readyState !== 2) {
    cache.connection = null;
  }
  if (!cache.promise) {
    cache.promise = mongoose.connect(mongoUri, {
      bufferCommands: false,
      maxPoolSize: 10,
      minPoolSize: 1,
      maxIdleTimeMS: 30_000,
      serverSelectionTimeoutMS: 5_000,
      socketTimeoutMS: 45_000,
    });
  }
  try {
    cache.connection = await cache.promise;
  } catch (error) {
    cache.promise = null;
    cache.connection = null;
    throw error;
  }
  return cache.connection;
}
