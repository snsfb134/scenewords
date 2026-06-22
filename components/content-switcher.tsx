"use client";

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ACTIVE_CONTENT_COOKIE } from '@/lib/content-selection';

type ContentSwitcherProps = {
  activeLabel: string;
  activeSlug: string;
  items: Array<{
    id: string;
    title: string;
    slug: string;
  }>;
};

export function ContentSwitcher({ activeLabel, activeSlug, items }: ContentSwitcherProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isOpen, setIsOpen] = useState(false);

  const onSelect = (slug: string) => {
    document.cookie = `${ACTIVE_CONTENT_COOKIE}=${slug}; path=/; max-age=${60 * 60 * 24 * 365}`;
    const params = new URLSearchParams(searchParams.toString());
    params.set('content', slug);
    setIsOpen(false);
    router.replace(`?${params.toString()}`);
  };

    return (
    <details className="relative" open={isOpen} onToggle={(event) => setIsOpen((event.currentTarget as HTMLDetailsElement).open)}>
      <summary className="btn cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        {activeLabel} <ChevronDown className="h-4 w-4" />
      </summary>
      <div className="absolute right-0 top-[calc(100%+10px)] z-20 w-64 overflow-hidden rounded-[20px] border border-[hsl(var(--line))] bg-white shadow-[var(--shadow)]">
        <div className="border-b border-[hsl(var(--line))] px-4 py-3">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-muted">콘텐츠 선택</p>
        </div>
        <div className="grid gap-1 p-2">
          {items.map((item) => {
            const active = item.slug === activeSlug;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.slug)}
                className={`flex items-center justify-between rounded-[14px] px-3 py-3 text-left text-sm font-semibold transition ${
                  active ? 'bg-[hsl(var(--yellow-faint))] text-text' : 'hover:bg-[hsl(var(--panel-soft))]'
                }`}
              >
                <span>{item.title}</span>
                <span className="text-xs text-muted">{active ? '현재' : '이동'}</span>
              </button>
            );
          })}
        </div>
      </div>
    </details>
  );
}
