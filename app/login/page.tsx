import { redirect } from 'next/navigation';
import { getSessionUserFromCookies } from '@/lib/auth';
import { LoginClient } from './login-client';

type LoginPageProps = {
  searchParams?: Promise<{ next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getSessionUserFromCookies();
  const resolvedSearchParams = (await (searchParams ?? Promise.resolve({}))) as { next?: string };
  const nextPath = resolvedSearchParams.next?.startsWith('/') ? resolvedSearchParams.next : '/dashboard';

  if (user) {
    redirect(nextPath as never);
  }

  return <LoginClient nextPath={nextPath} />;
}
