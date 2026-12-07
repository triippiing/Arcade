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
