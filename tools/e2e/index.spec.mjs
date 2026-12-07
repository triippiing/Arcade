// The real Arcade home page with the 3D carousel: boot, controls, step-up,
// info panel and the fallback on context loss. Runs on desktop and phone;
// the no-webgl projects run fallback.spec.mjs instead.
import { test, expect } from '@playwright/test';

const FIRST = 'FCM5 Brick Build';

async function open(page) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`${msg.text()} ${msg.location().url}`); });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto('./');
  await page.waitForFunction(() => window.__arcade?.ready === true, null, { timeout: 30000 });
  return errors;
}

const title = (page) => page.locator('#info-title');
const currentDots = (page) => page.locator('#dots button[aria-current="true"]');
const isClose = (page) => page.evaluate(() => document.documentElement.classList.contains('shot-close'));

test('boots into the carousel', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('html')).toHaveClass(/\bhas-3d\b/);
  await expect(page.locator('#games')).toBeHidden();
  await expect(page.locator('#stage')).toBeVisible();
  await expect(page.locator('#loading')).toBeHidden();
  await expect(title(page)).toHaveText(FIRST);
  await expect(page.locator('#info-badge')).toBeVisible();
  await expect(page.locator('#dots button')).toHaveCount(5);
  await expect(page.locator('#dots button').first()).toHaveAttribute('aria-label', `Show ${FIRST}`);
  await expect(currentDots(page)).toHaveCount(1);
  await expect(page.locator('#info-tags li')).toHaveCount(8);
  await expect(page.locator('#info-controls')).toContainText('Drag pieces from the tray');
  await expect(page.locator('#announce')).toHaveText(FIRST);
  expect(errors).toEqual([]);
});

test('next and previous change the front game', async ({ page }) => {
  const errors = await open(page);
  await page.click('#next');
  await expect(title(page)).toHaveText('Mini Golf');
  await expect(page.locator('#info-badge')).toBeHidden();
  await expect(currentDots(page)).toHaveCount(1);
  await expect(page.locator('#dots button').nth(1)).toHaveAttribute('aria-current', 'true');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(title(page)).toHaveText('IBM ServiceExpress SGC Game');
  await page.click('#prev');
  await expect(title(page)).toHaveText('Apple Bobbing');
  expect(errors).toEqual([]);
});

test('dots jump to their game', async ({ page }) => {
  const errors = await open(page);
  await page.locator('#dots button').nth(3).click();
  await expect(title(page)).toHaveText('Apple Bobbing');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(3);
  await expect(page.locator('#dots button').nth(3)).toHaveAttribute('aria-current', 'true');
  expect(errors).toEqual([]);
});

test('rapid turns stay in sync', async ({ page }) => {
  const errors = await open(page);
  for (let k = 0; k < 13; k++) await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(3);
  await expect(title(page)).toHaveText('Apple Bobbing');
  await expect(page.locator('#dots button').nth(3)).toHaveAttribute('aria-current', 'true');
  await expect(currentDots(page)).toHaveCount(1);
  await page.waitForTimeout(1500);
  // The ring moves only on rendered frames: let one land before reading it.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  expect(await page.evaluate(() => window.__arcade.frontIndex())).toBe(3);
  expect(errors).toEqual([]);
});

test('keys are ignored in a text field', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'probe';
    document.body.append(input);
  });
  await page.focus('#probe');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(0);
  expect(await isClose(page)).toBe(false);
});

test('step up and back', async ({ page }) => {
  const errors = await open(page);
  await page.click('#stepup');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await expect(page.locator('#announce')).toHaveText(/, screen view$/);
  await expect(page.locator('#back')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveClass(/\bshot-close\b/);
  await expect(page.locator('#announce')).toHaveText(FIRST);
  await page.click('#stepup');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await page.click('#back');
  await expect(page.locator('html')).not.toHaveClass(/\bshot-close\b/);
  // Enter with focus on the page steps up.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  expect(errors).toEqual([]);
});

test('turn while stepped up stays close', async ({ page }) => {
  const errors = await open(page);
  await page.click('#stepup');
  await page.keyboard.press('ArrowRight');
  expect(await isClose(page)).toBe(true);
  await expect(title(page)).toHaveText('Mini Golf');
  await expect(page.locator('#announce')).toHaveText('Mini Golf, screen view');
  expect(errors).toEqual([]);
});

test('resize while stepped up', async ({ page }) => {
  const errors = await open(page);
  const size = page.viewportSize();
  await page.click('#stepup');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(400);
  expect(await isClose(page)).toBe(true);
  await page.setViewportSize(size);
  await page.waitForTimeout(400);
  expect(await isClose(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('play link goes to the game', async ({ page }) => {
  const errors = await open(page);
  const play = page.locator('#info-play');
  await expect(play).toHaveAttribute('href', /games\/fcm5-brick-build\/$/);
  await expect(play).toHaveText('Play FCM5 Brick Build');
  await page.locator('#dots button').nth(2).click();
  await expect(play).toHaveText('Play SGC Halloween');
  await expect(play).toHaveAttribute('href', /games\/safeguarded-copy-halloween\/$/);
  // Text colour on the cabinet colour passes 4.5:1.
  const ratio = await play.evaluate((el) => {
    const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => {
      const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const cs = getComputedStyle(el);
    const a = lum(rgb(cs.color)), b = lum(rgb(cs.backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
  expect(errors).toEqual([]);
});

test('tap the front cabinet steps up; tap outside the screen goes back', async ({ page }) => {
  const errors = await open(page);
  const box = await page.locator('#scene').boundingBox();
  // Find the front cabinet along the canvas's middle row.
  const hit = await page.evaluate(({ x, y, w, h }) => {
    for (let fy = 0.35; fy <= 0.8; fy += 0.05) {
      if (window.__arcade.pickAt(x + w / 2, y + h * fy) === 0) return { x: x + w / 2, y: y + h * fy };
    }
    return null;
  }, { x: box.x, y: box.y, w: box.width, h: box.height });
  expect(hit).not.toBeNull();
  await page.mouse.click(hit.x, hit.y);
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await page.waitForTimeout(1000);
  // On the screen: nothing happens.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(200);
  expect(await isClose(page)).toBe(true);
  // Outside the screen (the stage's top-left corner): back to the ring.
  await page.mouse.click(box.x + 4, box.y + 4);
  await expect(page.locator('html')).not.toHaveClass(/\bshot-close\b/);
  expect(errors).toEqual([]);
});

test('tap a side cabinet brings it round', async ({ page }) => {
  const errors = await open(page);
  const box = await page.locator('#scene').boundingBox();
  const hit = await page.evaluate(({ x, y, w, h }) => {
    for (let fy = 0.4; fy <= 0.85; fy += 0.05) {
      for (let fx = 0.05; fx < 0.45; fx += 0.02) {
        const i = window.__arcade.pickAt(x + w * fx, y + h * fy);
        if (i !== null && i !== 0) return { x: x + w * fx, y: y + h * fy, i };
      }
    }
    return null;
  }, { x: box.x, y: box.y, w: box.width, h: box.height });
  expect(hit).not.toBeNull();
  await page.mouse.click(hit.x, hit.y);
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(hit.i);
  expect(await isClose(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('drag turns the ring', async ({ page }) => {
  const errors = await open(page);
  const box = await page.locator('#scene').boundingBox();
  const y = box.y + box.height * 0.6;
  await page.mouse.move(box.x + box.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7 - 120, y, { steps: 6 });
  await page.mouse.up();
  await expect(title(page)).toHaveText('Mini Golf');
  // A short drag is not a turn.
  await page.mouse.move(box.x + box.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3 + 20, y, { steps: 3 });
  await page.mouse.up();
  await expect(title(page)).toHaveText('Mini Golf');
  expect(errors).toEqual([]);
});

test('one game', async ({ page }) => {
  await page.route(/\/(index\.html)?$/, async (route) => {
    const res = await route.fetch();
    let html = await res.text();
    let seen = 0;
    html = html.replace(/<li class="game"[\s\S]*?\n<\/li>\n/g, (m) => (seen++ === 0 ? m : ''));
    await route.fulfill({ response: res, body: html });
  });
  const errors = await open(page);
  await expect(page.locator('#games .game')).toHaveCount(1);
  await expect(page.locator('#prev')).toBeHidden();
  await expect(page.locator('#next')).toBeHidden();
  await expect(page.locator('#dots')).toBeHidden();
  await expect(title(page)).toHaveText(FIRST);
  await page.click('#stepup');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  expect(errors).toEqual([]);
});

test('context loss falls back', async ({ page }) => {
  const errors = await open(page);
  const warnings = [];
  page.on('console', (msg) => { if (msg.type() === 'warning') warnings.push(msg.text()); });
  await page.evaluate(() => {
    const canvas = document.getElementById('scene');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    gl.getExtension('WEBGL_lose_context').loseContext();
  });
  await expect(page.locator('html')).not.toHaveClass(/\bhas-3d\b/);
  await expect(page.locator('#games')).toBeVisible();
  await expect(page.locator('#stage')).toBeHidden();
  // Keys no longer drive a dead scene.
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  expect(warnings.filter((w) => w.startsWith('Arcade:'))).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('no console errors', async ({ page }) => {
  const errors = await open(page);
  await page.click('#next');
  await page.click('#stepup');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
  expect(errors).toEqual([]);
});

// The front cabinet's screen (CRT glass) as a client-space rect.
const frontScreenRect = (page) => page.evaluate(() => {
  const { camera, cabinets } = window.__arcade.debug;
  const cab = cabinets[window.__arcade.state.index];
  const { screen, screenSize: { w, h } } = cab.userData;
  const r = document.getElementById('scene').getBoundingClientRect();
  camera.updateMatrixWorld();
  screen.updateWorldMatrix(true, false);
  const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
    const v = screen.position.clone().set(sx * w / 2, sy * h / 2, 0).applyMatrix4(screen.matrixWorld).project(camera);
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  });
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
});

test('close shot: no visible control sits on the screen', async ({ page }) => {
  const errors = await open(page);
  await page.click('#stepup');
  await page.waitForTimeout(1200);
  const s = await frontScreenRect(page);
  for (const id of ['#prev', '#next', '#back', '#stepup']) {
    const el = page.locator(id);
    if (!(await el.isVisible())) continue;
    const b = await el.boundingBox();
    const overlaps = b.x < s.right && b.x + b.width > s.left && b.y < s.bottom && b.y + b.height > s.top;
    expect(overlaps, `${id} overlaps the screen`).toBe(false);
  }
  expect(errors).toEqual([]);
});

for (const [width, height] of [[390, 844], [390, 520], [680, 900]]) {
  test(`stage aspect stays in the portrait range at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = await open(page);
    const box = await page.locator('#scene').boundingBox();
    const aspect = box.width / box.height;
    expect(aspect).toBeGreaterThanOrEqual(0.46);
    expect(aspect).toBeLessThanOrEqual(0.9);
    expect(errors).toEqual([]);
  });
}

test('landscape ring shot: the front cabinet is the subject', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const errors = await open(page);
  await page.waitForTimeout(500);
  const frac = await page.evaluate(() => {
    const { camera, cabinets } = window.__arcade.debug;
    const cab = cabinets[0];
    camera.updateMatrixWorld();
    cab.updateWorldMatrix(true, false);
    const y = (h) => cab.position.clone().set(0, h, 0).applyMatrix4(cab.matrixWorld).project(camera).y;
    return (y(1.8) - y(0)) / 2;
  });
  const box = await page.locator('#scene').boundingBox();
  expect(box.width / box.height).toBeGreaterThan(1);
  // Relaxed from 0.45 to 0.40 when the lamp came back into the landscape frame.
  expect(frac).toBeGreaterThanOrEqual(0.40);
  expect(errors).toEqual([]);
});

// Laptops: the first screen names the front game and offers Play, in both shots.
for (const [width, height] of [[1280, 800], [1440, 900]]) {
  test(`title and Play are above the fold at ${width}x${height}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'laptop sizes');
    test.slow(); // a boot and a dolly: slow under software GL on a busy machine
    await page.setViewportSize({ width, height });
    const errors = await open(page);
    const inView = async () => {
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      for (const id of ['#info-title', '#info-play']) {
        const b = await page.locator(id).boundingBox();
        expect(b, id).not.toBeNull();
        expect(b.y, `${id} top`).toBeGreaterThanOrEqual(0);
        expect(b.y + b.height, `${id} bottom`).toBeLessThanOrEqual(height);
        expect(b.x + b.width, `${id} right`).toBeLessThanOrEqual(width);
      }
    };
    await inView();
    await page.click('#stepup');
    await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
    await page.waitForTimeout(1000);
    await inView();
    expect(errors).toEqual([]);
  });
}

const frames = (page) => page.evaluate(() => window.__arcade.debug.frames);

test('render loop idles while the stage is off screen', async ({ page }) => {
  const errors = await open(page);
  // Room to scroll the stage right out of view.
  await page.evaluate(() => {
    const pad = document.createElement('div');
    pad.style.height = '3000px';
    document.body.append(pad);
  });
  const f0 = await frames(page);
  await page.waitForTimeout(800);
  expect(await frames(page)).toBeGreaterThan(f0);
  await page.evaluate(() => {
    const r = document.getElementById('stage').getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.bottom + 200);
  });
  // The observer reports on its own schedule: wait until the count holds
  // still, then check it stays still.
  let f1 = await frames(page);
  await expect.poll(async () => {
    const before = f1;
    await page.waitForTimeout(700);
    f1 = await frames(page);
    return f1 - before;
  }, { timeout: 10000 }).toBe(0);
  await page.waitForTimeout(1500);
  expect(await frames(page)).toBe(f1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => frames(page), { timeout: 5000 }).toBeGreaterThan(f1 + 1);
  expect(errors).toEqual([]);
});

test('reduced motion renders on demand only', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await open(page);
  await expect(page.locator('html')).toHaveClass(/\bhas-3d\b/);
  await page.waitForTimeout(500);
  const f0 = await frames(page);
  expect(f0).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  expect(await frames(page)).toBe(f0);
  await page.click('#next');
  await expect(title(page)).toHaveText('Mini Golf');
  await expect.poll(() => frames(page), { timeout: 5000 }).toBeGreaterThan(f0);
  const f1 = await frames(page);
  await page.waitForTimeout(1000);
  expect(await frames(page)).toBe(f1);
  expect(errors).toEqual([]);
});

test('stage controls are hidden while the scene loads', async ({ page }) => {
  // Hold the scene module back so the page stays in loading-3d.
  let release;
  const held = new Promise((r) => { release = r; });
  await page.route(/assets\/js\/scene\.js$/, async (route) => { await held; await route.continue(); });
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/\bloading-3d\b/);
  for (const id of ['#prev', '#next', '#stepup', '#back']) await expect(page.locator(id)).toBeHidden();
  release();
  await page.waitForFunction(() => window.__arcade?.ready === true, null, { timeout: 10000 });
  await expect(page.locator('#stepup')).toBeVisible();
});
