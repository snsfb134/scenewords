import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AppShell } from '@/components/app-shell';
import { ContentNoticeToast } from '@/components/content-notice-toast';
import {
  getContentBySlug,
  getUserContentProgress,
  getUserLevelProgressSummaries,
  getVocabularyByLevel,
  getContentDisplayLabel,
  getNextRequiredLevel,
  getProgressPercentFromLevels,
} from '@/lib/content';
import { getLessonsByContentSlug } from '@/lib/learning';
import { getSessionUserFromCookies } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function getSourceLabel(sourceType?: string) {
  if (!sourceType) return '학습 자료';
  if (sourceType === 'movie_script') return '영화 대본';
  if (sourceType === 'youtube_script') return '유튜브 대본';
  if (sourceType === 'interview_script') return '인터뷰 대본';
  return sourceType.replaceAll('_', ' ');
}

function getLessonHeadline(lesson?: { title?: string | null; sceneName?: string | null; rawScript?: string | null }) {
  const firstLine = lesson?.rawScript
    ?.split('\n')
    .map((line) => line.trim())
    .find(Boolean)
    ?.replace(/^[A-Za-z]+\s*:\s*/, '')
    .trim();

  if (firstLine) {
    return firstLine.length > 96 ? `${firstLine.slice(0, 93)}...` : firstLine;
  }

  return lesson?.sceneName ?? lesson?.title ?? '';
}

export default async function ContentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ contentSlug: string }>;
  searchParams?: Promise<{ notice?: string; level?: string }>;
}) {
  const { contentSlug } = await params;
  const resolvedSearchParams = (await (searchParams ?? Promise.resolve({}))) as { notice?: string; level?: string };
  const user = await getSessionUserFromCookies();
  const fetchedContent = await getContentBySlug(contentSlug);
  if (!fetchedContent) {
    notFound();
  }
  const content = fetchedContent;
  const displayTitle = getContentDisplayLabel(content.slug, content.title);
  const lessons = await getLessonsByContentSlug(content.slug);
  const progress = await getUserContentProgress(content.id, user?.id);
  const levelSummaries = await getUserLevelProgressSummaries(content.id, user?.id);
  const overallNextLevel = getNextRequiredLevel(levelSummaries, content.totalLevels);
  const requestedLevel = Number(resolvedSearchParams.level ?? '');
  const selectedLevel =
    Number.isFinite(requestedLevel) && requestedLevel > 0 ? Math.min(requestedLevel, content.totalLevels) : progress.currentLevel;
  const selectedLesson =
    lessons.find((lesson) => lesson.orderIndex === selectedLevel) ??
    lessons[lessons.length - 1] ??
    lessons[0] ??
    null;
  const heroTitle = selectedLesson ? getLessonHeadline(selectedLesson) : `Level ${selectedLevel}`;
  const heroBody = selectedLesson
    ? `${getSourceLabel(selectedLesson.sourceType)} · ${selectedLesson.topic ?? '핵심 표현을 따라가며 학습합니다.'}`
    : content.description || '핵심 표현을 따라가며 학습합니다.';
  const selectedLevelProgress =
    levelSummaries.find((entry) => entry.level === selectedLevel) ??
    ({
      level: selectedLevel,
      wordCount: 0,
      learnedWords: 0,
      masteredWords: 0,
      reviewDueCount: 0,
      completed: false,
      wordCompleted: false,
      chunkCompleted: false,
      sceneCompleted: false,
      status: 'locked',
    } as const);
  const levelWords = await getVocabularyByLevel(content.id, selectedLevel);
  const baseQuizHref = `/content/${content.slug}/quiz/${selectedLevel}`;
  const levelNoticeHref = `/content/${content.slug}?level=${selectedLevel}&notice=word-required`;
  const wordCleared = selectedLevelProgress.wordCompleted;
  const chunkCleared = selectedLevelProgress.chunkCompleted;
  const sceneCleared = selectedLevelProgress.sceneCompleted;
  const chunkHref = wordCleared ? `${baseQuizHref}?mode=chunk` : levelNoticeHref;
  const sceneHref = chunkCleared ? `${baseQuizHref}?mode=scene` : levelNoticeHref;
  const chunkProgressCount = chunkCleared ? selectedLevelProgress.wordCount : 0;
  const chunkProgressTotal = selectedLevelProgress.wordCount || levelWords.length || 0;
  const primaryAction =
    !wordCleared
      ? { href: `${baseQuizHref}?mode=word`, label: '단어부터 시작' }
      : !chunkCleared
        ? { href: chunkHref, label: '청크 이어하기' }
        : !sceneCleared
          ? { href: sceneHref, label: '장면 이어하기' }
          : { href: `/content/${content.slug}?level=${Math.min(selectedLevel + 1, content.totalLevels)}`, label: '다음 레벨 보기' };
  const stageSummary = !wordCleared
    ? {
        badge: '단어 진행 중',
        title: '단어부터 끝내야 합니다',
        body: '현재 레벨의 단어를 먼저 익혀야 청크와 장면으로 넘어갈 수 있어요.',
        emphasis: `${selectedLevelProgress.learnedWords}/${selectedLevelProgress.wordCount || levelWords.length || 0}`,
      }
    : !chunkCleared
      ? {
          badge: '청크 진행 가능',
          title: '단어를 끝냈고 청크를 풀 수 있어요',
          body: '같은 레벨의 청크를 풀면서 문맥 연결을 확인합니다.',
          emphasis: `${selectedLevelProgress.learnedWords}/${chunkProgressTotal}`,
        }
      : !sceneCleared
        ? {
            badge: '장면 진행 가능',
            title: '청크를 끝냈고 장면으로 넘어갈 수 있어요',
            body: '같은 레벨의 장면 빈칸을 풀면서 실제 대사를 확인합니다.',
            emphasis: `${chunkProgressCount}/${chunkProgressTotal}`,
          }
        : {
            badge: '레벨 완료',
            title: '단어, 청크, 장면을 모두 끝냈어요',
            body: '이제 다음 레벨로 넘어갈 수 있어요.',
            emphasis: `${chunkProgressTotal}/${chunkProgressTotal || 0}`,
          };
  const nextActionCards = !wordCleared
    ? [
        {
          label: '단어 시작하기',
          href: `${baseQuizHref}?mode=word`,
          variant: 'primary' as const,
        },
        {
          label: '청크는 잠금',
          href: levelNoticeHref,
          variant: 'secondary' as const,
        },
      ]
    : !chunkCleared
      ? [
          {
            label: '청크 복습 이어하기',
            href: chunkHref,
            variant: 'primary' as const,
          },
          {
            label: '단어 다시 풀기',
            href: `${baseQuizHref}?mode=word`,
            variant: 'secondary' as const,
          },
        ]
      : !sceneCleared
        ? [
            {
              label: '장면 이어하기',
              href: sceneHref,
              variant: 'primary' as const,
            },
            {
              label: '단어 다시 풀기',
              href: `${baseQuizHref}?mode=word`,
              variant: 'secondary' as const,
            },
          ]
      : [
          {
            label: '다음 레벨 보기',
            href: `/content/${content.slug}?level=${Math.min(selectedLevel + 1, content.totalLevels)}`,
            variant: 'primary' as const,
          },
          {
            label: '단어 다시 풀기',
            href: `${baseQuizHref}?mode=word`,
            variant: 'secondary' as const,
          },
        ];
  const quizEntries = [
    {
      title: '단어',
      label: 'Word',
      href: `${baseQuizHref}?mode=word`,
      status: wordCleared ? '완료' : selectedLevelProgress.learnedWords > 0 ? '진행 중' : '대기',
      progressValue:
        selectedLevelProgress.wordCount > 0
          ? Math.min(100, Math.max(0, Math.round((selectedLevelProgress.learnedWords / selectedLevelProgress.wordCount) * 100)))
          : 0,
      description: '핵심 단어를 바로 반응하는 카드형 선택 문제로 풀어요.',
    },
    {
      title: '청크',
      label: 'Chunk',
      href: chunkHref,
      status: chunkCleared ? '완료' : wordCleared ? '진행 가능' : '잠금',
      progressValue: chunkProgressTotal > 0 ? Math.min(100, Math.max(0, Math.round((chunkProgressCount / chunkProgressTotal) * 100))) : 0,
      description: '짧은 문장 빈칸에서 영어 단어를 고르고 아래 문장 해석으로 확인해요.',
    },
    {
      title: '장면',
      label: 'Scene',
      href: sceneHref,
      status: sceneCleared ? '완료' : chunkCleared ? '진행 가능' : '잠금',
      progressValue: sceneCleared ? 100 : chunkCleared ? 50 : 0,
      description: '장면 전체 흐름 속 여러 빈칸을 순서대로 확인합니다.',
    },
  ];

  return (
    <AppShell
      subtitle="Level Detail"
      showProfile
      profileName={user?.name ?? '학습자'}
      profileLevel={`Lv. ${overallNextLevel}`}
      profileBadge={`${getProgressPercentFromLevels({
        masteredWords: progress.masteredWords,
        totalWords: content.totalWords,
        completedLevels: progress.completedLevels ?? [],
        totalLevels: content.totalLevels,
      })}%`}
    >
      <div className="scene-detail-layout">
        <div className="scene-detail-card">
          {resolvedSearchParams.notice === 'word-required' ? (
            <ContentNoticeToast message="단어를 먼저 끝내야 청크와 장면으로 갈 수 있어요. 단어 퀴즈부터 진행해 주세요." />
          ) : null}
          <div className="scene-detail-hero">
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div>
                <span className="eyebrow">{displayTitle}</span>
                <h1 style={{ fontSize: '48px', margin: '10px 0 0', letterSpacing: '-0.045em', lineHeight: 1.02 }}>
                  Level {selectedLevel} · {heroTitle}
                </h1>
                <p className="body" style={{ fontSize: '20px' }}>
                  {heroBody}
                </p>
              </div>
              <Link href={primaryAction.href as never} className="btn primary" style={{ marginTop: 8 }}>
                {primaryAction.label}
              </Link>
            </div>
          </div>

          <div className="pad">
            <h2 className="h2">학습 파이프라인</h2>
            <div className="scene-learning-flow" style={{ marginTop: 18 }}>
              {quizEntries.map((entry, index) => (
                <Link key={`${entry.title}-${index}`} href={entry.href as never} className={`scene-flow-card ${index === 1 ? 'current' : ''}`}>
                  <div className="scene-flow-top">
                    <span>{entry.title}</span>
                    <span className={`badge ${index === 0 ? 'yellow' : index === 1 ? 'blue' : 'olive'}`}>{entry.status}</span>
                  </div>
                  <h3>
                    {index === 0
                      ? `${levelWords.length}개`
                      : index === 1
                        ? `${chunkProgressCount} / ${chunkProgressTotal || 10}`
                        : entry.status}
                  </h3>
                  <p>{entry.description}</p>
                  <div className="scene-bar">
                    <i style={{ width: `${entry.progressValue}%` }} />
                  </div>
                </Link>
              ))}
            </div>

            <h2 className="h2" style={{ marginTop: 28 }}>단어 {levelWords.length}개</h2>
            <div className="word-list" style={{ marginTop: 14 }}>
              {levelWords.length > 0 ? (
                levelWords.map((word) => (
                  <div key={word.id} className="word-pill">
                    <strong>{word.word}</strong>
                  </div>
                ))
              ) : (
                <div className="word-pill">
                  <strong>표시할 단어가 없습니다</strong>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="scene-detail-aside">
          <div className="card pad">
            <span className={`badge ${!wordCleared ? 'yellow' : selectedLevelProgress.reviewDueCount > 0 ? 'blue' : 'olive'}`}>{stageSummary.badge}</span>
            <h2 className="h2" style={{ marginTop: 12 }}>{stageSummary.title}</h2>
            <p className="body">{stageSummary.body}</p>
            <div className="scene-result-actions" style={{ marginTop: 14 }}>
              <div className="btn block" aria-hidden="true">
                현재 기준 {stageSummary.emphasis}
              </div>
            </div>
          </div>
          <div className="card pad">
            <h2 className="h2">다음 액션</h2>
            <div className="scene-result-actions" style={{ marginTop: 14 }}>
              {nextActionCards.map((action) =>
                action.variant === 'primary' ? (
                  <Link key={action.label} href={action.href as never} className="btn primary block">
                    {action.label}
                  </Link>
                ) : (
                  <Link key={action.label} href={action.href as never} className="btn block">
                    {action.label}
                  </Link>
                ),
              )}
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
