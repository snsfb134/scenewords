import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildSceneTranslationHint } from '../lib/scene-translation';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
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

type QuizChoice = {
  id: string;
  choiceText: string;
  isCorrect: boolean;
};

type QuizWord = {
  id: string;
  word: string;
  meaningKo: string;
  partOfSpeech?: string | null;
  sceneKo?: string | null;
  originalLine?: string | null;
  promptSentenceEn?: string | null;
  exampleEn?: string | null;
  exampleKo?: string | null;
  contextMeaningKo?: string | null;
  choices: QuizChoice[];
};

type FullQuizWord = QuizWord & {
  sceneKo?: string | null;
  originalLine?: string | null;
  promptSentenceEn?: string | null;
  exampleEn?: string | null;
  exampleKo?: string | null;
  contextMeaningKo?: string | null;
};

function buildWordChoices(currentWord: QuizWord, allWords: QuizWord[]) {
  const candidates = allWords.filter((item) => item.id !== currentWord.id);
  if (candidates.length === 0) {
    return [
      { id: `${currentWord.id}-correct`, choiceText: currentWord.word.toLowerCase(), isCorrect: true },
      { id: `${currentWord.id}-fallback-1`, choiceText: 'another', isCorrect: false },
      { id: `${currentWord.id}-fallback-2`, choiceText: 'different', isCorrect: false },
      { id: `${currentWord.id}-fallback-3`, choiceText: 'extra', isCorrect: false },
    ];
  }

  const seed = currentWord.id
    .split('')
    .reduce((acc, char) => (acc * 33 + char.charCodeAt(0)) % 9973, currentWord.word.length + currentWord.meaningKo.length);
  const offset = seed % candidates.length;
  const rotated = [...candidates.slice(offset), ...candidates.slice(0, offset)];
  const preferred = rotated.filter((item) => item.partOfSpeech === currentWord.partOfSpeech);
  const pool = [...preferred, ...rotated.filter((item) => !preferred.some((candidate) => candidate.id === item.id))];
  const targetText = currentWord.word.toLowerCase();
  const uniqueDistractors: QuizChoice[] = [];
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
        (candidate) => candidate !== targetText && !seenTexts.has(candidate) && !candidates.some((item) => item.word.toLowerCase() === candidate),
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

function assertWordChoiceQuality(word: QuizWord, allWords: QuizWord[]) {
  const choices = buildWordChoices(word, allWords);
  assert.equal(choices.length, 4, `expected 4 choices for ${word.word}`);
  assert.equal(new Set(choices.map((choice) => choice.choiceText)).size, 4, `expected unique choices for ${word.word}`);
  assert.ok(choices.every((choice) => choice.choiceText === choice.choiceText.toLowerCase()), `expected lowercase choices for ${word.word}`);
  assert.ok(choices.some((choice) => choice.isCorrect), `expected a correct choice for ${word.word}`);
  assert.ok(choices.find((choice) => choice.isCorrect)?.choiceText === word.word.toLowerCase(), `expected correct word to match lowercased target for ${word.word}`);
}

function assertTranslationHintQuality(word: QuizWord, mode: 'chunk' | 'scene') {
  const hint = buildSceneTranslationHint({
    sceneKo: word.sceneKo ?? null,
    exampleKo: word.exampleKo ?? null,
    originalLine: word.originalLine ?? null,
    exampleEn: word.promptSentenceEn ?? word.originalLine ?? word.exampleEn ?? null,
    contextMeaningKo: word.contextMeaningKo ?? null,
    meaningKo: word.meaningKo ?? null,
    word: word.word,
  }).trim();

  assert.ok(hint.length > 0, `expected translation hint for ${mode}:${word.word}`);
  const genericPattern = /(장면|문장) 해석을 불러오는 중입니다|의미로 쓰임|뜻으로 쓰임|문맥에서 현재 빈칸|해석: 번역/i;
  assert.ok(!genericPattern.test(hint), `expected non-generic translation hint for ${mode}:${word.word}`);

  if (word.exampleKo) {
    assert.notEqual(hint, word.exampleKo.trim(), `expected hint not to collapse to example translation for ${mode}:${word.word}`);
  }
}

function assertTranslationPatternCases() {
  const cases: Array<{
    input: Parameters<typeof buildSceneTranslationHint>[0];
    expectedIncludes: string;
    label: string;
  }> = [
    {
      label: 'translation-prefix-with-quote',
      input: {
        originalLine: 'Translation, "Believe me, I\'ve tried everything."',
        meaningKo: '번역',
        word: 'believe',
      },
      expectedIncludes: '믿어줘요',
    },
    {
      label: 'double-quote-sentence',
      input: {
        originalLine: '"I\'m retired, and my wife is dead."',
        meaningKo: '은퇴',
        word: 'retired',
      },
      expectedIncludes: '은퇴했고',
    },
    {
      label: 'split-multi-sentence',
      input: {
        originalLine: "Don't talk figures with them. Ben: How do I spend the rest of my days?",
        meaningKo: '말하다',
        word: 'figures',
      },
      expectedIncludes: '숫자 얘기는 하지 마',
    },
    {
      label: 'scene-ko-direct',
      input: {
        sceneKo: '저는 은퇴했고, 아내도 세상을 떠났습니다.',
        meaningKo: '은퇴',
        word: 'retired',
      },
      expectedIncludes: '은퇴했고',
    },
  ];

  for (const testCase of cases) {
    const hint = buildSceneTranslationHint(testCase.input).trim();
    assert.ok(hint.length > 0, `expected hint for ${testCase.label}`);
    assert.ok(hint.includes(testCase.expectedIncludes), `expected hint for ${testCase.label} to include ${testCase.expectedIncludes}`);
  }
}

async function main() {
  console.log('[qa-result] reset local database');
  execFileSync('node', ['scripts/setup-local-db.mjs'], { stdio: 'inherit' });

  const dbMod = await import('../lib/db');
  const { getContentBySlug, getLatestQuizSession, getLevelSummaries, getVocabularyByLevel } = await import('../lib/content');
  const { submitQuizAnswer } = await import('../lib/quiz');

  const prisma = dbMod.prisma;
  const tester = await prisma.user.findUnique({
    where: { email: 'jerry@scenewords.test' },
  });
  assert.ok(tester, 'expected seeded tester user');

  const intern = await getContentBySlug('intern');
  assert.ok(intern, 'expected intern content');

  const normalizedDraft = JSON.parse(
    await readFile(path.join(process.cwd(), 'data', 'intern-extraction-normalized.json'), 'utf8'),
  ) as {
    lessons: Array<{
      lessonSlug: string;
      wordItems?: Array<{
        text: string;
        meaningKo: string;
        sceneKo?: string | null;
        originalLine?: string | null;
        exampleEn?: string | null;
        exampleKo?: string | null;
        contextMeaningKo?: string | null;
      }>;
    }>;
  };

  assertTranslationPatternCases();

  const allNormalizedWords = normalizedDraft.lessons.flatMap((lesson) =>
    (lesson.wordItems ?? []).map((item) => ({
      id: `${item.text}:${item.originalLine ?? item.exampleEn ?? item.sceneKo ?? 'missing'}`,
      word: item.text,
      meaningKo: item.meaningKo,
      sceneKo: item.sceneKo ?? null,
      originalLine: item.originalLine ?? null,
      exampleEn: item.exampleEn ?? null,
      exampleKo: item.exampleKo ?? null,
      contextMeaningKo: item.contextMeaningKo ?? null,
      choices: [],
    })),
  ) as QuizWord[];

  const totalLevels = (await getLevelSummaries(intern.id, tester.id)).length;
  assert.ok(totalLevels > 0, 'expected at least one level for word choice scan');

  let validatedWordCount = 0;
  for (let level = 1; level <= totalLevels; level += 1) {
    const words = (await getVocabularyByLevel(intern.id, level)) as QuizWord[];
    assert.ok(words.length > 0, `expected words for level ${level} during full validation`);
    for (const word of words) {
      assertWordChoiceQuality(word, allNormalizedWords);
      validatedWordCount += 1;
    }
  }

  console.log(`[qa-result] validated word choices for ${validatedWordCount} items across ${totalLevels} levels`);

  console.log('[qa-result] run word-mode regression across levels 1 to 5');
  for (let level = 1; level <= 5; level += 1) {
    const words = (await getVocabularyByLevel(intern.id, level)) as QuizWord[];
    assert.ok(words.length > 0, `expected words for level ${level}`);

    const firstWord = words[0];
    const wrongChoice = firstWord.choices.find((choice) => !choice.isCorrect) ?? firstWord.choices[0];
    assert.ok(wrongChoice && !wrongChoice.isCorrect, `expected wrong choice for level ${level}`);

    for (const [index, word] of words.entries()) {
      const correctChoice = word.choices.find((choice) => choice.isCorrect);
      assert.ok(correctChoice, `expected correct choice for ${word.word} on level ${level}`);

      const selectedChoiceId = index === 0 ? wrongChoice.id : correctChoice.id;
      const result = await submitQuizAnswer({
        contentId: intern.id,
        level,
        studyMode: 'word',
        vocabularyItemId: word.id,
        selectedChoiceId,
        userId: tester.id,
        choices: word.choices,
      });

      assert.ok(result.persisted, `expected persisted result for level ${level}, word ${word.word}`);
      if (index === 0) {
        assert.equal(result.isCorrect, false, `expected first answer on level ${level} to be wrong`);
      } else {
        assert.equal(result.isCorrect, true, `expected correct answer for level ${level}, word ${word.word}`);
      }

      await sleep(1100);
    }

    const session = await getLatestQuizSession({
      userId: tester.id,
      contentId: intern.id,
      studyMode: 'word',
      completedOnly: true,
    });

    assert.ok(session, `expected completed session for level ${level}`);
    assert.equal(session.level, level, `expected latest session to be level ${level}`);
    assert.equal(session.wrongCount > 0, true, `expected at least one wrong answer on level ${level}`);
    assert.equal(session.correctCount < session.totalCount, true, `expected accuracy below 100 on level ${level}`);
    assert.ok(session.averageResponseSeconds > 0, `expected average response to be recorded on level ${level}`);
    assert.ok(session.missedItems.length > 0, `expected missed items on level ${level}`);

    console.log(
      `[qa-result] level ${level}: correct=${session.correctCount} wrong=${session.wrongCount} total=${session.totalCount} avg=${session.averageResponseSeconds}s`,
    );
  }

  console.log('[qa-result] run chunk and scene regression on level 1');
  const levelOneWordsForModes = (await getVocabularyByLevel(intern.id, 1)) as QuizWord[];
  for (const word of levelOneWordsForModes) {
    const match = allNormalizedWords.find((item) => item.word === word.word) ?? word;
    assertTranslationHintQuality(match, 'chunk');
    assertTranslationHintQuality(match, 'scene');
  }
  for (const studyMode of ['chunk', 'scene'] as const) {
    for (const [index, word] of levelOneWordsForModes.entries()) {
      const promptChoices = buildWordChoices(word, levelOneWordsForModes);
      const correctChoice = promptChoices.find((choice) => choice.isCorrect);
      assert.ok(correctChoice, `expected correct choice for ${word.word} in ${studyMode}`);

      const result = await submitQuizAnswer({
        contentId: intern.id,
        level: 1,
        studyMode,
        vocabularyItemId: word.id,
        selectedChoiceId: correctChoice.id,
        userId: tester.id,
        choices: promptChoices,
      });

      assert.ok(result.persisted, `expected persisted ${studyMode} result for ${word.word}`);
      assert.ok(result.isCorrect, `expected correct ${studyMode} answer for ${word.word}`);
      if (index === levelOneWordsForModes.length - 1) {
        assert.ok(result.sessionCompleted, `expected completed ${studyMode} session on level 1`);
      }

      await sleep(1100);
    }
  }

  const chunkSession = await getLatestQuizSession({
    userId: tester.id,
    contentId: intern.id,
    studyMode: 'chunk',
    completedOnly: true,
  });
  const sceneSession = await getLatestQuizSession({
    userId: tester.id,
    contentId: intern.id,
    studyMode: 'scene',
    completedOnly: true,
  });

  assert.ok(chunkSession, 'expected completed chunk session on level 1');
  assert.ok(sceneSession, 'expected completed scene session on level 1');
  assert.equal(chunkSession.level, 1, 'expected chunk session to be level 1');
  assert.equal(sceneSession.level, 1, 'expected scene session to be level 1');
  assert.ok(chunkSession.averageResponseSeconds > 0, 'expected chunk average response to be recorded');
  assert.ok(sceneSession.averageResponseSeconds > 0, 'expected scene average response to be recorded');

  console.log('[qa-result] run translation hint quality across all levels');
  const translatedWords = normalizedDraft.lessons.flatMap((lesson) => lesson.wordItems ?? []);
  assert.ok(translatedWords.length > 0, 'expected translated words to scan');
  for (const item of translatedWords) {
    const match = allNormalizedWords.find((entry) => entry.word === item.text) ?? {
      id: `${item.text}:${item.originalLine ?? item.exampleEn ?? item.sceneKo ?? 'missing'}`,
      word: item.text,
      meaningKo: item.meaningKo,
      sceneKo: item.sceneKo ?? null,
      originalLine: item.originalLine ?? null,
      exampleEn: item.exampleEn ?? null,
      exampleKo: item.exampleKo ?? null,
      contextMeaningKo: item.contextMeaningKo ?? null,
      choices: [],
    };
    assertTranslationHintQuality(match, 'chunk');
    assertTranslationHintQuality(match, 'scene');
  }

  console.log('[qa-result] passed');

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error('[qa-result] failed');
  console.error(error);
  process.exitCode = 1;
});
