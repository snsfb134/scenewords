'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type ReviewItem = {
  id: string;
  sourceKey: string;
  mode: string;
  text: string;
  meaningKo: string;
  contextMeaningKo?: string | null;
  nuanceKo?: string | null;
  exampleEn?: string | null;
  exampleKo?: string | null;
  originalLine?: string | null;
  sourceSpan?: string | null;
  supplementalEn?: string | null;
  supplementalKo?: string | null;
  qaStatus: 'pending' | 'approved' | 'excluded' | 'source_review_required';
  reviewReason?: string | null;
  lesson: { title: string; sceneName?: string | null; rawScript?: string | null } | null;
  links: Array<{ targetItem: { id: string; text: string; mode: string } }>;
};

const statuses = [
  ['pending', '검수 대기'],
  ['approved', '승인'],
  ['excluded', '제외'],
  ['source_review_required', '원문 재검수'],
] as const;

export function ReviewWorkbench({ items, selectedId }: { items: ReviewItem[]; selectedId?: string }) {
  const router = useRouter();
  const selected = items.find((item) => item.id === selectedId) ?? items[0] ?? null;
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('pending');
  const [mode, setMode] = useState('all');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selected) return;
    setDraft({
      text: selected.text,
      meaningKo: selected.meaningKo,
      contextMeaningKo: selected.contextMeaningKo ?? '',
      nuanceKo: selected.nuanceKo ?? '',
      exampleEn: selected.exampleEn ?? '',
      exampleKo: selected.exampleKo ?? '',
      supplementalEn: selected.supplementalEn ?? '',
      supplementalKo: selected.supplementalKo ?? '',
      reason: selected.reviewReason ?? '',
    });
  }, [selected]);

  const filtered = items.filter((item) => {
    const haystack = `${item.text} ${item.meaningKo} ${item.lesson?.title ?? ''}`.toLowerCase();
    return (status === 'all' || item.qaStatus === status) && (mode === 'all' || item.mode === mode) && haystack.includes(query.toLowerCase());
  });

  async function save(nextStatus: string) {
    if (!selected) return;
    const hasSupplement = Boolean(draft.supplementalEn.trim() || draft.supplementalKo.trim());
    if (nextStatus === 'approved' && hasSupplement && !selected.originalLine?.trim()) {
      window.alert('원문이 없는 학습용 보충 문장은 승인할 수 없습니다.');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/admin/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: selected.id,
          status: nextStatus,
          reason: draft.reason,
          patch: {
            text: draft.text,
            meaningKo: draft.meaningKo,
            contextMeaningKo: draft.contextMeaningKo,
            nuanceKo: draft.nuanceKo,
            exampleEn: draft.exampleEn,
            exampleKo: draft.exampleKo,
            supplementalEn: draft.supplementalEn,
            supplementalKo: draft.supplementalKo,
          },
          relatedItemIds: selected.links.map((link) => link.targetItem.id),
        }),
      });
      if (!response.ok) throw new Error('save_failed');
      router.refresh();
    } catch {
      window.alert('검수 저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  }

  if (!selected) return <p className="body">검수할 항목이 없습니다.</p>;
  const selectedIndex = filtered.findIndex((item) => item.id === selected.id);
  const go = (offset: number) => {
    const next = filtered[selectedIndex + offset];
    if (next) router.push(`/admin/review?item=${next.id}` as never);
  };

  return (
    <div className="review-workbench">
      <aside className="review-queue">
        <div className="grid gap-3">
          <input className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="단어·뜻·레슨 검색" />
          <select className="input" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">모든 상태</option>
            {statuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <select className="input" value={mode} onChange={(event) => setMode(event.target.value)}>
            <option value="all">모든 유형</option>
            <option value="word">단어</option><option value="chunk">청크</option><option value="context">장면</option><option value="pattern">패턴</option>
          </select>
        </div>
        <p className="mt-4 text-sm text-muted">{filtered.length}개 항목</p>
        <div className="review-queue-list">
          {filtered.map((item) => (
            <button className={`review-queue-item ${item.id === selected.id ? 'active' : ''}`} onClick={() => router.push(`/admin/review?item=${item.id}` as never)} key={item.id} type="button">
              <span className={`scene-chip review-status ${item.qaStatus}`}>{statuses.find(([value]) => value === item.qaStatus)?.[1]}</span>
              <strong>{item.text}</strong><small>{item.lesson?.sceneName ?? item.lesson?.title ?? item.mode}</small>
            </button>
          ))}
        </div>
      </aside>

      <section className="review-detail">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><span className="scene-index-label">{selected.sourceKey}</span><h2 className="mt-1 text-3xl font-semibold">{selected.text}</h2></div>
          <div className="flex gap-2"><button className="btn" onClick={() => go(-1)} disabled={selectedIndex <= 0}>이전</button><button className="btn" onClick={() => go(1)} disabled={selectedIndex < 0 || selectedIndex >= filtered.length - 1}>다음</button></div>
        </div>

        <div className="review-source-grid mt-6">
          <article className="review-source-card"><span className="scene-chip yellow">원문</span><p>{selected.originalLine || '원문 근거 없음'}</p><small>{selected.sourceSpan ?? 'span 미등록'}</small></article>
          <article className="review-source-card supplemental"><span className="scene-chip blue">학습용 보충</span><p>{draft.supplementalEn || '보충 문장 없음'}</p><small>{draft.supplementalKo || '원문에 이어지는 보충만 허용됩니다.'}</small></article>
        </div>

        <div className="review-form mt-6">
          <label>표제어<input className="input" value={draft.text ?? ''} onChange={(event) => setDraft({ ...draft, text: event.target.value })} /></label>
          <label>문맥 뜻<input className="input" value={draft.meaningKo ?? ''} onChange={(event) => setDraft({ ...draft, meaningKo: event.target.value })} /></label>
          <label>상황별 뜻<textarea className="input" value={draft.contextMeaningKo ?? ''} onChange={(event) => setDraft({ ...draft, contextMeaningKo: event.target.value })} /></label>
          <label>뉘앙스<textarea className="input" value={draft.nuanceKo ?? ''} onChange={(event) => setDraft({ ...draft, nuanceKo: event.target.value })} /></label>
          <label>원문 예문<textarea className="input" value={draft.exampleEn ?? ''} onChange={(event) => setDraft({ ...draft, exampleEn: event.target.value })} /></label>
          <label>예문 해석<textarea className="input" value={draft.exampleKo ?? ''} onChange={(event) => setDraft({ ...draft, exampleKo: event.target.value })} /></label>
          <label>보충 영문<textarea className="input" value={draft.supplementalEn ?? ''} onChange={(event) => setDraft({ ...draft, supplementalEn: event.target.value })} /></label>
          <label>보충 해석<textarea className="input" value={draft.supplementalKo ?? ''} onChange={(event) => setDraft({ ...draft, supplementalKo: event.target.value })} /></label>
        </div>
        <label className="mt-5 block">판정 사유<textarea className="input mt-2" value={draft.reason ?? ''} onChange={(event) => setDraft({ ...draft, reason: event.target.value })} placeholder="제외·보류 사유 또는 수정 근거" /></label>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn primary" onClick={() => save('approved')} disabled={saving}>승인</button>
          <button className="btn" onClick={() => save('pending')} disabled={saving}>저장만</button>
          <button className="btn danger" onClick={() => save('excluded')} disabled={saving}>제외</button>
          <button className="btn" onClick={() => save('source_review_required')} disabled={saving}>원문 재검수</button>
        </div>
      </section>
    </div>
  );
}
