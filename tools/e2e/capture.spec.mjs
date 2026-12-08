// Review captures for Jack and the IBM previs. Not part of the default run:
// the config excludes @capture; run with  CAPTURE=1 npx playwright test --project=capture
// Output goes to ~/Desktop/arcade-carousel/ (not committed). The room
// brightness stills (room-check/) run only with ROOMCHECK=1 as well.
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
      test.setTimeout(120000);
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
        await page.evaluate(() => window.__arcade.debug.setAttract('cover'));
        await page.waitForTimeout(900);
        await page.screenshot({ path: join(OUT, `arcade-close-${size}-${name}.png`) });
        if (size === 'desktop' && name === 'fcm5') {
          await page.evaluate(() => window.__arcade.debug.setAttract('howto', 0));
          await page.waitForTimeout(1200);
          await page.screenshot({ path: join(OUT, 'arcade-howto-desktop-fcm5.png') });
        }
        await page.evaluate(() => window.__arcade.debug.setAttract(null));
        await click(page, '#back');
        await settle(page);
      }
      await ctx.close();
    });
  }

  // The room's brightness checkpoint: ring and close stills of fcm5 at each
  // room level, desktop and phone, into room-check/. Only with ROOMCHECK=1:
  // CAPTURE=1 ROOMCHECK=1 npx playwright test --project=capture -g room-check
  if (process.env.ROOMCHECK) {
    const LEVELS = [0.7, 1, 1.35, 1.8];
    test('room-check @capture', async ({ browser }) => {
      test.setTimeout(120000);
      const dir = join(OUT, 'room-check');
      mkdirSync(dir, { recursive: true });
      for (const [size, width, height] of SIZES) {
        const ctx = await browser.newContext({
          viewport: { width, height },
          deviceScaleFactor: size === 'phone' ? 2 : 1,
          isMobile: size === 'phone',
          hasTouch: size === 'phone',
        });
        const page = await ctx.newPage();
        await boot(page);
        const shoot = async (shot) => {
          for (const k of LEVELS) {
            await page.evaluate((k) => window.__arcade.debug.room.setLevel(k), k);
            await page.waitForTimeout(400);
            await page.screenshot({ path: join(dir, `room-${k}-${shot}-${size}.png`) });
          }
        };
        await page.evaluate(() => document.querySelectorAll('#games .game-link')[0].focus());
        await page.evaluate(() => document.activeElement.blur());
        // Every CRT holds its cover, so the levels compare like for like.
        await page.evaluate(() => window.__arcade.debug.setAttract('cover'));
        await settle(page);
        await shoot('ring');
        await click(page, '#stepup');
        await settle(page);
        await shoot('close');
        await page.evaluate(() => { window.__arcade.debug.room.setLevel(1); window.__arcade.debug.setAttract(null); });
        await ctx.close();
      }
    });
  }

  test('previs clip @capture', async ({ browser }) => {
    test.setTimeout(120000);
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: join(OUT, '.video'), size: { width: 1920, height: 1080 } },
    });
    const page = await ctx.newPage();
    // A real navigation would leave the page, so the launch only records its
    // URL (__arcade.debug.noLaunch): the press shows, the page stays, and a
    // pageshow re-arms the controls the way a back-navigation would. Any
    // games/** navigation that still slips through is aborted.
    await page.route('**/games/**', (r) => (r.request().isNavigationRequest() ? r.abort() : r.continue()));
    const t0 = Date.now();
    await boot(page);
    await page.evaluate(() => { window.__arcade.debug.noLaunch = true; });
    // Keep-from marker: everything before this is loading and gets trimmed.
    const keepFrom = (Date.now() - t0) / 1000;
    const wait = (ms) => page.waitForTimeout(ms);
    const mark = (l) => console.log(`T ${((Date.now() - t0) / 1000 - keepFrom).toFixed(1)} ${l}`);
    const point = (part, dx = 0) => page.evaluate(({ part, dx }) => {
      const { camera, cabinets } = window.__arcade.debug;
      const cab = cabinets[window.__arcade.frontIndex()];
      const u = cab.userData;
      const obj = part === 'marquee' ? u.marquee : part === 'stick' ? u.framePoints[0] : u.controls[part];
      const r = document.getElementById('scene').getBoundingClientRect();
      camera.updateMatrixWorld();
      cab.updateWorldMatrix(true, true);
      const v = obj.localToWorld(obj.position.clone().set(dx * 0.022, 0, 0)).project(camera);
      return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    }, { part, dx });
    const clickPart = async (part, dx = 0) => {
      const p = await point(part, dx);
      await page.mouse.move(p.x, p.y, { steps: 2 });
      await wait(250);
      await page.mouse.down(); await wait(280); await page.mouse.up();
    };
    const drag = async (from, to) => {
      await page.mouse.move(from, 700);
      await page.mouse.down();
      await page.mouse.move(to, 700, { steps: 3 });
      await page.mouse.up();
    };
    await wait(1500); mark('ring');
    await drag(1300, 600); await wait(1200);   // swipe to the next game
    await drag(600, 1300); await wait(1200);   // and back
    // Tap the front cabinet's body, found by picking, as a finger would.
    const body = await page.evaluate(() => {
      const f = window.__arcade.frontIndex();
      for (let y = 0.55; y < 0.9; y += 0.02) {
        if (window.__arcade.pickAt(innerWidth / 2, innerHeight * y) === f) return { x: innerWidth / 2, y: innerHeight * y };
      }
      return null;
    });
    mark('swiped');
    await page.mouse.move(body.x, body.y, { steps: 3 });
    await page.mouse.down(); await wait(120); await page.mouse.up();   // step up
    await wait(1600);
    await page.evaluate(() => window.__arcade.debug.setAttract('cover'));
    await wait(1000);
    await page.evaluate(() => window.__arcade.debug.setAttract('howto', 0));
    await wait(1700);
    await page.evaluate(() => window.__arcade.debug.setAttract(null));
    mark('howto done');
    await clickPart('stick', 0.8); await wait(1700); // joystick right: next game
    mark('stick done');
    await clickPart('start'); await wait(900);       // START presses (no navigation)
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    await wait(400);
    mark('start done');
    await clickPart('back'); await wait(1000);       // BACK to the ring
    mark('end');
    const video = page.video();
    await ctx.close();
    renameSync(await video.path(), join(OUT, 'previs-raw.webm'));
    console.log(`KEEP_FROM=${keepFrom.toFixed(2)}`);
  });
});
