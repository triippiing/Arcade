// Pure carousel state and ring geometry. No DOM, no three.js.
export const CABINET_WIDTH = 0.66;
const MIN_RADIUS = 2.2;
const GAP_FACTOR = 1.6;

const mod = (n, m) => ((n % m) + m) % m;

export function initialState(count) {
  return { count, step: 0, index: 0, shot: 'ring' };
}

export function turn(state, delta) {
  if (state.count <= 1) return state;
  const step = state.step + delta;
  return { ...state, step, index: mod(step, state.count) };
}

export function shortestDelta(from, to, count) {
  let d = mod(to - from, count);
  if (d > count / 2) d -= count;
  return d;
}

export function goTo(state, index) {
  return turn(state, shortestDelta(state.index, index, state.count));
}

export const stepUp = (state) => ({ ...state, shot: 'close' });
export const back = (state) => ({ ...state, shot: 'ring' });

export function ringAngle(step, count) {
  return (-step * 2 * Math.PI) / count;
}

export function ringRadius(count) {
  if (count < 2) return MIN_RADIUS;
  const chord = (GAP_FACTOR * CABINET_WIDTH) / (2 * Math.sin(Math.PI / count));
  return Math.max(MIN_RADIUS, chord);
}

// Attract mode: each CRT shows the game's picture for `cover` seconds, then
// each of its HOW TO PLAY pages (one or two) for `howto` seconds, cabinet i
// running `phase` seconds ahead of cabinet i - 1. Every switch is a CRT roll
// `roll` seconds long centred on it (roll 0 to 1 across it; the picture
// changes at 0.5). Reduced motion cuts. Returns the page ('cover' | 'howto'),
// which how-to page (sub, from 0) and the roll.
export const ATTRACT = { cover: 6, howto: 5, period: 11, phase: 2.3, roll: 0.28 };

const attractPeriod = (pages) => ATTRACT.cover + ATTRACT.howto * Math.max(1, pages);

export function attractAt(i, t, { reducedMotion = false, forced = null, pages = 1 } = {}) {
  if (forced) return { page: forced, sub: 0, roll: 0 };
  const { cover, howto, phase, roll } = ATTRACT;
  const period = attractPeriod(pages);
  const p = mod(t + i * phase, period);
  const page = p < cover ? 'cover' : 'howto';
  const sub = page === 'howto' ? Math.min(Math.max(1, pages) - 1, Math.floor((p - cover) / howto)) : 0;
  if (reducedMotion) return { page, sub, roll: 0 };
  // Signed time from the nearest switch.
  const marks = [0, period];
  for (let k = 0; k < Math.max(1, pages); k++) marks.push(cover + k * howto);
  const d = marks.map((m) => p - m).reduce((x, y) => (Math.abs(y) < Math.abs(x) ? y : x));
  return { page, sub, roll: Math.abs(d) < roll / 2 ? d / roll + 0.5 : 0 };
}

// Seconds from t to the next switch on any cabinet; pages[i] is cabinet i's
// count of how-to pages (default one each).
export function nextAttractSwitch(t, count, pages = []) {
  const { cover, howto, phase } = ATTRACT;
  let next = Infinity;
  for (let i = 0; i < count; i++) {
    const n = Math.max(1, pages[i] || 1), period = attractPeriod(n);
    const p = mod(t + i * phase, period);
    for (let k = 0; k <= n; k++) {
      const m = k === 0 ? cover : cover + k * howto;   // cover + n * howto is the period
      if (m > p) { next = Math.min(next, m - p); break; }
    }
  }
  return next;
}
