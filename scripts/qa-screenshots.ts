import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { getContents, getVocabularyByLevel } from '@/lib/content';

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:3010';
const outputDir = resolve(process.cwd(), 'screenshots', 'qa', 'latest');

async function login(page: Page) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle');
  await page.getByPlaceholder('이메일').fill('jerry@scenewords.test');
  await page.getByPlaceholder('비밀번호').fill('jerry1234');
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL(/\/dashboard$/);
}

async function capture(page: Page, path: string, fileName: string) {
  await page.goto(`${baseUrl}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: resolve(outputDir, fileName), fullPage: true });
}

async function main() {
  if (process.env.QA_RESET_DB === '1') {
    execFileSync('node', ['scripts/setup-local-db.mjs'], { stdio: 'inherit' });
  }
  mkdirSync(outputDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const createPage = async () => browser.newPage({ viewport: { width: 1440, height: 1200 } });
  let page = await createPage();

  try {
    await capture(page, '/', '01-home.png');
    await capture(page, '/login', '02-login.png');

    await login(page);
    await page.screenshot({ path: resolve(outputDir, '03-dashboard.png'), fullPage: true });

    await capture(page, '/sets', '04-sets.png');
    await capture(page, '/content/intern', '05-set-detail.png');
    await capture(page, '/content/intern/quiz/1?mode=word', '06-word-quiz.png');
    await capture(page, '/content/intern/quiz/1?mode=chunk', '07-chunk-quiz.png');
    await capture(page, '/content/intern/quiz/1?mode=scene', '08-scene-quiz.png');
    await page.close();
    page = await createPage();
    await capture(page, '/result?kind=scene&contentSlug=intern&contentTitle=The%20Intern&level=1&total=10&correct=8&wrong=2&blanks=4', '09-result.png');
    await capture(page, '/review', '10-review.png');

    const contents = await getContents();
    const intern = contents.find((content) => content.slug === 'intern');
    if (!intern) {
      throw new Error('Expected intern content');
    }
    const words = await getVocabularyByLevel(intern.id, 1);
    const firstWord = words[0];
    if (!firstWord) {
      throw new Error('Expected at least one vocabulary word');
    }

    await capture(page, `/word/${firstWord.id}`, '11-word-detail.png');
    await capture(page, '/wordbook', '12-wordbook.png');
    await capture(page, '/stats', '13-stats.png');
    await capture(page, '/settings', '14-settings.png');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('[qa-screenshots] failed');
  console.error(error);
  process.exitCode = 1;
});
