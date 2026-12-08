// Task 4: the cabinet model, its canvas textures and the CRT screen material,
// checked on a standalone test page (tools/e2e/cabinet.html).
import { test, expect } from '@playwright/test';

const PAGE = 'tools/e2e/cabinet.html';
const COVER = '../../games/fcm5-brick-build/cover.png';

async function open(page) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(PAGE);
  await page.waitForFunction(() => window.ready === true);
  return errors;
}

test('cabinet has a screen and a marquee', async ({ page }) => {
  await open(page);
  const s = await page.evaluate((c) => window.build({ coverUrl: c }), COVER);
  expect(s.screenIsMesh).toBe(true);
  expect(s.marqueeIsMesh).toBe(true);
  expect(s.uMapIsCover).toBe(true);
});

test('cabinet matches CABINET dimensions', async ({ page }) => {
  await open(page);
  const s = await page.evaluate(() => window.build({}));
  const dims = await page.evaluate(() => window.CABINET);
  expect(dims).toEqual({ height: 1.8, width: 0.66, depth: 0.8 });
  expect(Math.abs(s.size.y - 1.8)).toBeLessThanOrEqual(0.05);
  expect(Math.abs(s.size.x - 0.66)).toBeLessThanOrEqual(0.05);
  expect(Math.abs(s.minY)).toBeLessThanOrEqual(0.01);
});

test('cabinet without cover uses monogram texture', async ({ page }) => {
  await open(page);
  const s = await page.evaluate(() => window.build({ coverUrl: null, monogram: 'SG', color: '#0f9e8e' }));
  expect(s.uMapIsCanvasTexture).toBe(true);
  expect(s.uMapKind).toBe('monogram');
  expect(s.uMapSize).toEqual([512, 384]);
});

test('long marquee fits', async ({ page }) => {
  await open(page);
  const fit = await page.evaluate(() =>
    window.fitMarquee('IBM ServiceExpress SGC Game: Halloween Edition', '#f26b1d'));
  expect([fit.width, fit.height]).toEqual([1024, 256]);
  // Fits by font size alone: two lines, no horizontal squeeze.
  expect(fit.lines.length).toBe(2);
  expect(fit.fitSize).toBeGreaterThanOrEqual(40);
  expect(fit.squeezed).toBe(false);
  expect(fit.naturalWidth).toBeLessThanOrEqual(960);
  expect(fit.maxLineWidth).toBeLessThanOrEqual(960);
  // 3-digit hex is tolerated too.
  const short = await page.evaluate(() => window.fitMarquee('SGC Game', '#abc'));
  expect(short.lines).toEqual(['SGC GAME']);
});

test('setPower changes uPower', async ({ page }) => {
  await open(page);
  const s = await page.evaluate(() => window.build({}));
  expect(s.uPower).toBe(1);
  expect(await page.evaluate(() => window.setPower(0.3))).toBeCloseTo(0.3);
  expect(await page.evaluate(() => window.setPower(5))).toBe(1);
});

test('renders without WebGL errors', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.build({
    coverUrl: '../../games/mini-golf/cover.png', color: '#1f9d55', marquee: 'Mini Golf', reducedMotion: false,
  }));
  expect(await page.evaluate(() => window.renderView('three-quarter'))).toBe(0);
  await page.screenshot({ path: 'test-results/cabinet.png' });
  expect(await page.evaluate(() => window.renderView('screen'))).toBe(0);
  await page.screenshot({ path: 'test-results/cabinet-screen.png' });
  expect(errors).toEqual([]);
});

const HOW_TO = {
  isNew: true,
  blurb: "Build IBM's FlashCore Module 5 brick by brick: 12 doors, one each weekday from 9 to 24 December, each with new pieces and a fact about the real drive.",
  controls: 'Drag pieces from the tray onto their outlines. Drag to turn the model, scroll or pinch to zoom.',
};

// Task 2 picks and animates these: each its own object with an action.
test('cabinet has all five controls with the right actions', async ({ page }) => {
  await open(page);
  const s = await page.evaluate((h) => window.build({ howTo: h }), HOW_TO);
  expect(s.controls).toEqual({
    start: { isObject3D: true, action: 'play', inCabinet: true },
    back: { isObject3D: true, action: 'back', inCabinet: true },
    stick: { isObject3D: true, action: 'stick', inCabinet: true },
    coin: { isObject3D: true, action: 'play', inCabinet: true },
    screen: { isObject3D: true, action: 'play', inCabinet: true },
  });
  expect(s.distinctControls).toBe(5);
});

test('how-to-play card for a game with blurb, controls and New badge', async ({ page }) => {
  await open(page);
  const card = await page.evaluate((h) => window.howToCard(h), HOW_TO);
  expect(card.isCanvas).toBe(true);
  expect(card.w).toBeLessThanOrEqual(1024);
  expect(card.h).toBeLessThanOrEqual(1024);
  expect(card.capHeightPx).toBeGreaterThan(0);
  expect(card.badge).toBe(true);
  expect(card.blurbLines.length).toBeGreaterThan(0);
  expect(card.controlsLines.length).toBeGreaterThan(0);
  // Every word of the blurb and the controls line is printed.
  expect(card.blurbLines.join(' ')).toBe(HOW_TO.blurb);
  expect(card.controlsLines.join(' ')).toBe(HOW_TO.controls);
  const s = await page.evaluate((h) => window.build({ howTo: h }), HOW_TO);
  expect(s.card).toEqual({ isMesh: true, isCanvas: true, size: [card.w, card.h] });
  // No badge for a game that is not new.
  const old = await page.evaluate((h) => window.howToCard({ ...h, isNew: false }), HOW_TO);
  expect(old.badge).toBe(false);
});
