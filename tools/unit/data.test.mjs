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
