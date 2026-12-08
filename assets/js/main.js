// Arcade home page: boots the 3D cabinet carousel over the generated game list
// and wires its controls and live region. With the scene up the page's own
// text and buttons are visually hidden (screen readers and the keyboard still
// have them); a focused one shows as a chip by its cabinet control. Any
// failure (no import maps, no WebGL, no games, a boot error, a lost context)
// leaves the list as the page.
import { readGames } from './data.js';
import { initialState, turn, goTo, stepUp, back } from './carousel-state.js';

const root = document.documentElement;
root.classList.add('js');

const $ = (id) => document.getElementById(id);
const DRAG_PX = 40;   // horizontal travel that counts as a swipe
const TAP_PX = 10;    // more travel than this is not a tap
const LAUNCH_MS = 160; // a launch waits this long, so the press shows first

// Test hooks. debug.noLaunch (set once ready) makes a launch only record its
// URL in `launched` and stay launching until the next pageshow, as if the game
// had been opened and left with the browser's Back.
window.__arcade = { ready: false, state: null, lastAction: null, launched: null, frontIndex: () => null, pickAt: () => null };

// three r186 renders with WebGL 2 only: a WebGL 1-only browser gets the list.
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

// Marquees are drawn to canvas once, so Bungee must be ready first. Never
// blocks for good: without it the marquees use the fallback face.
async function bungeeReady() {
  const face = '40px Bungee';
  try {
    await document.fonts.load(face);
    if (document.fonts.check(face)) return;
    await document.fonts.ready;
    if (document.fonts.check(face)) return;
  } catch { /* fall through */ }
  console.warn('Arcade: Bungee did not load; marquees use a fallback face.');
}

let warned = false;
function fallBack(reason) {
  root.classList.remove('has-3d', 'loading-3d', 'shot-close');
  window.__arcade.ready = false;
  if (!warned) {
    warned = true;
    console.warn('Arcade: 3D carousel unavailable, showing the game list.', reason ?? '');
  }
}

async function boot() {
  const games = readGames($('games'));
  const importMaps = typeof HTMLScriptElement.supports === 'function' && HTMLScriptElement.supports('importmap');
  if (!importMaps || !games.length || !webglAvailable()) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = $('stage'), canvas = $('scene'), loading = $('loading');
  root.classList.add('loading-3d');
  loading.hidden = false;

  await bungeeReady();
  const { createArcadeScene } = await import('./scene.js');
  const scene = await createArcadeScene(canvas, games, {
    reducedMotion,
    onProgress: (loaded, total) => { loading.textContent = `Loading cabinets ${loaded} of ${total}`; },
  });

  const controller = new AbortController();
  const on = (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal: controller.signal });
  let state = initialState(games.length);
  let alive = true;
  const observer = new ResizeObserver(() => { if (alive) scene.resize(); });

  function shutdown(reason) {
    if (!alive) return;
    alive = false;
    controller.abort();
    observer.disconnect();
    fallBack(reason);
    try { scene.dispose(); } catch { /* the context is already gone */ }
  }
  scene.onLost(() => shutdown('WebGL context lost'));

  // --- DOM pieces ------------------------------------------------------------

  const els = {
    prev: $('prev'), next: $('next'), stepup: $('stepup'), back: $('back'),
    title: $('info-title'), badge: $('info-badge'), blurb: $('info-blurb'),
    controls: $('info-controls'), tags: $('info-tags'), play: $('info-play'),
    announce: $('announce'),
  };
  const gameLinks = [...$('games').querySelectorAll('.game-link')];

  const single = games.length < 2;
  for (const el of [els.prev, els.next]) el.hidden = single;

  function renderInfo(g) {
    els.title.textContent = g.title;
    els.badge.hidden = !g.isNew;
    els.blurb.textContent = g.blurb;
    els.blurb.hidden = !g.blurb;
    if (g.controls) {
      const label = document.createElement('strong');
      label.textContent = 'Controls';
      els.controls.replaceChildren(label, ` ${g.controls}`);
    } else {
      els.controls.replaceChildren();
    }
    els.controls.hidden = !g.controls;
    els.tags.replaceChildren(...g.tags.map((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      return li;
    }));
    els.tags.hidden = !g.tags.length;
    els.play.href = g.href;
    els.play.textContent = `Play ${g.marquee}`;
  }

  // --- State changes ---------------------------------------------------------

  function apply(next) {
    if (!alive || launching) return;
    const prevShot = state.shot;
    const focused = document.activeElement;
    state = next;
    window.__arcade.state = state;
    scene.show(state);
    const close = state.shot === 'close';
    root.classList.toggle('shot-close', close);
    const g = games[state.index];
    renderInfo(g);
    els.announce.textContent = close ? `${g.title}. Play is next.` : g.title;
    // Step up and Back come and go with the shot: Step up hands focus to
    // Play (so it is next, as the announcement says), Back to Step up.
    if (prevShot !== state.shot) {
      if (focused === els.stepup && close) els.play.focus();
      if (focused === els.back && !close) els.stepup.focus();
    }
    // A focused game in the list follows the turn, so its chip and Enter
    // are the front game's.
    const link = gameLinks.indexOf(document.activeElement);
    if (link >= 0 && link !== state.index) gameLinks[state.index]?.focus();
    if (hoverAt && !hoverFrame) hoverFrame = requestAnimationFrame(updateCursor);
  }

  // --- Controls --------------------------------------------------------------

  on(els.prev, 'click', () => apply(turn(state, -1)));
  on(els.next, 'click', () => apply(turn(state, 1)));
  on(els.stepup, 'click', () => apply(stepUp(state)));
  on(els.back, 'click', () => apply(back(state)));

  on(document, 'keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
    // Nothing else happens once a game is launching.
    if (launching) { e.preventDefault(); return; }
    const active = document.activeElement;
    const onPage = !active || active === document.body || active === stage;
    // Stepped up, Space on Play or a game link plays, as Enter does.
    const playLink = active === els.play || gameLinks.includes(active);
    if (e.key === ' ' && playLink && state.shot === 'close') {
      e.preventDefault();
      if (!e.repeat) act('play');
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (single) return;
      e.preventDefault();
      apply(turn(state, e.key === 'ArrowRight' ? 1 : -1));
    } else if ((e.key === 'Enter' || e.key === ' ') && onPage) {
      // Always START (or step up): never whatever the mouse last hovered.
      e.preventDefault();
      if (e.repeat) return;
      if (state.shot === 'ring') apply(stepUp(state));
      else act('play');
    } else if (e.key === 'Escape' && state.shot === 'close') {
      apply(back(state));
    }
  });

  // Taps and horizontal drags on the canvas.
  let press = null;
  on(canvas, 'pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture?.(e.pointerId);
  });
  on(canvas, 'pointercancel', () => { press = null; });
  on(canvas, 'pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    press = null;
    if (launching) return;
    if (Math.abs(dx) >= DRAG_PX && Math.abs(dx) > Math.abs(dy)) {
      apply(turn(state, dx < 0 ? 1 : -1));
    } else if (Math.hypot(dx, dy) <= TAP_PX) {
      tap(e.clientX, e.clientY);
    }
  });

  // In the close shot a tap works the front cabinet's controls; a tap on the
  // cabinet off every control does nothing; a tap off the cabinet goes back.
  // In the ring shot a tap on a side cabinet turns to it, and on the front one
  // or the STEP UP decal in front of it steps up.
  function tap(x, y) {
    if (state.shot === 'close') {
      const action = scene.pickControl(x, y);
      if (action) act(action);
      else if (!scene.hitsFront(x, y)) apply(back(state));
      return;
    }
    const i = scene.pickAt(x, y);
    if (i === null) {
      if (scene.hitsDecal(x, y)) apply(stepUp(state));
      return;
    }
    apply(i === state.index ? stepUp(state) : goTo(state, i));
  }

  // A cabinet control's action, with its press shown on the cabinet first.
  function act(action) {
    if (launching) return;
    window.__arcade.lastAction = action;
    scene.press(action);
    if (action === 'play') launch();
    else if (action === 'back') apply(back(state));
    else if (action === 'prev' || action === 'next') apply(turn(state, action === 'next' ? 1 : -1));
  }

  // Goes to the front game the way its Play link does (games/<slug>/,
  // resolved against the page), a moment after the press so it shows.
  let launching = false;
  function launch() {
    launching = true;
    const href = els.play.href;
    setTimeout(() => {
      if (window.__arcade.debug?.noLaunch) window.__arcade.launched = href;
      else window.location.assign(href);
    }, LAUNCH_MS);
  }
  // Coming back from a game through the history restores this page as it was.
  on(window, 'pageshow', () => { launching = false; });

  // Desktop: a pointer cursor over whatever a click would work.
  let hoverAt = null, hoverFrame = 0;
  on(canvas, 'pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    hoverAt = { x: e.clientX, y: e.clientY };
    if (!hoverFrame) hoverFrame = requestAnimationFrame(updateCursor);
  });
  on(canvas, 'pointerleave', () => { hoverAt = null; canvas.style.cursor = ''; });
  function updateCursor() {
    hoverFrame = 0;
    if (!alive || !hoverAt) return;
    const { x, y } = hoverAt;
    const live = state.shot === 'close'
      ? scene.pickControl(x, y, { remember: false }) !== null
      : scene.pickAt(x, y) !== null || scene.hitsDecal(x, y);
    canvas.style.cursor = live ? 'pointer' : '';
  }

  // Focus chips: a focused control shows by the cabinet control it matches
  // (CSS draws it from --chip-x, --chip-y and data-chip), followed each frame
  // while it has focus, so it tracks the turn and the dolly.
  function chipSpot(el) {
    const close = state.shot === 'close';
    if (el === els.prev) return close ? ['stick', 'left'] : ['side-left', 'left'];
    if (el === els.next) return close ? ['stick', 'right'] : ['side-right', 'right'];
    if (el === els.back) return ['back', 'above'];
    if (el === els.stepup) return ['decal', 'above'];
    if (el === els.play) return close ? ['start', 'above'] : ['screen', 'above'];
    if (gameLinks.includes(el)) return close ? ['start', 'above'] : ['screen', 'above'];
    return null;
  }
  let chipFrame = 0;
  function placeChip() {
    chipFrame = 0;
    const el = document.activeElement;
    const spot = alive && el && chipSpot(el);
    if (!spot) return;
    const p = scene.anchor(spot[0]);
    if (p) {
      el.dataset.chip = spot[1];
      el.style.setProperty('--chip-x', `${p.x}px`);
      el.style.setProperty('--chip-y', `${p.y}px`);
      // Keep the whole chip on screen.
      const r = el.getBoundingClientRect(), m = 8;
      const dx = Math.max(m - r.left, 0) - Math.max(r.right - (innerWidth - m), 0);
      const dy = Math.max(m - r.top, 0) - Math.max(r.bottom - (innerHeight - m), 0);
      if (dx || dy) {
        el.style.setProperty('--chip-x', `${p.x + dx}px`);
        el.style.setProperty('--chip-y', `${p.y + dy}px`);
      }
    }
    chipFrame = requestAnimationFrame(placeChip);
  }
  on(document, 'focusin', (e) => {
    if (!chipSpot(e.target)) return;
    // A game in the list comes round to the front when it gets focus.
    const i = gameLinks.indexOf(e.target);
    if (i >= 0 && i !== state.index) apply(goTo(state, i));
    if (!chipFrame) placeChip();
  });
  on(document, 'focusout', () => {
    cancelAnimationFrame(chipFrame);
    chipFrame = 0;
  });

  // --- Ready -----------------------------------------------------------------

  observer.observe(stage);
  root.classList.add('has-3d');
  root.classList.remove('loading-3d');
  loading.hidden = true;
  scene.resize();
  apply(state);
  Object.assign(window.__arcade, {
    ready: true,
    frontIndex() {
      const r = canvas.getBoundingClientRect();
      return alive ? scene.pickAt(r.left + r.width / 2, r.top + r.height / 2) : null;
    },
    pickAt: (x, y) => (alive ? scene.pickAt(x, y) : null),
    pickControl: (x, y) => (alive ? scene.pickControl(x, y) : null),
    press: (action) => { if (alive) scene.press(action); },
    launchDelay: LAUNCH_MS,
    debug: scene.debug,   // test-only: camera, ring, cabinets
  });
}

boot().catch((err) => fallBack(err));
