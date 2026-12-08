import test from 'node:test';
import assert from 'node:assert/strict';

const S = await import(new URL('../../assets/js/carousel-state.js', import.meta.url));

test('turn wraps both ways', () => {
  const s = S.initialState(5);
  const a = S.turn(s, -1);
  assert.equal(a.index, 4);
  assert.equal(a.step, -1);
  assert.equal(S.turn(s, 6).index, 1);
});

test('single game turn is a no-op', () => {
  const a = S.turn(S.initialState(1), 3);
  assert.equal(a.index, 0);
  assert.equal(a.step, 0);
});

test('shortestDelta picks the short way', () => {
  assert.equal(S.shortestDelta(0, 4, 5), -1);
  assert.equal(S.shortestDelta(4, 0, 5), 1);
  assert.equal(S.shortestDelta(0, 2, 4), 2);
});

test('goTo lands on the index', () => {
  const s = S.turn(S.initialState(5), 1);
  const g = S.goTo(s, 3);
  assert.equal(g.index, 3);
  assert.equal(g.step - s.step, 2);
});

test('turn keeps the shot', () => {
  const s = S.turn(S.stepUp(S.initialState(5)), 1);
  assert.equal(s.shot, 'close');
  assert.equal(S.back(s).shot, 'ring');
});

test('ring radius keeps 12 cabinets apart', () => {
  for (let n = 1; n <= 12; n++) {
    const r = S.ringRadius(n);
    if (n >= 2) assert.ok(2 * r * Math.sin(Math.PI / n) >= 1.6 * 0.66, `n=${n}`);
  }
  assert.ok(S.ringRadius(1) > 0);
});

test('attract mode: cover then how-to, offset per cabinet', () => {
  const { cover, howto, phase } = S.ATTRACT;
  const period = cover + howto;
  assert.equal(S.attractAt(0, 1).page, 'cover');
  assert.equal(S.attractAt(0, cover + 1).page, 'howto');
  assert.equal(S.attractAt(0, period + 1).page, 'cover');
  // Neighbours are out of step: the ring is not in sync.
  const pages = [0, 1, 2, 3, 4].map((i) => S.attractAt(i, cover - 0.5).page);
  assert.ok(pages.includes('cover') && pages.includes('howto'));
  assert.equal(S.attractAt(1, 1 - phase).page, S.attractAt(0, 1).page);
});

test('attract mode: a short roll centred on each switch, none under reduced motion', () => {
  const { cover, howto, roll } = S.ATTRACT;
  const period = cover + howto;
  assert.ok(roll <= 0.3);
  assert.equal(S.attractAt(0, 2).roll, 0);
  // Half way through the roll at the switch itself, rising before and after.
  assert.ok(Math.abs(S.attractAt(0, cover).roll - 0.5) < 1e-9);
  const before = S.attractAt(0, cover - roll / 4), after = S.attractAt(0, cover + roll / 4);
  assert.equal(before.page, 'cover');
  assert.equal(after.page, 'howto');
  assert.ok(before.roll > 0 && before.roll < 0.5 && after.roll > 0.5 && after.roll < 1);
  assert.ok(S.attractAt(0, period - roll / 4).roll > 0);
  assert.equal(S.attractAt(0, cover, { reducedMotion: true }).roll, 0);
  // Forced page: no cycling, no roll.
  assert.deepEqual(S.attractAt(3, cover, { forced: 'howto' }), { page: 'howto', sub: 0, roll: 0 });
});

test('attract mode: seconds to the next switch for any cabinet', () => {
  const t = 3.2, n = S.nextAttractSwitch(t, 5);
  assert.ok(n > 0);
  // Just past it some cabinet has changed page; just before it none has.
  const at = (tt) => [0, 1, 2, 3, 4].map((i) => S.attractAt(i, tt).page).join();
  assert.equal(at(t + n - 0.01), at(t));
  assert.notEqual(at(t + n + 0.01), at(t));
});

test('attract mode: two how-to pages in turn, with a roll between them', () => {
  const { cover, howto, roll } = S.ATTRACT;
  const at = (t) => S.attractAt(0, t, { pages: 2 });
  assert.deepEqual([at(1).page, at(cover + 1).sub, at(cover + howto + 1).sub], ['cover', 0, 1]);
  assert.equal(at(cover + 2 * howto + 1).page, 'cover');
  assert.ok(Math.abs(at(cover + howto).roll - 0.5) < 1e-9);
  assert.equal(at(cover + howto - roll).roll, 0);
  // The next switch accounts for the second page.
  const n = S.nextAttractSwitch(cover + 1, 1, [2]);
  assert.ok(Math.abs(n - (howto - 1)) < 1e-9);
  assert.ok(Math.abs(S.nextAttractSwitch(cover + howto + 1, 1, [2]) - (howto - 1)) < 1e-9);
  assert.ok(Math.abs(S.nextAttractSwitch(cover + howto + 1, 1, [1]) - (cover - 1)) < 1e-9);
});

// Stepped up, the front CRT holds each HOW TO PLAY page about 9 s (the cover
// still about 6 s); retiming to and from it keeps the page on screen.
test('attract mode: close-shot timing holds how-to pages longer, without a jump', () => {
  const { cover, howto, closeHowto } = S.ATTRACT;
  assert.ok(closeHowto >= 8 && closeHowto <= 10);
  assert.ok(cover >= 5 && cover <= 7);
  const ring = { howto, offset: 0 };
  const close = S.retimeAttract(0, 0, 2, ring, closeHowto);
  const at = (t, clock) => S.attractAt(0, t, { pages: 2, clock, reducedMotion: true });
  // From the start of the cycle: cover 6 s, then each page 9 s.
  assert.equal(at(cover - 0.1, close).page, 'cover');
  assert.deepEqual([at(cover + 0.1, close).sub, at(cover + closeHowto - 0.1, close).sub], [0, 0]);
  assert.equal(at(cover + closeHowto + 0.1, close).sub, 1);
  assert.equal(at(cover + 2 * closeHowto - 0.1, close).page, 'howto');
  assert.equal(at(cover + 2 * closeHowto + 0.1, close).page, 'cover');
  // The next switch follows the close clock.
  assert.ok(Math.abs(S.nextAttractSwitch(cover + 1, 1, [2], [close]) - (closeHowto - 1)) < 1e-9);
  // Retime part-way through a page: same page, same share of the way through.
  for (const t of [2, cover + 1, cover + howto + 2.5, 40.3]) {
    const r = at(t, ring), c = S.retimeAttract(0, t, 2, ring, closeHowto);
    assert.deepEqual(at(t, c), r, `t=${t}`);
    const back = S.retimeAttract(0, t, 2, c, howto);
    assert.deepEqual(at(t, back), r, `back t=${t}`);
  }
  // Half way through a 5 s page becomes half way through a 9 s one.
  const c = S.retimeAttract(0, cover + 2.5, 1, ring, closeHowto);
  assert.ok(Math.abs(S.nextAttractSwitch(cover + 2.5, 1, [1], [c]) - closeHowto / 2) < 1e-9);
});

test('screenPower: full at the front, 0.6 a cabinet off, 0.35 from two on', () => {
  assert.equal(S.screenPower(0), 1);
  assert.equal(S.screenPower(1), 0.6);
  assert.equal(S.screenPower(2), 0.35);
  assert.equal(S.screenPower(3.4), 0.35);
  assert.ok(Math.abs(S.screenPower(0.5) - 0.8) < 1e-9);
});

test('crtLightFade follows screenPower and is dark at the hand-over', () => {
  assert.equal(S.crtLightFade(0), 1);
  assert.equal(S.crtLightFade(1.5), 0);
  assert.equal(S.crtLightFade(2), 0);
  assert.ok(S.crtLightFade(1) > 0 && S.crtLightFade(1) < S.crtLightFade(0.5));
});
