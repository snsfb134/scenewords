import authUsers from '@/data/auth-users.json';

export type AuthRole = 'admin' | 'user' | 'tester';

export const AUTH_COOKIE = 'scenewords_session';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: AuthRole;
  subtitle?: string;
  profileLevel?: string;
  profileBadge?: string;
};

export type PublicAuthUser = Omit<AuthUser, 'password'>;

function loadAuthUsers() {
  return authUsers as AuthUser[];
}

export async function getAuthUsers() {
  return loadAuthUsers();
}

export async function findUserByCredentials(email: string, password: string) {
  const users = await loadAuthUsers();
  const normalizedEmail = email.trim().toLowerCase();
  return users.find((user) => user.email.toLowerCase() === normalizedEmail && user.password === password.trim()) ?? null;
}

export async function findUserById(id: string) {
  const users = await loadAuthUsers();
  return users.find((user) => user.id === id) ?? null;
}

export function toPublicUser(user: AuthUser): PublicAuthUser {
  const { password, ...publicUser } = user;
  return publicUser;
}
