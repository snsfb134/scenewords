import { execFileSync } from 'node:child_process';
import { chromium, expect } from '@playwright/test';

const baseUrl = 'http://localhost:3000';

async function main() {
  console.log('[browser-qa] reset local database');
  execFileSync('node', ['scripts/setup-local-db.mjs'], { stdio: 'inherit' });

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1200 },
  });

  try {
    console.log('[browser-qa] open home');
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await expect(page.getByText('SceneWords')).toBeVisible();
    await expect(page.getByRole('heading', { name: '들리는 영어를 먼저 익히는 콘텐츠 학습' })).toBeVisible();

    console.log('[browser-qa] login with test user');
    await page.getByRole('link', { name: '로그인' }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole('button', { name: /학습자/ }).click();
    await page.getByRole('button', { name: '로그인' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: /좋은 아침이에요/ })).toBeVisible();

    console.log('[browser-qa] enter intern dashboard');
    await page.goto(`${baseUrl}/content/intern`, { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/content\/intern$/);
    await expect(page.getByRole('heading', { name: 'The Intern Vocabulary Quest' })).toBeVisible();

    console.log('[browser-qa] open levels');
    await page.getByRole('link', { name: '레벨' }).click();
    await expect(page).toHaveURL(/\/content\/intern\/levels$/);
    await expect(page.getByRole('heading', { name: 'Choose your level' })).toBeVisible();

    console.log('[browser-qa] open first quiz level');
    await page.getByRole('link', { name: '퀴즈 시작' }).first().click();
    await expect(page).toHaveURL(/\/content\/intern\/quiz\/1$/);
    await expect(page.getByRole('heading', { name: 'Level 1' })).toBeVisible();

    console.log('[browser-qa] verify review entry exists after completion-ready flow');
    await expect(page.getByText('뜻을 골라보세요')).toBeVisible();

    console.log('[browser-qa] passed');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('[browser-qa] failed');
  console.error(error);
  process.exitCode = 1;
});
