"use client";

import { ChevronDown } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

const OPTIONS = [7, 30, 90] as const;

export function TimeRangeSwitcher({ value }: { value: number }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);

  const selectDays = (days: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('days', String(days));
    setOpen(false);
    router.replace(`?${params.toString()}`);
  };

  return (
    <details className="relative" open={open} onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}>
      <summary className="btn cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        최근 {value}일 <ChevronDown className="h-4 w-4" />
      </summary>
      <div className="absolute right-0 top-[calc(100%+10px)] z-20 w-44 overflow-hidden rounded-[20px] border border-[hsl(var(--line))] bg-white shadow-[var(--shadow)]">
        <div className="grid gap-1 p-2">
          {OPTIONS.map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => selectDays(days)}
              className={`flex items-center justify-between rounded-[14px] px-3 py-3 text-left text-sm font-semibold transition ${
                days === value ? 'bg-[hsl(var(--yellow-faint))] text-text' : 'hover:bg-[hsl(var(--panel-soft))]'
              }`}
            >
              <span>최근 {days}일</span>
              <span className="text-xs text-muted">{days === value ? '현재' : '선택'}</span>
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
