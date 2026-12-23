import jwt from 'jsonwebtoken';
import type { NextRequest } from 'next/server';
import { hasAdminAccess } from '@/lib/badges';
import { connectDB } from '@/lib/mongodb';
import { isGuestInactive } from '@/lib/guestAccountPolicy';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';

const jwtSecret = process.env.JWT_SECRET ?? '';

export function createToken(userId: string) {
  if (!jwtSecret) throw new Error('JWT_SECRET must be configured in the project environment.');
  return jwt.sign({ userId }, jwtSecret, { expiresIn: '30d' });
}

export function createManagedBotToken(userId: string, adminId: string) {
  if (!jwtSecret) throw new Error('JWT_SECRET must be configured in the project environment.');
  return jwt.sign({ userId, managedByAdminId: adminId }, jwtSecret, { expiresIn: '12h' });
}

export function verifyToken(token: string): { userId: string; managedByAdminId?: string } | null {
  if (!jwtSecret) return null;
  try {
    const payload = jwt.verify(token, jwtSecret);
    if (typeof payload === 'string' || typeof payload.userId !== 'string') return null;
    if (payload.managedByAdminId !== undefined && typeof payload.managedByAdminId !== 'string') return null;
    return {
      userId: payload.userId,
      ...(typeof payload.managedByAdminId === 'string' ? { managedByAdminId: payload.managedByAdminId } : {}),
    };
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
  if (payload.managedByAdminId) {
    const [admin, managedBot] = await Promise.all([
      User.findById(payload.managedByAdminId).select('role badges'),
      LiveBot.exists({ userId: payload.userId }),
    ]);
    if (!hasAdminAccess(admin) || !managedBot) return null;
  }
  const user = await User.findById(payload.userId).select('_id username role badges isGuest lastActive createdAt');
  if (!user) return null;
  if (user.isGuest && isGuestInactive(user.lastActive, user.createdAt)) {
    const { deleteUsersAndChats } = await import('@/lib/deleteUserData');
    await deleteUsersAndChats([user._id.toString()]);
    return null;
  }
  return user;
}
