import { notFound, redirect } from 'next/navigation';

import { getContentBySlug, getUserContentProgress, getVocabularyByLevel, getContentDisplayLabel, getUserLevelProgressSummaries, getNextRequiredLevel } from '@/lib/content';
import { getLessonsByContentSlug, getLearningItemsByLessonId } from '@/lib/learning';
import { getSessionUserFromCookies } from '@/lib/auth';
import { getUserSettingsFromCookies } from '@/lib/user-settings-server';
import { buildSceneTranslationHint } from '@/lib/scene-translation';
import { buildPromptSentenceSource } from '@/lib/script-window';
import QuizRunner from './QuizRunner';

export const dynamic = 'force-dynamic';

const FALLBACK_DISTRACTOR_WORDS = [
  'another',
  'different',
  'extra',
  'notice',
  'signal',
  'moment',
  'reason',
  'system',
  'result',
  'detail',
  'simple',
  'common',
];

function buildModeChoices(currentWord: { id: string; word: string; meaningKo: string; partOfSpeech?: string | null }, allWords: Array<{ id: string; word: string; meaningKo: string; partOfSpeech?: string | null }>) {
  const candidates = allWords.filter((item) => item.id !== currentWord.id);
  const targetText = currentWord.word.toLowerCase();

  if (candidates.length === 0) {
    return [
      { id: `${currentWord.id}-choice-1`, choiceText: targetText, isCorrect: true },
      { id: `${currentWord.id}-choice-2`, choiceText: 'another', isCorrect: false },
      { id: `${currentWord.id}-choice-3`, choiceText: 'different', isCorrect: false },
      { id: `${currentWord.id}-choice-4`, choiceText: 'extra', isCorrect: false },
    ];
  }

  const seed = currentWord.id
    .split('')
    .reduce((acc, char) => (acc * 33 + char.charCodeAt(0)) % 9973, currentWord.word.length + currentWord.meaningKo.length);
  const offset = seed % candidates.length;
  const rotated = [...candidates.slice(offset), ...candidates.slice(0, offset)];
  const preferred = rotated.filter((item) => item.partOfSpeech === currentWord.partOfSpeech);
  const pool = [...preferred, ...rotated.filter((item) => !preferred.some((candidate) => candidate.id === item.id))];
  const uniqueDistractors: Array<{ id: string; choiceText: string; isCorrect: boolean }> = [];
  const seenTexts = new Set<string>([targetText]);

  for (const item of pool) {
    const choiceText = item.word.toLowerCase();
    if (choiceText === targetText || seenTexts.has(choiceText)) continue;
    seenTexts.add(choiceText);
    uniqueDistractors.push({
      id: item.id,
      choiceText,
      isCorrect: false,
    });
    if (uniqueDistractors.length === 3) break;
  }

  while (uniqueDistractors.length < 3) {
    const fallbackText =
      FALLBACK_DISTRACTOR_WORDS.find(
        (candidate) =>
          candidate !== targetText &&
          !seenTexts.has(candidate) &&
          !candidates.some((item) => item.word.toLowerCase() === candidate),
      ) ?? `zz-choice-${uniqueDistractors.length + 1}`;
    if (!seenTexts.has(fallbackText)) {
      seenTexts.add(fallbackText);
    }
    uniqueDistractors.push({
      id: `${currentWord.id}-fallback-${uniqueDistractors.length}`,
      choiceText: fallbackText,
      isCorrect: false,
    });
  }

  return [
    ...uniqueDistractors.slice(0, 3),
    {
      id: currentWord.id,
      choiceText: targetText,
      isCorrect: true,
    },
  ];
}

export default async function QuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ contentSlug: string; level: string }>;
  searchParams?: Promise<{ mode?: string }>;
}) {
  const { contentSlug, level } = await params;
  const resolvedSearchParams = (await (searchParams ?? Promise.resolve({}))) as { mode?: string };
  const content = await getContentBySlug(contentSlug);
  const levelNumber = Number(level);
  const mode = resolvedSearchParams.mode === 'chunk' || resolvedSearchParams.mode === 'scene' ? resolvedSearchParams.mode : 'word';

  if (!content || Number.isNaN(levelNumber)) {
    notFound();
  }
  const displayTitle = getContentDisplayLabel(content.slug, content.title);

  const user = await getSessionUserFromCookies();
  const settings = await getUserSettingsFromCookies();
  const progress = await getUserContentProgress(content.id, user?.id);
  const levelSummaries = await getUserLevelProgressSummaries(content.id, user?.id);
  const nextRequiredLevel = getNextRequiredLevel(levelSummaries, content.totalLevels);
  const targetLevelSummary = levelSummaries.find((entry) => entry.level === levelNumber);
  const wordLevelCompleted = Boolean(targetLevelSummary?.wordCompleted);
  const lessons = await getLessonsByContentSlug(content.slug);
  const targetLesson = lessons.find((lesson) => lesson.orderIndex === levelNumber) ?? null;
  const lessonItems = targetLesson ? await getLearningItemsByLessonId(targetLesson.id) : [];

  if (levelNumber > nextRequiredLevel) {
    redirect(`/content/${content.slug}?level=${nextRequiredLevel}`);
  }

  if (mode !== 'word' && !wordLevelCompleted) {
    redirect(`/content/${content.slug}?level=${levelNumber}&notice=word-required`);
  }

  const words = await getVocabularyByLevel(content.id, levelNumber);
  const allVocabularyWords = (await Promise.all(
    Array.from({ length: content.totalLevels }, (_, index) => getVocabularyByLevel(content.id, index + 1)),
  )).flat();
  const normalizedAllWords = allVocabularyWords.map((word) => ({
    id: word.id,
    word: word.word,
    meaningKo: word.meaningKo,
    partOfSpeech: word.partOfSpeech ?? undefined,
  }));
  const enrichedWords = words.map((word) => {
    const matchingItem =
      lessonItems.find((item) => item.text.trim().toLowerCase() === word.word.trim().toLowerCase()) ??
      lessonItems.find((item) => item.text.trim().toLowerCase().includes(word.word.trim().toLowerCase())) ??
      null;
    const promptSentenceEn = buildPromptSentenceSource({
      rawScript: targetLesson?.rawScript ?? null,
      originalLine: matchingItem?.originalLine ?? null,
      exampleEn: matchingItem?.exampleEn ?? word.exampleEn ?? null,
      word: word.word,
      mode: mode === 'scene' ? 'scene' : 'chunk',
    });
    const chunkTranslationHint = buildSceneTranslationHint({
      sceneKo: matchingItem?.exampleKo ?? word.exampleKo ?? undefined,
      exampleKo: matchingItem?.exampleKo ?? word.exampleKo ?? undefined,
      originalLine: matchingItem?.originalLine ?? undefined,
      exampleEn: matchingItem?.exampleEn ?? word.exampleEn,
      contextMeaningKo: matchingItem?.contextMeaningKo ?? undefined,
      meaningKo: matchingItem?.meaningKo ?? word.meaningKo,
      word: word.word,
    });
    const sceneTranslationHint = buildSceneTranslationHint({
      sceneKo: matchingItem?.sceneKo ?? undefined,
      exampleKo: matchingItem?.exampleKo ?? undefined,
      originalLine: promptSentenceEn,
      exampleEn: promptSentenceEn || matchingItem?.originalLine || word.exampleEn,
      contextMeaningKo: matchingItem?.contextMeaningKo ?? undefined,
      meaningKo: matchingItem?.meaningKo ?? word.meaningKo,
      word: word.word,
    });

    return {
      ...word,
      choices:
        mode === 'word'
          ? word.choices
          : buildModeChoices(
              {
                id: word.id,
                word: word.word,
                meaningKo: word.meaningKo,
                partOfSpeech: word.partOfSpeech ?? undefined,
              },
              normalizedAllWords,
            ),
      exampleKo: matchingItem?.exampleKo ?? word.exampleKo,
      promptSentenceEn,
      sceneKo: mode === 'scene' ? sceneTranslationHint : chunkTranslationHint,
      contextMeaningKo: matchingItem?.contextMeaningKo ?? undefined,
      originalLine: matchingItem?.originalLine ?? undefined,
    };
  });

  return (
    <main className="quiz-page">
      <QuizRunner
        contentId={content.id}
        contentSlug={content.slug}
        contentTitle={displayTitle}
        level={levelNumber}
        totalLevels={content.totalLevels}
        words={enrichedWords}
        mode={mode}
        timerSeconds={settings.quizTimerSeconds}
      />
    </main>
  );
}
