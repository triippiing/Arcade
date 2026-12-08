// Pure room data: where the arcade props, posters and signs sit, and how thick
// the fog is. No DOM, no three.js. Angles are absolute; PI is straight behind
// the front cabinet.
export const WALL_OFFSET = 8.5;
// The strip behind the front cabinet that stays clear so the hero shot is clean.
export const QUIET = { half: 0.2, low: 0.3, high: 1.8 };

const P = Math.PI;
const TAU = Math.PI * 2;

export const wallRadius = (ringR) => ringR + WALL_OFFSET;

export function inQuietZone(angle) {
  let d = (angle - P) % TAU;
  if (d > P) d -= TAU;
  if (d < -P) d += TAU;
  return Math.abs(d) < QUIET.half;
}

// [kind, offset from PI, inset from the wall, args]
const PROPS = [
  ['snackBar', -0.62, 0.4, {}],
  ['drinks', -0.9, 0.5, {}],
  ['snacks', -1.0, 0.5, {}],
  ['pinball', -1.22, 0.85, { title: 'LASER LAGOON', hue: 200 }],
  ['pinball', -1.33, 0.85, { title: 'COMET KING', hue: 300 }],
  ['upright', -0.48, 0.5, { hue: 0.62 }],
  ['upright', -0.4, 0.5, { hue: 0.12 }],
  ['hoops', -0.27, 1.25, {}],
  ['hoops', 0.27, 1.25, {}],
  ['upright', 0.4, 0.5, { hue: 0.33 }],
  ['upright', 0.48, 0.5, { hue: 0.85 }],
  ['rollLane', 0.53, 1.55, { hue: 330 }],
  ['rollLane', 0.615, 1.55, { hue: 190 }],
  ['rollLane', 0.7, 1.55, { hue: 50 }],
  ['pinball', 0.93, 0.85, { title: 'NEON NIGHTS', hue: 20 }],
  ['pinball', 1.04, 0.85, { title: 'CIRCUIT STORM', hue: 140 }],
  ['upright', 1.3, 0.5, { hue: 0.47 }],
  ['upright', 1.4, 0.5, { hue: 0.02 }],
];

// [kind, offset from PI, height]. The two nearest the front sit out past the
// hoop scoreboards (hoops at +-0.27, boards up to ~3 m) and a little higher,
// so no board covers them in either shot.
const POSTER_Y = 3.25;
const POSTERS = [
  ['sunset', -0.4, 3.4], ['space', 0.4, 3.4], ['racer', -0.88],
  ['memphis', 0.86], ['space', -1.24], ['sunset', 1.2],
];

const SIGNS = [
  ['ARCADE', '#ff3fa4', 0, 5.2, 1.4],
  ['HIGH SCORE', '#2ee6ff', -0.62, 4.2, 1.1],
  ['INSERT COIN', '#ffe23a', 0.62, 4.2, 1.1],
];

export function roomLayout(ringR) {
  const wall = wallRadius(ringR);
  return {
    wall,
    props: PROPS.map(([kind, off, inset, args]) => ({ kind, angle: P + off, dist: wall - inset, args })),
    posters: POSTERS.map(([kind, off, y = POSTER_Y]) => ({ kind, angle: P + off, dist: wall - 0.1, y })),
    signs: SIGNS.map(([text, colour, off, w, h]) => ({ text, colour, angle: P + off, y: 3.3, w, h })),
  };
}

// Fog thins as the camera reaches further than the desktop ring shot (9.3),
// so a pull-back looks equally hazy; nearer, it holds at the spike's 0.045, so
// stepping up does not thicken it.
const FOG_K = 0.045 * 9.3;
export const fogDensity = (reach) => Math.min(FOG_K / 9.3, FOG_K / reach);
