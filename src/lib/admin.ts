import { NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';

export const ADMIN_USER_FILTER = { $or: [{ role: 'admin' }, { badges: 'queen' }] };

export async function getAdmin(request: NextRequest) {
  const user = await getRequestUser(request);
  return hasAdminAccess(user) ? user : null;
}
