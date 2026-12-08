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

// How bright a CRT burns at ring distance d (in cabinets) from the front:
// full at the front, 0.6 one off, 0.35 from two off on.
const mix = (a, b, t) => a + (b - a) * t;
export const screenPower = (d) => (d <= 1 ? mix(1, 0.6, d) : d <= 2 ? mix(0.6, 0.35, d - 1) : 0.35);

// A live CRT light's share of its full intensity at ring distance d: the same
// curve, dark from d = 1.5 on, where a turn hands the light to the cabinet on
// the other side, so the hand-over does not pop.
const HANDOVER = screenPower(1.5);
export const crtLightFade = (d) => Math.max(0, (screenPower(d) - HANDOVER) / (1 - HANDOVER));

// Attract mode: each CRT shows the game's picture for `cover` seconds, then
// each of its HOW TO PLAY pages (one or two) for `howto` seconds, cabinet i
// running `phase` seconds ahead of cabinet i - 1. Stepped up, the front
// cabinet holds each how-to page for `closeHowto` seconds instead, long
// enough to read. Every switch is a CRT roll `roll` seconds long centred on
// it (roll 0 to 1 across it; the picture changes at 0.5). Reduced motion cuts.
export const ATTRACT = { cover: 6, howto: 5, closeHowto: 9, phase: 2.3, roll: 0.28 };

// A cabinet's attract clock: { howto, offset } (seconds a how-to page shows,
// and seconds added to the page's time). The default is the ring's.
const RING_CLOCK = { howto: ATTRACT.howto, offset: 0 };
const attractPeriod = (pages, howto) => ATTRACT.cover + howto * Math.max(1, pages);
const cyclePos = (i, t, pages, { howto, offset }) => mod(t + offset + i * ATTRACT.phase, attractPeriod(pages, howto));

// Returns the page ('cover' | 'howto'), which how-to page (sub, from 0) and the roll.
export function attractAt(i, t, { reducedMotion = false, forced = null, pages = 1, clock = RING_CLOCK } = {}) {
  if (forced) return { page: forced, sub: 0, roll: 0 };
  const { cover, roll } = ATTRACT, { howto } = clock;
  const n = Math.max(1, pages), period = attractPeriod(n, howto);
  const p = cyclePos(i, t, n, clock);
  const page = p < cover ? 'cover' : 'howto';
  const sub = page === 'howto' ? Math.min(n - 1, Math.floor((p - cover) / howto)) : 0;
  if (reducedMotion) return { page, sub, roll: 0 };
  // Signed time from the nearest switch.
  const marks = [0, period];
  for (let k = 0; k < n; k++) marks.push(cover + k * howto);
  const d = marks.map((m) => p - m).reduce((x, y) => (Math.abs(y) < Math.abs(x) ? y : x));
  return { page, sub, roll: Math.abs(d) < roll / 2 ? d / roll + 0.5 : 0 };
}

// Cabinet i's clock retimed to show how-to pages for `howto` seconds, from
// time t on, without a jump: it stays on the same page, the same share of
// the way through it.
export function retimeAttract(i, t, pages, clock, howto) {
  const { cover } = ATTRACT, n = Math.max(1, pages);
  const p = cyclePos(i, t, n, clock);
  let q = p;
  if (p >= cover) {
    const k = Math.min(n - 1, Math.floor((p - cover) / clock.howto));
    q = cover + howto * (k + (p - cover - k * clock.howto) / clock.howto);
  }
  return { howto, offset: mod(q - t - i * ATTRACT.phase, attractPeriod(n, howto)) };
}

// Seconds from t to the next switch on any cabinet; pages[i] is cabinet i's
// count of how-to pages (default one each), clocks[i] its clock (default the
// ring's).
export function nextAttractSwitch(t, count, pages = [], clocks = []) {
  const { cover } = ATTRACT;
  let next = Infinity;
  for (let i = 0; i < count; i++) {
    const n = Math.max(1, pages[i] || 1), clock = clocks[i] || RING_CLOCK;
    const p = cyclePos(i, t, n, clock);
    for (let k = 0; k <= n; k++) {
      const m = cover + k * clock.howto;   // cover + n * howto is the period
      if (m > p) { next = Math.min(next, m - p); break; }
    }
  }
  return next;
}
