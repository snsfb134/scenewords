import Link from 'next/link';
import { cookies } from 'next/headers';

import { AppShell } from '@/components/app-shell';
import { ContentSwitcher } from '@/components/content-switcher';
import {
  getContents,
  getUserContentProgress,
  getUserLevelProgressSummaries,
  getUserVocabularyRows,
  getQuizSessionStats,
  getContentDisplayLabel,
  getNextRequiredLevel,
  getProgressPercentFromLevels,
} from '@/lib/content';
import { getSessionUserFromCookies } from '@/lib/auth';
import { getLessonsByContentSlug } from '@/lib/learning';
import { ACTIVE_CONTENT_COOKIE } from '@/lib/content-selection';
import { getProgressTone } from '@/lib/progress-tone';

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

function getDashboardGreeting(now: Date, lastStudiedAt?: Date | null) {
  const hours = now.getHours();
  const dayDiff =
    lastStudiedAt instanceof Date
      ? Math.floor((now.getTime() - lastStudiedAt.getTime()) / (24 * 60 * 60 * 1000))
      : null;

  if (dayDiff === null) {
    if (hours < 12) return '좋은 아침이에요';
    if (hours < 18) return '반가워요';
    return '오늘도 수고 많았어요';
  }

  if (dayDiff >= 7) return `${dayDiff}일 만에 다시 왔네요`;
  if (dayDiff >= 2) return `${dayDiff}일 만이에요`;
  if (hours < 12) return '좋은 아침이에요';
  if (hours < 18) return '반가워요';
  return '오늘도 수고 많았어요';
}

function getDashboardProgressPercent(levelSummaries: Array<{ wordCompleted: boolean; chunkCompleted: boolean; sceneCompleted: boolean }>, fallbackPercent: number) {
  if (levelSummaries.length === 0) return fallbackPercent;

  const completedSteps = levelSummaries.reduce(
    (sum, level) => sum + Number(level.wordCompleted) + Number(level.chunkCompleted) + Number(level.sceneCompleted),
    0,
  );
  return Math.min(100, Math.max(0, Math.round((completedSteps / (levelSummaries.length * 3)) * 100)));
}

export default async function DashboardPage({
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
  const lessons = activeContent ? await getLessonsByContentSlug(activeContent.slug) : [];
  const progress = activeContent ? await getUserContentProgress(activeContent.id, user?.id) : null;
  const levelSummaries = activeContent ? await getUserLevelProgressSummaries(activeContent.id, user?.id) : [];
  const reviewRows = activeContent ? await getUserVocabularyRows({ userId: user?.id, contentId: activeContent.id, limit: 3 }) : [];
  const sessionStats = activeContent ? await getQuizSessionStats({ userId: user?.id, contentId: activeContent.id, days: 7 }) : [];
  const lastSessionAt = sessionStats.at(-1)?.startedAt ?? null;
  const sessionTimestamps = sessionStats.map((session) => session.startedAt);
  const streakDays = calculateStreakDays(sessionTimestamps);
  const masteredWords = progress?.masteredWords ?? 0;
  const totalWords = activeContent?.totalWords ?? 0;
  const reviewDueCount = progress?.reviewDueCount ?? 0;
  const totalLevels = activeContent?.totalLevels ?? 0;
  const nextRequiredLevel = getNextRequiredLevel(levelSummaries, totalLevels);
  const currentLevelSummary = levelSummaries.find((level) => level.level === nextRequiredLevel);
  const currentLevel = nextRequiredLevel;
  const currentLevelWordCount = currentLevelSummary?.wordCount ?? 0;
  const currentWordDone = Boolean(currentLevelSummary?.wordCompleted);
  const currentChunkDone = Boolean(currentLevelSummary?.chunkCompleted);
  const currentSceneDone = Boolean(currentLevelSummary?.sceneCompleted);
  const chunkAvailable = currentWordDone;
  const sceneAvailable = currentChunkDone;
  const totalChunkCount = lessons.reduce((sum, lesson) => sum + lesson.counts.chunk, 0);
  const totalSceneCount = lessons.length;
  const progressPercent = getProgressPercentFromLevels({
    masteredWords,
    totalWords,
    completedLevels: progress?.completedLevels ?? [],
    totalLevels,
  });
  const dashboardProgressPercent = getDashboardProgressPercent(levelSummaries, progressPercent);
  const hasStarted = Boolean(progress && (masteredWords > 0 || reviewDueCount > 0 || (progress.completedLevels?.length ?? 0) > 0));
  const wordProgressPercent = totalWords > 0 ? Math.min(100, Math.max(0, Math.round((masteredWords / totalWords) * 100))) : 0;
  const chunkProgressPercent = currentChunkDone ? 100 : 0;
  const sceneProgressPercent = currentSceneDone ? 100 : 0;
  const wordStatus = currentWordDone ? '완료' : masteredWords > 0 ? '진행 중' : '대기';
  const chunkStatus = currentWordDone ? (currentChunkDone ? '완료' : '진행 중') : '잠금';
  const sceneStatus = currentChunkDone ? (currentSceneDone ? '완료' : '진행 중') : '잠금';
  const nextActionLabel = !hasStarted
    ? '단어 학습'
    : !currentWordDone
      ? '단어 학습'
      : !currentChunkDone
        ? '청크 복습'
        : !currentSceneDone
          ? '장면 적용'
          : currentLevel < totalLevels
            ? '다음 레벨 미리보기'
            : '복습';
  const nextActionText = !hasStarted
    ? '아직 시작 전이에요. 단어 퀴즈부터 가볍게 시작해보세요.'
    : !currentWordDone
      ? '현재 레벨의 단어부터 먼저 익혀야 청크와 장면으로 넘어갈 수 있어요.'
      : !currentChunkDone
        ? '방금 익힌 단어를 짧은 문장 빈칸에서 확인해요.'
        : !currentSceneDone
          ? '한 장면 안의 여러 빈칸을 순서대로 풀어요.'
          : currentLevel < totalLevels
            ? '다음 레벨의 단어 흐름을 미리 확인해요.'
            : '복습 큐에 있는 항목을 다시 확인해요.';
  const wordButtonLabel = !hasStarted ? '시작하기' : currentSceneDone ? '다시 풀기' : currentWordDone ? '이어하기' : '이어하기';
  const wordQuizHref = `/content/${activeContent?.slug ?? 'intern'}/quiz/${currentLevel}?mode=word`;
  const currentContentLevelHref = `/content/${activeContent?.slug ?? 'intern'}?level=${currentLevel}`;
  const chunkQuizHref = chunkAvailable
    ? `/content/${activeContent?.slug ?? 'intern'}/quiz/${currentLevel}?mode=chunk`
    : `${currentContentLevelHref}&notice=word-required`;
  const sceneQuizHref = sceneAvailable
    ? `/content/${activeContent?.slug ?? 'intern'}/quiz/${currentLevel}?mode=scene`
    : `${currentContentLevelHref}&notice=chunk-required`;
  const greetingText = getDashboardGreeting(new Date(), lastSessionAt);
  const profilePercent = dashboardProgressPercent;
  const profileLevelLabel = `Lv. ${currentLevel}`;
  const progressBarTone = getProgressTone(dashboardProgressPercent);
  const weeklyCounts = ['월', '화', '수', '목', '금', '토', '일'].map((label, index) => {
    const targetDay = new Date();
    targetDay.setDate(targetDay.getDate() - (6 - index));
    const key = targetDay.toISOString().slice(0, 10);
    const count = sessionStats.filter((session) => session.startedAt.toISOString().slice(0, 10) === key).length;
    return { label, count };
  });
  const weeklyMax = Math.max(...weeklyCounts.map((item) => item.count), 1);

  return (
    <AppShell
      subtitle={`${user?.name ?? '학습자'}의 학습 공간`}
      profileName={user?.name ?? '학습자'}
      profileLevel={profileLevelLabel}
      profileBadge={`${profilePercent}%`}
    >
      <div className="grid gap-6">
        <div className="row">
          <div>
            <span className="eyebrow">Today</span>
            <h1 className="h1">
              {greetingText}, {user?.name ?? '학습자'} 👋
            </h1>
            <p className="body">
              오늘은 {activeContentLabel} Level {currentLevel}의 {nextActionLabel}를 이어가면 됩니다.
            </p>
          </div>
          <ContentSwitcher activeLabel={activeContentLabel} activeSlug={activeContent?.slug ?? 'intern'} items={displayContents} />
        </div>

        <section className="card pad" style={{ marginTop: 24 }}>
          <div className="row">
            <h2 className="h2">오늘의 학습 흐름</h2>
            <span className={`badge ${!hasStarted ? 'olive' : !currentWordDone ? 'yellow' : !currentChunkDone ? 'blue' : !currentSceneDone ? 'olive' : 'yellow'}`}>
              현재: {nextActionLabel}
            </span>
          </div>

          <div className="scene-learning-flow" style={{ marginTop: 18 }}>
            <div className="scene-flow-card">
              <div className="scene-flow-top">
                <span>STEP 1</span>
                <span className={`badge ${wordStatus === '완료' ? 'olive' : wordStatus === '진행 중' ? 'yellow' : 'blue'}`}>{wordStatus}</span>
              </div>
              <h3>단어 학습</h3>
              <p>
              {hasStarted
                  ? `${activeContentLabel}의 현재 레벨 단어 ${currentLevelWordCount}개를 먼저 익혀요.`
                  : '아직 시작 전이에요. 오늘은 첫 단어부터 가볍게 익히면 됩니다.'}
              </p>
              <div className="bar">
                <i style={{ width: `${wordProgressPercent}%`, background: `linear-gradient(90deg, ${progressBarTone.fill}, ${progressBarTone.fill})` }} />
              </div>
              <Link href={wordQuizHref as never} className="btn soft block">
                {wordButtonLabel}
              </Link>
            </div>

            <div className="scene-flow-card current">
              <div className="scene-flow-top">
                <span>STEP 2</span>
                <span className={`badge ${chunkStatus === '완료' ? 'olive' : chunkStatus === '진행 중' ? 'blue' : 'yellow'}`}>{chunkStatus}</span>
              </div>
              <h3>청크 복습</h3>
              <p>{nextActionText}</p>
              <div className="bar">
                <i style={{ width: `${chunkProgressPercent}%`, background: currentChunkDone ? 'linear-gradient(90deg, #93a0c0, #6f89b5)' : 'linear-gradient(90deg, #d7dacb, #c9ccb6)' }} />
              </div>
              {chunkAvailable ? (
                <Link href={chunkQuizHref as never} className="btn primary block">
                  이어서 학습하기
                </Link>
              ) : (
                <button type="button" className="btn primary block" disabled>
                  단어 먼저 완료
                </button>
              )}
            </div>

            <div className="scene-flow-card">
              <div className="scene-flow-top">
                <span>STEP 3</span>
                <span className={`badge ${sceneStatus === '완료' ? 'olive' : sceneStatus === '진행 중' ? 'blue' : 'yellow'}`}>{sceneStatus}</span>
              </div>
              <h3>장면 적용</h3>
              <p>{hasStarted ? '한 장면 안의 여러 빈칸을 순서대로 풀어요.' : '아직 시작 전이라 장면은 대기 상태예요.'}</p>
              <div className="bar">
                <i style={{ width: `${sceneProgressPercent}%`, background: currentSceneDone ? 'linear-gradient(90deg, #8ea06f, #6f8450)' : 'linear-gradient(90deg, #d8dbc9, #c7ccb4)' }} />
              </div>
              {sceneAvailable ? (
                <Link href={sceneQuizHref as never} className="btn soft block">
                  장면 미리보기
                </Link>
              ) : (
                <button type="button" className="btn soft block" disabled>
                  청크 먼저 완료
                </button>
              )}
            </div>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card pad">
            <h2 className="h2">전체 진행률</h2>
            <div className="progress-ring" style={{ background: `conic-gradient(${progressBarTone.fill} 0 ${dashboardProgressPercent}%, ${progressBarTone.track} ${dashboardProgressPercent}% 100%)` }}>
              <div style={{ color: progressBarTone.text }}>{totalWords > 0 ? `${dashboardProgressPercent}%` : '0%'}</div>
            </div>
              <div className="scene-summary-grid">
              <div className="scene-summary-tile">
                <span>단어</span>
                <strong>{masteredWords}/{totalWords}</strong>
              </div>
              <div className="scene-summary-tile">
                <span>청크</span>
                <strong>{currentChunkDone ? totalChunkCount : 0}/{totalChunkCount || 1}</strong>
              </div>
              <div className="scene-summary-tile">
                <span>장면</span>
                <strong>{currentSceneDone ? totalSceneCount : 0}/{totalSceneCount || 1}</strong>
              </div>
              <div className="scene-summary-tile">
                <span>연속</span>
                <strong>{streakDays}일</strong>
              </div>
            </div>
          </section>

          <section className="card pad">
            <div className="row">
              <h2 className="h2">복습 필요 항목</h2>
              {reviewRows.length > 0 ? (
                <Link href="/review" className="btn primary">
                  복습 시작
                </Link>
              ) : (
                <button type="button" className="btn primary" disabled>
                  복습할 항목 없음
                </button>
              )}
            </div>
            <div className="scene-review-list" style={{ marginTop: 14 }}>
              {reviewRows.length > 0 ? (
                reviewRows.map((row, index) => (
                  <Link key={row.id} href={`/word/${row.id}`} className="scene-review-row">
                    <strong>{row.word}</strong>
                    <span className={`badge ${index === 0 ? 'yellow' : index === 1 ? 'blue' : 'olive'}`}>
                      {index === 0 ? '단어 상세' : index === 1 ? '청크 복습' : '재확인'}
                    </span>
                    <span>{row.wrongCount}회</span>
                  </Link>
                ))
              ) : (
                <>
                  <div className="scene-review-row">
                    <strong>아직 복습 항목이 없습니다</strong>
                    <span className="badge olive">준비됨</span>
                    <span>0회</span>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        <section className="card pad" style={{ marginTop: 24 }}>
          <div className="row">
            <div>
              <h2 className="h2">이번주 학습 요약</h2>
              <p className="body">이번주 학습 세션 흐름을 한눈에 확인합니다.</p>
            </div>
            <span className="badge yellow">{sessionStats.length > 0 ? `+${sessionStats.length}세션 최근 7일` : '+0세션 최근 7일'}</span>
          </div>
          <div className="scene-weekly" style={{ marginTop: 20 }}>
            {weeklyCounts.map((item) => (
              <div key={item.label} className="scene-day">
                <i style={{ height: `${Math.max(24, Math.round((item.count / weeklyMax) * 130))}px` }} />
                {item.label}
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
