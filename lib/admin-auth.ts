import { getSessionUserFromCookies } from '@/lib/auth';

export async function requireAdmin() {
  const user = await getSessionUserFromCookies();
  if (!user || user.role !== 'admin') return null;
  return user;
}
