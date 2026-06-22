import assert from 'node:assert/strict';
import { expect, test } from '@playwright/test';

import {
  answerChunkOrSceneQuiz,
  answerWordQuiz,
  assertNoRuntimeErrors,
  collectRuntimeErrors,
  loadInternFlowFixture,
  BASE_URL,
  loginAs,
  resetContentProgressForUser,
} from './support/quiz-flow';
import type { Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

type QuizScenario = {
  id: string;
  mode: 'word' | 'chunk' | 'scene';
  followUp: 'review' | 'next-mode' | 'retry' | 'next-level' | 'review-queue';
};

const scenarioCatalog: QuizScenario[] = [
  { id: 'word -> 결과 -> 복습', mode: 'word', followUp: 'review' },
  { id: 'word -> 결과 -> 청크', mode: 'word', followUp: 'next-mode' },
  { id: 'word -> 결과 -> 단어 다시 풀기', mode: 'word', followUp: 'retry' },
  { id: 'word all-wrong -> review queue added', mode: 'word', followUp: 'review-queue' },
  { id: 'chunk -> 결과 -> 복습', mode: 'chunk', followUp: 'review' },
  { id: 'chunk -> 결과 -> 씬', mode: 'chunk', followUp: 'next-mode' },
  { id: 'chunk -> 결과 -> 청크 다시 풀기', mode: 'chunk', followUp: 'retry' },
  { id: 'scene -> 결과 -> 복습', mode: 'scene', followUp: 'review' },
  { id: 'scene -> 결과 -> 다음 레벨', mode: 'scene', followUp: 'next-level' },
];

async function answerAllWrongWordQuiz(page: Page, words: Awaited<ReturnType<typeof loadInternFlowFixture>>['currentLevelWords']) {
  await expect(page.getByText('가장 알맞은 뜻을 선택하세요.')).toBeVisible();
  await expect(page.locator('.choice-grid button')).toHaveCount(4);

  for (const [index, word] of words.entries()) {
    const wrongChoice = word.choices.find((choice) => !choice.isCorrect);
    assert.ok(wrongChoice, `missing wrong choice for ${word.word}`);
    const wrongChoiceText = wrongChoice.choiceText;
    await page
      .locator('.choice-grid button')
      .filter({ hasText: wrongChoiceText })
      .first()
      .click();
    await expect(page.locator('.quiz-toast')).toContainText('오답입니다.');

    if (index < words.length - 1) {
      await page.waitForTimeout(1100);
    }
  }
}

async function startTargetQuiz(page: Page, fixture: Awaited<ReturnType<typeof loadInternFlowFixture>>, mode: QuizScenario['mode']) {
  await page.goto(`${BASE_URL}/content/${fixture.contentSlug}?level=${fixture.currentLevel}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}\\?level=${fixture.currentLevel}`));

  if (mode === 'word') {
    await page.getByRole('link', { name: '단어 시작하기' }).click();
    await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=word`));
    return;
  }

  await page.getByRole('link', { name: '단어 시작하기' }).click();
  await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=word`));
  await answerWordQuiz(page, fixture.currentLevelWords, { firstAction: 'correct' });
  await expect(page).toHaveURL(/\/result\?mode=word/);

  await page.getByRole('link', { name: '청크 복습하기' }).click();
  await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=chunk`));

  if (mode === 'chunk') {
    return;
  }

  await answerChunkOrSceneQuiz(page, fixture.currentLevelWords, 'chunk', { firstAction: 'correct' });
  await expect(page).toHaveURL(/\/result\?mode=chunk/);

  await page.getByRole('link', { name: '장면 적용하기' }).click();
  await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=scene`));
}

for (const scenario of scenarioCatalog) {
  test(scenario.id, async ({ page }) => {
    await resetContentProgressForUser('jerry@scenewords.test', 'intern');
    const errors = collectRuntimeErrors(page);
    const fixture = await loadInternFlowFixture();
    const expectedAccuracy =
      scenario.mode === 'word' && scenario.followUp === 'review-queue'
        ? '0%'
        : `${Math.round(((fixture.currentLevelWords.length - 1) / fixture.currentLevelWords.length) * 100)}%`;

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /장면을 보기 전에/ })).toBeVisible();
    assertNoRuntimeErrors(errors, `${scenario.id}: home`);

    await loginAs(page);
    await expect(page.getByText(/반가워요|좋은 아침이에요|오늘도 수고 많았어요/)).toBeVisible();
    assertNoRuntimeErrors(errors, `${scenario.id}: dashboard`);

    await test.step('target quiz', async () => {
      await startTargetQuiz(page, fixture, scenario.mode);

      if (scenario.mode === 'word') {
        if (scenario.followUp === 'review-queue') {
          await answerAllWrongWordQuiz(page, fixture.currentLevelWords);
        } else {
          await answerWordQuiz(page, fixture.currentLevelWords, { firstAction: 'wrong' });
        }
      } else if (scenario.mode === 'chunk') {
        await answerChunkOrSceneQuiz(page, fixture.currentLevelWords, 'chunk', { firstAction: 'skip' });
      } else {
        await answerChunkOrSceneQuiz(page, fixture.currentLevelWords, 'scene', { firstAction: 'dontknow' });
      }
    });

    if (scenario.mode === 'word') {
      await expect(page).toHaveURL(/\/result\?mode=word/);
      await expect(page.getByRole('heading', { name: '청크 복습하기' })).toBeVisible();
      await expect(page.getByText('정답률')).toBeVisible();
      await expect(page.getByText(expectedAccuracy)).toBeVisible();
      assertNoRuntimeErrors(errors, `${scenario.id}: word result`);

      if (scenario.followUp === 'review') {
        await page.getByRole('link', { name: '복습 시작하기' }).click();
        await expect(page).toHaveURL(/\/review$/);
      } else if (scenario.followUp === 'next-mode') {
        await page.getByRole('link', { name: '청크 복습하기' }).click();
        await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=chunk`));
      } else {
        await page.goto(`${BASE_URL}/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}?mode=word`, { waitUntil: 'networkidle' });
        await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=word`));
      }

      if (scenario.followUp === 'review-queue') {
        await page.goto(`${BASE_URL}/review`, { waitUntil: 'networkidle' });
        await expect(page.getByRole('heading', { name: '오늘 다시 보면 좋은 항목' })).toBeVisible();
        await expect(page.getByText('아직 복습 항목이 없습니다')).not.toBeVisible();
        await expect(page.locator('a[href^="/word/"]').first()).toBeVisible();
      }
    }

    if (scenario.mode === 'chunk') {
      await expect(page).toHaveURL(/\/result\?mode=chunk/);
      await expect(page.getByRole('heading', { name: '장면 적용하기' })).toBeVisible();
      await expect(page.getByText(expectedAccuracy)).toBeVisible();
      assertNoRuntimeErrors(errors, `${scenario.id}: chunk result`);

      if (scenario.followUp === 'review') {
        await page.getByRole('link', { name: '복습 시작하기' }).click();
        await expect(page).toHaveURL(/\/review$/);
      } else if (scenario.followUp === 'next-mode') {
        await page.getByRole('link', { name: '장면 적용하기' }).click();
        await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=scene`));
      } else {
        await page.goto(`${BASE_URL}/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}?mode=chunk`, { waitUntil: 'networkidle' });
        await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}/quiz/${fixture.currentLevel}\\?mode=chunk`));
      }
    }

    if (scenario.mode === 'scene') {
      await expect(page).toHaveURL(/\/result\?mode=scene/);
      await expect(page.getByRole('heading', { name: `Level ${fixture.nextLevel} 미리보기` })).toBeVisible();
      await expect(page.getByText(expectedAccuracy)).toBeVisible();
      assertNoRuntimeErrors(errors, `${scenario.id}: scene result`);

      if (scenario.followUp === 'review') {
        await page.getByRole('link', { name: '복습 시작하기' }).click();
        await expect(page).toHaveURL(/\/review$/);
      } else {
        await page.getByRole('link', { name: /Level \d+ 미리보기/ }).click();
        await expect(page).toHaveURL(new RegExp(`/content/${fixture.contentSlug}\\?level=${fixture.nextLevel}`));
      }

      await page.goto(`${BASE_URL}/content/${fixture.contentSlug}?level=1`, { waitUntil: 'networkidle' });
      await expect(page.getByText('레벨 완료')).toBeVisible();
      await expect(page.getByRole('link', { name: '다음 레벨 보기' }).first()).toBeVisible();
    }

    assertNoRuntimeErrors(errors, `${scenario.id}: final`);
  });
}
