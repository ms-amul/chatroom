import jwt from 'jsonwebtoken';
import type { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import User from '@/models/User';

const jwtSecret = process.env.JWT_SECRET ?? '';

export function createToken(userId: string) {
  if (!jwtSecret) throw new Error('JWT_SECRET must be configured in chatroom/.env.local');
  return jwt.sign({ userId }, jwtSecret, { expiresIn: '30d' });
}

export function verifyToken(token: string): { userId: string } | null {
  if (!jwtSecret) return null;
  try {
    const payload = jwt.verify(token, jwtSecret);
    if (typeof payload === 'string' || typeof payload.userId !== 'string') return null;
    return { userId: payload.userId };
  } catch {
    return null;
  }
}

export async function getRequestUser(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null;
  const payload = token ? verifyToken(token) : null;
  if (!payload) return null;
  await connectDB();
  return User.findById(payload.userId).select('_id username role starredUserIds');
}
