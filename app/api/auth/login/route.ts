import { NextResponse } from 'next/server';
import { AUTH_COOKIE, findUserByCredentials, toPublicUser } from '@/lib/auth';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = body?.email ?? '';
  const password = body?.password ?? '';
  const user = await findUserByCredentials(email, password);

  if (!user) {
    return NextResponse.json({ ok: false, message: '아이디 또는 비밀번호가 올바르지 않습니다.' }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true, user: toPublicUser(user) });
  response.cookies.set(AUTH_COOKIE, user.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  return response;
}
