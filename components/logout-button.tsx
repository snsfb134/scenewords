"use client";

import { useRouter } from 'next/navigation';

export function LogoutButton({ className = '' }: { className?: string }) {
  const router = useRouter();

  const onLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  };

  return (
    <button className={className || 'scene-secondary-button'} type="button" onClick={onLogout}>
      로그아웃
    </button>
  );
}
