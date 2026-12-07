import test from 'node:test';
import assert from 'node:assert/strict';

const D = await import(new URL('../../assets/js/data.js', import.meta.url));

// A minimal stand-in for the generated <ul id="games">.
function li(data, blurb = '') {
  return {
    dataset: data,
    querySelector: (sel) => (sel === '.game-blurb' ? { textContent: blurb } : null),
  };
}
const list = (items) => ({ querySelectorAll: (sel) => (sel === '.game' ? items : []) });

test('readGames maps data attributes and blurb', () => {
  const games = D.readGames(list([
    li({
      slug: 'mini-golf', title: 'Mini Golf', marquee: 'Mini Golf', cabinet: '#1f9d55',
      cover: 'games/mini-golf/cover.png', monogram: 'MG', new: '1', tags: 'arcade, golf,,IBM', controls: 'Drag back',
    }, '  Putt across.  '),
  ]));
  assert.deepEqual(games, [{
    slug: 'mini-golf', title: 'Mini Golf', marquee: 'Mini Golf', cabinet: '#1f9d55',
    cover: 'games/mini-golf/cover.png', monogram: 'MG', isNew: true, href: 'games/mini-golf/',
    blurb: 'Putt across.', tags: ['arcade', 'golf', 'IBM'], controls: 'Drag back',
  }]);
});

test('readGames: empty cover is null, defaults for missing fields, 3-digit hex expanded', () => {
  const [g] = D.readGames(list([li({ slug: 'x', title: 'X', cover: '', new: '0', cabinet: '#abc' })]));
  assert.equal(g.cover, null);
  assert.equal(g.isNew, false);
  assert.equal(g.marquee, 'X');
  assert.equal(g.cabinet, '#aabbcc');
  assert.deepEqual(g.tags, []);
  assert.equal(g.controls, '');
  assert.equal(g.blurb, '');
});

test('readGames skips items without a slug and tolerates no list', () => {
  assert.deepEqual(D.readGames(list([li({ title: 'No slug' })])), []);
  assert.deepEqual(D.readGames(null), []);
});

test('normalHex falls back on a bad colour', () => {
  assert.equal(D.normalHex('#0F62FE'), '#0f62fe');
  assert.equal(D.normalHex('green'), D.DEFAULT_CABINET);
  assert.equal(D.normalHex(undefined), D.DEFAULT_CABINET);
});

test('contrastRatio matches WCAG reference values', () => {
  assert.equal(Math.round(D.contrastRatio('#ffffff', '#000000')), 21);
  assert.equal(D.contrastRatio('#777777', '#777777'), 1);
  assert.ok(Math.abs(D.contrastRatio('#ffffff', '#767676') - 4.54) < 0.01);
});

test('playTextColor picks the better of white and black, >= 4.5:1 for every cabinet', () => {
  assert.equal(D.playTextColor('#0f62fe'), '#ffffff');
  assert.equal(D.playTextColor('#1f9d55'), '#000000');
  assert.equal(D.playTextColor('#ffd166'), '#000000');
  for (const c of ['#0f62fe', '#1f9d55', '#f26b1d', '#c8243b', '#0f9e8e']) {
    assert.ok(D.contrastRatio(c, D.playTextColor(c)) >= 4.5, c);
  }
});

test('playTextColor reaches 4.58:1 for any colour, mid-tones included', () => {
  // Mid-tones where the room near-black fell short (~4.31:1).
  for (const c of ['#767676', '#7a7a7a', '#2a8cff', '#e0475e', '#a07a00']) {
    assert.ok(D.contrastRatio(c, D.playTextColor(c)) >= 4.58, c);
  }
  // A coarse sweep of the whole sRGB cube.
  let worst = Infinity;
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
    const c = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    worst = Math.min(worst, D.contrastRatio(c, D.playTextColor(c)));
  }
  assert.ok(worst >= 4.58, `worst ${worst}`);
});
