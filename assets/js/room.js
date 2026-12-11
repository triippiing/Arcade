// The 80s arcade room round the ring: blacklight carpet, a dark panelled wall
// with a pink neon line at head height and a cyan one along the skirting, a
// dark ceiling, three neon signs on the wall and the STEP UP mat. Owns the
// room's air too: exponential fog that thins as the camera pulls back, so a
// portrait pull-back does not fog the ring. Builds once; update() runs per
// frame. Signs and tubes carry no lights of their own: their glow on the
// wall is painted (glow.js). The room grounds the ring too: each cabinet
// sits on a contact shadow with its screen's colour painted on the floor in
// front, and three live CRT lights follow the front cabinet and its two
// neighbours. Pink and cyan rim lights, hanging haze, ground mist and dust in
// the lamp beam make the air; under reduced motion the air stays put. Round
// the walls stand the other attractions and posters (props.js), each with
// its light painted on the floor in front and, for the tall ones, on the
// wall behind.
import * as THREE from 'three';
import { CABINET } from './cabinet.js';
import { crtLightFade, screenPower } from './carousel-state.js';
import { bandSpill, contactShadow, floorGlow, wallShade, wallSpill } from './glow.js';
import { buildPoster, buildProp } from './props.js';
import { QUIET, fogDensity, inQuietZone, roomLayout } from './room-layout.js';
import { seeded } from './rng.js';

const AIR = '#0d0812';         // fog and background
const WALL_H = 4.4;            // wall height; the ceiling sits on top
const CARPET_TILE = 1.4;       // metres a carpet tile spans
const CARPET_SEED = 1983;
const NEON = ['#ff3fa4', '#2ee6ff', '#ffe23a', '#8b5cff', '#3dff8a'];
const MAT = { w: 0.9, h: 0.45, y: 0.003 };   // STEP UP mat: dark rubber just under the decal
const AIR_SEED = 1985;
const PROP_SEED = 1981;        // each prop and poster draws from its own stream, PROP_SEED + its index
// Grounding for the attractions round the wall: the contact shadow's opacity,
// and the shade on the wall behind: its opacity at the foot, how much wider it
// spreads per metre the prop stands off the wall, and its height as a share
// of the prop's.
const PROP_SHADE = { floor: 0.95, wall: 0.85, spread: 0.8, up: 1.2 };

// Live CRT light (the spike's): just below and in front of the screen.
const CRT_LIGHT = { intensity: 1.8, distance: 2.4, decay: 1.6, drop: 0.15, forward: 0.55 };
const SCREEN_TINT = '#bcd4ff';  // a CRT's light is bluer than its picture
// Rim lights behind the ring: pink from the left, cyan from the right.
const RIM = [['#ff4fb0', -1], ['#3fd8ff', 1]];
const RIM_LIGHT = { intensity: 7, distance: 10, decay: 1.3, out: 1.8, y: 2.3, z: -0.6 };
// Hanging haze: [x, y, z, w, h] round the back of the ring (half the spike's cards).
const HAZE = { colour: '#6a3a8a', opacity: 0.1, cards: [[0, 2.6, -9, 14, 5], [-5.5, 1.5, -4.5, 9, 4], [5.5, 1.5, -4.5, 9, 4]] };
const MIST = { colour: '#3a2448', y: 0.12, opacity: 0.32, scale: 5 };
const DUST = { count: 260, colour: '#ffe6c4' };
// The background's brightness: the attractions' and posters' self-glow, the
// painted light they and the signs and tubes throw, and the haze and mist,
// as a share of the builder's look (1). The ring, the lamp and the live
// lights are not part of it.
export const ROOM_LEVEL = 1;
const LEVEL_GAMMA = 2.2;

function canvasTex(size, draw, anisotropy, height = size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = height;
  draw(c.getContext('2d'), size, height);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

// Navy with neon confetti that glows faintly by itself, worn darker in places.
function carpetTexture(anisotropy) {
  const rnd = seeded(CARPET_SEED);
  const r = (a) => rnd() * a;
  return canvasTex(512, (g, n) => {
    g.fillStyle = '#0c0b1e';
    g.fillRect(0, 0, n, n);
    g.lineCap = 'round';
    for (let k = 0; k < 70; k++) {
      g.strokeStyle = g.fillStyle = NEON[k % NEON.length];
      g.lineWidth = 3 + r(3);
      const x = r(n), y = r(n), kind = k % 4;
      g.save();
      g.translate(x, y);
      g.rotate(r(2 * Math.PI));
      g.beginPath();
      if (kind === 0) { g.moveTo(-18, 0); g.bezierCurveTo(-8, -14, 8, 14, 18, 0); g.stroke(); }
      else if (kind === 1) { g.moveTo(0, -10); g.lineTo(9, 7); g.lineTo(-9, 7); g.closePath(); g.stroke(); }
      else if (kind === 2) { g.arc(0, 0, 3 + r(3), 0, 2 * Math.PI); g.fill(); }
      else {
        for (let s = 0; s < 4; s++) { g.moveTo(0, 0); g.lineTo(Math.cos(s * Math.PI / 2) * 9, Math.sin(s * Math.PI / 2) * 9); }
        g.stroke();
      }
      g.restore();
    }
    // Wear: darker scuffs.
    for (let k = 0; k < 900; k++) {
      g.fillStyle = `rgba(0,0,0,${0.08 + r(0.1)})`;
      g.fillRect(r(n), r(n), 3 + r(8), 3 + r(8));
    }
  }, anisotropy);
}

// Dark vertical panels with a shadowed seam and a faint lit edge.
function panelTexture(anisotropy) {
  return canvasTex(256, (g, n) => {
    g.fillStyle = '#16101a';
    g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 32) {
      g.fillStyle = '#0b080d'; g.fillRect(x, 0, 3, n);
      g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(x + 3, 0, 2, n);
    }
  }, anisotropy);
}

// A neon tube running round the wall at height y.
function tube(R, y, colour, r) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R - 0.08, r, 8, 220),
    new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, fog: false }));
  m.rotation.x = Math.PI / 2;
  m.position.y = y;
  return m;
}

// Neon lettering. Each sign is drawn on a 1024 x SIGN.h canvas: glow strokes
// (blur, alpha, width) in the sign's colour and a white core. glow is the
// halo's colour where it differs from the sign's (the wall spill keeps the
// sign's); spacing is extra letter spacing in canvas px.
const SIGN = { h: 512, band: 409.6, fit: 0.64, size: 0.2 };
const SIGN_STYLE = {
  default: { glow: null, strokes: [[60, 0.5, 18], [28, 0.8, 10], [8, 1, 5]], core: 2.5, spacing: 0 },
  // Yellow swamps its letters at the default halo: a deeper glow, a tighter,
  // fainter halo, a brighter core and wider letters.
  'INSERT COIN': { glow: '#ffc81e', strokes: [[36, 0.32, 12], [16, 0.6, 7], [5, 1, 4]], core: 2.2, spacing: 10 },
};

// Safety net under the halo: fades the canvas to nothing over its last pad px
// on every side, so no edge can cut the glow.
function featherEdges(g, w, h, pad) {
  g.save();
  g.globalCompositeOperation = 'destination-in';
  for (const [x1, y1, len] of [[w, 0, w], [0, h, h]]) {
    const grd = g.createLinearGradient(0, 0, x1, y1);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(pad / len, 'rgba(0,0,0,1)');
    grd.addColorStop(1 - pad / len, 'rgba(0,0,0,1)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}

// A sign on a w x h band of the wall. The canvas is taller than the band (the
// halo needs room above and below the letters), so the plane is too, at the
// band's scale: the letters keep their size. The halo fades out well inside
// the canvas (the letters take SIGN.fit of its width, the blur reaches about
// 1.5 x its size past them).
function neonSign(text, colour, w, h, anisotropy) {
  const style = SIGN_STYLE[text] || SIGN_STYLE.default;
  const tex = canvasTex(1024, (g, n, hgt) => {
    let px = n * SIGN.size;
    g.font = `${px}px Bungee`;
    g.letterSpacing = `${style.spacing}px`;
    const fit = (n * SIGN.fit) / g.measureText(text).width;
    if (fit < 1) { px *= fit; g.font = `${px}px Bungee`; }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const [blur, alpha, lw] of style.strokes) {
      g.shadowColor = g.strokeStyle = style.glow || colour;
      g.shadowBlur = blur;
      g.globalAlpha = alpha;
      g.lineWidth = lw;
      g.strokeText(text, n / 2, hgt / 2);
    }
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    g.strokeStyle = '#fff';
    g.lineWidth = style.core;
    g.strokeText(text, n / 2, hgt / 2);
    featherEdges(g, n, hgt, 40);
  }, anisotropy, SIGN.h);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h * SIGN.h / SIGN.band), new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  }));
}

// Average colour of a cabinet's picture, tinted toward a CRT's blue; the
// cabinet colour where the picture cannot be read.
function coverColour(cab, fallback) {
  const img = cab.userData.screen.material.uniforms?.uMap?.value?.image;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 1, 1);
    const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
    return new THREE.Color(r / 255, gg / 255, b / 255).lerp(new THREE.Color(SCREEN_TINT), 0.35);
  } catch {
    return fallback.clone().lerp(new THREE.Color(SCREEN_TINT), 0.5);
  }
}

// Tileable value-noise fbm, 0..1, for the mist.
function noiseTexture(rnd) {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const grids = [4, 8, 16, 32].map((cells) => ({ cells, v: Array.from({ length: cells * cells }, rnd) }));
  const img = g.createImageData(n, n);
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let s = 0, amp = 0.55, tot = 0;
      for (const { cells, v } of grids) {
        const fx = (x / n) * cells, fy = (y / n) * cells;
        const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
        const at = (i, j) => v[((j % cells) * cells) + (i % cells)];
        const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
        const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
        s += (a + (b - a) * ty) * amp; tot += amp; amp *= 0.5;
      }
      const k = Math.round((s / tot) * 255), o = (y * n + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = k;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Ground mist: one drifting noise sheet just above the carpet, a ring from
// inside the turntable out to the wall (no fragments past either).
const MIST_VERT = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const MIST_FRAG = /* glsl */`
  uniform sampler2D uTex; uniform float uTime; uniform vec3 uColor; uniform float uOpacity; uniform float uScale; uniform float uInner;
  varying vec3 vW;
  void main() {
    vec2 p = vW.xz / uScale;
    float a = texture2D(uTex, p + vec2(uTime * 0.011, uTime * 0.006)).r;
    float b = texture2D(uTex, p * 1.9 - vec2(uTime * 0.007, -uTime * 0.013)).r;
    float n = smoothstep(0.38, 0.82, a * 0.6 + b * 0.55);
    float fade = smoothstep(uInner, uInner + 3.0, length(vW.xz));
    gl_FragColor = vec4(uColor, n * uOpacity * fade);
  }
`;
function mist(rnd, inner, outer) {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 96, 2), new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: noiseTexture(rnd) }, uTime: { value: 0 }, uColor: { value: new THREE.Color(MIST.colour) },
      uOpacity: { value: MIST.opacity }, uScale: { value: MIST.scale }, uInner: { value: inner },
    },
    vertexShader: MIST_VERT, fragmentShader: MIST_FRAG, transparent: true, depthWrite: false,
  }));
  m.name = 'mist';
  m.rotation.x = -Math.PI / 2;
  m.position.y = MIST.y;
  m.renderOrder = 2;
  return m;
}

// Hanging haze: big soft camera-facing cards behind the ring, drifting slowly.
function hazeCards(rnd) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const haze = new THREE.Group();
  haze.name = 'haze';
  for (const [x, y, z, w, h] of HAZE.cards) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, color: HAZE.colour, transparent: true, opacity: HAZE.opacity, depthWrite: false, fog: false,
    }));
    s.position.set(x, y, z);
    s.scale.set(w, h, 1);
    s.userData.base = s.position.clone();
    s.userData.phase = rnd() * 10;
    s.raycast = () => {};
    haze.add(s);
  }
  return haze;
}

// Slow-turning dust in the lamp beam, fading out within 1.6 to 3.2 m of the
// camera so it never specks the screen up close.
function dust(rnd, lampPos, footZ) {
  const pos = new Float32Array(DUST.count * 3);
  for (let k = 0; k < DUST.count; k++) {
    const t = rnd();
    const r = Math.sqrt(rnd()) * (0.15 + 1.2 * t);
    const a = rnd() * Math.PI * 2;
    pos[k * 3] = r * Math.cos(a);
    pos[k * 3 + 1] = lampPos.y * (1 - t);
    pos[k * 3 + 2] = (footZ - lampPos.z) * t + r * Math.sin(a);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // Each speck drifts on its own: a slow sway and float, its own phase.
  geo.setAttribute('aPhase', new THREE.BufferAttribute(Float32Array.from({ length: DUST.count }, () => rnd()), 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(DUST.colour) }, uScale: { value: 800 }, uTime: { value: 0 } },
    vertexShader: 'uniform float uScale; uniform float uTime; attribute float aPhase; varying float vA; void main(){ float p = aPhase * 6.2832; vec3 q = position + vec3(sin(uTime * 0.33 + p) * 0.06, sin(uTime * 0.21 + p * 1.7) * 0.09, cos(uTime * 0.27 + p * 2.3) * 0.06); vec4 mv = modelViewMatrix * vec4(q,1.0); float d = -mv.z; gl_PointSize = max(1.0, 0.012 * uScale / d); vA = smoothstep(1.6, 3.2, d); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.3, 1.0, r)) * vA * 0.6; gl_FragColor = vec4(uColor * a, 1.0); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  pts.name = 'dust';
  pts.position.set(0, 0, lampPos.z);
  pts.raycast = () => {};
  return pts;
}

// Lift a wall patch spanning angles [a0, a1] and heights [y0, y1] clear of
// the quiet zone: where it would reach into the strip, its bottom moves up
// to the strip's top. null when nothing of it is left above the strip.
function clearOfQuiet(a0, a1, y0, y1) {
  const crosses = inQuietZone(a0) || inQuietZone(a1) || (a0 < Math.PI && a1 > Math.PI);
  if (crosses && y0 < QUIET.high && y1 > QUIET.low) y0 = QUIET.high + 0.02;
  return y1 - y0 > 0.05 ? [y0, y1] : null;
}

// A soft spill on the wall (radius R) centred at angle, w wide, from y0 to
// y1, clear of the quiet zone; null when the quiet zone leaves none of it.
// shade: a dark shade (wallShade) in place of the coloured spill, stood a
// little further off the wall than the spills so it draws after them and
// dims their glow too.
function spillOnWall(R, angle, colour, w, y0, y1, strength, name, { shade = false } = {}) {
  const r = R - (shade ? 0.08 : 0.05), half = w / 2 / r;
  const ys = clearOfQuiet(angle - half, angle + half, y0, y1);
  if (!ys) return null;
  const spill = shade ? wallShade(w, ys[1] - ys[0], strength, { bend: r })
    : wallSpill(colour, w, ys[1] - ys[0], strength, { bend: r });
  const sy = (ys[0] + ys[1]) / 2;
  spill.position.set(r * Math.sin(angle), sy, r * Math.cos(angle));
  spill.lookAt(0, sy, 0);
  spill.name = name;
  return spill;
}

// Everything setLevel() scales, each with its value at level 1: a
// self-lit or painted-light material's colour, a lit paint's emissive
// intensity, a haze card's opacity or the mist's opacity uniform.
function levelTargets(group, haze, ground) {
  const out = [];
  const take = (m) => {
    if (m.isMeshBasicMaterial && (m.toneMapped === false || m.blending === THREE.AdditiveBlending)) {
      out.push({ m, key: 'color', base: m.color.clone() });
    } else if (m.isMeshStandardMaterial && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) {
      out.push({ m, key: 'emissiveIntensity', base: m.emissiveIntensity });
    }
  };
  const seen = new Set();
  for (const o of group.children) {
    if (!/^(prop|poster):|^wall-spill/.test(o.name)) continue;
    o.traverse((c) => {
      for (const m of [].concat(c.material || [])) if (!seen.has(m)) { seen.add(m); take(m); }
    });
  }
  for (const s of haze.children) out.push({ m: s.material, key: 'opacity', base: s.material.opacity });
  out.push({ m: ground.material.uniforms.uOpacity, key: 'value', base: ground.material.uniforms.uOpacity.value });
  return out;
}

// Stand obj at angle (0 = toward the front camera) and distance d, at height
// y, facing the room's centre; it does not move again.
function place(obj, angle, d, y = 0) {
  obj.position.set(d * Math.sin(angle), y, d * Math.cos(angle));
  obj.lookAt(0, y, 0);
  obj.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  return obj;
}

// onChange: called when the room changes outside the frame loop (setLevel),
// so a still scene can render it.
export function buildRoom({ scene, renderer, radius, floor, cabinets = [], colors = [], lampPos, reducedMotion = false, onChange = () => {} }) {
  const layout = roomLayout(radius);
  const R = layout.wall;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const group = new THREE.Group();
  group.name = 'room';

  const air = new THREE.Color(AIR);
  scene.background = air;
  scene.fog = new THREE.FogExp2(air.getHex(), fogDensity(radius + 6));

  // Blacklight carpet, in place of the floor's material.
  const carpet = carpetTexture(anisotropy);
  const span = floor.geometry.parameters.radius * 2;
  carpet.repeat.set(span / CARPET_TILE, span / CARPET_TILE);
  const old = floor.material;
  floor.material = new THREE.MeshStandardMaterial({
    map: carpet, emissive: '#ffffff', emissiveMap: carpet, emissiveIntensity: 0.12, roughness: 0.95, metalness: 0,
  });
  old.dispose();

  // Wall (only its far side shows), neon lines and ceiling.
  const panel = panelTexture(anisotropy);
  panel.repeat.set(70, 2);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WALL_H, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: panel, side: THREE.BackSide, roughness: 0.8 }));
  wall.name = 'room-wall';
  wall.position.y = WALL_H / 2;
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(R, 64),
    new THREE.MeshStandardMaterial({ color: '#08060a', roughness: 1 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_H;
  group.add(wall, tube(R, 2.55, '#ff3fa4', 0.022), tube(R, 0.12, '#2ee6ff', 0.015), ceiling);
  // The tubes' glow on the wall. The cyan one stays under the quiet zone's
  // floor (0.3 m), so it needs no gap behind the front cabinet.
  group.add(bandSpill('#ff3fa4', R - 0.04, 2.55, 0.8, 0.22), bandSpill('#2ee6ff', R - 0.04, 0.14, 0.28, 0.3));

  for (const { text, colour, angle, y, w, h } of layout.signs) {
    const sign = neonSign(text, colour, w, h, anisotropy);
    // A flat sign on a curved wall: stood off far enough that its ends clear
    // the wall by 5 cm (else the wall cuts the glow off square at both ends).
    const d = Math.min(R - 0.15, Math.sqrt((R - 0.05) ** 2 - (w / 2) ** 2));
    sign.position.set(d * Math.sin(angle), y, d * Math.cos(angle));
    sign.lookAt(0, y, 0);
    group.add(sign);
    // Its glow on the wall behind, kept out of the quiet zone.
    const spill = spillOnWall(R, angle, colour, w * 1.35, y - h * 0.8, y + h * 0.8, 0.25,
      `wall-spill-${text.toLowerCase().replace(/\s+/g, '-')}`);
    if (spill) group.add(spill);
  }

  // The other attractions and the posters, each from its own seeded stream.
  let seed = PROP_SEED;
  for (const { kind, angle, dist, args } of layout.props) {
    const built = buildProp(kind, args, seeded(seed++));
    // Its footprint and height, before it is placed, painted light aside.
    built.updateMatrixWorld(true);
    const box = new THREE.Box3();
    built.traverse((c) => { if (c.isMesh && !/^floor-glow/.test(c.name)) box.expandByObject(c); });
    const size = box.getSize(new THREE.Vector3());
    // Grounding: a contact shadow under it and its shade on the wall behind.
    const shadow = contactShadow(size.x * 0.9, size.z * 0.9);
    shadow.position.set((box.min.x + box.max.x) / 2, 0.005, (box.min.z + box.max.z) / 2);
    shadow.material.opacity = PROP_SHADE.floor;
    built.add(shadow);
    const prop = place(built, angle, dist);
    group.add(prop);
    const shade = spillOnWall(R, angle, null, size.x + PROP_SHADE.spread * (R - dist), 0, size.y * PROP_SHADE.up,
      PROP_SHADE.wall, `wall-shade-${kind}`, { shade: true });
    if (shade) group.add(shade);
    // A tall one's light on the wall behind it.
    const s = prop.userData.spill;
    const spill = s && spillOnWall(R, angle, s.colour, s.w, s.y0, s.y1, s.strength, `wall-spill-${kind}`);
    if (spill) group.add(spill);
  }
  for (const { kind, angle, dist, y } of layout.posters) group.add(place(buildPoster(kind, seeded(seed++)), angle, dist, y));

  // STEP UP sits on a plain dark rubber mat, so the confetti does not fight it.
  const decal = scene.getObjectByName('step-up');
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(MAT.w, MAT.h), new THREE.MeshStandardMaterial({
    color: '#0b0a0c', roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  mat.name = 'step-up-mat';
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(decal.position.x, MAT.y, decal.position.z);
  mat.receiveShadow = true;
  group.add(mat);

  // Grounding: each cabinet on a soft contact shadow, with its picture's
  // colour painted on the floor in front (brighter as the CRT is).
  const tints = cabinets.map((cab, i) => coverColour(cab, colors[i] ?? new THREE.Color('#888888')));
  const glows = cabinets.map((cab, i) => {
    const shadow = contactShadow(CABINET.width, CABINET.depth);
    shadow.position.z = -0.05;
    const glow = floorGlow(tints[i], 1.1, 1.0, 0.35);
    glow.position.z = 0.75;
    cab.add(shadow, glow);
    return glow;
  });
  const glowBase = tints.map((c) => c.clone().multiplyScalar(0.35));

  // Three live CRT lights, handed round the front cabinet and its neighbours.
  const crtAt = cabinets[0]?.userData.screenCenter ?? new THREE.Vector3(0, 1.23, 0.13);
  const crtOffset = new THREE.Vector3(crtAt.x, crtAt.y - CRT_LIGHT.drop, crtAt.z + CRT_LIGHT.forward);
  const crt = [0, 1, 2].map(() => {
    const l = new THREE.PointLight('#ffffff', 0, CRT_LIGHT.distance, CRT_LIGHT.decay);
    l.name = 'crt-light';
    group.add(l);
    return l;
  });
  const rim = RIM.map(([colour, side]) => {
    const l = new THREE.PointLight(colour, RIM_LIGHT.intensity, RIM_LIGHT.distance, RIM_LIGHT.decay);
    l.name = 'rim-light';
    l.position.set(side * (radius + RIM_LIGHT.out), RIM_LIGHT.y, RIM_LIGHT.z);
    group.add(l);
    return l;
  });

  // The air: hanging haze, ground mist and dust in the lamp beam.
  const rnd = seeded(AIR_SEED);
  const haze = hazeCards(rnd);
  const ground = mist(rnd, radius * 0.6, R);
  const motes = lampPos ? dust(rnd, lampPos, radius + 0.05) : null;
  group.add(haze, ground);
  if (motes) group.add(motes);
  function drift(t) {
    for (const s of haze.children) {
      const { base, phase } = s.userData;
      s.position.x = base.x + Math.sin(t * 0.05 + phase) * 0.6;
      s.position.y = base.y + Math.sin(t * 0.07 + phase) * 0.15;
    }
    ground.material.uniforms.uTime.value = t;
    if (motes) { motes.rotation.y = t * 0.05; motes.material.uniforms.uTime.value = t; }
  }
  drift(0);

  const levels = levelTargets(group, haze, ground);
  let level = 1;
  // The level is a step in what the eye sees: the screen's sRGB curve
  // squeezes linear light, so the linear gain is level^LEVEL_GAMMA (1.8 is
  // about 3.6x the light, which reads as clearly brighter; 1 is unchanged).
  function setLevel(k) {
    level = Math.max(0, Number(k) || 0);
    const gain = level ** LEVEL_GAMMA;
    for (const { m, key, base } of levels) {
      if (key === 'color') m.color.copy(base).multiplyScalar(gain);
      else if (key === 'emissiveIntensity') m[key] = base * gain;
      else m[key] = Math.min(1, base * gain);   // an opacity
    }
  }
  setLevel(ROOM_LEVEL);

  scene.add(group);

  const count = cabinets.length;
  const near = [-1, -1, -1];  // the cabinets the CRT lights follow this frame
  const ringDistance = (i, front) => {
    const d = Math.abs(i - front) % count;
    return Math.min(d, count - d);
  };
  const size = new THREE.Vector2();
  return {
    group,
    lights: { rim, crt },
    // The background's brightness (see ROOM_LEVEL); renders the change.
    setLevel(k) { setLevel(k); onChange(); },
    get level() { return level; },
    // ctx: reach (camera's distance from the ring's axis), blend (0 ring shot,
    // 1 close shot), front (which cabinet is at the front, continuous).
    update(now, { reach, front = 0 }) {
      scene.fog.density = fogDensity(reach);
      // Under reduced motion the air holds still (its clock stays at 0).
      if (!reducedMotion) drift(now / 1000);
      if (motes) motes.material.uniforms.uScale.value = renderer.getDrawingBufferSize(size).y;
      if (!count) return;
      glows.forEach((g, i) => g.material.color.copy(glowBase[i]).multiplyScalar(screenPower(ringDistance(i, front))));
      // round(front) and its two neighbours, each once (a ring of 1 or 2 has fewer).
      const r = Math.round(front);
      let n = 0;
      for (let k = -1; k <= 1; k++) {
        const i = (((r + k) % count) + count) % count;
        if (!(n > 0 && near[0] === i) && !(n > 1 && near[1] === i)) near[n++] = i;
      }
      crt.forEach((l, k) => {
        const i = k < n ? near[k] : -1;
        if (i < 0) { l.intensity = 0; return; }
        const cab = cabinets[i];
        cab.updateWorldMatrix(true, false);
        l.position.copy(crtOffset).applyMatrix4(cab.matrixWorld);
        l.color.copy(tints[i]);
        l.intensity = CRT_LIGHT.intensity * crtLightFade(ringDistance(i, front));
      });
    },
  };
}
