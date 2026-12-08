// Reads the games from the generated list (scripts/build_index.py writes the
// data attributes). No three.js, no layout: safe to unit-test with a tiny DOM
// stand-in.

export const DEFAULT_CABINET = '#7a6a70';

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
