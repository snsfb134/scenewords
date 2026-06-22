import { cookies } from 'next/headers';
import { AUTH_COOKIE, findUserById, findUserByCredentials, getAuthUsers, toPublicUser, type AuthUser, type PublicAuthUser } from './auth-data';

export { AUTH_COOKIE, findUserByCredentials, findUserById, getAuthUsers, toPublicUser, type AuthUser, type PublicAuthUser } from './auth-data';

export async function getSessionUserFromCookies(): Promise<PublicAuthUser | null> {
  const cookieStore = await cookies();
  const userId = cookieStore.get(AUTH_COOKIE)?.value;
  if (!userId) return null;
  const user = await findUserById(userId);
  if (!user) return null;
  const { password: _password, ...publicUser } = user;
  return publicUser;
}
