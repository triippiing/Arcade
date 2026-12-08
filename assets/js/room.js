// The 80s arcade room round the ring: blacklight carpet, a dark panelled wall
// with a pink neon line at head height and a cyan one along the skirting, a
// dark ceiling, three neon signs on the wall and the STEP UP mat. Owns the
// room's air too: exponential fog that thins as the camera pulls back, so a
// portrait pull-back does not fog the ring. Builds once; update() runs per
// frame. Signs and tubes carry no lights of their own.
import * as THREE from 'three';
import { fogDensity, roomLayout } from './room-layout.js';
import { seeded } from './rng.js';

const AIR = '#0d0812';         // fog and background
const WALL_H = 4.4;            // wall height; the ceiling sits on top
const CARPET_TILE = 1.4;       // metres a carpet tile spans
const CARPET_SEED = 1983;
const NEON = ['#ff3fa4', '#2ee6ff', '#ffe23a', '#8b5cff', '#3dff8a'];
const MAT = { w: 0.9, h: 0.45, y: 0.003 };   // STEP UP mat: dark rubber just under the decal

function canvasTex(size, draw, anisotropy) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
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

// Neon lettering on a w x h plane: three glow strokes and a white core. The
// text is shrunk to 64% of the canvas width at most, so long words fit.
function neonSign(text, colour, w, h, anisotropy) {
  const tex = canvasTex(1024, (g, n) => {
    let px = n * 0.2;
    g.font = `${px}px Bungee`;
    const fit = (n * 0.64) / g.measureText(text).width;
    if (fit < 1) { px *= fit; g.font = `${px}px Bungee`; }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const [blur, alpha, lw] of [[60, 0.5, 18], [28, 0.8, 10], [8, 1, 5]]) {
      g.shadowColor = g.strokeStyle = colour;
      g.shadowBlur = blur;
      g.globalAlpha = alpha;
      g.lineWidth = lw;
      g.strokeText(text, n / 2, n / 2);
    }
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    g.strokeStyle = '#fff';
    g.lineWidth = 2.5;
    g.strokeText(text, n / 2, n / 2);
  }, anisotropy);
  // Only the middle band of the square canvas holds the text.
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.offset.set(0, 0.3);
  tex.repeat.set(1, 0.4);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  }));
}

export function buildRoom({ scene, renderer, radius, floor }) {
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
  wall.position.y = WALL_H / 2;
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(R, 64),
    new THREE.MeshStandardMaterial({ color: '#08060a', roughness: 1 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_H;
  group.add(wall, tube(R, 2.55, '#ff3fa4', 0.022), tube(R, 0.12, '#2ee6ff', 0.015), ceiling);

  for (const { text, colour, angle, y, w, h } of layout.signs) {
    const sign = neonSign(text, colour, w, h, anisotropy);
    sign.position.set((R - 0.15) * Math.sin(angle), y, (R - 0.15) * Math.cos(angle));
    sign.lookAt(0, y, 0);
    group.add(sign);
  }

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

  scene.add(group);

  return {
    group,
    lights: { rim: [], crt: [] },
    // ctx: reach (camera's distance from the ring's axis), blend (0 ring shot,
    // 1 close shot), front (which cabinet is at the front, continuous).
    update(now, { reach }) {
      scene.fog.density = fogDensity(reach);
    },
  };
}
