import test from 'node:test';
import assert from 'node:assert/strict';

const { seeded } = await import(new URL('../../assets/js/rng.js', import.meta.url));
const L = await import(new URL('../../assets/js/room-layout.js', import.meta.url));

const count = (arr, k) => arr.filter((p) => p.kind === k).length;

test('seeded is repeatable per seed and differs between seeds', () => {
  const take = (s) => { const r = seeded(s); return [0, 1, 2, 3, 4].map(() => r()); };
  assert.deepEqual(take(7), take(7));
  assert.notDeepEqual(take(7), take(8));
  for (const v of take(7)) assert.ok(v >= 0 && v < 1);
});

test('wallRadius and wall', () => {
  assert.equal(L.wallRadius(2.2), 10.7);
  assert.equal(L.roomLayout(3.38).wall, 3.38 + 8.5);
});

test('quiet zone straddles straight behind the front', () => {
  assert.ok(L.inQuietZone(Math.PI));
  assert.ok(L.inQuietZone(Math.PI + 0.19));
  assert.ok(!L.inQuietZone(Math.PI + 0.25));
});

test('props and posters stay out of the quiet zone', () => {
  const r = L.roomLayout(2.2);
  for (const p of [...r.props, ...r.posters]) assert.ok(!L.inQuietZone(p.angle), `${p.kind} at ${p.angle}`);
});

test('roomLayout contents and distances', () => {
  const ringR = 2.2;
  const r = L.roomLayout(ringR);
  assert.equal(count(r.props, 'pinball'), 4);
  assert.equal(count(r.props, 'rollLane'), 3);
  assert.equal(count(r.props, 'hoops'), 2);
  for (const k of ['drinks', 'snacks', 'snackBar']) assert.equal(count(r.props, k), 1);
  assert.equal(r.posters.length, 6);
  assert.deepEqual(r.signs.map((s) => s.text), ['ARCADE', 'HIGH SCORE', 'INSERT COIN']);
  for (const p of r.props) assert.ok(p.dist < r.wall && p.dist > ringR + 2, `${p.kind} dist ${p.dist}`);
});

test('fogDensity falls with reach and keeps the ring equally foggy', () => {
  assert.ok(L.fogDensity(6) > L.fogDensity(9));
  assert.ok(L.fogDensity(9) > L.fogDensity(14));
  const k = L.fogDensity(9) * 9;
  for (const r of [6, 14]) assert.ok(Math.abs(L.fogDensity(r) * r - k) < 1e-9);
});
