'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';

type NavItem = {
  href: string;
  label: string;
  match: string[];
  icon?: string;
};

type AppShellProps = {
  children: ReactNode;
  subtitle?: string;
  profileName?: string;
  profileLevel?: string;
  profileBadge?: string;
  navVariant?: 'default' | 'sets' | 'review' | 'wordbook' | 'settings';
  showNav?: boolean;
  showProfile?: boolean;
};

const DEFAULT_NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: '홈', match: ['/dashboard'], icon: '⌂' },
  { href: '/sets', label: '학습 세트', match: ['/sets', '/content/'], icon: '▦' },
  { href: '/review', label: '복습', match: ['/review'], icon: '↻' },
  { href: '/stats', label: '통계', match: ['/stats'], icon: '◌' },
  { href: '/wordbook', label: '단어장', match: ['/wordbook'], icon: '☆' },
  { href: '/settings', label: '설정', match: ['/settings'], icon: '⚙' },
];

const NAV_SETS: Record<NonNullable<AppShellProps['navVariant']>, NavItem[]> = {
  default: DEFAULT_NAV_ITEMS,
  sets: DEFAULT_NAV_ITEMS,
  review: DEFAULT_NAV_ITEMS,
  wordbook: DEFAULT_NAV_ITEMS,
  settings: DEFAULT_NAV_ITEMS,
};

function parsePercentValue(value: string) {
  const match = value.match(/(\d+(?:\.\d+)?)%?/);
  if (!match) return 0;
  return Math.max(0, Math.min(100, Number(match[1]) || 0));
}

function readDisplayNameFromCookie(fallback: string) {
  if (typeof document === 'undefined') return fallback;

  const match = document.cookie.match(/(?:^|;\s*)scenewords_user_settings=([^;]+)/);
  if (!match) return fallback;

  try {
    const parsed = JSON.parse(decodeURIComponent(match[1])) as { displayName?: string };
    return parsed.displayName?.trim() || fallback;
  } catch {
    return fallback;
  }
}

export function AppShell({
  children,
  subtitle,
  profileName = '학습자',
  profileLevel,
  profileBadge,
  navVariant = 'default',
  showNav = true,
  showProfile = true,
}: AppShellProps) {
  const pathname = usePathname();
  const navItems = NAV_SETS[navVariant];
  const [displayName, setDisplayName] = useState(profileName);
  const resolvedSubtitle = subtitle ?? `${profileName}의 학습 공간`;
  const resolvedProfileLevel = profileLevel?.trim();
  const resolvedProfileBadge = profileBadge?.trim();
  const profilePercent = resolvedProfileBadge ? parsePercentValue(resolvedProfileBadge) : 0;

  useEffect(() => {
    setDisplayName(readDisplayNameFromCookie(profileName));
  }, [profileName]);

  return (
    <div className="scene-app-shell">
      <aside className="scene-sidebar">
        <Link href="/dashboard" className="scene-logo">
          <span className="scene-mark">S</span>
          <span>
            <strong className="block text-sm font-semibold">SceneWords</strong>
            <small>{resolvedSubtitle}</small>
          </span>
        </Link>

        {showNav ? (
          <nav className="scene-nav">
            {navItems.map((item) => {
              const active = item.match.some((prefix) => pathname.startsWith(prefix));

              return (
                <Link key={item.href} href={item.href as never} className={clsx('scene-nav-item', active && 'active')}>
                  {item.icon ? <span className="scene-ico" aria-hidden="true">{item.icon}</span> : null}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : null}

        {showProfile ? (
          <div className="scene-profile">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="scene-profile-avatar">{displayName.slice(0, 1).toUpperCase()}</div>
                <div>
                  <strong className="block text-sm font-semibold">{displayName}</strong>
                  {resolvedProfileLevel ? <small className="block text-muted">{resolvedProfileLevel}</small> : null}
                </div>
              </div>
              {resolvedProfileBadge ? <span className="scene-badge yellow">{resolvedProfileBadge}</span> : null}
            </div>

            {resolvedProfileBadge ? (
              <div className="mt-3">
                <div className="scene-bar">
                  <i style={{ width: `${profilePercent}%` }} />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </aside>

      <main className="scene-main">
        <div className="scene-main-inner">{children}</div>
      </main>
    </div>
  );
}

export function PageEyebrow({ children }: { children: ReactNode }) {
  return <span className="text-xs font-black uppercase tracking-[0.08em] text-[hsl(var(--yellow-deep))]">{children}</span>;
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="mt-2 text-[clamp(2rem,4vw,4rem)] font-semibold leading-[1.06] tracking-[-0.05em]">{children}</h1>;
}

export function PageLead({ children }: { children: ReactNode }) {
  return <p className="mt-3 max-w-3xl text-sm leading-7 text-muted sm:text-base">{children}</p>;
}

export function InlineKpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="scene-summary-tile">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function HeroActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap gap-3">{children}</div>;
}

export function ShellSection({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx('scene-panel p-5 sm:p-7', className)}>{children}</section>;
}
