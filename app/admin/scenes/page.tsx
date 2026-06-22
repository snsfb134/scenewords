import fs from 'node:fs/promises';
import path from 'node:path';
import { redirect } from 'next/navigation';

import { AppShell, PageEyebrow, PageLead, PageTitle } from '@/components/app-shell';
import { requireAdmin } from '@/lib/admin-auth';

type Pilot = {
  revision: { version: number; status: string; label: string };
  scene: {
    title: string;
    sourceTextEn: string;
    sourceTextKo?: string;
    chunks: Array<{ id: string; sourceTextEn: string; meaningKo: string; wordLemmas: string[] }>;
    words: Array<{ lemma: string; chunkId: string; contextMeaningKo: string }>;
    passages: Array<{ chunkIds: string[]; sourceTextEn: string; supplementalEn?: string }>;
  };
};

export const dynamic = 'force-dynamic';

export default async function SceneRevisionPage() {
  const user = await requireAdmin();
  if (!user) redirect('/login?next=/admin/scenes');
  const filePath = path.join(process.cwd(), 'data', 'scene-first-pilot.json');
  const pilot = JSON.parse(await fs.readFile(filePath, 'utf8')) as Pilot;

  return <AppShell subtitle="장면 우선 제작" profileName={user.name ?? '관리자'} profileLevel="Admin" profileBadge="Draft">
    <PageEyebrow>Revision v{pilot.revision.version} · {pilot.revision.status}</PageEyebrow>
    <PageTitle>{pilot.scene.title}</PageTitle>
    <PageLead>이 화면은 레거시 단어 목록이 아닌 원문 장면에서 청크와 단어를 역으로 검증하는 새 운영 모델입니다.</PageLead>
    <section className="scene-panel mt-7 p-6 sm:p-7">
      <span className="scene-chip yellow">원문 장면</span>
      <p className="mt-4 text-lg leading-8">{pilot.scene.sourceTextEn}</p>
      {pilot.scene.sourceTextKo ? <p className="mt-3 leading-7 text-muted">{pilot.scene.sourceTextKo}</p> : null}
    </section>
    <section className="mt-6 grid gap-5 lg:grid-cols-2">
      {pilot.scene.chunks.map((chunk, index) => <article className="scene-note-card p-5" key={chunk.id}>
        <span className="scene-index-label">CHUNK {index + 1}</span>
        <p className="mt-3 font-medium leading-7">{chunk.sourceTextEn}</p>
        <p className="mt-2 text-sm leading-6 text-muted">{chunk.meaningKo}</p>
        <div className="mt-4 flex flex-wrap gap-2">{chunk.wordLemmas.map((lemma) => <span className="scene-chip blue" key={lemma}>{lemma}</span>)}</div>
      </article>)}
    </section>
    <section className="scene-panel mt-6 p-6 sm:p-7">
      <span className="scene-index-label">WORD PROOF</span>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {pilot.scene.words.map((word) => <div className="rounded-[18px] border border-border bg-panelSoft p-4" key={word.lemma}>
          <strong>{word.lemma}</strong><p className="mt-1 text-sm text-muted">{word.contextMeaningKo} · {word.chunkId}</p>
        </div>)}
      </div>
    </section>
    <section className="scene-panel mt-6 p-6 sm:p-7">
      <span className="scene-chip olive">장면 적용 문단</span>
      {pilot.scene.passages.map((passage, index) => <div className="mt-4" key={index}><p className="leading-8">{passage.sourceTextEn}</p>{passage.supplementalEn ? <p className="mt-3 rounded-[16px] bg-[hsl(var(--blue-soft))] p-4 text-sm text-muted">학습용 보충: {passage.supplementalEn}</p> : null}</div>)}
    </section>
  </AppShell>;
}
