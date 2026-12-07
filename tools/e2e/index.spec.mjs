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

// Routes every games/** request to a stub page and records the URLs, so a
// launch is seen without loading the game.
function trapGames(page) {
  const urls = [];
  page.route('**/games/**', (route) => {
    urls.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>game</title>' });
  });
  return { urls };
}

// Lets the close-shot dolly finish and a frame land.
async function settle(page) {
  await page.waitForTimeout(1100);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
}

// A part of the front cabinet as a client point: a control ('start', 'back',
// 'coin', 'screen', 'stick'), or 'marquee'. For the stick, dx shifts the
// point across the ball by that share of its radius (-1 left, +1 right).
const partPoint = (page, name, dx = 0) => page.evaluate(({ name, dx }) => {
  const { camera, cabinets } = window.__arcade.debug;
  const cab = cabinets[window.__arcade.state.index];
  const u = cab.userData;
  const obj = name === 'marquee' ? u.marquee
    : name === 'stick' ? u.framePoints[0]
    : name === 'coin' ? u.controls.coin.children.find((o) => o.geometry?.type === 'PlaneGeometry')
    : u.controls[name];
  const r = document.getElementById('scene').getBoundingClientRect();
  camera.updateMatrixWorld();
  cab.updateWorldMatrix(true, true);
  const v = obj.localToWorld(obj.position.clone().set(dx * 0.022, 0, 0)).project(camera);
  return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
}, { name, dx });

async function stepUpAndSettle(page) {
  await page.click('#stepup');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await settle(page);
}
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

test('tap the front cabinet steps up; tap off the cabinet goes back', async ({ page }) => {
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
  await settle(page);
  // On the cabinet but off every control (the marquee): nothing happens.
  const games = trapGames(page);
  const m = await partPoint(page, 'marquee');
  await page.mouse.click(m.x, m.y);
  await page.waitForTimeout(300);
  expect(await isClose(page)).toBe(true);
  expect(games.urls).toEqual([]);
  // Outside the cabinet (the stage's top-left corner): back to the ring.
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

// The strip spans the stage's foot, but only its controls take input: a
// swipe that starts on the fade between them still turns the ring.
test('a swipe that starts in the strip turns the ring', async ({ page }) => {
  const errors = await open(page);
  const strip = await page.locator('#strip').boundingBox();
  const width = page.viewportSize().width;
  // A point on the strip's right edge, level with the dots, off every control.
  const start = { x: width - 8, y: (await page.locator('#dots').boundingBox()).y + 4 };
  expect(start.y).toBeGreaterThan(strip.y);
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, start)).toBe('scene');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 120, start.y, { steps: 6 });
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
  for (const id of ['#prev', '#next', '#back', '#stepup', '#info-title', '#info-play', '#dots']) {
    const el = page.locator(id);
    if (!(await el.isVisible())) continue;
    const b = await el.boundingBox();
    const overlaps = b.x < s.right && b.x + b.width > s.left && b.y < s.bottom && b.y + b.height > s.top;
    expect(overlaps, `${id} overlaps the screen`).toBe(false);
  }
  expect(errors).toEqual([]);
});

// The stage is the whole first screen: edge to edge, the viewport's height.
for (const [width, height] of [[390, 844], [360, 740], [390, 520], [1280, 800], [1920, 1080]]) {
  test(`stage fills the viewport at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = await open(page);
    const vw = await page.evaluate(() => document.documentElement.clientWidth);
    for (const id of ['#stage', '#scene']) {
      const box = await page.locator(id).boundingBox();
      expect(box.x, id).toBe(0);
      expect(box.y, id).toBe(0);
      expect(Math.abs(box.width - vw), `${id} width`).toBeLessThanOrEqual(1);
      expect(Math.abs(box.height - height), `${id} height`).toBeLessThanOrEqual(2);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vw);
    // No visible header above it; the h1 is for screen readers.
    await expect(page.locator('h1')).toHaveText('Arcade');
    await expect(page.locator('h1')).toHaveClass(/visually-hidden/);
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
  // The full-screen stage frames the whole lamp and ring above the strip; the
  // front cabinet measures about a third of the height.
  expect(frac).toBeGreaterThanOrEqual(0.3);
  expect(errors).toEqual([]);
});

// The close shot, measured on the page: the CRT glass, the marquee's top
// edge, the cabinet's outer side edges and the joystick and buttons, in
// client pixels, plus the camera's pitch.
const closeFrame = (page) => page.evaluate(() => {
  const { camera, cabinets } = window.__arcade.debug;
  const cab = cabinets[window.__arcade.state.index];
  const { screen, screenSize: { w, h }, marquee, framePoints: controls } = cab.userData;
  const r = document.getElementById('scene').getBoundingClientRect();
  camera.updateMatrixWorld();
  cab.updateWorldMatrix(true, true);
  const V = (x, y, z) => screen.position.clone().set(x, y, z);
  const px = (v) => { v.project(camera); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, z: v.z }; };
  const glass = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => px(screen.localToWorld(V(sx * w / 2, sy * h / 2, 0))));
  const mq = marquee.geometry.parameters;
  const dir = camera.getWorldDirection(V(0, 0, 0));
  return {
    canvas: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
    glass: {
      left: Math.min(...glass.map((p) => p.x)), right: Math.max(...glass.map((p) => p.x)),
      top: Math.min(...glass.map((p) => p.y)), bottom: Math.max(...glass.map((p) => p.y)),
    },
    marqueeTop: [-1, 1].map((sx) => px(marquee.localToWorld(V(sx * mq.width / 2, mq.height / 2, 0)))),
    sides: [-1, 1].flatMap((sx) => [[0.2, 1.02], [0.07, 1.44], [0.2, 1.74], [0.18, 1.8]]
      .map(([z, y]) => px(cab.localToWorld(V(sx * 0.3425, y, z))))),
    controls: controls.map((c) => px(c.localToWorld(V(0, 0, 0)))),
    pitch: Math.asin(dir.y),
  };
});

const overlap = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

// The first screen names the front game and offers Play, in both shots, on
// laptops and phones; nothing on the stage overlaps, and in the close shot
// the CRT glass sits clear of the strip and every control.
const FIRST_SCREEN = { desktop: [[1280, 800], [1440, 900], [1920, 1080]], phone: [[390, 844], [360, 740], [667, 375], [844, 390]] };
for (const project of ['desktop', 'phone']) {
  for (const [width, height] of FIRST_SCREEN[project]) {
    test(`first screen at ${width}x${height}: title and Play in view, close shot framed`, async ({ page }) => {
      test.skip(test.info().project.name !== project, `${project} sizes`);
      test.slow(); // a boot and a dolly: slow under software GL on a busy machine
      await page.setViewportSize({ width, height });
      const errors = await open(page);
      const controls = async (ids) => {
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        const boxes = [];
        for (const id of ids) {
          const b = await page.locator(id).boundingBox();
          expect(b, id).not.toBeNull();
          expect(b.x, `${id} left`).toBeGreaterThanOrEqual(0);
          expect(b.y, `${id} top`).toBeGreaterThanOrEqual(0);
          expect(b.x + b.width, `${id} right`).toBeLessThanOrEqual(width);
          expect(b.y + b.height, `${id} bottom`).toBeLessThanOrEqual(height);
          boxes.push([id, b]);
        }
        for (let a = 0; a < boxes.length; a++) {
          for (let b = a + 1; b < boxes.length; b++) {
            expect(overlap(boxes[a][1], boxes[b][1]), `${boxes[a][0]} overlaps ${boxes[b][0]}`).toBe(false);
          }
        }
        return Object.fromEntries(boxes);
      };
      await controls(['#info-title', '#info-play', '#stepup', '#dots', '#prev', '#next']);
      await page.click('#stepup');
      await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
      await page.waitForTimeout(1000);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
      const box = await controls(['#info-title', '#info-play', '#dots', '#prev', '#next', '#back']);
      const f = await closeFrame(page);
      const strip = await page.locator('#strip').boundingBox();
      // Eye level: the camera looks at most slightly down.
      expect(Math.abs(f.pitch)).toBeLessThanOrEqual(0.12);
      // The glass is above the strip and clear of every control.
      expect(f.glass.top).toBeGreaterThanOrEqual(f.canvas.top);
      expect(f.glass.bottom).toBeLessThanOrEqual(strip.y);
      const glass = { x: f.glass.left, y: f.glass.top, width: f.glass.right - f.glass.left, height: f.glass.bottom - f.glass.top };
      for (const [id, b] of Object.entries(box)) expect(overlap(b, glass), `${id} over the CRT`).toBe(false);
      // The marquee's top edge, both side edges and the controls are in the canvas.
      const inCanvas = (p) => p.z < 1 && p.x >= f.canvas.left && p.x <= f.canvas.right && p.y >= f.canvas.top && p.y <= f.canvas.bottom;
      for (const p of f.marqueeTop) expect(inCanvas(p), 'marquee top edge').toBe(true);
      for (const p of f.sides) expect(inCanvas(p), 'cabinet side edge').toBe(true);
      for (const p of f.controls) expect(inCanvas(p), 'joystick or button').toBe(true);
      // The controls sit above the strip's words and buttons.
      for (const p of f.controls) expect(p.y).toBeLessThan(box['#info-title'].y);
      // The CRT is still the focus.
      expect((f.glass.right - f.glass.left) / width).toBeGreaterThanOrEqual(width < height ? 0.55 : width / height > 2 ? 0.16 : 0.2);
      expect(errors).toEqual([]);
    });
  }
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
  // Attract mode renders once at each CRT page switch (a timer, every few
  // seconds; scene.spec covers it). Hold it so only on-demand renders count.
  await page.evaluate(() => window.__arcade.debug.setAttract('cover'));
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

// --- Cabinet controls in the close shot ------------------------------------

for (const part of ['start', 'screen', 'coin']) {
  test(`${part} launches the front game`, async ({ page }) => {
    const errors = await open(page);
    const games = trapGames(page);
    await page.locator('#dots button').nth(1).click();
    await stepUpAndSettle(page);
    if (part === 'coin') {
      // The coin door sits below the close shot's frame on landscape screens
      // (Jack's eye-level framing); on a phone it is in frame, under the
      // page's strip until Task 3 hides it.
      test.skip(test.info().project.name !== 'phone', 'coin slot is in frame on a phone');
      await page.locator('#strip').evaluate((el) => { el.style.visibility = 'hidden'; });
    }
    const p = await partPoint(page, part);
    expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), p)).toBe('play');
    // games/<slug>/, relative to the page.
    const want = new URL(`games/${await slugOf(page, 1)}/`, page.url()).href;
    await page.mouse.click(p.x, p.y);
    await page.waitForURL(want, { timeout: 5000 });
    expect(games.urls).toEqual([want]);
    expect(errors).toEqual([]);
  });
}

// The game list's slug for game i.
const slugOf = (page, i) => page.evaluate((k) => document.querySelectorAll('#games .game')[k].dataset.slug, i);

test('BACK returns to the ring', async ({ page }) => {
  const errors = await open(page);
  await stepUpAndSettle(page);
  const p = await partPoint(page, 'back');
  await page.mouse.click(p.x, p.y);
  await expect(page.locator('html')).not.toHaveClass(/\bshot-close\b/);
  expect(await page.evaluate(() => window.__arcade.lastAction)).toBe('back');
  await expect(page.locator('#announce')).toHaveText(FIRST);
  expect(errors).toEqual([]);
});

test('stick right moves to the next game, stick left wraps back, both stay close', async ({ page }) => {
  const errors = await open(page);
  await stepUpAndSettle(page);
  const right = await partPoint(page, 'stick', 0.6);
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), right)).toBe('next');
  await page.mouse.click(right.x, right.y);
  expect(await page.evaluate(() => window.__arcade.lastAction)).toBe('next');
  expect(await isClose(page)).toBe(true);
  await expect(title(page)).toHaveText('Mini Golf');
  await expect(page.locator('#announce')).toHaveText('Mini Golf, screen view');
  await settle(page);
  // The marquee in front is the new game's.
  expect(await page.evaluate(() => window.__arcade.frontIndex())).toBe(1);
  const left = await partPoint(page, 'stick', -0.6);
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), left)).toBe('prev');
  await page.mouse.click(left.x, left.y);
  await page.mouse.click(left.x, left.y);
  expect(await page.evaluate(() => window.__arcade.lastAction)).toBe('prev');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(4);
  expect(await isClose(page)).toBe(true);
  await expect(page.locator('#announce')).toHaveText(/, screen view$/);
  expect(errors).toEqual([]);
});

test('rapid joystick moves stay in sync', async ({ page }) => {
  const errors = await open(page);
  await stepUpAndSettle(page);
  const right = await partPoint(page, 'stick', 0.6);
  const left = await partPoint(page, 'stick', -0.6);
  for (let k = 0; k < 7; k++) await page.mouse.click(right.x, right.y);
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(2);
  for (let k = 0; k < 4; k++) await page.mouse.click(left.x, left.y);
  // 7 right, 4 left from 0: index 3, past the wrap both ways.
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(3);
  expect(await isClose(page)).toBe(true);
  await expect(title(page)).toHaveText('Apple Bobbing');
  await expect(page.locator('#announce')).toHaveText('Apple Bobbing, screen view');
  await page.waitForTimeout(1500);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  expect(await page.evaluate(() => window.__arcade.frontIndex())).toBe(3);
  expect(errors).toEqual([]);
});

test('swipe over START does not launch', async ({ page }) => {
  const errors = await open(page);
  const games = trapGames(page);
  await stepUpAndSettle(page);
  const p = await partPoint(page, 'start');
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x - 120, p.y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect(games.urls).toEqual([]);
  expect(await page.evaluate(() => window.__arcade.lastAction)).not.toBe('play');
  // The swipe turned to the next game and stayed close.
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(1);
  expect(await isClose(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('controls only pick in the close shot', async ({ page }) => {
  const errors = await open(page);
  await stepUpAndSettle(page);
  const p = await partPoint(page, 'start');
  await page.keyboard.press('Escape');
  await settle(page);
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), p)).toBeNull();
  expect(errors).toEqual([]);
});

test('the cursor is a pointer over the controls', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'desktop cursor');
  const errors = await open(page);
  await stepUpAndSettle(page);
  const cursor = () => page.evaluate(() => getComputedStyle(document.getElementById('scene')).cursor);
  // (The coin door is below the frame on a laptop: see the launch tests.)
  for (const part of ['start', 'back', 'screen']) {
    const p = await partPoint(page, part);
    await page.mouse.move(p.x, p.y);
    await expect.poll(cursor, { message: part }).toBe('pointer');
    // Off the cabinet: no pointer.
    await page.mouse.move(4, 4);
    await expect.poll(cursor).not.toBe('pointer');
  }
  const s = await partPoint(page, 'stick', 0.6);
  await page.mouse.move(s.x, s.y);
  await expect.poll(cursor).toBe('pointer');
  expect(errors).toEqual([]);
});

test('presses are an instant state change under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await open(page);
  await stepUpAndSettle(page);
  const p = await partPoint(page, 'stick', 0.6);
  await page.mouse.click(p.x, p.y);
  // The stick of the cabinet that was in front tilts at once, then rests.
  const tilt = () => page.evaluate(() => window.__arcade.debug.cabinets[0].userData.controls.stick.rotation.y);
  expect(Math.abs(await tilt())).toBeGreaterThan(0.1);
  await expect.poll(tilt, { timeout: 3000 }).toBe(0);
  // And the ring is already round: the new game is in front.
  expect(await page.evaluate(() => window.__arcade.frontIndex())).toBe(1);
  expect(errors).toEqual([]);
});

test('pressing START animates the cap and lights it', async ({ page }) => {
  const errors = await open(page);
  await stepUpAndSettle(page);
  const cap = () => page.evaluate(() => {
    const c = window.__arcade.debug.cabinets[0].userData.controls.start;
    return { z: c.position.z, light: c.material.emissiveIntensity };
  });
  const rest = await cap();
  await page.evaluate(() => window.__arcade.press('play'));
  await expect.poll(async () => {
    const c = await cap();
    return c.z < rest.z && c.light > rest.light;
  }, { timeout: 3000 }).toBe(true);
  await expect.poll(async () => (await cap()).z, { timeout: 3000 }).toBe(rest.z);
  expect(errors).toEqual([]);
});

// Fingers: the stick and the caps take a tap a little off them (invisible
// pick targets about 44 px across at a phone's close shot).
test('a tap near the stick or just off the START cap still works', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'finger-sized targets');
  const errors = await open(page);
  const games = trapGames(page);
  await stepUpAndSettle(page);
  const ball = await partPoint(page, 'stick');
  const near = { x: ball.x + 18, y: ball.y };
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), near)).toBe('next');
  await page.mouse.click(near.x, near.y);
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(1);
  expect(await isClose(page)).toBe(true);
  await settle(page);
  // 8 mm past START's rim, down the panel, off the cap itself.
  const edge = await page.evaluate(() => {
    const { camera, cabinets } = window.__arcade.debug;
    const cap = cabinets[window.__arcade.state.index].userData.controls.start;
    const r = document.getElementById('scene').getBoundingClientRect();
    camera.updateMatrixWorld();
    cap.updateWorldMatrix(true, false);
    const v = cap.localToWorld(cap.position.clone().set(0, -(0.0165 + 0.008), 0)).project(camera);
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  });
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), edge)).toBe('play');
  const want = new URL(`games/${await slugOf(page, 1)}/`, page.url()).href;
  await page.mouse.click(edge.x, edge.y);
  await page.waitForURL(want, { timeout: 5000 });
  expect(games.urls).toEqual([want]);
  expect(errors).toEqual([]);
});

// Both taps land on the front cabinet's CRT as the ring shot shows it. The
// second comes 120 ms in, when the dolly has barely moved, so without the
// guard it would hit the screen and launch.
test('a double-tap to step up does not launch', async ({ page }) => {
  const errors = await open(page);
  const games = trapGames(page);
  await settle(page);
  const p = await partPoint(page, 'screen');
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickAt(x, y), p)).toBe(0);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(120);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(1500);
  expect(games.urls).toEqual([]);
  expect(await isClose(page)).toBe(true);
  // Settled, the screen does launch.
  const q = await partPoint(page, 'screen');
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), q)).toBe('play');
  const want = new URL(`games/${await slugOf(page, 0)}/`, page.url()).href;
  await page.mouse.click(q.x, q.y);
  await page.waitForURL(want, { timeout: 5000 });
  expect(errors).toEqual([]);
});

// The stick's pick column must not reach over the CRT's lower-left corner.
test('the screen corner nearest the stick picks play', async ({ page }) => {
  const errors = await open(page);
  await stepUpAndSettle(page);
  const c = await page.evaluate(() => {
    const { camera, cabinets } = window.__arcade.debug;
    const { screen, screenSize: { w, h } } = cabinets[0].userData;
    const r = document.getElementById('scene').getBoundingClientRect();
    camera.updateMatrixWorld();
    screen.updateWorldMatrix(true, false);
    const v = screen.localToWorld(screen.position.clone().set(-w / 2 * 0.84, -h / 2 * 0.84, 0.002)).project(camera);
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  });
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), c)).toBe('play');
  expect(errors).toEqual([]);
});
