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
  const { cover, howto, period, phase } = S.ATTRACT;
  assert.equal(period, cover + howto);
  assert.equal(S.attractAt(0, 1).page, 'cover');
  assert.equal(S.attractAt(0, cover + 1).page, 'howto');
  assert.equal(S.attractAt(0, period + 1).page, 'cover');
  // Neighbours are out of step: the ring is not in sync.
  const pages = [0, 1, 2, 3, 4].map((i) => S.attractAt(i, cover - 0.5).page);
  assert.ok(pages.includes('cover') && pages.includes('howto'));
  assert.equal(S.attractAt(1, 1 - phase).page, S.attractAt(0, 1).page);
});

test('attract mode: a short roll centred on each switch, none under reduced motion', () => {
  const { cover, period, roll } = S.ATTRACT;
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
