import assert from 'node:assert/strict';
import test from 'node:test';

import { prisma } from '../lib/db';
import { getContentBySlug, getVocabularyByLevel } from '../lib/content';
import { getLessonsByContentSlug, getLearningItemsByLessonId } from '../lib/learning';
import { buildSceneTranslationHint } from '../lib/scene-translation';
import { buildPromptSentenceSource } from '../lib/script-window';

test('word quiz choices stay unique and aligned with meaning', async () => {
  try {
    const content = await getContentBySlug('intern');
    assert.ok(content, 'expected intern content');

    for (let level = 1; level <= content.totalLevels; level += 1) {
      const words = await getVocabularyByLevel(content.id, level);
      assert.ok(words.length > 0, `expected words at level ${level}`);

      for (const word of words) {
        const choiceTexts = word.choices.map((choice) => choice.choiceText.trim());
        assert.equal(choiceTexts.length, 4, `expected 4 choices for ${word.word}`);
        assert.equal(new Set(choiceTexts).size, 4, `expected unique choices for ${word.word}`);
        assert.ok(choiceTexts.every((choice) => choice.length > 0), `expected non-empty choices for ${word.word}`);

        const correctChoice = word.choices.find((choice) => choice.isCorrect);
        assert.ok(correctChoice, `expected correct choice for ${word.word}`);
        assert.equal(correctChoice?.choiceText, word.meaningKo, `expected correct choice to match meaning for ${word.word}`);
      }
    }
  } finally {
    await prisma.$disconnect();
  }
});

test('scene prompts use a wider paragraph window than chunk prompts', async () => {
  try {
    const lessons = await getLessonsByContentSlug('intern');
    assert.ok(lessons.length > 0, 'expected intern lessons');

    const lesson = lessons.find((item) => Boolean(item.rawScript)) ?? lessons[0];
    assert.ok(lesson, 'expected a lesson with raw script');

    const items = await getLearningItemsByLessonId(lesson.id);
    assert.ok(items.length > 0, 'expected lesson items');

    const item = items.find((entry) => Boolean(entry.originalLine || entry.exampleEn || entry.text)) ?? items[0];
    assert.ok(item, 'expected an item for prompt comparison');

    const chunkPrompt = buildPromptSentenceSource({
      rawScript: lesson.rawScript ?? null,
      originalLine: item.originalLine ?? null,
      exampleEn: item.exampleEn ?? null,
      word: item.text,
      mode: 'chunk',
    });
    const scenePrompt = buildPromptSentenceSource({
      rawScript: lesson.rawScript ?? null,
      originalLine: item.originalLine ?? null,
      exampleEn: item.exampleEn ?? null,
      word: item.text,
      mode: 'scene',
    });

    assert.ok(scenePrompt.length >= chunkPrompt.length, 'expected scene prompt to be at least as long as chunk prompt');
    assert.ok(scenePrompt.split(/\s+/).length >= chunkPrompt.split(/\s+/).length, 'expected scene prompt to contain broader context');
    assert.notEqual(scenePrompt, chunkPrompt, 'expected scene prompt to differ from chunk prompt');
  } finally {
    await prisma.$disconnect();
  }
});

test('translation hints stay concrete across the full intern script', async () => {
  try {
    const content = await getContentBySlug('intern');
    assert.ok(content, 'expected intern content');

    const genericPattern = /(장면|문장) 해석을 불러오는 중입니다|의미로 쓰임|뜻으로 쓰임|문맥에서 현재 빈칸|해석: 번역/i;

    for (let level = 1; level <= content.totalLevels; level += 1) {
      const words = await getVocabularyByLevel(content.id, level);
      for (const word of words) {
        const hint = buildSceneTranslationHint({
          sceneKo: word.exampleKo ?? null,
          exampleKo: word.exampleKo ?? null,
          originalLine: word.exampleEn ?? null,
          exampleEn: word.exampleEn ?? null,
          contextMeaningKo: word.meaningKo,
          meaningKo: word.meaningKo,
          word: word.word,
        }).trim();

        assert.ok(hint.length > 0, `expected hint for ${word.word}`);
        assert.ok(!genericPattern.test(hint), `expected concrete hint for ${word.word}`);
        if (word.exampleKo) {
          assert.notEqual(hint, word.exampleKo.trim(), `expected hint not to collapse to example translation for ${word.word}`);
        }
      }
    }
  } finally {
    await prisma.$disconnect();
  }
});
