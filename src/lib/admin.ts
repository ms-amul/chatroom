import { NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';

export async function getAdmin(request: NextRequest) {
  const user = await getRequestUser(request);
  return user?.role === 'admin' ? user : null;
}
