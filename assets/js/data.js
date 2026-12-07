// Reads the games from the generated list (scripts/build_index.py writes the
// data attributes) and picks readable text colours for cabinet-coloured
// buttons. No three.js, no layout: safe to unit-test with a tiny DOM stand-in.

export const DEFAULT_CABINET = '#7a6a70';
export const ROOM = '#141113';
export const WHITE = '#ffffff';
export const BLACK = '#000000';

// '#rgb' or '#rrggbb' (any case) as lower-case '#rrggbb'; anything else gives the default.
export function normalHex(value) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value ?? '').trim());
  if (!m) return DEFAULT_CABINET;
  const h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? [...h].map((c) => c + c).join('') : h);
}

export function readGames(list) {
  if (!list) return [];
  return [...list.querySelectorAll('.game')].map((item) => {
    const d = item.dataset;
    const slug = (d.slug || '').trim();
    const title = (d.title || '').trim();
    return {
      slug,
      title,
      marquee: (d.marquee || '').trim() || title,
      cabinet: normalHex(d.cabinet),
      cover: (d.cover || '').trim() || null,
      monogram: (d.monogram || '').trim(),
      isNew: d.new === '1',
      href: `games/${slug}/`,
      blurb: (item.querySelector('.game-blurb')?.textContent || '').trim(),
      tags: (d.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      controls: (d.controls || '').trim(),
    };
  }).filter((g) => g.slug);
}

// WCAG 2 relative luminance and contrast ratio of two '#rrggbb' colours.
function luminance(hex) {
  const n = parseInt(normalHex(hex).slice(1), 16);
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Text colour for a button filled with the cabinet colour: white or pure
// black, whichever contrasts more. One of the two always reaches at least
// 4.58:1 (the worst case is a mid-tone with luminance near 0.18), so any
// cabinet colour passes 4.5:1. The room's near-black could fall to ~4.3:1.
export function playTextColor(cabinet) {
  return contrastRatio(cabinet, WHITE) >= contrastRatio(cabinet, BLACK) ? WHITE : BLACK;
}
