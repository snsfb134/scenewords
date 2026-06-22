import type { ReactNode } from 'react';
import clsx from 'clsx';

type SceneSectionHeaderProps = {
  title: string;
  description?: string;
  meta?: string;
  action?: ReactNode;
  className?: string;
};

type SceneNoteCardProps = {
  eyebrow?: string;
  title?: string;
  description?: string;
  tone?: 'default' | 'accent' | 'success';
  className?: string;
  children?: ReactNode;
};

type ScenePillProps = {
  label: string;
  tone?: 'default' | 'yellow' | 'accent' | 'success' | 'danger';
  className?: string;
};

type SceneStatTileProps = {
  label: string;
  value: string | number;
  caption?: string;
  className?: string;
};

type SceneContextStripProps = {
  stage: string;
  title: string;
  detail: string;
  meta?: string;
  tone?: 'default' | 'accent' | 'success';
  className?: string;
};

const noteToneClassName = {
  default: 'bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(250,247,238,0.98))]',
  accent: 'bg-[linear-gradient(180deg,rgba(255,251,240,1),rgba(244,238,219,0.98))]',
  success: 'bg-[linear-gradient(180deg,rgba(249,254,250,1),rgba(237,248,241,0.98))]',
};

const pillToneClassName = {
  default: 'border-border bg-panelSoft text-muted',
  yellow: 'border-[rgba(220,196,88,0.24)] bg-[hsl(var(--yellow-faint))] text-text',
  accent: 'border-[rgba(195,164,79,0.22)] bg-[hsl(var(--soft-amber))] text-text',
  success: 'border-[rgba(47,125,83,0.18)] bg-[hsl(var(--soft-green))] text-text',
  danger: 'border-[rgba(180,84,74,0.18)] bg-[rgba(248,228,222,0.85)] text-danger',
};

export function SceneSectionHeader({
  title,
  description,
  meta,
  action,
  className,
}: SceneSectionHeaderProps) {
  return (
    <div className={clsx('flex items-end justify-between gap-3 px-1', className)}>
      <div>
        <h2 className="scene-section-title">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      <div className="flex items-center gap-3">
        {action}
        {meta ? <p className="text-xs text-muted">{meta}</p> : null}
      </div>
    </div>
  );
}

export function SceneNoteCard({
  eyebrow,
  title,
  description,
  tone = 'default',
  className,
  children,
}: SceneNoteCardProps) {
  return (
    <div className={clsx('scene-note-card p-5', noteToneClassName[tone], className)}>
      {eyebrow ? <p className="scene-index-label">{eyebrow}</p> : null}
      {title ? <h3 className="mt-2 text-xl font-semibold">{title}</h3> : null}
      {description ? <p className="mt-2 text-sm leading-6 text-muted">{description}</p> : null}
      {children ? <div className={clsx(title || description ? 'mt-4' : '')}>{children}</div> : null}
    </div>
  );
}

export function ScenePill({ label, tone = 'default', className }: ScenePillProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full border px-3 py-1 text-xs',
        pillToneClassName[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}

export function SceneStatTile({ label, value, caption, className }: SceneStatTileProps) {
  return (
    <div className={clsx('rounded-[22px] border border-border bg-panel p-4', className)}>
      <p className="scene-index-label">{label}</p>
      <p className="mt-3 text-2xl font-semibold">{value}</p>
      {caption ? <p className="mt-2 text-sm text-muted">{caption}</p> : null}
    </div>
  );
}

const stripToneClassName = {
  default: 'border-border bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(251,246,228,0.96))]',
  accent: 'border-[rgba(195,164,79,0.24)] bg-[linear-gradient(180deg,rgba(255,251,240,0.96),rgba(246,237,215,0.96))]',
  success: 'border-[rgba(47,125,83,0.18)] bg-[linear-gradient(180deg,rgba(249,254,250,0.96),rgba(237,248,241,0.96))]',
};

export function SceneContextStrip({
  stage,
  title,
  detail,
  meta,
  tone = 'default',
  className,
}: SceneContextStripProps) {
  return (
    <div className={clsx('scene-context-strip flex items-start gap-4 rounded-[24px] border px-4 py-4 sm:px-5', stripToneClassName[tone], className)}>
      <span className="mt-0.5 h-10 w-1.5 shrink-0 rounded-full bg-accent/80" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="scene-index-label">{stage}</p>
          {meta ? <span className="scene-chip px-2.5 py-1 text-[11px]">{meta}</span> : null}
        </div>
        <p className="mt-2 text-sm font-medium text-text">{title}</p>
        <p className="mt-1 text-sm leading-6 text-muted">{detail}</p>
      </div>
    </div>
  );
}
