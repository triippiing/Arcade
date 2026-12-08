// The real Arcade home page with the 3D carousel: boot, controls, step-up,
// the hidden page chrome and its focus chips, and the fallback on context loss. Runs on desktop and phone;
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

// The page's own buttons are visually hidden while 3D is up (a 1 px clipped
// box a pointer cannot reach), so tests activate them the way assistive
// technology does.
const activate = (page, id) => page.locator(id).evaluate((el) => el.click());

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
  await activate(page, '#stepup');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await settle(page);
}
const isClose = (page) => page.evaluate(() => document.documentElement.classList.contains('shot-close'));

test('boots into the carousel', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('html')).toHaveClass(/\bhas-3d\b/);
  await expect(page.locator('#games')).toBeAttached();
  await expect(page.locator('#stage')).toBeVisible();
  await expect(page.locator('#loading')).toBeHidden();
  await expect(title(page)).toHaveText(FIRST);
  await expect(page.locator('#info-badge')).toHaveJSProperty('hidden', false);
  await expect(page.locator('#info-tags li')).toHaveCount(8);
  await expect(page.locator('#info-controls')).toContainText('Drag pieces from the tray');
  await expect(page.locator('#announce')).toHaveText(FIRST);
  expect(errors).toEqual([]);
});

test('next and previous change the front game', async ({ page }) => {
  const errors = await open(page);
  await activate(page, '#next');
  await expect(title(page)).toHaveText('Mini Golf');
  await expect(page.locator('#info-badge')).toHaveJSProperty('hidden', true);
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(title(page)).toHaveText('IBM ServiceExpress SGC Game');
  await activate(page, '#prev');
  await expect(title(page)).toHaveText('Apple Bobbing');
  expect(errors).toEqual([]);
});

test('rapid turns stay in sync', async ({ page }) => {
  const errors = await open(page);
  for (let k = 0; k < 13; k++) await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(3);
  await expect(title(page)).toHaveText('Apple Bobbing');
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
  await activate(page, '#stepup');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await expect(page.locator('#announce')).toHaveText(/\. Play is next\.$/);
  await expect(page.locator('#back')).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveClass(/\bshot-close\b/);
  await expect(page.locator('#announce')).toHaveText(FIRST);
  await activate(page, '#stepup');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await activate(page, '#back');
  await expect(page.locator('html')).not.toHaveClass(/\bshot-close\b/);
  // Enter with focus on the page steps up.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  expect(errors).toEqual([]);
});

test('turn while stepped up stays close', async ({ page }) => {
  const errors = await open(page);
  await activate(page, '#stepup');
  await page.keyboard.press('ArrowRight');
  expect(await isClose(page)).toBe(true);
  await expect(title(page)).toHaveText('Mini Golf');
  await expect(page.locator('#announce')).toHaveText('Mini Golf. Play is next.');
  expect(errors).toEqual([]);
});

test('resize while stepped up', async ({ page }) => {
  const errors = await open(page);
  const size = page.viewportSize();
  await activate(page, '#stepup');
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
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(play).toHaveText('Play SGC Halloween');
  await expect(play).toHaveAttribute('href', /games\/safeguarded-copy-halloween\/$/);
  // Focused, its chip's text on the chip passes 4.5:1.
  await page.keyboard.press('Tab');
  await play.focus();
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
  await expect(title(page)).toHaveText(FIRST);
  await activate(page, '#stepup');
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
  await expect(page.locator('#games .game').first()).toBeVisible();
  await expect(page.locator('#stage')).toBeHidden();
  await expect(page.locator('footer')).toBeVisible();
  await expect(page.locator('footer')).toHaveText('Every game runs entirely in your browser. Scores are saved on this device and are never uploaded.');
  // Keys no longer drive a dead scene.
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  expect(warnings.filter((w) => w.startsWith('Arcade:'))).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('no console errors', async ({ page }) => {
  const errors = await open(page);
  await activate(page, '#next');
  await activate(page, '#stepup');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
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
    // The control panel's front: top front edge and the bottom of its face.
    panel: [-1, 1].flatMap((sx) => [[0.40, 0.93], [0.40, 0.86]]
      .map(([z, y]) => px(cab.localToWorld(V(sx * 0.3425, y, z))))),
    pitch: Math.asin(dir.y),
  };
});

// The first screen on laptops and phones: the close shot is framed at eye
// level with the marquee, both sides and the controls in the canvas, and
// the CRT is the focus. Nothing scrolls.
const FIRST_SCREEN = { desktop: [[1280, 800], [1440, 900], [1920, 1080]], phone: [[390, 844], [360, 740], [667, 375], [844, 390]] };
for (const project of ['desktop', 'phone']) {
  for (const [width, height] of FIRST_SCREEN[project]) {
    test(`first screen at ${width}x${height}: close shot framed`, async ({ page }) => {
      test.skip(test.info().project.name !== project, `${project} sizes`);
      test.slow(); // a boot and a dolly: slow under software GL on a busy machine
      await page.setViewportSize({ width, height });
      const errors = await open(page);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await activate(page, '#stepup');
      await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
      await page.waitForTimeout(1000);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      const f = await closeFrame(page);
      // Eye level: the camera looks at most slightly down.
      expect(Math.abs(f.pitch)).toBeLessThanOrEqual(0.12);
      // The glass, the marquee's top edge, both side edges and the controls are in the canvas.
      expect(f.glass.top).toBeGreaterThanOrEqual(f.canvas.top);
      expect(f.glass.bottom).toBeLessThanOrEqual(f.canvas.bottom);
      const inCanvas = (p) => p.z < 1 && p.x >= f.canvas.left && p.x <= f.canvas.right && p.y >= f.canvas.top && p.y <= f.canvas.bottom;
      for (const p of f.marqueeTop) expect(inCanvas(p), 'marquee top edge').toBe(true);
      for (const p of f.sides) expect(inCanvas(p), 'cabinet side edge').toBe(true);
      for (const p of f.controls) expect(inCanvas(p), 'joystick or button').toBe(true);
      for (const p of f.panel) expect(inCanvas(p), 'control panel front').toBe(true);
      // The CRT is still the focus.
      expect((f.glass.right - f.glass.left) / width).toBeGreaterThanOrEqual(width < height ? 0.55 : width / height > 2 ? 0.16 : 0.2);
      expect(errors).toEqual([]);
    });
  }
}

const frames = (page) => page.evaluate(() => window.__arcade.debug.frames);

test('render loop idles while the stage is off screen', async ({ page }) => {
  const errors = await open(page);
  // Room to scroll the stage right out of view (the page itself does not
  // scroll with 3D up: lift that for the test).
  await page.evaluate(() => {
    document.documentElement.style.overflow = 'visible';
    document.body.style.overflow = 'visible';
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
  await activate(page, '#next');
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
  // Ready: in the tab order (focusable, not display: none).
  await page.locator('#stepup').focus();
  expect(await page.evaluate(() => document.activeElement.id)).toBe('stepup');
});

// --- Cabinet controls in the close shot ------------------------------------

for (const part of ['start', 'screen', 'coin']) {
  test(`${part} launches the front game`, async ({ page }) => {
    const errors = await open(page);
    const games = trapGames(page);
    await page.keyboard.press('ArrowRight');
    await stepUpAndSettle(page);
    if (part === 'coin') {
      // The coin door sits below the close shot's frame on landscape screens
      // (Jack's eye-level framing); on a phone it is in frame.
      test.skip(test.info().project.name !== 'phone', 'coin slot is in frame on a phone');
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
  await expect(page.locator('#announce')).toHaveText('Mini Golf. Play is next.');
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
  await expect(page.locator('#announce')).toHaveText(/\. Play is next\.$/);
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
  await expect(page.locator('#announce')).toHaveText('Apple Bobbing. Play is next.');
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

// --- No visible page chrome over or under the scene (Task 3) ---------------

// Elements carrying text, links, buttons or pictures that a sighted visitor
// would see: a real box, and no ancestor (or itself) hidden or clipped away
// the visually-hidden way. The canvas is the scene, not chrome.
const shownChrome = (page) => page.evaluate(() => {
  const gone = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0 || cs.clipPath === 'inset(50%)') return true;
    }
    return false;
  };
  const out = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (el.id === 'scene') continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || el.matches('button, a, img, svg');
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (r.width * r.height <= 1 || gone(el)) continue;
    out.push(el.id || el.className?.baseVal || el.className || el.tagName);
  }
  return out;
});

test('no visible page text or buttons over or under the stage, and no scroll', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => document.activeElement?.blur());
  expect(await shownChrome(page)).toEqual([]);
  const noScroll = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(page.viewportSize().height);
    await page.mouse.move(200, 200);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  };
  await noScroll();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await settle(page);
  expect(await shownChrome(page)).toEqual([]);
  await noScroll();
  expect(errors).toEqual([]);
});

// The focused element's box, whether it shows a focus ring, and its centre.
const focusChip = (page) => page.evaluate(() => {
  const el = document.activeElement;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return {
    id: el.id || (el.matches('.game-link') ? `game:${el.closest('.game').dataset.slug}` : el.tagName),
    text: el.innerText.trim().replace(/\s+/g, ' '),
    area: r.width * r.height,
    inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2,
    cx: r.left + r.width / 2, cy: r.top + r.height / 2, left: r.left, right: r.right, top: r.top, bottom: r.bottom,
  };
});

// Tabs until `id` has focus (at most 20 presses) and returns its chip.
async function tabTo(page, id) {
  for (let k = 0; k < 20; k++) {
    await page.keyboard.press('Tab');
    const c = await focusChip(page);
    if (c.id === id) return c;
  }
  throw new Error(`Tab never reached ${id}`);
}

// A focus chip sits near a client point: its nearest edge within `px`.
const near = (c, p, px = 90) => Math.max(c.left - p.x, p.x - c.right, 0) ** 2 + Math.max(c.top - p.y, p.y - c.bottom, 0) ** 2 <= px * px;

test('keyboard reaches every control with visible focus', async ({ page }) => {
  // The longest walk in the suite (every control, a dolly in and out): with
  // the arcade room in, software-rendered desktop runs take ~34 s.
  test.setTimeout(60000);
  const errors = await open(page);
  const games = trapGames(page);
  await settle(page);
  // Ring shot: previous, next, step up and play, each a labelled chip in view.
  const ring = {};
  for (const id of ['prev', 'next', 'info-play', 'stepup']) {
    await page.evaluate(() => document.activeElement?.blur());
    const c = await tabTo(page, id);
    expect(c.area, id).toBeGreaterThan(200);
    expect(c.inView, `${id} in view`).toBe(true);
    expect(c.ring, `${id} focus ring`).toBe(true);
    expect(c.text.length, `${id} label`).toBeGreaterThan(1);
    ring[id] = c;
  }
  expect(ring.prev.cx).toBeLessThan(ring.next.cx);
  // Enter on Step up steps up and leaves focus on Play, so Enter plays next.
  await page.evaluate(() => document.activeElement?.blur());
  await tabTo(page, 'stepup');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  await settle(page);
  let c = await focusChip(page);
  expect(c.id).toBe('info-play');
  expect(c.area).toBeGreaterThan(200);
  expect(near(c, await partPoint(page, 'start')), 'Play chip by START').toBe(true);
  // Close shot: back by BACK, previous and next by the stick.
  for (const [id, part] of [['back', 'back'], ['prev', 'stick'], ['next', 'stick']]) {
    await page.evaluate(() => document.activeElement?.blur());
    await tabTo(page, id);
    // Tabbing through the game list turns the ring: let the turn land (the
    // chip follows the stick while it slides).
    await settle(page);
    c = await focusChip(page);
    const stick = await partPoint(page, 'stick');
    expect(c.area, id).toBeGreaterThan(200);
    expect(c.inView, `${id} in view`).toBe(true);
    expect(c.ring, `${id} focus ring`).toBe(true);
    expect(near(c, await partPoint(page, part)), `${id} chip by its control`).toBe(true);
    if (id === 'prev') expect(c.cx).toBeLessThan(stick.x);
    if (id === 'next') expect(c.cx).toBeGreaterThan(stick.x);
  }
  // Keys with focus on the page: arrows turn, Escape backs out, Space steps
  // up, and Enter (or Space) in the close shot plays.
  // (Tabbing past the game list turned the ring: start from where it is.)
  await page.evaluate(() => document.activeElement?.blur());
  const i0 = await page.evaluate(() => window.__arcade.state.index);
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe((i0 + 1) % 5);
  await page.keyboard.press('ArrowLeft');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(i0);
  await page.keyboard.press('Escape');
  expect(await isClose(page)).toBe(false);
  await page.keyboard.press(' ');
  expect(await isClose(page)).toBe(true);
  await settle(page);
  expect(games.urls).toEqual([]);
  const want = new URL(`games/${await slugOf(page, i0)}/`, page.url()).href;
  await page.keyboard.press('Enter');
  await page.waitForURL(want, { timeout: 5000 });
  expect(games.urls).toEqual([want]);
  expect(errors).toEqual([]);
});

test('Space in the close shot plays', async ({ page }) => {
  await open(page);
  const games = trapGames(page);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Enter');
  await settle(page);
  const want = new URL(`games/${await slugOf(page, 0)}/`, page.url()).href;
  await page.keyboard.press(' ');
  await page.waitForURL(want, { timeout: 5000 });
  expect(games.urls).toEqual([want]);
});

test('screen readers get the game list as links, and the live region names the front game', async ({ page }) => {
  const errors = await open(page);
  for (const slug of ['fcm5-brick-build', 'mini-golf', 'safeguarded-copy-halloween', 'apple-bobbing', 'safeguarded-copy']) {
    await expect(page.locator(`#games a.game-link[href="games/${slug}/"]`)).toHaveCount(1);
  }
  // In the accessibility tree (not display: none or aria-hidden).
  await expect(page.getByRole('link', { name: /FCM5 Brick Build/ }).first()).toBeAttached();
  expect(await page.getByRole('link').count()).toBeGreaterThanOrEqual(5);
  await expect(page.locator('#announce')).toHaveText(FIRST);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#announce')).toHaveText('Mini Golf');
  await page.keyboard.press('Enter');
  await expect(page.locator('#announce')).toHaveText('Mini Golf. Play is next.');
  // Tabbing to a game in the list turns the ring to it, with its chip in view.
  await page.evaluate(() => document.activeElement?.blur());
  const c = await tabTo(page, 'game:apple-bobbing');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(3);
  expect(c.area).toBeGreaterThan(200);
  expect(c.inView).toBe(true);
  expect(c.ring).toBe(true);
  expect(c.text).toContain('Apple Bobbing');
  expect(c.text).not.toContain('cauldron');
  expect(errors).toEqual([]);
});

// Hovering the coin slot used to leave it as the last pick, so a later
// Enter pressed the coin slot instead of START.
test('a hover does not steer a later key press', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'the coin slot is in frame on a phone');
  await open(page);
  trapGames(page);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Enter');
  await settle(page);
  const coin = await partPoint(page, 'coin');
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickControl(x, y), coin)).toBe('play');
  await page.evaluate(() => window.__arcade.pickControl(-10, -10)); // forget the test's own pick
  await page.mouse.move(coin.x, coin.y);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const rest = await page.evaluate(() => window.__arcade.debug.cabinets[0].userData.controls.start.position.z);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__arcade.debug.cabinets[0].userData.controls.start.position.z)).toBeLessThan(rest);
  expect(await page.evaluate(() => window.__arcade.debug.cabinets[0].userData.coinBoost ?? 0)).toBe(0);
});

// The ring fills a phone's screen: the front cabinet's foot (or the lit
// floor under it) reaches the lower 30% of the canvas, so no dead band.
test('phone ring shot has no dead band at the foot', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phone portrait');
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await open(page);
  await settle(page);
  const foot = await page.evaluate(() => {
    const { camera, cabinets } = window.__arcade.debug;
    const cab = cabinets[0];
    camera.updateMatrixWorld();
    cab.updateWorldMatrix(true, false);
    const r = document.getElementById('scene').getBoundingClientRect();
    const v = cab.localToWorld(cab.position.clone().set(0, 0, 0.3)).project(camera);
    return { y: r.top + (1 - v.y) / 2 * r.height, h: r.height };
  });
  expect(foot.y).toBeGreaterThanOrEqual(foot.h * 0.7);
  expect(foot.y).toBeLessThanOrEqual(foot.h);
  expect(errors).toEqual([]);
});

// A focused game link follows the ring: turn with the arrows and focus (and
// the chip, and Enter) moves to the new front game's link.
test('turning moves focus to the new front game', async ({ page }) => {
  const errors = await open(page);
  const games = trapGames(page);
  await page.evaluate(() => document.activeElement?.blur());
  await tabTo(page, 'game:mini-golf');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(1);
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(2);
  expect((await focusChip(page)).id).toBe('game:safeguarded-copy-halloween');
  const want = new URL('games/safeguarded-copy-halloween/', page.url()).href;
  await page.keyboard.press('Enter');
  await page.waitForURL(want, { timeout: 5000 });
  expect(games.urls).toEqual([want]);
  expect(errors).toEqual([]);
});

// Tab runs left to right across the cabinet in the close shot.
test('close-shot tab order runs left to right', async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Enter');
  await settle(page);
  await page.evaluate(() => document.activeElement?.blur());
  const order = [];
  for (let k = 0; k < 4; k++) {
    await page.keyboard.press('Tab');
    order.push((await focusChip(page)).id);
  }
  expect(order).toEqual(['prev', 'next', 'info-play', 'back']);
});

// --- Final review fixes --------------------------------------------------------

// The STEP UP decal on the floor in front of the front cabinet, as a client point.
const decalPoint = (page) => page.evaluate(() => {
  const { camera, scene } = window.__arcade.debug;
  const decal = scene.getObjectByName('step-up');
  const r = document.getElementById('scene').getBoundingClientRect();
  camera.updateMatrixWorld();
  decal.updateWorldMatrix(true, false);
  const v = decal.localToWorld(decal.position.clone().set(0, 0, 0)).project(camera);
  return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, inView: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
});

test('a tap on the STEP UP decal steps up to the front game', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1200);   // the turn settles
  const p = await decalPoint(page);
  expect(p.inView).toBe(true);
  // The decal itself, not a cabinet in front of it.
  expect(await page.evaluate(({ x, y }) => window.__arcade.pickAt(x, y), p)).toBeNull();
  if (test.info().project.name === 'desktop') {
    await page.mouse.move(p.x, p.y);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.getElementById('scene')).cursor)).toBe('pointer');
    await page.mouse.click(p.x, p.y);
  } else {
    await page.touchscreen.tap(p.x, p.y);
  }
  await expect(page.locator('html')).toHaveClass(/\bshot-close\b/);
  expect(await page.evaluate(() => window.__arcade.state.index)).toBe(1);
  await expect(page.locator('#announce')).toHaveText('Mini Golf. Play is next.');
  expect(errors).toEqual([]);
});

// README: "Enter or Space steps up and then plays", also with focus on Play
// or on a game in the list.
for (const target of ['info-play', 'game-link']) {
  test(`Space on a focused ${target} plays in the close shot`, async ({ page }) => {
    const errors = await open(page);
    const games = trapGames(page);
    await stepUpAndSettle(page);
    if (target === 'info-play') await page.locator('#info-play').focus();
    else await page.locator('#games .game-link').nth(2).focus();
    await expect.poll(() => page.evaluate(() => window.__arcade.state.index)).toBe(target === 'info-play' ? 0 : 2);
    const want = new URL(`games/${await slugOf(page, target === 'info-play' ? 0 : 2)}/`, page.url()).href;
    await page.keyboard.press(' ');
    await page.waitForURL(want, { timeout: 5000 });
    expect(games.urls).toEqual([want]);
    expect(errors).toEqual([]);
  });
}

// Between a press of START and the navigation nothing else goes through:
// keys, the hidden buttons and taps all wait.
test('input is blocked while a game is launching', async ({ page }) => {
  const errors = await open(page);
  await stepUpAndSettle(page);
  await page.evaluate(() => { window.__arcade.debug.noLaunch = true; document.activeElement?.blur(); });
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.__arcade.lastAction)).toBe('play');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await activate(page, '#back');
  await activate(page, '#next');
  const box = await page.locator('#scene').boundingBox();
  await page.mouse.click(box.x + 4, box.y + 4);   // off the cabinet: would go back
  expect(await page.evaluate(() => window.__arcade.state)).toMatchObject({ index: 0, shot: 'close' });
  await expect.poll(() => page.evaluate(() => window.__arcade.launched)).toMatch(/games\/fcm5-brick-build\/$/);
  // Coming back to the page (the browser's Back) lets input through again.
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await page.keyboard.press('Escape');
  expect(await isClose(page)).toBe(false);
  expect(errors).toEqual([]);
});
