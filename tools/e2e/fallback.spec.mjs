// The page a visitor gets without WebGL (or before the scene is ready): the
// generated game list, restyled, plus the header and footer copy.
import { test, expect } from '@playwright/test';

const SLUGS = [
  'fcm5-brick-build',
  'mini-golf',
  'safeguarded-copy-halloween',
  'apple-bobbing',
  'safeguarded-copy',
];

const LEDE = 'Short browser games about keeping data alive while something tries to destroy it. Pick a cabinet and play.';
const STATUS = 'Free play. No coins, no accounts.';
const FOOTER = 'Every game runs entirely in your browser. Scores are saved on this device and are never uploaded.';
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

test.beforeEach(({}, testInfo) => {
  test.skip(!['no-webgl', 'phone'].includes(testInfo.project.name), 'fallback checks run in no-webgl and phone');
});

test('fallback list shows every game', async ({ page }) => {
  await page.goto('./');
  const games = page.locator('#games .game');
  await expect(games).toHaveCount(SLUGS.length);
  for (const [i, slug] of SLUGS.entries()) {
    const game = games.nth(i);
    await expect(game).toBeVisible();
    await expect(game.locator('.game-art img')).toHaveAttribute('src', `games/${slug}/cover.png`);
    await expect(game.locator('.game-title')).not.toBeEmpty();
    await expect(game.locator('.game-blurb')).not.toBeEmpty();
    await expect(game.locator(`a[href="games/${slug}/"]`)).toBeVisible();
  }
});

test('header copy is verbatim', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('h1')).toHaveText('Arcade');
  await expect(page.locator('.lede')).toHaveText(LEDE);
  await expect(page.locator('.status')).toHaveText(STATUS);
  await expect(page.locator('footer')).toHaveText(FOOTER);
});

test('no third-party requests besides Google Fonts', async ({ page }) => {
  const foreign = [];
  page.on('request', (req) => {
    const { hostname } = new URL(req.url());
    if (hostname !== 'localhost' && hostname !== '127.0.0.1' && !FONT_HOSTS.has(hostname)) {
      foreign.push(req.url());
    }
  });
  await page.goto('./', { waitUntil: 'networkidle' });
  expect(foreign).toEqual([]);
});

test('no horizontal scroll at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./', { waitUntil: 'networkidle' });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
});

test('no console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`${msg.text()} ${msg.location().url}`); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('./', { waitUntil: 'networkidle' });
  expect(errors).toEqual([]);
});

test('3D shell is present but hidden until the scene runs', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/\bjs\b/);
  await expect(page.locator('html')).not.toHaveClass(/\bhas-3d\b/);
  await expect(page.locator('#stage')).toHaveAttribute('aria-label', 'Game cabinets');
  await expect(page.locator('#scene')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#announce')).toHaveAttribute('aria-live', 'polite');
  for (const id of ['#prev', '#next', '#stepup', '#back']) {
    await expect(page.locator(`${id}[aria-label]`)).toHaveCount(1);
  }
  await expect(page.locator('#stage')).toBeHidden();
  await expect(page.locator('#info')).toBeHidden();
  await expect(page.locator('#games')).toBeVisible();
});
