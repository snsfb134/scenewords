import { cookies } from 'next/headers';
import { AppShell } from '@/components/app-shell';
import { ContentSwitcher } from '@/components/content-switcher';
import { TimeRangeSwitcher } from '@/components/time-range-switcher';
import {
  getContents,
  getQuizSessionStats,
  getUserContentProgress,
  getContentDisplayLabel,
  getNextRequiredLevel,
  getProgressPercentFromLevels,
  getUserLevelProgressSummaries,
} from '@/lib/content';
import { getSessionUserFromCookies } from '@/lib/auth';
import { ACTIVE_CONTENT_COOKIE } from '@/lib/content-selection';

export const dynamic = 'force-dynamic';

function calculateStreakDays(timestamps: Date[]) {
  if (timestamps.length === 0) return 0;

  const days = [...new Set(timestamps.map((timestamp) => timestamp.toISOString().slice(0, 10)))].sort();
  let streak = 1;

  for (let index = days.length - 1; index > 0; index -= 1) {
    const current = new Date(`${days[index]}T00:00:00Z`);
    const previous = new Date(`${days[index - 1]}T00:00:00Z`);
    const deltaDays = Math.round((current.getTime() - previous.getTime()) / (24 * 60 * 60 * 1000));
    if (deltaDays !== 1) break;
    streak += 1;
  }

  return streak;
}

export default async function StatsPage({
  searchParams,
}: {
  searchParams?: Promise<{ days?: string }>;
}) {
  const user = await getSessionUserFromCookies();
  const contents = await getContents();
  const cookieStore = await cookies();
  const cookieContentSlug = cookieStore.get(ACTIVE_CONTENT_COOKIE)?.value;
  const activeContent =
    contents.find((content) => content.slug === cookieContentSlug)?.slug ? contents.find((content) => content.slug === cookieContentSlug) : contents[0];
  const activeContentLabel = activeContent ? getContentDisplayLabel(activeContent.slug, activeContent.title) : '인턴영화';
  const progress = activeContent ? await getUserContentProgress(activeContent.id, user?.id) : null;
  const resolvedSearchParams = (await (searchParams ?? Promise.resolve({}))) as { days?: string };
  const requestedDays = Number(resolvedSearchParams.days ?? 7);
  const sessionDays = Number.isFinite(requestedDays) && requestedDays > 0 ? Math.min(90, requestedDays) : 7;
  const sessions = activeContent ? await getQuizSessionStats({ userId: user?.id, contentId: activeContent.id, days: sessionDays }) : [];
  const levelSummaries = activeContent ? await getUserLevelProgressSummaries(activeContent.id, user?.id) : [];
  const timestamps = sessions.map((session) => session.startedAt);
  const streakDays = calculateStreakDays(timestamps);
  const totalAnswers = sessions.reduce((sum, session) => sum + session.correctCount + session.wrongCount, 0);
  const totalCorrect = sessions.reduce((sum, session) => sum + session.correctCount, 0);
  const accuracy = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;
  const nextRequiredLevel = getNextRequiredLevel(levelSummaries, activeContent?.totalLevels ?? 1);
  const profilePercent = activeContent
    ? getProgressPercentFromLevels({
        masteredWords: progress?.masteredWords ?? 0,
        totalWords: activeContent.totalWords,
        completedLevels: progress?.completedLevels ?? [],
        totalLevels: activeContent.totalLevels,
      })
    : 0;
  const weeklyCounts = ['월', '화', '수', '목', '금', '토', '일'].map((label, index) => {
    const targetDay = new Date();
    targetDay.setDate(targetDay.getDate() - (6 - index));
    const key = targetDay.toISOString().slice(0, 10);
    const count = sessions.filter((session) => session.startedAt.toISOString().slice(0, 10) === key).length;
    return { label, count };
  });
  const weeklyMax = Math.max(...weeklyCounts.map((item) => item.count), 1);
  const statDetails = [
    { label: '가장 활발한 요일', value: weeklyCounts.reduce((best, item) => (item.count > best.count ? item : best), weeklyCounts[0] ?? { label: '월', count: 0 }).label },
    { label: '가장 많이 틀린 유형', value: progress?.reviewDueCount ? '청크 복습' : '단어 학습' },
    { label: '이번주 복습 추가', value: `${progress?.reviewDueCount ?? 0}개` },
  ] as const;

  return (
    <AppShell
      subtitle="통계"
      showProfile
      profileName={user?.name ?? '학습자'}
      profileLevel={`Lv. ${nextRequiredLevel}`}
      profileBadge={`${profilePercent}%`}
    >
      <div className="space-y-6">
        <section className="scene-panel p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <span className="eyebrow">Stats</span>
              <h1 className="h1">{activeContentLabel} 학습 리듬</h1>
              <p className="body">이번주 학습량과 정답률, 연속 기록을 한 화면에서 확인합니다.</p>
              <ContentSwitcher
                activeLabel={activeContentLabel}
                activeSlug={activeContent?.slug ?? 'intern'}
                items={contents.map((content) => ({ ...content, title: getContentDisplayLabel(content.slug, content.title) }))}
              />
            </div>
            <TimeRangeSwitcher value={sessionDays} />
          </div>

          <div className="scene-stat-grid mt-6 grid gap-4 md:grid-cols-3">
            <div className="scene-stat-tile">
              <strong>이번주 완료</strong>
              <h2>{sessions.length}개</h2>
            </div>
            <div className="scene-stat-tile">
              <strong>정답률</strong>
              <h2>{accuracy}%</h2>
            </div>
            <div className="scene-stat-tile">
              <strong>연속 학습</strong>
              <h2>{streakDays}일</h2>
            </div>
          </div>
        </section>

        <section className="scene-panel p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="h2">이번주 학습 요약</h2>
            <span className="scene-chip yellow">+{sessions.length}세션 지난주 대비</span>
          </div>
          <div className="scene-weekly mt-5">
            {weeklyCounts.map((item) => (
              <div key={item.label} className="scene-day">
                <i style={{ height: `${Math.max(24, Math.round((item.count / weeklyMax) * 128))}px` }} />
                {item.label}
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
          <div className="scene-panel p-6 sm:p-7">
            <div className="row">
              <h2 className="h2">세부 리듬</h2>
              <span className="scene-chip">최근 7일</span>
            </div>
            <div className="mt-4 grid gap-3">
              {statDetails.map((item) => (
                <div key={item.label} className="review-row">
                  <strong>{item.label}</strong>
                  <span className="text-sm text-muted">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="scene-panel p-6 sm:p-7">
            <h2 className="h2">다음 집중 포인트</h2>
            <div className="mt-4 grid gap-3">
              <div className="review-row">
                <strong>청크 복습</strong>
                <span className="scene-chip blue">우선</span>
                <span className="text-sm text-muted">{progress?.reviewDueCount ?? 0}개</span>
              </div>
              <div className="review-row">
                <strong>장면 빈칸</strong>
                <span className="scene-chip olive">대기</span>
                <span className="text-sm text-muted">Level {progress?.unlockedLevel ?? 1}</span>
              </div>
              <div className="review-row">
                <strong>단어 재확인</strong>
                <span className="scene-chip yellow">보완</span>
                <span className="text-sm text-muted">{progress?.masteredWords ?? 0}개</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
