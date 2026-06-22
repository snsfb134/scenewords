import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, findUserById } from '@/lib/auth-data';

const protectedPrefixes = [
  '/dashboard',
  '/sets',
  '/review',
  '/stats',
  '/wordbook',
  '/settings',
  '/word/',
  '/content/',
  '/result',
  '/admin',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionId = request.cookies.get(AUTH_COOKIE)?.value;
  const isAuthed = Boolean(sessionId && (await findUserById(sessionId)));
  const isProtected = protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix));

  if (pathname === '/login' && isAuthed) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  if (isProtected && !isAuthed) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard',
    '/dashboard/:path*',
    '/sets',
    '/sets/:path*',
    '/review',
    '/review/:path*',
    '/stats',
    '/stats/:path*',
    '/wordbook',
    '/wordbook/:path*',
    '/settings',
    '/settings/:path*',
    '/word',
    '/word/:path*',
    '/content',
    '/content/:path*',
    '/result',
    '/admin',
    '/admin/:path*',
    '/login',
  ],
};
