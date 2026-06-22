import { AppShell } from '@/components/app-shell';
import { WordDetailActions } from '@/components/word-detail-actions';
import { prisma } from '@/lib/db';
import { notFound } from 'next/navigation';
import {
  getContentBySlug,
  getContentDisplayLabel,
  getProgressPercentFromLevels,
  getUserContentProgress,
  getUserLevelProgressSummaries,
  getNextRequiredLevel,
  getVocabularyDetailById,
} from '@/lib/content';
import { getLessonsByContentSlug, getLearningItemsByLessonId } from '@/lib/learning';
import { getSessionUserFromCookies } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightText(text: string, query: string) {
  const trimmed = query.trim();
  if (!trimmed) return text;

  const matcher = new RegExp(`(${escapeRegExp(trimmed)})`, 'ig');
  return text.split(matcher).map((part, index) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark key={`${part}-${index}`}>{part}</mark>
    ) : (
      <span key={`${part}-${index}`}>{part}</span>
    ),
  );
}

function getLessonTitle(lesson?: { sceneName?: string | null; title?: string | null; rawScript?: string | null }) {
  const firstLine = lesson?.rawScript
    ?.split('\n')
    .map((line) => line.trim())
    .find(Boolean)
    ?.replace(/^[A-Za-z]+\s*:\s*/, '')
    .trim();

  if (firstLine) {
    return firstLine.length > 120 ? `${firstLine.slice(0, 117)}...` : firstLine;
  }

  return lesson?.sceneName ?? lesson?.title ?? '연결된 장면 없음';
}

function getSourceLabel(sourceType?: string) {
  if (!sourceType) return '학습 자료';
  if (sourceType === 'movie_script') return '영화 대본';
  if (sourceType === 'youtube_script') return '유튜브 대본';
  if (sourceType === 'interview_script') return '인터뷰 대본';
  return sourceType.replaceAll('_', ' ');
}

export default async function WordDetailPage({
  params,
}: {
  params: Promise<{ wordId: string }>;
}) {
  const { wordId } = await params;
  const user = await getSessionUserFromCookies();
  const fetchedWord = await getVocabularyDetailById(wordId);
  if (!fetchedWord) {
    notFound();
  }
  const word = fetchedWord;
  const content = await getContentBySlug(word.contentSlug);
  const progress = content ? await getUserContentProgress(content.id, user?.id) : null;
  const levelSummaries = content ? await getUserLevelProgressSummaries(content.id, user?.id) : [];
  const nextRequiredLevel = getNextRequiredLevel(levelSummaries, content?.totalLevels ?? 1);
  const selectedLevelSummary = levelSummaries.find((entry) => entry.level === word.level) ?? null;
  const levelWordCompleted = Boolean(selectedLevelSummary?.wordCompleted);
  const levelChunkCompleted = Boolean(selectedLevelSummary?.chunkCompleted);
  const quizBaseHref = word.contentSlug ? `/content/${word.contentSlug}/quiz/${word.level}` : '/review';
  const wordQuizHref = `${quizBaseHref}?mode=word`;
  const chunkHref = levelWordCompleted ? `${quizBaseHref}?mode=chunk` : `/content/${word.contentSlug}?level=${word.level}&notice=word-required`;
  const sceneHref = levelChunkCompleted ? `${quizBaseHref}?mode=scene` : `/content/${word.contentSlug}?level=${word.level}&notice=word-required`;
  const wordProgress = user
    ? await prisma.userVocabularyProgress.findUnique({
        where: {
          userId_vocabularyItemId: {
            userId: user.id,
            vocabularyItemId: word.id,
          },
        },
      })
    : null;
  const studyCount = (wordProgress?.correctCount ?? 0) + (wordProgress?.wrongCount ?? 0);
  const lastStudiedAt = wordProgress?.lastStudiedAt ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(wordProgress.lastStudiedAt) : '아직 없음';
  const nextReviewAt = wordProgress?.nextReviewAt ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(wordProgress.nextReviewAt) : '아직 없음';
  const lessons = content ? await getLessonsByContentSlug(word.contentSlug) : [];
  const relatedLesson = lessons.find((lesson) => lesson.orderIndex === word.level) ?? lessons[lessons.length - 1] ?? lessons[0] ?? null;
  const lessonItems = relatedLesson ? await getLearningItemsByLessonId(relatedLesson.id) : [];
  const matchingItem = lessonItems.find((item) => item.text.trim().toLowerCase() === word.word.trim().toLowerCase()) ?? lessonItems.find((item) => item.text.toLowerCase().includes(word.word.trim().toLowerCase())) ?? null;
  const contentLabel = content ? getContentDisplayLabel(content.slug, content.title) : word.contentTitle;
  const sceneTitle =
    matchingItem?.originalLine?.trim() ||
    matchingItem?.exampleEn?.trim() ||
    (relatedLesson ? getLessonTitle(relatedLesson) : '') ||
    word.contentTitle ||
    '연결된 장면 없음';
  const sceneBody =
    matchingItem?.sceneKo ??
    matchingItem?.contextMeaningKo ??
    (relatedLesson ? `${getSourceLabel(relatedLesson.sourceType)} · ${relatedLesson.topic ?? '문맥을 따라 다시 학습합니다.'}` : '이 단어와 연결된 장면을 아직 찾지 못했습니다.');
  const exampleEnglish = matchingItem?.originalLine ?? matchingItem?.exampleEn ?? word.exampleEn ?? '';
  const exampleKorean = matchingItem?.exampleKo ?? word.exampleKo ?? '';
  const definitionText = word.nuanceKo ?? matchingItem?.nuanceKo ?? '공식적으로 직업 활동을 멈춘 상태';
  const profilePercent = content
    ? getProgressPercentFromLevels({
        masteredWords: progress?.masteredWords ?? 0,
        totalWords: content.totalWords,
        completedLevels: progress?.completedLevels ?? [],
        totalLevels: content.totalLevels,
      })
    : 0;
  const profileLevel = `Lv. ${nextRequiredLevel}`;

  return (
    <AppShell subtitle="단어 상세" showProfile profileName={user?.name ?? '학습자'} profileLevel={profileLevel} profileBadge={`${profilePercent}%`}>
      <div className="scene-word-detail">
        <div className="scene-detail-card">
          <div className="scene-detail-hero">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-4">
                <span className="eyebrow">{contentLabel}</span>
                <div className="space-y-2">
                  <h1 className="text-[clamp(2.8rem,5vw,4.8rem)] font-semibold leading-[0.98] tracking-[-0.05em]">
                    {word.word}
                  </h1>
                  <p className="body text-[18px] sm:text-[20px]">
                    {word.ipa || '/rɪˈtaɪərd/'} · {word.meaningKo}
                  </p>
                </div>
                <WordDetailActions
                  primaryHref={wordQuizHref}
                  primaryLabel={levelWordCompleted || studyCount > 0 ? '단어 다시 풀기' : '단어부터 시작'}
                  wordId={word.id}
                  wordText={word.word}
                  initialStarred={Boolean(wordProgress?.starred)}
                />
              </div>
              <div className="scene-chip yellow h-fit">{word.partOfSpeech || '형용사'}</div>
            </div>
          </div>

          <div className="grid gap-6 px-6 pb-6 sm:px-7 sm:pb-7">
            <section className="word-section">
              <h2 className="h2">정의</h2>
              <p className="body">뉘앙스: {definitionText}</p>
            </section>

            <section className="word-section">
              <h2 className="h2">청크 예문</h2>
              <p className="body">{exampleEnglish ? highlightText(exampleEnglish, word.word) : '예문이 아직 없습니다.'}</p>
              {exampleKorean ? <p className="body mt-2 text-muted">{exampleKorean}</p> : null}
            </section>

            <section className="word-section">
              <h2 className="h2">장면</h2>
              <p className="body">{sceneTitle}</p>
              <p className="body mt-2 text-muted">{sceneBody}</p>
            </section>

            <section className="word-section">
              <h2 className="h2">메모</h2>
              <p className="body">
                현재 레벨 {word.level} · 전체 레벨 기준 {nextRequiredLevel}까지 진행 중
                <br />
                총 학습 {studyCount}회 · 마지막 학습 {lastStudiedAt} · 다음 복습 {nextReviewAt}
              </p>
            </section>
          </div>
        </div>

        <aside className="scene-detail-aside">
          <div className="card pad">
            <h3>학습 기록</h3>
            <p className="body">
              학습 횟수 {studyCount}회<br />
              맞힌 횟수 {wordProgress?.correctCount ?? 0}회<br />
              틀린 횟수 {wordProgress?.wrongCount ?? 0}회<br />
              마지막 학습 {lastStudiedAt}<br />
              복습 예정 {nextReviewAt}
            </p>
          </div>
          <div className="card pad">
            <h3>다음 액션</h3>
            <p className="body">
              {levelChunkCompleted
                ? '청크까지 끝냈다면 장면으로 넘어갈 수 있어요.'
                : levelWordCompleted
                  ? '현재 단어를 끝냈다면 청크로 넘어갈 수 있어요.'
                  : '단어를 먼저 끝내야 청크와 장면으로 갈 수 있어요.'}
            </p>
            <div className="scene-result-actions" style={{ marginTop: 14 }}>
              <a href={wordQuizHref} className="btn primary block">
                단어 다시 풀기
              </a>
              {levelWordCompleted ? (
                <a href={chunkHref} className="btn block">
                  청크 이동
                </a>
              ) : (
                <a href={chunkHref} className="btn block">
                  단어 먼저 완료
                </a>
              )}
              {levelChunkCompleted ? (
                <a href={sceneHref} className="btn block">
                  장면 이동
                </a>
              ) : (
                <button type="button" className="btn block" disabled>
                  청크 먼저 완료
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
