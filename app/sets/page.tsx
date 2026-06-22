import Link from 'next/link';
import { cookies } from 'next/headers';
import { AppShell } from '@/components/app-shell';
import { ContentSwitcher } from '@/components/content-switcher';
import { getContents, getLevelSummaries, getUserContentProgress, getContentDisplayLabel, getNextRequiredLevel, getProgressPercentFromLevels } from '@/lib/content';
import { getSessionUserFromCookies } from '@/lib/auth';
import { ACTIVE_CONTENT_COOKIE } from '@/lib/content-selection';

export const dynamic = 'force-dynamic';

export default async function SetsPage({
  searchParams,
}: {
  searchParams?: Promise<{ content?: string }>;
}) {
  const user = await getSessionUserFromCookies();
  const contents = await getContents();
  const resolvedSearchParams = (await (searchParams ?? Promise.resolve({}))) as { content?: string };
  const cookieStore = await cookies();
  const cookieContentSlug = cookieStore.get(ACTIVE_CONTENT_COOKIE)?.value;
  const selectedContentSlug =
    contents.find((content) => content.slug === resolvedSearchParams.content)?.slug ??
    contents.find((content) => content.slug === cookieContentSlug)?.slug ??
    contents[0]?.slug ??
    'intern';
  const activeContent = contents.find((content) => content.slug === selectedContentSlug) ?? contents[0];
  const displayContents = contents.map((content) => ({ ...content, title: getContentDisplayLabel(content.slug, content.title) }));
  const activeContentLabel = activeContent ? getContentDisplayLabel(activeContent.slug, activeContent.title) : '인턴영화';
  const levels = activeContent ? await getLevelSummaries(activeContent.id, user?.id) : [];
  const progress = activeContent ? await getUserContentProgress(activeContent.id, user?.id) : null;
  const totalLevels = activeContent?.totalLevels ?? 0;
  const nextRequiredLevel = getNextRequiredLevel(levels, totalLevels);
  const profilePercent = getProgressPercentFromLevels({
    masteredWords: progress?.masteredWords ?? 0,
    totalWords: activeContent?.totalWords ?? 0,
    completedLevels: progress?.completedLevels ?? [],
    totalLevels,
  });
  const profileLevelLabel = `Lv. ${nextRequiredLevel}`;

  return (
    <AppShell
      subtitle="학습 세트"
      navVariant="sets"
      showProfile
      profileName={user?.name ?? '학습자'}
      profileLevel={profileLevelLabel}
      profileBadge={`${profilePercent}%`}
    >
      <div className="grid gap-5 scene-sets-page">
        <div className="row">
          <div>
            <h1 className="h1">콘텐츠별 레벨 학습</h1>
            <p className="body">장면에 들어가는 단어를 무작위로 외우는 것이 아니라, 콘텐츠 전체 단어를 레벨 단위로 나눠 학습합니다.</p>
          </div>
          <ContentSwitcher activeLabel={activeContentLabel} activeSlug={activeContent?.slug ?? 'intern'} items={displayContents} />
        </div>

        <section className="study-levels" style={{ marginTop: 24 }}>
          {levels.length > 0 ? (
            levels.map((level) => {
              const selectedLevelHref = `/content/${activeContent?.slug ?? 'intern'}?level=${level.level}`;
              const wordProgress = level.wordCount > 0 ? Math.min(level.learnedWords, level.wordCount) : 0;
              const chunkProgress = level.wordCount > 0 ? Math.min(level.learnedWords, level.wordCount) : 0;
              const sceneProgress = level.completed ? 100 : 0;
              const levelState = level.level < nextRequiredLevel ? '완료' : level.level === nextRequiredLevel ? '진행 중' : '대기';
              const isLocked = level.level > nextRequiredLevel;
              const cardBody = (
                <>
                  <div className="level-badge">L{level.level}</div>
                  <div>
                    <h2 className="h2">
                      {activeContentLabel} · Level {level.level}
                    </h2>
                    <p className="body">
                      {level.wordCount}개의 단어로 구성된 레벨입니다. 현재 {levelState}.
                    </p>
                    <div className="level-meta">
                      <span className="badge yellow">단어 {wordProgress}/{level.wordCount}</span>
                      <span className="badge blue">청크 {chunkProgress}/{level.wordCount}</span>
                      <span className="badge olive">장면 {level.level < nextRequiredLevel ? '진행 가능' : '잠금'}/N</span>
                    </div>
                  </div>
                  <div className="level-pipeline">
                    <div className="pipe">
                      <strong>{wordProgress}</strong>단어
                    </div>
                    <div className="pipe">
                      <strong>{chunkProgress}</strong>청크
                    </div>
                    <div className="pipe">
                      <strong>{sceneProgress}</strong>장면
                    </div>
                  </div>
                </>
              );

              return (
                isLocked ? (
                  <div key={level.level} className="level-card opacity-60" aria-label={`${activeContentLabel} Level ${level.level} 상세 보기`} aria-disabled="true">
                    {cardBody}
                  </div>
                ) : (
                  <Link key={level.level} href={selectedLevelHref as never} className="level-card" aria-label={`${activeContentLabel} Level ${level.level} 상세 보기`}>
                    {cardBody}
                  </Link>
                )
              );
            })
          ) : (
            <>
              <Link href={`/content/${activeContent?.slug ?? 'intern'}?level=1` as never} className="level-card" aria-label={`${activeContentLabel} Level 1 상세 보기`}>
                <div className="level-badge">L1</div>
                <div>
                  <h2 className="h2">{activeContentLabel} · Level 1</h2>
                  <p className="body">기초 핵심 단어로 시작하는 레벨입니다. 현재 청크 복습 진행 중.</p>
                  <div className="level-meta">
                    <span className="badge yellow">단어 {activeContent?.wordsPerLevel ?? 10}/{activeContent?.wordsPerLevel ?? 10}</span>
                    <span className="badge blue">청크 {activeContent?.wordsPerLevel ?? 10}/{activeContent?.wordsPerLevel ?? 10}</span>
                    <span className="badge olive">장면 잠금/N</span>
                  </div>
                </div>
                <div className="level-pipeline">
                  <div className="pipe"><strong>{activeContent?.wordsPerLevel ?? 10}</strong>단어</div>
                  <div className="pipe"><strong>{activeContent?.wordsPerLevel ?? 10}</strong>청크</div>
                  <div className="pipe"><strong>0</strong>장면</div>
                </div>
              </Link>

              <Link href={`/content/${activeContent?.slug ?? 'intern'}?level=2` as never} className="level-card" aria-label={`${activeContentLabel} Level 2 상세 보기`}>
                <div className="level-badge">L2</div>
                <div>
                  <h2 className="h2">{activeContentLabel} · Level 2</h2>
                  <p className="body">실무 표현과 동사 중심 단어 세트입니다.</p>
                  <div className="level-meta">
                    <span className="badge yellow">단어 0/{activeContent?.wordsPerLevel ?? 10}</span>
                    <span className="badge blue">청크 0/{activeContent?.wordsPerLevel ?? 10}</span>
                    <span className="badge olive">장면 잠금/N</span>
                  </div>
                </div>
                <div className="level-pipeline">
                  <div className="pipe"><strong>0</strong>단어</div>
                  <div className="pipe"><strong>0</strong>청크</div>
                  <div className="pipe"><strong>0</strong>장면</div>
                </div>
              </Link>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
