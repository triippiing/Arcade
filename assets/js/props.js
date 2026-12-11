// The arcade's other attractions and its wall art, round the walls: pinball
// tables, roll-ball lanes, basketball hoops, two vending machines, a snack bar,
// upright cabinets and posters. Nobody playing, everything on. Every model
// fronts +z (turn it with lookAt toward the room's centre) and stands on y = 0.
// No live lights: each lit face paints its colour on the floor in front
// (glow.js), and a tall one says what to paint on the wall behind it
// (userData.spill, placed by room.js). Every random call goes through the
// rand passed in. Art the same on every repeat (the net, the ring target, the
// hoop boards, the uprights' screen atlas) is drawn once, kept in a module
// cache and marked userData.shared, so a teardown keeps it for the rebuild.
// All names and art are invented.
import * as THREE from 'three';
import { floorGlow } from './glow.js';

// How brightly screens, backglass, menus and posters light themselves, as a
// share of the look spike's. room.js scales it further by the room's level
// (ROOM_LEVEL, setLevel).
export const SELF_GLOW = 0.8;

const ANISOTROPY = 4;
const NEON = ['#ff3fa4', '#2ee6ff', '#ffe23a'];
const ATLAS_CELLS = 8;  // upright screens: one cell per eighth of the hue circle

const cache = {};

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISOTROPY;
  return t;
}

// Drawn once for every repeat and kept across teardowns.
function shared(key, w, h, draw) {
  if (cache[key]) return cache[key];
  const t = tex(w, h, draw);
  t.userData.shared = true;
  return (cache[key] = t);
}

// A face that lights itself, at SELF_GLOW of the spike's level (tint: the
// spike's own grey, if it had one).
const lit = (map, tint = '#ffffff', opts = {}) => new THREE.MeshBasicMaterial({
  map, color: new THREE.Color(tint).multiplyScalar(SELF_GLOW), toneMapped: false, ...opts,
});
const paint = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...opts });
const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l);

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function plane(w, h, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  return m;
}
// Repeats of one part (legs, posts, poles) as one draw: positions [[x, y, z]].
function repeats(geo, mat, at) {
  const m = new THREE.InstancedMesh(geo, mat, at.length);
  const t = new THREE.Matrix4();
  at.forEach(([x, y, z], k) => m.setMatrixAt(k, t.makeTranslation(x, y, z)));
  m.computeBoundingSphere();
  return m;
}
// The colour this prop paints on the floor in front, at (x, z), w by d.
function glowAt(g, colour, w, d, strength, x, z) {
  const f = floorGlow(colour, w, d, strength);
  f.position.x = x;
  f.position.z = z;
  g.add(f);
}

// maxW: the widest the text may run (px); a longer one shrinks to fit.
function glowText(g, text, x, y, px, colour, font = 'Bungee', maxW = Infinity) {
  g.font = `${px}px ${font}`;
  const fit = maxW / g.measureText(text).width;
  if (fit < 1) { px = Math.floor(px * fit); g.font = `${px}px ${font}`; }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = colour;
  g.shadowBlur = px * 0.5;
  g.fillStyle = colour;
  g.fillText(text, x, y);
  g.shadowBlur = 0;
  g.fillStyle = '#fff';
  g.globalAlpha = 0.65;
  g.fillText(text, x, y);
  g.globalAlpha = 1;
}

// --- pinball ---------------------------------------------------------------

function playfield(hue) {
  return tex(256, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, `hsl(${hue},70%,22%)`);
    grd.addColorStop(1, `hsl(${(hue + 60) % 360},70%,12%)`);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(30, h * 0.15); g.quadraticCurveTo(w / 2, -40, w - 30, h * 0.15); g.stroke();
    for (const [x, y, c] of [[80, 150, NEON[0]], [175, 150, NEON[1]], [128, 220, NEON[2]]]) {
      g.fillStyle = g.shadowColor = c;
      g.shadowBlur = 20;
      g.beginPath(); g.arc(x, y, 26, 0, 2 * Math.PI); g.fill();
      g.shadowBlur = 0;
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(x, y, 9, 0, 2 * Math.PI); g.fill();
    }
    for (let k = 0; k < 9; k++) {
      g.fillStyle = NEON[k % 3];
      g.beginPath(); g.arc(40 + k * 22, 320 + Math.sin(k) * 20, 6, 0, 2 * Math.PI); g.fill();
    }
    // Flippers.
    g.fillStyle = '#ddd';
    g.save(); g.translate(78, h - 70); g.rotate(0.45); g.fillRect(0, -6, 62, 12); g.restore();
    g.save(); g.translate(w - 78, h - 70); g.rotate(Math.PI - 0.45); g.fillRect(0, -6, 62, 12); g.restore();
  });
}
function backglass(title, hue) {
  return tex(384, 320, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h * 0.6, 10, w / 2, h * 0.6, w * 0.7);
    grd.addColorStop(0, `hsl(${(hue + 30) % 360},90%,55%)`);
    grd.addColorStop(1, `hsl(${hue},80%,10%)`);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.lineWidth = 3;
    for (let k = 0; k < 14; k++) {
      g.strokeStyle = `hsla(${(hue + k * 25) % 360},90%,65%,0.6)`;
      g.beginPath(); g.arc(w / 2, h * 1.1, 60 + k * 18, Math.PI, 2 * Math.PI); g.stroke();
    }
    // Long titles shrink to fit the glass.
    g.font = '54px Bungee';
    const px = Math.min(54, Math.floor(54 * (w * 0.9) / g.measureText(title).width));
    glowText(g, title, w / 2, h * 0.3, px, '#ffe23a');
    g.fillStyle = '#000';
    g.fillRect(w * 0.2, h * 0.78, w * 0.6, 40);
    g.font = '28px monospace';
    g.fillStyle = '#ff7a2e';
    g.textAlign = 'center';
    g.fillText('0 1 2 4 5 0 0', w / 2, h * 0.78 + 21);
  });
}
function pinball({ title, hue }) {
  const g = new THREE.Group();
  const colour = hsl(hue / 360, 0.8, 0.55);
  const body = paint(hsl(hue / 360, 0.5, 0.16), { roughness: 0.35, metalness: 0.2 });
  const chrome = paint('#9a9aa2', { metalness: 0.9, roughness: 0.25 });
  const table = new THREE.Group();
  const field = plane(0.64, 1.22, lit(playfield(hue)), 0, 0.165, 0);
  field.rotation.x = -Math.PI / 2;
  const glass = plane(0.66, 1.24, new THREE.MeshStandardMaterial({
    color: '#fff', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1,
  }), 0, 0.17, 0);
  glass.rotation.x = -Math.PI / 2;
  table.add(box(0.72, 0.32, 1.3, body), field, glass, box(0.74, 0.02, 1.32, chrome, 0, 0.16, 0));
  table.position.set(0, 0.92, 0);
  table.rotation.x = 0.07;
  g.add(table);
  g.add(repeats(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), chrome,
    [[-0.32, 0.4, 0.58], [0.32, 0.4, 0.58], [-0.32, 0.4, -0.58], [0.32, 0.4, -0.58]]));
  g.add(box(0.74, 0.78, 0.2, body, 0, 1.6, -0.62));
  g.add(plane(0.66, 0.56, lit(backglass(title, hue)), 0, 1.62, -0.515));
  glowAt(g, colour, 1.3, 1.9, 0.22, 0, 0.35);
  g.userData.spill = { colour, w: 1.4, y0: 0.9, y1: 2.5, strength: 0.16 };
  return g;
}

// --- roll-ball lanes --------------------------------------------------------

const ringTarget = () => shared('rings', 256, 256, (c, w, h) => {
  c.fillStyle = '#1a0f12';
  c.fillRect(0, 0, w, h);
  c.lineWidth = 9;
  for (const [x, y, r, col] of [[128, 150, 90, '#ff3fa4'], [128, 150, 60, '#ffe23a'], [128, 150, 32, '#2ee6ff'], [128, 50, 24, '#3dff8a']]) {
    c.strokeStyle = c.shadowColor = col;
    c.shadowBlur = 16;
    c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.stroke();
  }
  c.shadowBlur = 0;
  c.font = '22px Bungee';
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.fillText('10', 128, 236);
  c.fillText('50', 128, 160);
  c.fillText('100', 128, 58);
});
function rollLane({ hue }) {
  const g = new THREE.Group();
  const colour = hsl(hue / 360, 0.95, 0.6);
  const wood = paint('#6b4a2e', { roughness: 0.45 });
  const body = paint(hsl(hue / 360, 0.6, 0.18), { roughness: 0.4 });
  const lane = box(0.72, 0.08, 2.6, wood, 0, 0.8, 0.2);
  lane.rotation.x = -0.1;
  g.add(lane, box(0.8, 0.75, 2.6, body, 0, 0.375, 0.2));
  g.add(repeats(new THREE.BoxGeometry(0.06, 0.25, 2.6), body, [[-0.4, 0.95, 0.2], [0.4, 0.95, 0.2]]));
  g.add(box(0.8, 1.5, 0.7, body, 0, 1.25, -1.3));
  const target = plane(0.66, 0.66, lit(ringTarget()), 0, 1.15, -0.94);
  target.rotation.x = 0.5;
  g.add(target);
  const sign = tex(256, 80, (c, w, h) => {
    c.fillStyle = '#120812';
    c.fillRect(0, 0, w, h);
    glowText(c, 'ROLL BALL', w / 2, h / 2, 34, `hsl(${hue},95%,60%)`);
  });
  g.add(plane(0.76, 0.24, lit(sign), 0, 2.15, -0.94));
  glowAt(g, colour, 1.0, 1.4, 0.2, 0, 1.75);
  g.userData.spill = { colour, w: 1.0, y0: 0.9, y1: 2.8, strength: 0.14 };
  return g;
}

// --- basketball -------------------------------------------------------------

const netTexture = () => {
  const t = shared('net', 128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(220,220,230,0.55)';
    c.lineWidth = 2;
    for (let k = 0; k <= w; k += 12) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k - 30, h); c.stroke();
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 30, h); c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
};
const hoopBoard = () => shared('hoop-board', 256, 180, (c, w, h) => {
  c.fillStyle = '#f2f2f2';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#ff5a1f';
  c.lineWidth = 8;
  c.strokeRect(6, 6, w - 12, h - 12);
  c.strokeRect(w / 2 - 45, h - 90, 90, 70);
});
const hoopScore = () => shared('hoop-score', 320, 110, (c, w, h) => {
  c.fillStyle = '#0a0a14';
  c.fillRect(0, 0, w, h);
  glowText(c, 'HOOP SHOT', w / 2, 34, 30, '#ff8a2e');
  c.font = '40px monospace';
  c.fillStyle = c.shadowColor = '#ff3a2e';
  c.shadowBlur = 10;
  c.fillText('88   :   42', w / 2, 82);
});
function hoops() {
  const g = new THREE.Group();
  const body = paint('#1b2a6b', { roughness: 0.4 });
  const ramp = box(1.0, 0.1, 2.2, paint('#8a5a2e', { roughness: 0.5 }), 0, 0.85, 0.1);
  ramp.rotation.x = -0.12;
  g.add(ramp, box(1.04, 0.8, 2.2, body, 0, 0.4, 0.1));
  const net = new THREE.MeshBasicMaterial({ map: netTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const netGeo = new THREE.PlaneGeometry(2.2, 1.5);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(netGeo, net);
    side.position.set(s * 0.52, 1.65, 0.1);
    side.rotation.y = Math.PI / 2;
    g.add(side);
  }
  g.add(repeats(new THREE.BoxGeometry(0.05, 2.6, 0.05), paint('#b8b8c0', { metalness: 0.8, roughness: 0.3 }),
    [[-0.52, 1.3, -1.0], [0.52, 1.3, -1.0]]));
  const board = hoopBoard();
  g.add(plane(0.95, 0.66, new THREE.MeshStandardMaterial({
    map: board, emissive: '#ffffff', emissiveMap: board, emissiveIntensity: 0.5 * SELF_GLOW,
  }), 0, 2.25, -0.95));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 8, 32), paint('#ff5a1f', { emissive: '#ff5a1f', emissiveIntensity: 0.4 * SELF_GLOW }));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 2.0, -0.72);
  g.add(rim);
  g.add(plane(1.0, 0.34, lit(hoopScore()), 0, 2.78, -0.95));
  g.add(box(1.04, 0.4, 0.1, body, 0, 2.78, -1.0));
  // The ball rack, two staggered rows, nearly centred on the ramp.
  const at = [];
  for (let k = 0; k < 6; k++) at.push([-0.35 + (k % 3) * 0.3 + (k > 2 ? 0.15 : 0), 0.98 + (k > 2 ? 0.05 : 0), 0.8 - (k > 2 ? 0.22 : 0)]);
  g.add(repeats(new THREE.SphereGeometry(0.11, 16, 12), paint('#e2662a', { roughness: 0.7 }), at));
  glowAt(g, '#ff8a2e', 1.2, 1.2, 0.16, 0, 1.6);
  g.userData.spill = { colour: '#ff8a2e', w: 1.3, y0: 1.9, y1: 3.4, strength: 0.16 };
  return g;
}

// --- vending ----------------------------------------------------------------

function drinks() {
  const g = new THREE.Group();
  g.add(box(0.95, 1.95, 0.8, paint('#b3162b', { roughness: 0.35 }), 0, 0.975, 0));
  const front = tex(256, 512, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#ff3048');
    grd.addColorStop(1, '#7a0a1c');
    c.fillStyle = grd;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.42);
    c.rotate(-0.25);
    glowText(c, 'ICE COLD', 0, -40, 44, '#fff');
    glowText(c, 'FIZZ', 0, 30, 76, '#ffe9a8');
    c.restore();
    for (let k = 0; k < 6; k++) {
      c.fillStyle = ['#2ee6ff', '#ffe23a', '#fff', '#3dff8a', '#ff9a2e', '#c39bff'][k];
      c.fillRect(20 + k * 37, h - 110, 26, 60);
      c.fillRect(27 + k * 37, h - 125, 12, 18);
    }
  });
  g.add(plane(0.6, 1.55, lit(front, '#e8e8e8'), -0.1, 1.1, 0.401));
  g.add(box(0.2, 0.5, 0.02, paint('#222'), 0.33, 1.3, 0.41));
  g.add(box(0.55, 0.16, 0.04, paint('#111'), -0.1, 0.22, 0.41));
  // In place of the spike's red point light.
  glowAt(g, '#ff4a5a', 1.6, 1.4, 0.4, 0, 0.9);
  g.userData.spill = { colour: '#ff4a5a', w: 1.5, y0: 0.4, y1: 2.6, strength: 0.18 };
  return g;
}

function snacks() {
  const g = new THREE.Group();
  g.add(box(0.95, 1.9, 0.85, paint('#202028', { roughness: 0.4 }), 0, 0.95, 0));
  const pane = tex(256, 384, (c, w, h) => {
    c.fillStyle = '#d9e2ea';
    c.fillRect(0, 0, w, h);
    const cols = ['#ff3fa4', '#ffe23a', '#2ee6ff', '#ff7a2e', '#3dff8a', '#8b5cff', '#ff4040'];
    for (let r = 0; r < 5; r++) {
      c.fillStyle = '#9aa4ae';
      c.fillRect(0, (r + 1) * (h / 5) - 6, w, 6);
      for (let k = 0; k < 5; k++) {
        c.fillStyle = cols[(r * 3 + k) % cols.length];
        c.fillRect(10 + k * 49, r * (h / 5) + 14, 36, h / 5 - 26);
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.fillRect(14 + k * 49, r * (h / 5) + 20, 8, h / 5 - 40);
      }
    }
  });
  g.add(plane(0.62, 1.3, lit(pane, '#d0d0d0'), -0.1, 1.2, 0.426));
  g.add(box(0.18, 0.7, 0.02, paint('#333'), 0.34, 1.2, 0.43));
  const top = tex(256, 64, (c, w, h) => {
    c.fillStyle = '#111';
    c.fillRect(0, 0, w, h);
    glowText(c, 'SNACKS', w / 2, h / 2, 34, '#ffe23a');
  });
  g.add(plane(0.9, 0.22, lit(top), 0, 1.78, 0.426));
  glowAt(g, '#cfe0ff', 1.4, 1.2, 0.26, 0, 0.85);
  g.userData.spill = { colour: '#cfe0ff', w: 1.3, y0: 0.4, y1: 2.5, strength: 0.1 };
  return g;
}

// --- snack bar --------------------------------------------------------------

function snackBar() {
  const g = new THREE.Group();
  g.add(box(2.6, 1.05, 0.6, paint('#3a1f4a', { roughness: 0.5 }), 0, 0.525, 0));
  g.add(box(2.7, 0.06, 0.72, paint('#d8d0c4', { roughness: 0.25 }), 0, 1.08, 0.04));
  const stripe = tex(256, 16, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, NEON[0]);
    grd.addColorStop(0.5, NEON[2]);
    grd.addColorStop(1, NEON[1]);
    c.fillStyle = grd;
    c.fillRect(0, 0, w, h);
  });
  g.add(plane(2.6, 0.06, lit(stripe), 0, 0.85, 0.301));
  const menu = tex(512, 200, (c, w) => {
    c.fillStyle = '#0d0a10';
    c.fillRect(0, 0, w, 200);
    glowText(c, 'SNACK BAR', w / 2, 40, 44, '#ff3fa4');
    c.font = '22px Bungee';
    c.textAlign = 'left';
    [['HOT DOG', '1.50'], ['POPCORN', '0.75'], ['NACHOS', '1.25'], ['SLUSH', '0.90']].forEach(([a, b], k) => {
      const x = k < 2 ? 40 : 280, y = 100 + (k % 2) * 50;
      c.fillStyle = '#ffe9a8';
      c.fillText(a, x, y);
      c.fillStyle = '#2ee6ff';
      c.fillText(b, x + 140, y);
    });
  });
  g.add(plane(2.2, 0.86, lit(menu), 0, 2.02, -0.28));
  // Popcorn machine and two slush tanks, lit from inside.
  const tank = (color, emissive, k) => new THREE.MeshStandardMaterial({
    color, emissive, emissiveIntensity: k * SELF_GLOW, transparent: true, opacity: 0.85, roughness: 0.12,
  });
  g.add(box(0.42, 0.55, 0.36, tank('#fff3c4', '#ffcf5a', 0.6), -0.8, 1.39, 0));
  g.add(box(0.46, 0.08, 0.4, paint('#c4161c'), -0.8, 1.7, 0));
  for (const [x, col] of [[0.55, '#2e7dff'], [0.85, '#ff2e6a']]) g.add(box(0.24, 0.42, 0.26, tank(col, col, 0.5), x, 1.32, 0));
  const stools = [-0.8, 0, 0.8];
  g.add(repeats(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 20), paint('#c4161c', { roughness: 0.35 }), stools.map((x) => [x, 0.74, 0.65])));
  g.add(repeats(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), paint('#aaa', { metalness: 0.9, roughness: 0.3 }), stools.map((x) => [x, 0.36, 0.65])));
  // A warm pool on the floor in place of the spike's point light, and the
  // menu's pink on the wall.
  glowAt(g, '#ffcf8a', 3.4, 2.0, 0.4, 0, 0.8);
  g.userData.spill = { colour: '#ff6fbf', w: 3.0, y0: 1.2, y1: 2.9, strength: 0.14 };
  return g;
}

// --- upright cabinets --------------------------------------------------------

// Every upright's screen in one texture: a row of attract-mode pictures, one
// per eighth of the hue circle. Drawn with the first upright's rand.
const screenAtlas = (rand) => shared('upright-screens', 64 * ATLAS_CELLS, 64, (c, w, n) => {
  for (let k = 0; k < ATLAS_CELLS; k++) {
    const x0 = k * n, hue = (k / ATLAS_CELLS) * 360;
    const grd = c.createLinearGradient(x0, 0, x0 + n, n);
    grd.addColorStop(0, `hsl(${hue},80%,45%)`);
    grd.addColorStop(1, `hsl(${(hue + 140) % 360},80%,25%)`);
    c.fillStyle = grd;
    c.fillRect(x0, 0, n, n);
    for (let s = 0; s < 18; s++) {
      c.fillStyle = `hsla(${rand() * 360},90%,70%,0.9)`;
      c.fillRect(x0 + rand() * (n - 6), rand() * n, 3 + rand() * 3, 3 + rand() * 4);
    }
  }
  c.fillStyle = 'rgba(0,0,0,0.3)';
  for (let y = 0; y < n; y += 2) c.fillRect(0, y, w, 1);
});
// hue: 0..1.
function upright({ hue }, rand) {
  const g = new THREE.Group();
  g.add(box(0.7, 1.85, 0.75, new THREE.MeshStandardMaterial({ color: hsl(hue, 0.35, 0.09), roughness: 0.6 }), 0, 0.925, 0));
  // This cabinet's cell of the atlas.
  const cell = Math.round(hue * ATLAS_CELLS) % ATLAS_CELLS;
  const geo = new THREE.PlaneGeometry(0.5, 0.4);
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setX(k, (cell + uv.getX(k)) / ATLAS_CELLS);
  const screen = new THREE.Mesh(geo, lit(screenAtlas(rand), '#cfcfcf'));
  screen.position.set(0, 1.28, 0.38);
  screen.rotation.x = -0.18;
  const colour = hsl(hue, 0.9, 0.55);
  const marquee = plane(0.62, 0.16, new THREE.MeshBasicMaterial({ color: colour.clone().multiplyScalar(SELF_GLOW), toneMapped: false }), 0, 1.72, 0.38);
  g.add(screen, marquee);
  glowAt(g, hsl(hue, 0.7, 0.6), 0.9, 0.9, 0.24, 0, 0.75);
  return g;
}

// --- wall art ---------------------------------------------------------------

const POSTERS = {
  sunset: (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.6);
    sky.addColorStop(0, '#1a0638');
    sky.addColorStop(1, '#ff3fa4');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h * 0.6);
    const sun = c.createLinearGradient(0, h * 0.25, 0, h * 0.58);
    sun.addColorStop(0, '#ffe23a');
    sun.addColorStop(1, '#ff5a1f');
    c.fillStyle = sun;
    c.beginPath(); c.arc(w / 2, h * 0.58, w * 0.3, Math.PI, 0); c.fill();
    c.fillStyle = '#ff3fa4';
    for (let k = 0; k < 5; k++) c.fillRect(0, h * (0.44 + k * 0.03), w, 3 + k);
    c.fillStyle = '#0d0420';
    c.fillRect(0, h * 0.6, w, h * 0.4);
    c.strokeStyle = '#2ee6ff';
    c.lineWidth = 2;
    for (let k = -8; k <= 8; k++) { c.beginPath(); c.moveTo(w / 2 + k * 8, h * 0.6); c.lineTo(w / 2 + k * 60, h); c.stroke(); }
    for (let k = 1; k < 8; k++) { const y = h * 0.6 + (h * 0.4) * (k / 8) ** 1.8; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    glowText(c, 'NEON HIGHWAY', w / 2, h * 0.12, 30, '#2ee6ff', 'Bungee', w * 0.9);
  },
  space: (c, w, h, rand) => {
    c.fillStyle = '#05040f';
    c.fillRect(0, 0, w, h);
    for (let k = 0; k < 120; k++) { c.fillStyle = `rgba(255,255,255,${rand()})`; c.fillRect(rand() * w, rand() * h, 2, 2); }
    const p = c.createRadialGradient(w * 0.7, h * 0.35, 5, w * 0.7, h * 0.35, 70);
    p.addColorStop(0, '#ff9a2e');
    p.addColorStop(1, '#5a1a6a');
    c.fillStyle = p;
    c.beginPath(); c.arc(w * 0.7, h * 0.35, 64, 0, 2 * Math.PI); c.fill();
    c.fillStyle = '#2ee6ff';
    c.beginPath(); c.moveTo(w * 0.35, h * 0.55); c.lineTo(w * 0.25, h * 0.75); c.lineTo(w * 0.45, h * 0.75); c.closePath(); c.fill();
    c.fillStyle = '#ffe23a';
    c.fillRect(w * 0.34, h * 0.4, 4, 40);
    glowText(c, 'COMET SQUAD', w / 2, h * 0.88, 34, '#ff3fa4', 'Bungee', w * 0.9);
  },
  memphis: (c, w, h, rand) => {
    c.fillStyle = '#ffe9d6';
    c.fillRect(0, 0, w, h);
    const cols = ['#ff3fa4', '#2ee6ff', '#ffe23a', '#111', '#8b5cff'];
    c.lineWidth = 5;
    for (let k = 0; k < 26; k++) {
      c.fillStyle = c.strokeStyle = cols[k % 5];
      const x = rand() * w, y = rand() * h;
      if (k % 3 === 0) { c.beginPath(); c.arc(x, y, 10 + rand() * 14, 0, 2 * Math.PI); c.fill(); }
      else if (k % 3 === 1) { c.beginPath(); c.moveTo(x, y); for (let s = 1; s < 5; s++) c.lineTo(x + s * 12, y + (s % 2 ? -12 : 12)); c.stroke(); }
      else { c.save(); c.translate(x, y); c.rotate(rand() * 3); c.fillRect(-14, -14, 28, 28); c.restore(); }
    }
    c.fillStyle = '#111';
    c.font = '40px Bungee';
    c.textAlign = 'center';
    c.fillText('RAD!', w / 2, h * 0.55);
  },
  racer: (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.5);
    sky.addColorStop(0, '#2e7dff');
    sky.addColorStop(1, '#ffb36b');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h * 0.5);
    c.fillStyle = '#2a7a3a';
    c.fillRect(0, h * 0.5, w, h * 0.5);
    c.fillStyle = '#333';
    c.beginPath(); c.moveTo(w * 0.47, h * 0.5); c.lineTo(w * 0.53, h * 0.5); c.lineTo(w * 0.95, h); c.lineTo(w * 0.05, h); c.closePath(); c.fill();
    c.fillStyle = '#fff';
    for (let k = 0; k < 6; k++) { const t = k / 6, y = h * 0.5 + h * 0.5 * t * t; c.fillRect(w / 2 - 2 - t * 6, y, 4 + t * 12, 6 + t * 20); }
    c.fillStyle = '#e01b2b';
    c.fillRect(w * 0.36, h * 0.8, w * 0.28, h * 0.08);
    c.fillStyle = '#111';
    c.fillRect(w * 0.37, h * 0.87, 20, 10);
    c.fillRect(w * 0.58, h * 0.87, 20, 10);
    glowText(c, 'REDLINE 84', w / 2, h * 0.16, 38, '#ffe23a', 'Bungee', w * 0.9);
  },
};

// A framed poster, centred on its origin, facing +z.
export function buildPoster(kind, rand) {
  const draw = POSTERS[kind];
  if (!draw) throw new Error(`unknown poster ${kind}`);
  const g = new THREE.Group();
  g.name = `poster:${kind}`;
  const art = tex(256, 360, (c, w, h) => draw(c, w, h, rand));
  g.add(box(0.94, 1.28, 0.04, paint('#111', { metalness: 0.4, roughness: 0.4 }), 0, 0, -0.02));
  g.add(plane(0.86, 1.2, new THREE.MeshStandardMaterial({
    map: art, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0.45 * SELF_GLOW, roughness: 0.3,
  }), 0, 0, 0.002));
  return g;
}

const MODELS = { pinball, rollLane, hoops, drinks, snacks, snackBar, upright };

// Shape for the painted faces, which no live light reaches: a face turned to
// the room's centre (the origin) lifts to SHADE.front, a side falls to
// SHADE.side and a back to SHADE.back, a top catches the room's overhead
// light at SHADE.top, and everything darkens toward the floor to SHADE.foot
// over its lowest SHADE.rise metres (a cheap occlusion). Self-lit faces are
// left alone.
export const SHADE = { front: 1.3, side: 0.38, back: 0.2, top: 1.7, foot: 0.35, rise: 1.0 };

function shapeShading(m) {
  if (!m.isMeshStandardMaterial || m.userData.shaded) return;
  m.userData.shaded = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShadeN;\nvarying vec3 vShadeP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 shadeP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          shadeP = instanceMatrix * shadeP;
        #endif
        vShadeP = (modelMatrix * shadeP).xyz;
        vShadeN = mat3(modelMatrix) * objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShadeN;\nvarying vec3 vShadeP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 n = normalize(vShadeN);
          vec2 toC = -vShadeP.xz;
          float face = dot(n.xz, toC / max(length(toC), 1e-3));
          float side = face >= 0.0 ? mix(${SHADE.side.toFixed(3)}, ${SHADE.front.toFixed(3)}, face) : mix(${SHADE.side.toFixed(3)}, ${SHADE.back.toFixed(3)}, -face);
          side = mix(side, ${SHADE.top.toFixed(3)}, max(n.y, 0.0));
          float foot = mix(${SHADE.foot.toFixed(3)}, 1.0, smoothstep(0.0, ${SHADE.rise.toFixed(3)}, vShadeP.y));
          diffuseColor.rgb *= side * foot;
        }`);
  };
  m.customProgramCacheKey = () => 'prop-shade';
}

// One attraction, standing on y = 0 and fronting +z. args as in room-layout.js.
export function buildProp(kind, args, rand) {
  const make = MODELS[kind];
  if (!make) throw new Error(`unknown prop ${kind}`);
  const g = make(args ?? {}, rand);
  g.name = `prop:${kind}`;
  g.traverse((o) => { for (const m of [].concat(o.material || [])) shapeShading(m); });
  return g;
}
