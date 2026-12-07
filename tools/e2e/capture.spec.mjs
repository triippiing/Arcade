// Review captures for Jack and the IBM previs. Not part of the default run:
// the config excludes @capture; run with  CAPTURE=1 npx playwright test --project=capture
// Output goes to ~/Desktop/arcade-carousel/ (not committed).
import { test } from '@playwright/test';
import { mkdirSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const OUT = join(homedir(), 'Desktop', 'arcade-carousel');
const GAMES = [['fcm5', 0], ['sgc-halloween', 2]];
const SIZES = [['desktop', 1440, 900], ['phone', 390, 844]];

async function boot(page) {
  await page.goto('./');
  await page.waitForFunction(() => window.__arcade?.ready === true, null, { timeout: 15000 });
  await page.waitForTimeout(2500); // covers load as textures after boot
}

const settle = (page) => page.waitForTimeout(1800);

// The page's buttons are visually hidden with 3D up: activate them directly.
const click = (page, id) => page.locator(id).evaluate((el) => el.click());

test.describe('@capture', () => {
  test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

  for (const [size, width, height] of SIZES) {
    test(`stills ${size} @capture`, async ({ browser }) => {
      const ctx = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: size === 'phone' ? 2 : 1,
        isMobile: size === 'phone',
        hasTouch: size === 'phone',
      });
      const page = await ctx.newPage();
      await boot(page);
      for (const [name, index] of GAMES) {
        await page.evaluate((i) => document.querySelectorAll('#games .game-link')[i].focus(), index);
        await page.evaluate(() => document.activeElement.blur());
        await settle(page);
        await page.screenshot({ path: join(OUT, `arcade-ring-${size}-${name}.png`) });
        await click(page, '#stepup');
        await settle(page);
        await page.screenshot({ path: join(OUT, `arcade-close-${size}-${name}.png`) });
        await click(page, '#back');
        await settle(page);
      }
      await ctx.close();
    });
  }

  test('previs clip @capture', async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: join(OUT, '.video'), size: { width: 1920, height: 1080 } },
    });
    const page = await ctx.newPage();
    const t0 = Date.now();
    await boot(page);
    // Keep-from marker: everything before this is loading and gets trimmed.
    const keepFrom = (Date.now() - t0) / 1000;
    await page.waitForTimeout(1000);
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1600);
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1600);
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1800);
    await page.keyboard.press('Enter'); await page.waitForTimeout(2000);
    await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
    const video = page.video();
    await ctx.close();
    renameSync(await video.path(), join(OUT, 'previs-raw.webm'));
    console.log(`KEEP_FROM=${keepFrom.toFixed(2)}`);
  });
});
