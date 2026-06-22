import assert from 'node:assert/strict';
import { expect, type Page } from '@playwright/test';

import { prisma } from '../../lib/db';
import {
  getContentBySlug,
  getNextRequiredLevel,
  getUserLevelProgressSummaries,
  getVocabularyByLevel,
} from '../../lib/content';

export const BASE_URL = 'http://127.0.0.1:18080';
export const TEST_USER = {
  email: 'jerry@scenewords.test',
  password: 'jerry1234',
};

export type QuizMode = 'word' | 'chunk' | 'scene';
export type FirstQuestionAction = 'correct' | 'wrong' | 'skip' | 'dontknow';

export type RuntimeErrorCollector = {
  pageErrors: string[];
  consoleErrors: string[];
};

export type InternFlowFixture = {
  contentId: string;
  contentSlug: string;
  currentLevel: number;
  nextLevel: number;
  totalLevels: number;
  currentLevelWords: Awaited<ReturnType<typeof getVocabularyByLevel>>;
};

export async function loginAs(page: Page, email = TEST_USER.email, password = TEST_USER.password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.getByPlaceholder('이메일').fill(email);
  await page.getByPlaceholder('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

export function collectRuntimeErrors(page: Page): RuntimeErrorCollector {
  const collector: RuntimeErrorCollector = {
    pageErrors: [],
    consoleErrors: [],
  };

  page.on('pageerror', (error) => {
    collector.pageErrors.push(String(error));
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      collector.consoleErrors.push(message.text());
    }
  });

  return collector;
}

export function assertNoRuntimeErrors(collector: RuntimeErrorCollector, stage: string) {
  assert.equal(collector.pageErrors.length, 0, `${stage}: page errors detected\n${collector.pageErrors.join('\n')}`);
  assert.equal(collector.consoleErrors.length, 0, `${stage}: console errors detected\n${collector.consoleErrors.join('\n')}`);
}

export async function loadInternFlowFixture(userEmail = TEST_USER.email): Promise<InternFlowFixture> {
  const user = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true },
  });
  assert.ok(user, `expected seeded user ${userEmail}`);

  const content = await getContentBySlug('intern');
  assert.ok(content, 'expected intern content');

  const progressSummaries = await getUserLevelProgressSummaries(content.id, user.id);
  const currentLevel = Math.max(1, getNextRequiredLevel(progressSummaries, content.totalLevels));
  const currentLevelWords = await getVocabularyByLevel(content.id, currentLevel);

  return {
    contentId: content.id,
    contentSlug: content.slug,
    currentLevel,
    nextLevel: Math.min(currentLevel + 1, content.totalLevels),
    totalLevels: content.totalLevels,
    currentLevelWords,
  };
}

export async function resetContentProgressForUser(userEmail: string, contentSlug: string) {
  const user = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true },
  });
  assert.ok(user, `expected seeded user ${userEmail}`);

  const content = await getContentBySlug(contentSlug);
  assert.ok(content, `expected content ${contentSlug}`);

  await prisma.$transaction(async (tx) => {
    await tx.quizAnswer.deleteMany({
      where: {
        userId: user.id,
        contentId: content.id,
      },
    });

    await tx.quizSession.deleteMany({
      where: {
        userId: user.id,
        contentId: content.id,
      },
    });

    await tx.userVocabularyProgress.deleteMany({
      where: {
        userId: user.id,
        contentId: content.id,
      },
    });

    await tx.userContentProgress.upsert({
      where: {
        userId_contentId: {
          userId: user.id,
          contentId: content.id,
        },
      },
      update: {
        currentLevel: 1,
        unlockedLevel: 1,
        completedLevels: '[]',
        totalSolvedCount: 0,
        totalCorrectCount: 0,
        totalWrongCount: 0,
        masteredWords: 0,
        lastStudiedAt: null,
      },
      create: {
        userId: user.id,
        contentId: content.id,
        currentLevel: 1,
        unlockedLevel: 1,
        completedLevels: '[]',
        totalSolvedCount: 0,
        totalCorrectCount: 0,
        totalWrongCount: 0,
        masteredWords: 0,
      },
    });
  });
}

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function clickChoice(page: Page, choiceText: string) {
  const target = page.locator('.choice-grid button').filter({ hasText: new RegExp(escapeRegex(choiceText), 'i') }).first();
  await expect(target).toBeVisible();
  await target.click();
}

async function clickSkipButton(page: Page, label: '건너뛰기' | '모르겠어요') {
  await page.getByRole('button', { name: label }).click();
}

export async function answerWordQuiz(
  page: Page,
  words: Awaited<ReturnType<typeof getVocabularyByLevel>>,
  options: { firstAction?: FirstQuestionAction } = {},
) {
  const firstAction = options.firstAction ?? 'correct';
  await expect(page.getByText('가장 알맞은 뜻을 선택하세요.')).toBeVisible();
  await expect(page.locator('.choice-grid button')).toHaveCount(4);

  for (const [index, word] of words.entries()) {
    const correctChoice = word.choices.find((choice) => choice.isCorrect);
    assert.ok(correctChoice, `missing correct choice for ${word.word}`);

    if (index === 0 && firstAction === 'wrong') {
      const wrongChoice = word.choices.find((choice) => !choice.isCorrect);
      assert.ok(wrongChoice, `missing wrong choice for ${word.word}`);
      await clickChoice(page, wrongChoice.choiceText);
      await expect(page.locator('.quiz-toast')).toContainText('오답입니다.');
      await expect(page.locator('.quiz-toast')).toContainText(`정답은 ${correctChoice.choiceText}.`);
    } else {
      await clickChoice(page, correctChoice.choiceText);
      if (index === 0 && firstAction === 'correct') {
        await expect(page.locator('.quiz-toast')).toHaveText('정답입니다.');
      }
    }

    if (index < words.length - 1) {
      await page.waitForTimeout(1100);
    }
  }
}

export async function answerChunkOrSceneQuiz(
  page: Page,
  words: Awaited<ReturnType<typeof getVocabularyByLevel>>,
  mode: Exclude<QuizMode, 'word'>,
  options: { firstAction?: FirstQuestionAction } = {},
) {
  const firstAction = options.firstAction ?? 'correct';

  if (mode === 'chunk') {
    await expect(page.getByText('문장 해석을 보고 빈칸에 들어갈 영어 단어를 고르세요.')).toBeVisible();
  } else {
    await expect(page.getByText('장면 설명')).toBeVisible();
    await expect(page.getByText(/현재는 1번 빈칸을 풀고 있습니다\./)).toBeVisible();
  }
  await expect(page.locator('.choice-grid button')).toHaveCount(4);

  for (const [index, word] of words.entries()) {
    const correctChoiceText = word.word.toLowerCase();

    if (index === 0 && firstAction === 'skip') {
      await clickSkipButton(page, '건너뛰기');
      await expect(page.locator('.quiz-toast')).toContainText('오답입니다.');
      await expect(page.locator('.quiz-toast')).toContainText(`정답은 ${correctChoiceText}.`);
    } else if (index === 0 && firstAction === 'dontknow') {
      await clickSkipButton(page, '모르겠어요');
      await expect(page.locator('.quiz-toast')).toContainText('오답입니다.');
      await expect(page.locator('.quiz-toast')).toContainText(`정답은 ${correctChoiceText}.`);
    } else {
      await clickChoice(page, correctChoiceText);
      if (index === 0 && firstAction === 'correct') {
        await expect(page.locator('.quiz-toast')).toHaveText('정답입니다.');
      }
    }

    if (index < words.length - 1) {
      await page.waitForTimeout(1100);
    }
  }
}

export async function openDashboard(page: Page) {
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/dashboard$/);
}
