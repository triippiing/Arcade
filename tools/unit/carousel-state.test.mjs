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
