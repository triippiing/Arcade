// Task 5: room, lamp, ring and the two camera shots, on a standalone test
// page (tools/e2e/scene.html) with five fixture games. Runs on desktop and
// phone.
import { test, expect } from '@playwright/test';

const PAGE = 'tools/e2e/scene.html';
const COUNT = 5;
const ringAngle = (step) => (-step * 2 * Math.PI) / COUNT;

async function open(page, query = '') {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(PAGE + query);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  return errors;
}

const offCentre = (p) => Math.abs(p.x - p.w / 2) / p.w;

test('front cabinet is centred', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.scene.show({ step: 0, index: 0, shot: 'ring' }));
  await page.waitForTimeout(1000);
  expect(offCentre(await page.evaluate(() => window.project(0)))).toBeLessThanOrEqual(0.05);
  expect(await page.evaluate(() => window.progress.at(-1))).toEqual([COUNT, COUNT]);
  await page.screenshot({ path: `test-results/scene-ring-${test.info().project.name}.png` });
  expect(errors).toEqual([]);
});

test('turn brings the next cabinet to the front', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.scene.show({ step: 1, index: 1, shot: 'ring' }));
  await page.waitForTimeout(1000);
  expect(offCentre(await page.evaluate(() => window.project(1)))).toBeLessThanOrEqual(0.05);
  expect(offCentre(await page.evaluate(() => window.project(0)))).toBeGreaterThan(0.1);
});

test('close shot fills the view with the screen', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.scene.show({ step: 0, index: 0, shot: 'close' }));
  await page.waitForTimeout(1000);
  // The camera moves only on rendered frames: let one land after the dolly ends.
  await page.evaluate(() => window.frame());
  const r = await page.evaluate(() => window.screenRect(0));
  const smaller = Math.min(r.w, r.h);
  const extent = r.w <= r.h ? r.maxX - r.minX : r.maxY - r.minY;
  expect(extent / smaller).toBeGreaterThanOrEqual(0.6);
  expect(r.minX).toBeGreaterThanOrEqual(0);
  expect(r.minY).toBeGreaterThanOrEqual(0);
  expect(r.maxX).toBeLessThanOrEqual(r.w);
  expect(r.maxY).toBeLessThanOrEqual(r.h);
  // A strip of the marquee shows above the screen: its lower edge is in frame.
  const m = await page.evaluate(() => window.marqueeBottom(0));
  expect(m.x).toBeGreaterThanOrEqual(0);
  expect(m.x).toBeLessThanOrEqual(m.w);
  expect(m.y).toBeGreaterThanOrEqual(0);
  expect(m.y).toBeLessThanOrEqual(m.h);
  expect(m.y).toBeLessThan(r.minY);
  await page.screenshot({ path: `test-results/scene-close-${test.info().project.name}.png` });
  expect(errors).toEqual([]);
});

test('pickAt finds a side cabinet', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.scene.show({ step: 0, index: 0, shot: 'ring' }));
  await page.waitForTimeout(1000);
  const c = await page.evaluate(() => window.clientOf(1));
  expect(await page.evaluate(({ x, y }) => window.scene.pickAt(x, y), c)).toBe(1);
  const f = await page.evaluate(() => window.clientOf(0));
  expect(await page.evaluate(({ x, y }) => window.scene.pickAt(x, y), f)).toBe(0);
  expect(await page.evaluate(() => window.scene.pickAt(2, 2))).toBeNull();
});

test('reduced motion is instant', async ({ page }) => {
  await open(page, '?reduced=1');
  await page.evaluate(() => window.scene.show({ step: 2, index: 2, shot: 'close' }));
  await page.evaluate(() => window.frame());
  const first = await page.evaluate(() => ({ a: window.ringAngle(), cam: window.cameraPose() }));
  expect(first.a).toBeCloseTo(ringAngle(2), 6);
  await page.waitForTimeout(600);
  const later = await page.evaluate(() => ({ a: window.ringAngle(), cam: window.cameraPose() }));
  expect(later.a).toBeCloseTo(first.a, 6);
  later.cam.forEach((v, k) => expect(v).toBeCloseTo(first.cam[k], 6));
  const r = await page.evaluate(() => window.screenRect(2));
  expect(Math.max(r.maxX - r.minX, r.maxY - r.minY) / Math.min(r.w, r.h)).toBeGreaterThanOrEqual(0.6);
});

test('retarget mid-turn does not jump', async ({ page }) => {
  await open(page);
  const timed = await page.evaluate(() => window.sample(1300, [
    { t: 0, state: { step: 1, index: 1, shot: 'ring' } },
    { t: 200, state: { step: 2, index: 2, shot: 'ring' } },
  ]));
  const samples = timed.map(([, a]) => a);
  const target = ringAngle(2);
  // Monotonic (decreasing) until the angle first reaches step 2; after that
  // only the slight overshoot settling back is allowed.
  const reach = samples.findIndex((a) => a <= target + 1e-6);
  expect(reach).toBeGreaterThan(0);
  for (let k = 1; k <= reach; k++) expect(samples[k]).toBeLessThanOrEqual(samples[k - 1] + 1e-9);
  // No leap: angular speed between frames stays bounded (frames are slow and
  // uneven under headless software GL, so bound speed, not step size). A
  // two-slot turn at about 0.7 s peaks near 5 rad/s; a jump reads far higher.
  const speeds = timed.slice(1).map(([t, a], k) => Math.abs(a - timed[k][1]) / Math.max(1e-3, (t - timed[k][0]) / 1000));
  expect(Math.max(...speeds)).toBeLessThan(9);
  // Settles on step 2 with at most a slight overshoot.
  expect(samples.at(-1)).toBeCloseTo(target, 2);
  expect(Math.min(...samples)).toBeGreaterThan(target - 0.1 * (2 * Math.PI / COUNT) * 2);
});

for (const [w, h] of [[390, 844], [390, 520]]) {
  test(`portrait ring shot keeps the front cabinet large at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await page.evaluate(() => { window.scene.resize(); window.scene.show({ step: 0, index: 0, shot: 'ring' }); });
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => window.cabinetHeightFrac(0))).toBeGreaterThanOrEqual(0.3);
    expect(offCentre(await page.evaluate(() => window.project(0)))).toBeLessThanOrEqual(0.05);
    await page.screenshot({ path: `test-results/scene-ring-${w}x${h}-${test.info().project.name}.png` });
  });
}

test('hitsScreen is true only on the front cabinet screen', async ({ page }) => {
  // Reduced motion: shots are instant cuts, so hit points do not depend on frame timing.
  await open(page, '?reduced=1');
  await page.evaluate(() => window.scene.show({ step: 1, index: 1, shot: 'close' }));
  await page.evaluate(() => window.frame());
  const c = await page.evaluate(() => window.clientOf(1));
  expect(await page.evaluate(({ x, y }) => window.scene.hitsScreen(x, y), c)).toBe(true);
  expect(await page.evaluate(() => window.scene.hitsScreen(2, 2))).toBe(false);
  // Ring shot: a side cabinet's screen is not the front screen.
  await page.evaluate(() => window.scene.show({ step: 1, index: 1, shot: 'ring' }));
  await page.evaluate(() => window.frame());
  const side = await page.evaluate(() => window.clientOf(2));
  expect(await page.evaluate(({ x, y }) => window.scene.pickAt(x, y), side)).toBe(2);
  expect(await page.evaluate(({ x, y }) => window.scene.hitsScreen(x, y), side)).toBe(false);
  const front = await page.evaluate(() => window.clientOf(1));
  expect(await page.evaluate(({ x, y }) => window.scene.hitsScreen(x, y), front)).toBe(true);
});

// The front cabinet stays the subject at >= 0.40 of the height (relaxed from
// 0.45 when the lamp came back into the landscape frame; it measures ~0.42).
test('landscape ring shot keeps the front cabinet large', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, '?reduced=1');
  await page.evaluate(() => { window.scene.resize(); window.scene.show({ step: 0, index: 0, shot: 'ring' }); });
  await page.evaluate(() => window.frame());
  expect(await page.evaluate(() => window.cabinetHeightFrac(0))).toBeGreaterThanOrEqual(0.40);
  expect(offCentre(await page.evaluate(() => window.project(0)))).toBeLessThanOrEqual(0.05);
});

// Spec: the carousel shot has the whole ring and lamp in frame, one visible
// fixture overhead. Landscape keeps at least the shade's rim in the canvas.
for (const [w, h] of [[1280, 720], [960, 520], [1440, 560]]) {
  test(`landscape ring shot shows the lamp fixture at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '?reduced=1');
    await page.evaluate(() => { window.scene.resize(); window.scene.show({ step: 0, index: 0, shot: 'ring' }); });
    await page.evaluate(() => window.frame());
    const rim = await page.evaluate(() => window.lampRim());
    expect(rim.behind).toBe(false);
    expect(rim.minY).toBeGreaterThanOrEqual(0);
    expect(rim.maxY).toBeLessThanOrEqual(rim.h);
    expect(rim.minX).toBeGreaterThanOrEqual(0);
    expect(rim.maxX).toBeLessThanOrEqual(rim.w);
    expect(await page.evaluate(() => window.cabinetHeightFrac(0))).toBeGreaterThanOrEqual(0.40);
  });
}
