'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function ContentNoticeToast({
  message,
  tone = 'no',
  autoDismissMs = 2200,
}: {
  message: string;
  tone?: 'ok' | 'no';
  autoDismissMs?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('notice');
      const query = params.toString();
      router.replace((query ? `${pathname}?${query}` : pathname) as never);
    }, autoDismissMs);

    return () => window.clearTimeout(timer);
  }, [autoDismissMs, pathname, router, searchParams]);

  return <div className={`quiz-toast ${tone === 'no' ? 'no' : ''}`.trim()} style={{ margin: '0 24px 18px' }}>{message}</div>;
}
