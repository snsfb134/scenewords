import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chromium, expect } from '@playwright/test';

const baseUrl = 'http://localhost:18080';
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type QuizChoice = {
  id: string;
  choiceText: string;
  isCorrect: boolean;
};

type QuizWord = {
  id: string;
  word: string;
  meaningKo: string;
  choices: QuizChoice[];
};

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function clickQuizChoice(page: import('@playwright/test').Page, choiceText: string) {
  const choice = page.locator('.choice-grid button').filter({ hasText: new RegExp(escapeRegex(choiceText), 'i') }).first();
  await expect(choice).toBeVisible();
  await choice.click();
}

async function answerWordQuiz(
  page: import('@playwright/test').Page,
  words: QuizWord[],
  { firstWrong = false }: { firstWrong?: boolean } = {},
) {
  await expect(page.getByText('가장 알맞은 뜻을 선택하세요.')).toBeVisible();
  await expect(page.locator('.choice-grid button')).toHaveCount(4);

  for (const [index, word] of words.entries()) {
    await expect(page.getByText(word.word, { exact: false })).toBeVisible();

    const correctChoice = word.choices.find((choice) => choice.isCorrect);
    assert.ok(correctChoice, `missing correct choice for ${word.word}`);

    if (firstWrong && index === 0) {
      const wrongChoice = word.choices.find((choice) => !choice.isCorrect);
      assert.ok(wrongChoice, `missing wrong choice for ${word.word}`);
      await clickQuizChoice(page, wrongChoice.choiceText);
    } else {
      await clickQuizChoice(page, correctChoice.choiceText);
    }

    if (index < words.length - 1) {
      await sleep(1100);
    }
  }
}

async function answerModeQuiz(
  page: import('@playwright/test').Page,
  words: QuizWord[],
  mode: 'chunk' | 'scene',
) {
  if (mode === 'chunk') {
    await expect(page.getByText('문장 해석을 보고 빈칸에 들어갈 영어 단어를 고르세요.')).toBeVisible();
  } else {
    await expect(page.getByText('장면 설명')).toBeVisible();
    await expect(page.getByText(/현재는 1번 빈칸을 풀고 있습니다\./)).toBeVisible();
  }
  await expect(page.locator('.choice-grid button')).toHaveCount(4);

  for (const [index, word] of words.entries()) {
    const choiceText = word.word.toLowerCase();
    await clickQuizChoice(page, choiceText);
    if (index < words.length - 1) {
      await sleep(1100);
    }
  }
}

async function main() {
  if (process.env.RESET_DB === '1') {
    console.log('[user-flow] reset local database');
    execFileSync('node', ['scripts/setup-local-db.mjs'], { stdio: 'inherit' });
  } else {
    console.log('[user-flow] using existing local database state');
  }

  const dbMod = await import('../lib/db');
  const { getContentBySlug, getUserContentProgress, getUserLevelProgressSummaries, getNextRequiredLevel, getVocabularyByLevel } = await import('../lib/content');
  const prisma = dbMod.prisma;
  const tester = await prisma.user.findUnique({ where: { email: 'jerry@scenewords.test' } });
  assert.ok(tester, 'expected tester user');

  const intern = await getContentBySlug('intern');
  assert.ok(intern, 'expected intern content');

  const progress = await getUserContentProgress(intern.id, tester.id);
  const levelSummaries = await getUserLevelProgressSummaries(intern.id, tester.id);
  const currentLevel = Math.max(1, getNextRequiredLevel(levelSummaries, intern.totalLevels));
  const nextLevel = Math.min(currentLevel + 1, (await getContentBySlug('intern'))?.totalLevels ?? currentLevel + 1);

  const currentLevelWords = (await getVocabularyByLevel(intern.id, currentLevel)) as QuizWord[];
  assert.ok(currentLevelWords.length > 0, `expected words for level ${currentLevel}`);
  const expectedWrongAccuracy = Math.round(((currentLevelWords.length - 1) / currentLevelWords.length) * 100);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('pageerror', (error) => {
    pageErrors.push(String(error));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  const ensureClean = (stage: string) => {
    if (pageErrors.length > 0) {
      throw new Error(`${stage}: page errors detected\n${pageErrors.join('\n')}`);
    }
    if (consoleErrors.length > 0) {
      throw new Error(`${stage}: console errors detected\n${consoleErrors.join('\n')}`);
    }
  };

  try {
    console.log('[user-flow] open home');
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await expect(page.getByText('SceneWords')).toBeVisible();
    await expect(page.getByRole('heading', { name: /장면을 보기 전에/ })).toBeVisible();
    ensureClean('home');

    console.log('[user-flow] login');
    await page.getByRole('link', { name: '로그인' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByPlaceholder('이메일').fill('jerry@scenewords.test');
    await page.getByPlaceholder('비밀번호').fill('jerry1234');
    await page.getByRole('button', { name: '로그인' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/좋은 아침이에요|반가워요|오늘도 수고 많았어요/)).toBeVisible();
    ensureClean('dashboard-initial');

    console.log('[user-flow] start word quiz');
    await page.locator('a[href*="mode=word"]').first().click();
    await expect(page).toHaveURL(new RegExp(`/content/intern/quiz/${currentLevel}\\?mode=word`));
    await answerWordQuiz(page, currentLevelWords, { firstWrong: true });
    await expect(page).toHaveURL(/\/result\?mode=word/);
    await expect(page.getByRole('heading', { name: '청크 복습하기' })).toBeVisible();
    await expect(page.getByText('정답률')).toBeVisible();
    await expect(page.getByText('평균 반응')).toBeVisible();
    await expect(page.getByText(`${expectedWrongAccuracy}%`)).toBeVisible();
    await expect(page.getByText('기록 없음')).not.toBeVisible();
    ensureClean('word-result');

    console.log('[user-flow] return to dashboard and start chunk quiz');
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    await expect(page.locator('a[href*="mode=chunk"]').first()).toBeVisible();
    await page.locator('a[href*="mode=chunk"]').first().click();
    await expect(page).toHaveURL(new RegExp(`/content/intern/quiz/${currentLevel}\\?mode=chunk`));
    await answerModeQuiz(page, currentLevelWords, 'chunk');
    await expect(page).toHaveURL(/\/result\?mode=chunk/);
    await expect(page.getByRole('heading', { name: '장면 적용하기' })).toBeVisible();
    await expect(page.getByText('정답률')).toBeVisible();
    ensureClean('chunk-result');

    console.log('[user-flow] return to dashboard and start scene quiz');
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    await expect(page.locator('a[href*="mode=scene"]').first()).toBeVisible();
    await page.locator('a[href*="mode=scene"]').first().click();
    await expect(page).toHaveURL(new RegExp(`/content/intern/quiz/${currentLevel}\\?mode=scene`));
    await answerModeQuiz(page, currentLevelWords, 'scene');
    await expect(page).toHaveURL(/\/result\?mode=scene/);
    await expect(page.getByText(`Level ${nextLevel} 미리보기`)).toBeVisible();
    await expect(page.getByText('정답률')).toBeVisible();
    ensureClean('scene-result');

    console.log('[user-flow] passed');
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('[user-flow] failed');
  console.error(error);
  process.exitCode = 1;
});
