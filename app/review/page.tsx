import Link from 'next/link';
import { cookies } from 'next/headers';
import { AppShell, PageEyebrow, PageLead, PageTitle, ShellSection } from '@/components/app-shell';
import {
  getContents,
  getUserVocabularyRows,
  getContentDisplayLabel,
  getNextRequiredLevel,
  getProgressPercentFromLevels,
  getUserContentProgress,
  getUserLevelProgressSummaries,
} from '@/lib/content';
import { getSessionUserFromCookies } from '@/lib/auth';
import { ACTIVE_CONTENT_COOKIE } from '@/lib/content-selection';

export const dynamic = 'force-dynamic';

export default async function ReviewPage() {
  const user = await getSessionUserFromCookies();
  const contents = await getContents();
  const cookieStore = await cookies();
  const cookieContentSlug = cookieStore.get(ACTIVE_CONTENT_COOKIE)?.value;
  const activeContent =
    contents.find((content) => content.slug === cookieContentSlug)?.slug ? contents.find((content) => content.slug === cookieContentSlug) : contents[0];
  const activeContentLabel = activeContent ? getContentDisplayLabel(activeContent.slug, activeContent.title) : '인턴영화';
  const progress = activeContent ? await getUserContentProgress(activeContent.id, user?.id) : null;
  const levelSummaries = activeContent ? await getUserLevelProgressSummaries(activeContent.id, user?.id) : [];
  const nextRequiredLevel = getNextRequiredLevel(levelSummaries, activeContent?.totalLevels ?? 1);
  const profilePercent = activeContent
    ? getProgressPercentFromLevels({
        masteredWords: progress?.masteredWords ?? 0,
        totalWords: activeContent.totalWords,
        completedLevels: progress?.completedLevels ?? [],
        totalLevels: activeContent.totalLevels,
      })
    : 0;
  const reviewRows = activeContent ? await getUserVocabularyRows({ userId: user?.id, contentId: activeContent.id, limit: 3 }) : [];

  return (
    <AppShell
      subtitle="복습"
      navVariant="review"
      showProfile
      profileName={user?.name ?? '학습자'}
      profileLevel={`Lv. ${nextRequiredLevel}`}
      profileBadge={`${profilePercent}%`}
    >
      <div className="space-y-6">
        <ShellSection>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <PageEyebrow>{activeContentLabel}</PageEyebrow>
              <PageTitle>오늘 다시 보면 좋은 항목</PageTitle>
              <PageLead>틀린 횟수와 마지막 학습일을 기준으로 우선순위를 정리합니다.</PageLead>
            </div>
            {reviewRows.length > 0 ? (
              <Link href={`${`/content/${activeContent?.slug ?? 'intern'}/quiz/${nextRequiredLevel}?mode=chunk`}` as never} className="scene-primary-button mt-1">
                복습 시작
              </Link>
            ) : (
              <button type="button" className="scene-primary-button mt-1 opacity-50" disabled>
                복습할 항목 없음
              </button>
            )}
          </div>
        </ShellSection>

        <section className="scene-panel p-6 sm:p-7">
          <div className="scene-review-list">
            {reviewRows.length > 0 ? (
              reviewRows.map((item, index) => (
                <Link key={item.id} href={`/word/${item.id}` as never} className="scene-review-row text-left">
                  <strong>{item.word}</strong>
                  <span className={`scene-badge ${index === 0 ? 'yellow' : index === 1 ? 'blue' : 'olive'}`}>
                    {index === 0 ? '단어 상세로 이동' : index === 1 ? '청크 퀴즈로 이동' : '장면 퀴즈로 이동'}
                  </span>
                  <span className="text-sm text-muted">{item.wrongCount}회</span>
                  <span className="scene-row-chevron" aria-hidden="true">
                    ›
                  </span>
                </Link>
              ))
            ) : (
              <div className="scene-review-row text-left">
                <strong>아직 복습 항목이 없습니다</strong>
                <span className="scene-badge olive">준비됨</span>
                <span className="text-sm text-muted">0회</span>
                <span className="scene-row-chevron" aria-hidden="true">
                  ›
                </span>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
