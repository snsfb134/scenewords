import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import type { PrismaClient } from '@prisma/client';
import type { VocabularySummary } from '../lib/types';

let prisma: PrismaClient | undefined;

function buildModeChoices(currentWord: VocabularySummary, allWords: VocabularySummary[]) {
  const candidates = allWords.filter((item) => item.id !== currentWord.id);
  if (candidates.length === 0) {
    return [{ id: currentWord.id, choiceText: currentWord.word, isCorrect: true }];
  }

  const seed = currentWord.id
    .split('')
    .reduce((acc, char) => (acc * 33 + char.charCodeAt(0)) % 9973, currentWord.word.length + currentWord.meaningKo.length);
  const offset = seed % candidates.length;
  const rotated = [...candidates.slice(offset), ...candidates.slice(0, offset)];
  const preferred = rotated.filter((item) => item.partOfSpeech === currentWord.partOfSpeech);
  const pool = [...preferred, ...rotated.filter((item) => !preferred.some((candidate) => candidate.id === item.id))];
  const distractors = pool.slice(0, 3);
  return [...distractors, currentWord]
    .slice(0, 4)
    .map((item) => ({
      id: item.id,
      choiceText: item.word,
      isCorrect: item.id === currentWord.id,
    }));
}

async function main() {
  console.log('[qa] reset and seed local database');
  execFileSync('node', ['scripts/setup-local-db.mjs'], { stdio: 'inherit' });

  const dbMod = await import('../lib/db');
  const { getContents, getContentBySlug, getLevelSummaries, getReviewWords, getUserContentProgress, getVocabularyByLevel } =
    await import('../lib/content');
  const { getLessonBySlug, getLessonsByContentSlug, getLearningGroupsByLessonId, getLearningItemsByLessonId } =
    await import('../lib/learning');
  const { submitQuizAnswer } = await import('../lib/quiz');
  prisma = dbMod.prisma;

  const tester = await prisma.user.findUnique({
    where: { email: 'jerry@scenewords.test' },
  });
  assert.ok(tester, 'expected seeded tester user');

  console.log('[qa] verify dashboard contents');
  const contents = await getContents();
  const contentSlugs = contents.map((content) => content.slug);
  assert.ok(contentSlugs.includes('intern'), 'expected intern deck in contents');
  assert.ok(contentSlugs.includes('kelly-sample'), 'expected kelly-sample deck in contents');

  const intern = await getContentBySlug('intern');
  assert.ok(intern, 'expected intern content');

  console.log('[qa] smoke test internal study data');
  const lessons = await getLessonsByContentSlug(intern.slug);
  assert.ok(lessons.length > 0, 'expected at least one lesson');

  const firstLesson = await getLessonBySlug(intern.slug, lessons[0].slug);
  assert.ok(firstLesson, 'expected first lesson');

  const groups = await getLearningGroupsByLessonId(firstLesson.id);
  const items = await getLearningItemsByLessonId(firstLesson.id);
  assert.ok(groups.length > 0, 'expected study groups');
  assert.ok(items.length > 0, 'expected study items');

  console.log('[qa] smoke test fallback content');
  const kelly = await getContentBySlug('kelly-sample');
  assert.ok(kelly, 'expected fallback content');
  assert.ok((await getLessonsByContentSlug(kelly.slug)).length > 0, 'expected fallback study groups');
  assert.ok((await getLevelSummaries(kelly.id)).length > 0, 'expected fallback level summaries');
  assert.ok((await getVocabularyByLevel(kelly.id, 1)).length > 0, 'expected fallback quiz words');
  assert.ok((await getReviewWords(kelly.id)).length > 0, 'expected fallback review words');

  console.log('[qa] run full quiz loop across every intern level');
  const totalLevels = (await getLevelSummaries(intern.id, tester.id)).length;
  const firstLevelWords = await getVocabularyByLevel(intern.id, 1);
  for (let level = 1; level <= totalLevels; level += 1) {
    const summary: Awaited<ReturnType<typeof getLevelSummaries>>[number] | undefined = (
      await getLevelSummaries(intern.id, tester.id)
    ).find((entry) => entry.level === level);
    assert.ok(summary, `expected level summary for level ${level}`);
    const progressBefore = await getUserContentProgress(intern.id, tester.id);
    assert.equal(summary.status, level <= progressBefore.unlockedLevel ? 'open' : 'locked');

    const words = await getVocabularyByLevel(intern.id, level);
    assert.ok(words.length > 0, `expected words at level ${level}`);

    for (let index = 0; index < words.length; index += 1) {
      const word = words[index];
      const correctChoice = word.choices.find((choice) => choice.isCorrect);
      assert.ok(correctChoice, `expected a correct choice for ${word.word}`);

      const result = await submitQuizAnswer({
        contentId: intern.id,
        level,
        studyMode: 'word',
        vocabularyItemId: word.id,
        selectedChoiceId: correctChoice.id,
        userId: tester.id,
        choices: word.choices,
      });

      assert.ok(result.persisted, `expected persisted quiz result for ${word.word}`);
      assert.ok(result.isCorrect, `expected correct answer for ${word.word}`);
      if (index === words.length - 1) {
        assert.ok(result.sessionCompleted, `expected completed session for level ${level}`);
      }
    }

    const progress = await getUserContentProgress(intern.id, tester.id);
    assert.equal(
      progress.unlockedLevel,
      Math.min(level + 1, totalLevels),
      `expected unlocked level after clearing level ${level}`,
    );
    assert.equal(progress.currentLevel, Math.min(level + 1, totalLevels));
  }

  console.log('[qa] smoke test chunk and scene flow on level 1');
  for (const studyMode of ['chunk', 'scene'] as const) {
    for (const word of firstLevelWords) {
      const promptChoices = buildModeChoices(word, firstLevelWords);
      const correctChoice = promptChoices.find((choice) => choice.isCorrect);
      assert.ok(correctChoice, `expected a correct choice for ${word.word} in ${studyMode}`);

      const result = await submitQuizAnswer({
        contentId: intern.id,
        level: 1,
        studyMode,
        vocabularyItemId: word.id,
        selectedChoiceId: correctChoice.id,
        userId: tester.id,
        choices: promptChoices,
      });

      assert.ok(result.persisted, `expected persisted quiz result for ${word.word} in ${studyMode}`);
      assert.ok(result.isCorrect, `expected correct answer for ${word.word} in ${studyMode}`);
      if (word.id === firstLevelWords[firstLevelWords.length - 1]?.id) {
        assert.ok(result.sessionCompleted, `expected completed ${studyMode} session for level 1`);
      }
    }
  }

  const levelOneSummary = (await getLevelSummaries(intern.id, tester.id)).find((entry) => entry.level === 1);
  assert.ok(levelOneSummary?.chunkCompleted, 'expected level 1 chunk completion after chunk smoke test');
  assert.ok(levelOneSummary?.sceneCompleted, 'expected level 1 scene completion after scene smoke test');

  const finalProgress = await prisma.userContentProgress.findUnique({
    where: {
      userId_contentId: {
        userId: tester.id,
        contentId: intern.id,
      },
    },
  });

  assert.ok(finalProgress, 'expected persisted progress row');
  assert.equal(finalProgress?.currentLevel, totalLevels);
  assert.equal(finalProgress?.unlockedLevel, totalLevels);

  const completedLevels = JSON.parse(finalProgress?.completedLevels ?? '[]') as number[];
  assert.equal(completedLevels.length, totalLevels, 'expected all levels completed');

  const reviewWords = await getReviewWords(intern.id);
  assert.equal(reviewWords.length, 9, 'expected 9 review words');

  console.log('[qa] final summary');
  console.log(`  contents: ${contentSlugs.join(', ')}`);
  console.log(`  completed levels: ${completedLevels.join(', ')}`);
  console.log(`  review words: ${reviewWords.length}`);
  console.log('[qa] passed');
}

main()
  .catch((error) => {
    console.error('[qa] failed');
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma?.$disconnect();
  });
