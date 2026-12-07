// Canvas textures for the cabinets: the lit marquee, the monogram shown on a
// screen when a game has no cover, the control panel overlay and a shared
// "worn satin" roughness map. Plus the cover loader.
import * as THREE from 'three';

const DISPLAY = 'Bungee, "Arial Black", sans-serif';

// '#abc' or '#aabbcc' -> THREE.Color (THREE.Color takes both; anything else
// falls back to a neutral grey rather than throwing).
export function toColor(hex) {
  const c = new THREE.Color('#888888');
  if (typeof hex === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim())) c.set(hex.trim());
  return c;
}

// Mix towards black (amount < 0) or white (amount > 0), returned as CSS sRGB
// hex. THREE.Color holds linear values, so the mix happens in linear light
// (a given amount reads lighter than the same mix done in sRGB).
export function shade(hex, amount) {
  const c = toColor(hex);
  const target = new THREE.Color(amount < 0 ? 0x000000 : 0xffffff);
  return '#' + c.lerp(target, Math.abs(amount)).getHexString();
}

function canvas(w, h) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return [el, el.getContext('2d')];
}

function finish(el, kind, extra = {}) {
  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { kind, ...extra };
  return tex;
}

// Largest font size (from `max` down to `min`) at which every line fits `maxW`.
function fitLines(ctx, lines, max, min, maxW) {
  for (let size = max; size >= min; size -= 2) {
    ctx.font = `${size}px ${DISPLAY}`;
    if (lines.every((l) => ctx.measureText(l).width <= maxW)) return size;
  }
  return 0;
}

// Best two-line split: the one whose longer line is shortest.
function splitTwo(ctx, words) {
  let best = null;
  ctx.font = `100px ${DISPLAY}`;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const w = Math.max(...pair.map((l) => ctx.measureText(l).width));
    if (!best || w < best.w) best = { pair, w };
  }
  return best && best.pair;
}

// Lit marquee: a backlit off-white diffuser with the title in a darkened
// cabinet colour, shrunk to fit one or two lines on 1024x256.
export function drawMarquee(text, color) {
  const W = 1024, H = 256, MAX_W = 960, MIN = 40;
  const [el, ctx] = canvas(W, H);
  const title = String(text || '').trim().toUpperCase() || 'ARCADE';

  // Diffuser: warm off-white, brightest in the middle where the tube sits.
  const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.62);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(0.7, '#f1e9da');
  bg.addColorStop(1, '#d9cdb8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Colour bands top and bottom, like a printed marquee.
  ctx.fillStyle = shade(color, -0.1);
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 14, W, 14);
  ctx.fillStyle = shade(color, 0.35);
  ctx.fillRect(0, 18, W, 4);
  ctx.fillRect(0, H - 22, W, 4);

  const one = [title];
  const oneSize = fitLines(ctx, one, 150, MIN, MAX_W);
  const words = title.split(/\s+/);
  const two = words.length > 1 ? splitTwo(ctx, words) : null;
  const twoSize = two ? Math.min(fitLines(ctx, two, 150, MIN, MAX_W), 92) : 0;
  let lines = one, size = oneSize;
  if (twoSize > oneSize * 1.15 || oneSize === 0) { lines = two || one; size = twoSize || MIN; }
  if (size < MIN) size = MIN;

  ctx.font = `${size}px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineH = size * 1.08;
  const top = H / 2 - ((lines.length - 1) * lineH) / 2 + size * 0.04;
  let maxLineWidth = 0, naturalWidth = 0;
  lines.forEach((line, i) => {
    const measured = ctx.measureText(line).width;
    const squeeze = Math.min(1, MAX_W / measured); // last resort at MIN size
    naturalWidth = Math.max(naturalWidth, measured);
    maxLineWidth = Math.max(maxLineWidth, measured * squeeze);
    ctx.save();
    ctx.translate(W / 2, top + i * lineH);
    ctx.scale(squeeze, 1);
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size * 0.09);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.strokeText(line, 0, 0);
    ctx.fillStyle = shade(color, -0.68);
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });
  return finish(el, 'marquee', {
    fitSize: size, lines, maxLineWidth, naturalWidth, squeezed: naturalWidth > MAX_W,
  });
}

// Screen content for a game without a cover: its monogram glowing on a dark
// tube, 512x384 (4:3 like the screen).
export function drawMonogram(monogram, color) {
  const W = 512, H = 384;
  const [el, ctx] = canvas(W, H);
  const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
  bg.addColorStop(0, shade(color, -0.55));
  bg.addColorStop(1, shade(color, -0.88));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const mark = String(monogram || '?').trim().toUpperCase().slice(0, 3) || '?';
  const size = fitLines(ctx, [mark], 220, 60, W * 0.78) || 60;
  ctx.font = `${size}px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = shade(color, 0.2);
  ctx.shadowBlur = 36;
  ctx.fillStyle = shade(color, 0.55);
  ctx.fillText(mark, W / 2, H / 2 + size * 0.04);
  ctx.shadowBlur = 0;
  ctx.font = `28px ${DISPLAY}`;
  ctx.fillStyle = shade(color, 0.3);
  ctx.fillText('PRESS START', W / 2, H - 46);
  return finish(el, 'monogram');
}

// Control panel overlay: dark laminate with a cabinet-colour sweep.
export function drawPanelArt(color) {
  const W = 512, H = 192;
  const [el, ctx] = canvas(W, H);
  ctx.fillStyle = '#16141a';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = shade(color, -0.15);
  ctx.beginPath();
  ctx.moveTo(W * 0.52, H); ctx.lineTo(W * 0.68, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H);
  ctx.fill();
  ctx.fillStyle = shade(color, 0.3);
  ctx.beginPath();
  ctx.moveTo(W * 0.47, H); ctx.lineTo(W * 0.63, 0); ctx.lineTo(W * 0.655, 0); ctx.lineTo(W * 0.495, H);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  return finish(el, 'panel');
}

// Shared roughness map: satin with faint wear streaks and scuffs. One canvas
// for every cabinet.
let satin = null;
export function satinRoughness() {
  if (satin) return satin;
  const S = 256;
  const [el, ctx] = canvas(S, S);
  const img = ctx.createImageData(S, S);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < S * S; i++) {
    const v = 124 + rnd() * 14;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 70; i++) { // polished wear: smoother streaks
    ctx.strokeStyle = rnd() > 0.5 ? '#3a3a3a' : '#d0d0d0';
    ctx.lineWidth = 1 + rnd() * 3;
    const x = rnd() * S, y = rnd() * S;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 12); ctx.stroke();
  }
  satin = new THREE.CanvasTexture(el);
  satin.wrapS = satin.wrapT = THREE.RepeatWrapping;
  satin.repeat.set(3, 3);
  satin.userData = { kind: 'satin' };
  return satin;
}

// Cover image as a texture: sRGB, anisotropy 4.
export async function loadCover(url) {
  const tex = await new THREE.TextureLoader().loadAsync(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { kind: 'cover' };
  return tex;
}
