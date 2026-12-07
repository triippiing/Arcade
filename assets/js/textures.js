// Canvas textures for the cabinets: the lit marquee, the monogram shown on a
// screen when a game has no cover, the printed control panel overlay, the
// how-to-play card, the coin-door sticker, the STEP UP floor decal and the
// shared surface maps (satin and laminate roughness, orange-peel normals, floor
// roughness). Plus the cover loader. Maps that do not depend on the game are
// built once and marked userData.shared, so disposal skips them.
import * as THREE from 'three';

const DISPLAY = 'Bungee, "Arial Black", sans-serif';
const BODY = 'Rubik, "Helvetica Neue", Arial, sans-serif';
const INK = '#17141a';
const CARD = '#efe6d6';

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

// Control panel overlay: dark laminate with a cabinet-colour sweep, and the
// printed labels: START and BACK beside their buttons, arrows either side of
// the stick. `labels` places them as { text, u, v, size } (or { arrow:
// 'left' | 'right', ... } for a drawn arrowhead) with u, v in 0..1 across the
// overlay (v from the top) and size a share of its height.
export function drawPanelArt(color, labels = []) {
  const W = 1024, H = 348;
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
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  // Printed labels: cream ink with a dark keyline, readable on the laminate
  // and on the colour sweep alike.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const { text, arrow, u, v, size } of labels) {
    const px = Math.round(size * H);
    if (arrow) {
      const d = arrow === 'left' ? -1 : 1, x = u * W, y = v * H;
      ctx.beginPath();
      ctx.moveTo(x + d * px * 0.5, y);
      ctx.lineTo(x - d * px * 0.4, y - px * 0.55);
      ctx.lineTo(x - d * px * 0.4, y + px * 0.55);
      ctx.closePath();
      ctx.lineWidth = Math.max(3, px * 0.18);
      ctx.strokeStyle = '#0d0b0e';
      ctx.stroke();
      ctx.fillStyle = '#f1e7d4';
      ctx.fill();
      continue;
    }
    ctx.font = `${px}px ${DISPLAY}`;
    ctx.lineWidth = Math.max(3, px * 0.18);
    ctx.strokeStyle = '#0d0b0e';
    ctx.strokeText(text, u * W, v * H);
    ctx.fillStyle = '#f1e7d4';
    ctx.fillText(text, u * W, v * H);
  }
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
  satin.userData = { kind: 'satin', shared: true };
  return satin;
}

// Seeded pseudo-random numbers, so every map is the same on every load.
function random(seed) {
  let x = seed;
  return () => ((x = (x * 16807) % 2147483647) / 2147483647);
}

// Wrapping box blur of a square float field, in place, `passes` times.
function blur(f, S, r, passes = 2) {
  const tmp = new Float32Array(S * S);
  for (let k = 0; k < passes; k++) {
    for (const [a, b, horizontal] of [[f, tmp, true], [tmp, f, false]]) {
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          let sum = 0;
          for (let d = -r; d <= r; d++) {
            const xx = horizontal ? (x + d + S) % S : x, yy = horizontal ? y : (y + d + S) % S;
            sum += a[yy * S + xx];
          }
          b[y * S + x] = sum / (2 * r + 1);
        }
      }
    }
  }
  return f;
}

const cache = new Map();
function shared(kind, build) {
  if (!cache.has(kind)) {
    const tex = build();
    tex.userData = { ...tex.userData, kind, shared: true };
    cache.set(kind, tex);
  }
  return cache.get(kind);
}

// Normal map of the slopes of a height field. The slopes are stored
// multiplied by NORMAL_GAIN so shallow bumps keep their shape in 8 bits; the
// material's normalScale divides it back out (as fcm5-brick-build does).
export const NORMAL_GAIN = 8;
function normalMap(h, S) {
  const [el, ctx] = canvas(S, S);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (h[y * S + (x + 1) % S] - h[y * S + (x - 1 + S) % S]) * NORMAL_GAIN;
      const dy = (h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x]) * NORMAL_GAIN;
      const L = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
      img.data[i] = Math.round((-dx / L * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((dy / L * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((1 / L * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(el);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Orange peel: the soft dimpling of sprayed paint under a clear coat. One
// 256 tile of blurred noise, a few millimetres per dimple at the repeat the
// cabinet sets.
export function orangePeelNormal() {
  return shared('peel', () => {
    const S = 256, rnd = random(11), h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) h[i] = rnd();
    blur(h, S, 3, 3);
    // Normalise to 0..1 so the gain means the same whatever the blur did.
    let lo = Infinity, hi = -Infinity;
    for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < h.length; i++) h[i] = (h[i] - lo) / (hi - lo) * 0.25;
    return normalMap(h, S);
  });
}

// Scuffed laminate for the control panel: fine grain, polished wear where
// hands rest at the front, curved scuffs round the controls, a few scratches.
// Grey value = roughness factor, about 0.5 on average.
export function laminateRoughness() {
  return shared('laminate', () => {
    const W = 512, H = 192;
    const [el, ctx] = canvas(W, H);
    const rnd = random(23);
    const img = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const v = 128 + (rnd() - 0.5) * 22;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // Palm wear along the front edge (the bottom of the canvas): smoother.
    const wear = ctx.createLinearGradient(0, H, 0, H * 0.55);
    wear.addColorStop(0, 'rgba(40,40,40,0.55)');
    wear.addColorStop(1, 'rgba(40,40,40,0)');
    ctx.fillStyle = wear;
    ctx.fillRect(0, 0, W, H);
    // Scuffs: short rough arcs.
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = rnd() > 0.35 ? `rgba(220,220,220,${0.06 + rnd() * 0.1})` : `rgba(30,30,30,${0.08 + rnd() * 0.15})`;
      ctx.lineWidth = 1.5 + rnd() * 3;
      const x = rnd() * W, y = rnd() * H, r = 6 + rnd() * 30, a = rnd() * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x, y, r, a, a + 0.2 + rnd() * 0.6); ctx.stroke();
    }
    // Scratches: thin straight lines.
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = `rgba(235,235,235,${0.12 + rnd() * 0.18})`;
      ctx.lineWidth = 0.6;
      const x = rnd() * W, y = rnd() * H, a = (rnd() - 0.5) * 1.2, L = 10 + rnd() * 50;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke();
    }
    return new THREE.CanvasTexture(el);
  });
}

// Floor: broad patches of polish and dull, so the lamp's highlight breaks up.
export function floorRoughness() {
  return shared('floor', () => {
    const S = 256, rnd = random(41), h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) h[i] = rnd();
    blur(h, S, 12, 3);
    let lo = Infinity, hi = -Infinity;
    for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const [el, ctx] = canvas(S, S);
    const img = ctx.createImageData(S, S);
    for (let i = 0; i < h.length; i++) {
      const v = 90 + ((h[i] - lo) / (hi - lo)) * 90 + (rnd() - 0.5) * 10;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(el);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  });
}

// Greedy word wrap at the current font.
function wrap(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of String(text || '').trim().split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// The how-to-play card that sits on the control panel, like a real cabinet's
// instruction card: cream card stock, HOW TO PLAY and the New badge on the
// left, the controls line (medium) and the blurb (regular) on the right, at
// the largest size that fits. capHeightPx is the printed cap height of the
// body text in canvas pixels (the smallest text on the card).
export const HOW_TO_CARD = { w: 1024, h: 120 };
export function drawHowToCard(game = {}) {
  const { w: W, h: H } = HOW_TO_CARD;
  const [el, ctx] = canvas(W, H);
  const accent = typeof game.cabinet === 'string' ? game.cabinet : '#7a6a70';
  ctx.fillStyle = CARD;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = shade(accent, -0.35);
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  // Left column: HOW TO PLAY, the New badge under it.
  const PAD = 16, LEFT = 300;
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const head = fitLines(ctx, ['HOW TO PLAY'], 34, 14, LEFT - PAD * 2 - 6);
  ctx.font = `${head}px ${DISPLAY}`;
  ctx.fillText('HOW TO PLAY', PAD + 4, PAD + head * 0.95);
  const badge = !!game.isNew;
  if (badge) {
    const bs = Math.round(head * 0.8);
    ctx.font = `${bs}px ${DISPLAY}`;
    const tw = ctx.measureText('NEW').width, bh = Math.round(bs * 1.3), by = H - PAD - bh;
    ctx.fillStyle = shade(accent, -0.2);
    ctx.fillRect(PAD + 4, by, tw + 20, bh);
    ctx.fillStyle = CARD;
    ctx.fillText('NEW', PAD + 14, by + bh * 0.8);
  }
  ctx.fillStyle = shade(accent, -0.35);
  ctx.fillRect(LEFT - 8, PAD, 3, H - PAD * 2);

  // Right column: controls line then blurb, one size for both.
  const x0 = LEFT + 6, maxW = W - x0 - PAD, maxH = H - PAD * 2;
  const controls = String(game.controls || '').trim(), blurb = String(game.blurb || '').trim();
  let size = 8, controlsLines = [], blurbLines = [];
  for (let s = 34; s >= 8; s--) {
    ctx.font = `500 ${s}px ${BODY}`;
    const c = wrap(ctx, controls, maxW);
    ctx.font = `400 ${s}px ${BODY}`;
    const b = wrap(ctx, blurb, maxW);
    size = s; controlsLines = c; blurbLines = b;
    if ((c.length + b.length) * s * 1.16 <= maxH) break;
  }
  const lineH = size * 1.16;
  let y = PAD + size * 0.9;
  ctx.fillStyle = INK;
  ctx.font = `500 ${size}px ${BODY}`;
  for (const l of controlsLines) { ctx.fillText(l, x0, y); y += lineH; }
  ctx.fillStyle = '#3a3438';
  ctx.font = `400 ${size}px ${BODY}`;
  for (const l of blurbLines) { ctx.fillText(l, x0, y); y += lineH; }
  const capHeightPx = ctx.measureText('H').actualBoundingBoxAscent || size * 0.7;
  return { canvas: el, capHeightPx, fontSize: size, badge, controlsLines, blurbLines };
}

// Attract mode's HOW TO PLAY pages for a game's CRT, 4:3 like the screen and
// read through the CRT shader (scan lines, curvature, glow). Dark tube in the
// cabinet colour; HOW TO PLAY in Bungee in a light tint of it; the title and
// the New badge; the body (the blurb, then the controls line) in Rubik;
// PRESS START at the foot. The body is set at the largest size from BODY_MAX
// down to BODY_MIN that fits one page. If even BODY_MIN does not, it runs on
// over as many pages as it needs ("HOW TO PLAY 1/2"), at the largest size
// that needs no more pages than BODY_MIN does; a block that fits a page
// whole is not broken across two. Nothing is ever cut. Text keeps to a safe
// area clear of the tube's curved, darker edge; BODY_MIN keeps every body
// line at 6 CSS px cap height or more, through the CRT's barrel, in the
// smallest phone's close shot (scene.spec measures it).
// Returns the page textures; userData.capHeightPx is the body's cap height in
// texels and userData.lineBoxes each body line's { x0, x1, y } (baseline).
export const SCREEN_PAGE = { w: 768, h: 576, body: [40, 38], margin: 0.1 };
export function drawHowToScreens(game = {}) {
  const { w: W, h: H, margin } = SCREEN_PAGE;
  const [BODY_MAX, BODY_MIN] = SCREEN_PAGE.body;
  const color = typeof game.cabinet === 'string' ? game.cabinet : '#7a6a70';
  const accent = shade(color, 0.55);
  const X0 = W * margin, X1 = W * (1 - margin), maxW = X1 - X0, TOP = H * margin, FOOT = H * (1 - margin);
  const title = String(game.title || '').trim().toUpperCase();
  const badge = !!game.isNew;
  const HEAD = 46, TITLE = 26, START = 26;
  const parts = [
    { text: String(game.blurb || '').trim(), weight: 400, fill: '#e9e1d3' },
    { text: String(game.controls || '').trim(), weight: 500, fill: accent },
  ].filter((p) => p.text);

  // Everything but the body; returns the body's top and bottom.
  function frame(ctx, page, pages) {
    const bg = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * 0.7);
    bg.addColorStop(0, shade(color, -0.82));
    bg.addColorStop(1, shade(color, -0.93));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'center';
    ctx.font = `${HEAD}px ${DISPLAY}`;
    ctx.fillStyle = accent;
    let y = TOP + HEAD * 0.8;
    ctx.fillText(pages > 1 ? `HOW TO PLAY ${page}/${pages}` : 'HOW TO PLAY', W / 2, y, maxW);
    ctx.font = `${TITLE}px ${DISPLAY}`;
    const badgeW = badge ? ctx.measureText('NEW').width + 22 : 0;
    const gap = badge && title ? 14 : 0;
    const titleW = Math.min(ctx.measureText(title).width, maxW - badgeW - gap);
    y += TITLE * 1.6;
    const x = W / 2 - (titleW + badgeW + gap) / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4ecdd';
    if (title) ctx.fillText(title, x, y, titleW);
    if (badge) {
      const bx = x + titleW + gap, bh = TITLE * 1.3;
      ctx.fillStyle = accent;
      ctx.fillRect(bx, y - bh * 0.82, badgeW, bh);
      ctx.fillStyle = shade(color, -0.88);
      ctx.fillText('NEW', bx + 11, y - 1);
    }
    y += TITLE * 0.7;
    ctx.fillStyle = shade(color, 0.15);
    ctx.fillRect(X0, y, maxW, 3);
    ctx.textAlign = 'center';
    ctx.font = `${START}px ${DISPLAY}`;
    ctx.fillStyle = accent;
    ctx.fillText('PRESS START', W / 2, FOOT);
    return [y + 10, FOOT - START * 1.6];
  }

  const [, ctx0] = canvas(8, 8);
  const [top, bottom] = frame(ctx0, 1, 1);
  const room = bottom - top;
  // Lay the body out at size s: pages of blocks of wrapped lines.
  function paginate(s) {
    const lineH = s * 1.22, gapH = s * 0.6, usable = room - s * 0.4;
    const pages = [[]];
    let used = 0;
    for (const p of parts) {
      ctx0.font = `${p.weight} ${s}px ${BODY}`;
      const lines = wrap(ctx0, p.text, maxW);
      const whole = lines.length * lineH;
      const page = () => pages[pages.length - 1];
      // Start the block on a fresh page if it fits one whole but not the rest of this one.
      if (page().length && used + gapH + whole > usable && whole <= usable) { pages.push([]); used = 0; }
      let block = null;
      for (const line of lines) {
        const need = (block ? 0 : (page().length ? gapH : 0)) + lineH;
        if (used + need > usable && (page().length || block)) { pages.push([]); used = 0; block = null; }
        if (!block) { if (page().length) used += gapH; block = { ...p, lines: [] }; page().push(block); }
        block.lines.push(line);
        used += lineH;
      }
    }
    return pages.filter((pg) => pg.length);
  }
  let size = BODY_MIN, laid = paginate(BODY_MIN);
  for (let s = BODY_MAX; s > BODY_MIN; s--) {
    const l = paginate(s);
    if (l.length <= Math.max(1, laid.length)) { size = s; laid = l; break; }
  }
  if (!laid.length) laid = [[]];

  return laid.map((blocks, k) => {
    const [el, ctx] = canvas(W, H);
    const [y0] = frame(ctx, k + 1, laid.length);
    let y = y0 + size * 1.2;
    const lineBoxes = [];
    ctx.textAlign = 'left';
    blocks.forEach((b, j) => {
      if (j) y += size * 0.6;
      ctx.font = `${b.weight} ${size}px ${BODY}`;
      ctx.fillStyle = b.fill;
      for (const line of b.lines) {
        ctx.fillText(line, X0, y);
        lineBoxes.push({ x0: X0, x1: X0 + ctx.measureText(line).width, y });
        y += size * 1.22;
      }
    });
    ctx.font = `400 ${size}px ${BODY}`;
    const capHeightPx = ctx.measureText('H').actualBoundingBoxAscent || size * 0.7;
    return finish(el, 'howto', {
      capHeightPx, fontSize: size, truncated: false, badge, page: k + 1, pages: laid.length,
      lines: blocks.flatMap((b) => b.lines), lineBoxes,
    });
  });
}

// The coin-door sticker, the same on every cabinet: FREE PLAY, a rule, then
// SCORES STAY ON THIS DEVICE.
export function stickerTexture() {
  return shared('sticker', () => {
    const W = 512, H = 128;
    const [el, ctx] = canvas(W, H);
    ctx.fillStyle = CARD;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `${fitLines(ctx, ['FREE PLAY'], 56, 20, W - 40)}px ${DISPLAY}`;
    ctx.fillText('FREE PLAY', W / 2, 62);
    ctx.fillRect(40, 76, W - 80, 3);
    ctx.font = `500 ${30}px ${BODY}`;
    let s = 30;
    while (s > 12 && ctx.measureText('SCORES STAY ON THIS DEVICE').width > W - 40) ctx.font = `500 ${--s}px ${BODY}`;
    ctx.fillText('SCORES STAY ON THIS DEVICE', W / 2, 112);
    const tex = new THREE.CanvasTexture(el);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  });
}

// The lit floor decal in front of the front cabinet: STEP UP stencilled in
// warm light between two chevrons, on a transparent ground.
export function stepUpTexture() {
  return shared('stepup', () => {
    const W = 512, H = 160;
    const [el, ctx] = canvas(W, H);
    ctx.fillStyle = '#ffe2bd';
    ctx.strokeStyle = '#ffe2bd';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, W - 16, H - 16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${fitLines(ctx, ['STEP UP'], 84, 30, W - 170)}px ${DISPLAY}`;
    ctx.fillText('STEP UP', W / 2, H / 2 + 4);
    // Chevrons pointing away from the viewer, towards the cabinet.
    for (const x of [44, W - 44]) {
      ctx.beginPath();
      ctx.moveTo(x - 20, H / 2 + 14); ctx.lineTo(x, H / 2 - 12); ctx.lineTo(x + 20, H / 2 + 14);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(el);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  });
}

// Cover image as a texture: sRGB, anisotropy 4.
export async function loadCover(url) {
  const tex = await new THREE.TextureLoader().loadAsync(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { kind: 'cover' };
  return tex;
}
