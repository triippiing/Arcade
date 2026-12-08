// Task 5: room, lamp, ring and the two camera shots, on a standalone test
// page (tools/e2e/scene.html) with five fixture games. Runs on desktop and
// phone.
import { test, expect } from '@playwright/test';

const PAGE = 'tools/e2e/scene.html';
const COUNT = 5;
const ringAngle = (step) => (-step * 2 * Math.PI) / COUNT;

async function open(page, query = '') {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(PAGE + query);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  return errors;
}

const offCentre = (p) => Math.abs(p.x - p.w / 2) / p.w;

test('front cabinet is centred', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.scene.show({ step: 0, index: 0, shot: 'ring' }));
  await page.waitForTimeout(1000);
  expect(offCentre(await page.evaluate(() => window.project(0)))).toBeLessThanOrEqual(0.05);
  expect(await page.evaluate(() => window.progress.at(-1))).toEqual([COUNT, COUNT]);
  await page.screenshot({ path: `test-results/scene-ring-${test.info().project.name}.png` });
  expect(errors).toEqual([]);
});

test('turn brings the next cabinet to the front', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.scene.show({ step: 1, index: 1, shot: 'ring' }));
  await page.waitForTimeout(1000);
  expect(offCentre(await page.evaluate(() => window.project(1)))).toBeLessThanOrEqual(0.05);
  expect(offCentre(await page.evaluate(() => window.project(0)))).toBeGreaterThan(0.1);
});

// The step-up shot stands at the cabinet with eyes level with the screen and
// frames the whole cabinet head: the marquee's top edge, both side edges and
// the joystick and buttons, with the CRT still the largest thing in view.
const inside = (p, w, h) => p.z < 1 && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;

async function closeShot(page, query = '?reduced=1') {
  await open(page, query);
  await page.evaluate(() => { window.scene.resize(); window.scene.show({ step: 0, index: 0, shot: 'close' }); });
  await page.evaluate(() => window.frame());
  return page.evaluate(() => ({ r: window.screenRect(0), f: window.closeFrame(0), pitch: window.cameraPitch() }));
}

function expectFramed({ r, f, pitch }) {
  const portrait = f.w < f.h;
  expect(Math.abs(pitch)).toBeLessThanOrEqual(0.12);
  expect(r.minX).toBeGreaterThanOrEqual(0);
  expect(r.minY).toBeGreaterThanOrEqual(0);
  expect(r.maxX).toBeLessThanOrEqual(r.w);
  expect(r.maxY).toBeLessThanOrEqual(r.h);
  const parts = [['marquee top', f.marqueeTop], ['side edge', f.sides], ['control', f.controls], ['panel front', f.panel]];
  // Portrait: the coin slots (a play control) are in the close shot too.
  if (portrait) parts.push(['coin slot', f.coin]);
  for (const [name, pts] of parts) {
    for (const p of pts) expect(inside(p, f.w, f.h), `${name} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`).toBe(true);
  }
  for (const p of f.marqueeTop) expect(p.y).toBeLessThan(r.minY);
  for (const p of f.controls) expect(p.y).toBeGreaterThan(r.maxY);
  const left = Math.min(...f.sides.map((p) => p.x)), right = Math.max(...f.sides.map((p) => p.x));
  expect(left).toBeLessThan(r.minX);
  expect(right).toBeGreaterThan(r.maxX);
}

test('close shot frames the cabinet head at eye level', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.scene.show({ step: 0, index: 0, shot: 'close' }));
  await page.waitForTimeout(1000);
  // The camera moves only on rendered frames: let one land after the dolly ends.
  await page.evaluate(() => window.frame());
  const shot = await page.evaluate(() => ({ r: window.screenRect(0), f: window.closeFrame(0), pitch: window.cameraPitch() }));
  expectFramed(shot);
  const { r } = shot;
  // The CRT stays the focus: a quarter of a landscape canvas's width, over
  // half a portrait one's.
  expect((r.maxX - r.minX) / r.w).toBeGreaterThanOrEqual(r.w > r.h ? 0.24 : 0.55);
  await page.screenshot({ path: `test-results/scene-close-${test.info().project.name}.png` });
  expect(errors).toEqual([]);
});

// The page's sizes: the whole cabinet head and control panel (and, portrait,
// the coin slots) in the full canvas.
for (const [w, h] of [[1280, 800], [1440, 900], [1920, 1080], [390, 844], [360, 740], [667, 375], [844, 390]]) {
  test(`close shot frames the head and panel at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const shot = await closeShot(page);
    expectFramed(shot);
    const { r } = shot;
    // Height binds in landscape, so the glass's share of the width falls as
    // the screen widens: over 2:1 (a phone on its side) it is about 17%.
    expect((r.maxX - r.minX) / r.w).toBeGreaterThanOrEqual(w < h ? 0.55 : w / h > 2 ? 0.16 : 0.2);
  });
}

test('pickAt finds a side cabinet', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.scene.show({ step: 0, index: 0, shot: 'ring' }));
  await page.waitForTimeout(1000);
  const c = await page.evaluate(() => window.clientOf(1));
  expect(await page.evaluate(({ x, y }) => window.scene.pickAt(x, y), c)).toBe(1);
  const f = await page.evaluate(() => window.clientOf(0));
  expect(await page.evaluate(({ x, y }) => window.scene.pickAt(x, y), f)).toBe(0);
  expect(await page.evaluate(() => window.scene.pickAt(2, 2))).toBeNull();
});

test('reduced motion is instant', async ({ page }) => {
  await open(page, '?reduced=1');
  await page.evaluate(() => window.scene.show({ step: 2, index: 2, shot: 'close' }));
  await page.evaluate(() => window.frame());
  const first = await page.evaluate(() => ({ a: window.ringAngle(), cam: window.cameraPose() }));
  expect(first.a).toBeCloseTo(ringAngle(2), 6);
  await page.waitForTimeout(600);
  const later = await page.evaluate(() => ({ a: window.ringAngle(), cam: window.cameraPose() }));
  expect(later.a).toBeCloseTo(first.a, 6);
  later.cam.forEach((v, k) => expect(v).toBeCloseTo(first.cam[k], 6));
  const r = await page.evaluate(() => window.screenRect(2));
  expect((r.maxX - r.minX) / r.w).toBeGreaterThanOrEqual(0.22);
});

test('retarget mid-turn does not jump', async ({ page }) => {
  await open(page);
  const timed = await page.evaluate(() => window.sample(1300, [
    { t: 0, state: { step: 1, index: 1, shot: 'ring' } },
    { t: 200, state: { step: 2, index: 2, shot: 'ring' } },
  ]));
  const samples = timed.map(([, a]) => a);
  const target = ringAngle(2);
  // Monotonic (decreasing) until the angle first reaches step 2; after that
  // only the slight overshoot settling back is allowed.
  const reach = samples.findIndex((a) => a <= target + 1e-6);
  expect(reach).toBeGreaterThan(0);
  for (let k = 1; k <= reach; k++) expect(samples[k]).toBeLessThanOrEqual(samples[k - 1] + 1e-9);
  // No leap: angular speed between frames stays bounded (frames are slow and
  // uneven under headless software GL, so bound speed, not step size). A
  // two-slot turn at about 0.7 s peaks near 5 rad/s; a jump reads far higher.
  const speeds = timed.slice(1).map(([t, a], k) => Math.abs(a - timed[k][1]) / Math.max(1e-3, (t - timed[k][0]) / 1000));
  expect(Math.max(...speeds)).toBeLessThan(9);
  // Settles on step 2 with at most a slight overshoot.
  expect(samples.at(-1)).toBeCloseTo(target, 2);
  expect(Math.min(...samples)).toBeGreaterThan(target - 0.1 * (2 * Math.PI / COUNT) * 2);
});

for (const [w, h] of [[390, 844], [390, 520]]) {
  test(`portrait ring shot keeps the front cabinet large at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await page.evaluate(() => { window.scene.resize(); window.scene.show({ step: 0, index: 0, shot: 'ring' }); });
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => window.cabinetHeightFrac(0))).toBeGreaterThanOrEqual(0.3);
    expect(offCentre(await page.evaluate(() => window.project(0)))).toBeLessThanOrEqual(0.05);
    await page.screenshot({ path: `test-results/scene-ring-${w}x${h}-${test.info().project.name}.png` });
  });
}

// The front cabinet stays the subject: at least a third of the height, with
// the whole lamp shade in frame above it.
test('landscape ring shot keeps the front cabinet large', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, '?reduced=1');
  await page.evaluate(() => { window.scene.resize(); window.scene.show({ step: 0, index: 0, shot: 'ring' }); });
  await page.evaluate(() => window.frame());
  expect(await page.evaluate(() => window.cabinetHeightFrac(0))).toBeGreaterThanOrEqual(0.33);
  expect(offCentre(await page.evaluate(() => window.project(0)))).toBeLessThanOrEqual(0.05);
});

// Spec: the carousel shot has the whole ring and lamp in frame, one visible
// fixture overhead. Landscape keeps the whole shade and the front cabinet's
// foot in the canvas.
for (const [w, h] of [[1280, 720], [960, 520], [1440, 560], [1440, 900], [1920, 1080]]) {
  test(`landscape ring shot shows the lamp fixture at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '?reduced=1');
    await page.evaluate(() => { window.scene.resize(); window.scene.show({ step: 0, index: 0, shot: 'ring' }); });
    await page.evaluate(() => window.frame());
    const rim = await page.evaluate(() => window.lampRim());
    expect(rim.behind).toBe(false);
    expect(rim.minY).toBeGreaterThanOrEqual(0);
    expect(rim.maxY).toBeLessThanOrEqual(rim.h);
    expect(rim.minX).toBeGreaterThanOrEqual(0);
    expect(rim.maxX).toBeLessThanOrEqual(rim.w);
    // The shade's cap (0.38 m above the rim) is in frame too.
    const capY = await page.evaluate(() => {
      const { camera, lamp } = window.scene.debug;
      camera.updateMatrixWorld();
      lamp.updateWorldMatrix(true, false);
      const v = lamp.localToWorld(lamp.position.clone().set(0, 0.38, 0)).project(camera);
      return (1 - v.y) / 2 * document.getElementById('scene').clientHeight;
    });
    expect(capY).toBeGreaterThanOrEqual(0);
    const foot = await page.evaluate(() => {
      const { camera, cabinets } = window.scene.debug;
      const v = cabinets[0].localToWorld(cabinets[0].position.clone().set(0, 0, 0.3)).project(camera);
      return (1 - v.y) / 2 * document.getElementById('scene').clientHeight;
    });
    expect(foot).toBeLessThanOrEqual(h);
    expect(await page.evaluate(() => window.cabinetHeightFrac(0))).toBeGreaterThanOrEqual(0.3);
  });
}

// Grounding: a PMREM environment from a softbox scene gives the glossy paint,
// plastic and chrome something to reflect.
test('scene has an environment map', async ({ page }) => {
  await open(page, '?reduced=1');
  const env = await page.evaluate(() => {
    const e = window.scene.debug.ring.parent.environment;
    return { isTexture: !!e?.isTexture, mapping: e?.mapping };
  });
  expect(env.isTexture).toBe(true);
});

// The environment must not wash out the picture: the CRT's centre-to-edge
// contrast and the marquee title's contrast stay within 10% of what they were
// at 0e757cb (no environment), measured in the close shot with reduced motion.
const BASELINE = { '1280x800': { crt: 1.564, marquee: 6.10 }, '390x844': { crt: 1.711, marquee: 6.04 } };
for (const [size, base] of Object.entries(BASELINE)) {
  test(`crt and marquee keep contrast at ${size}`, async ({ page }) => {
    const [w, h] = size.split('x').map(Number);
    await page.setViewportSize({ width: w, height: h });
    await open(page, '?reduced=1');
    await page.evaluate(() => {
      window.scene.resize();
      window.scene.debug.setAttract('cover');
      window.scene.show({ step: 0, index: 0, shot: 'close' });
    });
    await page.evaluate(() => window.frame());
    const c = await page.evaluate(() => window.pictureContrast(0));
    expect(c.crt).toBeGreaterThanOrEqual(base.crt * 0.9);
    expect(c.marquee).toBeGreaterThanOrEqual(base.marquee * 0.9);
  });
}

// Attract mode carries the how-to-play (spec Amendment 2a): the front CRT's
// HOW TO PLAY pages are legible in the close shot. Every body line (blurb and
// controls), measured through the CRT's barrel at both ends, is at least
// 8 CSS px tall (cap height) on a laptop and 6 on the smallest phone. Checked
// on every page of FCM5 (two pages), Mini Golf (the longest blurb) and Apple
// Bobbing (the densest page, set at the smallest size). No strip.
for (const [w, h, min] of [[1280, 800, 8], [360, 740, 6]]) {
  test(`how-to-play page text cap height at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '?reduced=1');
    await page.evaluate(() => window.scene.resize());
    for (const step of [0, 1, 3]) {
      const pages = await page.evaluate((s) => window.scene.debug.cabinets[s].userData.attract.howtoPages, step);
      for (let sub = 0; sub < pages; sub++) {
        await page.evaluate(([s, k]) => {
          window.scene.debug.setAttract('howto', k);
          window.scene.show({ step: s, index: s, shot: 'close' });
        }, [step, sub]);
        await page.evaluate(() => window.frame());
        const t = await page.evaluate((s) => window.howToText(s), step);
        const where = `game ${step} page ${sub + 1}/${pages} at ${JSON.stringify(t.at)}, size ${t.fontSize}`;
        expect(t.kind, where).toBe('howto');
        expect(t.page, where).toBe(sub + 1);
        expect(t.lines, where).toBeGreaterThan(0);
        expect(t.cap, where).toBeGreaterThanOrEqual(min);
        expect(t.truncated, where).toBe(false);
      }
    }
    // And a page filled to the foot at BODY_MIN, the worst a page can be.
    await page.evaluate(() => {
      window.scene.debug.setAttract('howto', 0);
      window.scene.show({ step: 0, index: 0, shot: 'close' });
    });
    const full = await page.evaluate(() => window.fullPageAtMin(0));
    expect(full.fontSize).toBe(full.min);
    expect(full.lines).toBeGreaterThanOrEqual(6);
    await page.evaluate(() => window.frame());
    const t = await page.evaluate(() => window.howToText(0));
    expect(t.cap, `full page at BODY_MIN, worst line at ${JSON.stringify(t.at)}`).toBeGreaterThanOrEqual(min);
  });
}

test('attract mode cycles, out of step round the ring, and can be forced', async ({ page }) => {
  await open(page);
  const pages = () => page.evaluate(() => window.scene.debug.cabinets.map((_, i) => window.scene.debug.attract(i)));
  // Neighbours run 2.3 s apart (carousel-state unit tests check the timing):
  // within 3 s some CRT has switched page.
  const first = (await pages()).join();
  await page.waitForTimeout(3000);
  expect((await pages()).join()).not.toBe(first);
  await page.evaluate(() => window.scene.debug.setAttract('howto'));
  await page.evaluate(() => window.frame());
  expect(new Set(await pages())).toEqual(new Set(['howto']));
  const kind = await page.evaluate(() => window.scene.debug.cabinets[2].userData.screen.material.uniforms.uMap.value.userData.kind);
  expect(kind).toBe('howto');
  await page.evaluate(() => window.scene.debug.setAttract('cover'));
  await page.evaluate(() => window.frame());
  expect(new Set(await pages())).toEqual(new Set(['cover']));
  await page.evaluate(() => window.scene.debug.setAttract(null));
  await page.evaluate(() => window.frame());
  const resumed = (await pages()).join();
  await page.waitForTimeout(3000);
  expect((await pages()).join()).not.toBe(resumed);
});

// Reduced motion: the render loop stays idle, and a timer renders just the
// frames where a page switches.
test('attract mode under reduced motion renders only at switches', async ({ page }) => {
  await open(page, '?reduced=1');
  const state = () => page.evaluate(() => ({
    frames: window.scene.debug.frames,
    pages: window.scene.debug.cabinets.map((c) => `${c.userData.attract.page}${c.userData.attract.sub}`).join(),
    t: performance.now() / 1000,
  }));
  const s0 = await state();
  await page.waitForTimeout(3000);
  const s1 = await state();
  // Switches due in the window, from the same timing the scene uses: at most
  // one render each (cabinets switching together share one).
  const due = await page.evaluate(async ([t0, t1]) => {
    const { nextAttractSwitch } = await import('../../assets/js/carousel-state.js');
    const pages = window.scene.debug.cabinets.map((c) => c.userData.attract.howtoPages);
    let n = 0;
    for (let t = t0; ; n++) { t += nextAttractSwitch(t, pages.length, pages) + 1e-6; if (t > t1) break; }
    return n;
  }, [s0.t, s1.t]);
  expect(due).toBeGreaterThanOrEqual(1);
  expect(s1.pages).not.toBe(s0.pages);
  expect(s1.frames - s0.frames).toBeGreaterThanOrEqual(1);
  // +1: the timer fires 30 ms after a switch, so one just before the window can land in it.
  expect(s1.frames - s0.frames).toBeLessThanOrEqual(due + 1);
});

// Stepped up, the front CRT holds each HOW TO PLAY page about 9 s (the ring
// keeps 5 s; carousel-state unit tests check the cycle itself). Under reduced
// motion the switch timer follows the close clock.
test('close shot holds the front how-to pages longer', async ({ page }) => {
  await open(page, '?reduced=1');
  const clocks = () => page.evaluate(() => window.scene.debug.cabinets.map((_, i) => window.scene.debug.attractClock(i).howto));
  expect(new Set(await clocks())).toEqual(new Set([5]));
  await page.evaluate(() => window.scene.show({ step: 1, index: 1, shot: 'close' }));
  expect(await clocks()).toEqual([5, 9, 5, 5, 5]);
  // The stick moves the long hold with the front game.
  await page.evaluate(() => window.scene.show({ step: 2, index: 2, shot: 'close' }));
  expect(await clocks()).toEqual([5, 5, 9, 5, 5]);
  // Timed through the cycle: on the front cabinet, page switches 6 s apart
  // (cover) and 9 s apart (how-to), with no jump when the clock changed.
  const gaps = await page.evaluate(async () => {
    const { attractAt } = await import('../../assets/js/carousel-state.js');
    const c = window.scene.debug.cabinets[2].userData.attract.howtoPages;
    const clock = window.scene.debug.attractClock(2);
    const key = (t) => { const a = attractAt(2, t, { pages: c, clock, reducedMotion: true }); return `${a.page}${a.sub}`; };
    const t0 = performance.now() / 1000, out = [];
    let last = key(t0), at = null;
    for (let t = t0; t < t0 + 40 && out.length < 4; t += 0.05) {
      const k = key(t);
      if (k !== last) { out.push([last, at === null ? null : +(t - at).toFixed(1)]); at = t; last = k; }
    }
    return out.slice(1);
  });
  for (const [pageKey, gap] of gaps) expect(Math.abs(gap - (pageKey === 'cover0' ? 6 : 9)), `${pageKey} ${gap}`).toBeLessThanOrEqual(0.1);
  await page.evaluate(() => window.scene.show({ step: 2, index: 2, shot: 'ring' }));
  expect(new Set(await clocks())).toEqual(new Set([5]));
});

// The arcade room round the ring (Task 2): the shell is built, the fog is
// exponential and camera-relative, and STEP UP sits on its own dark mat.
test('room is built', async ({ page }) => {
  const errors = await open(page, '?reduced=1');
  const room = await page.evaluate(() => {
    const { room, scene } = window.scene.debug;
    const decal = scene.getObjectByName('step-up');
    const mat = scene.getObjectByName('step-up-mat');
    scene.updateMatrixWorld(true);
    const at = (o) => o && o.getWorldPosition(o.position.clone()).toArray();
    return {
      children: room?.group?.children.length ?? 0,
      inScene: room?.group?.parent === scene,
      exp2: !!scene.fog?.isFogExp2,
      mat: mat?.isMesh ? at(mat) : null,
      decal: at(decal),
    };
  });
  expect(room.children).toBeGreaterThan(0);
  expect(room.inScene).toBe(true);
  expect(room.exp2).toBe(true);
  expect(room.mat).not.toBeNull();
  expect(Math.abs(room.mat[0] - room.decal[0])).toBeLessThan(0.01);
  expect(Math.abs(room.mat[2] - room.decal[2])).toBeLessThan(0.01);
  expect(room.mat[1]).toBeLessThan(room.decal[1]);
  expect(errors).toEqual([]);
});

// Fog follows the camera: the portrait ring shot pulls back further, but the
// front marquee must not lose more than a tenth of its landscape contrast
// against the fog. Measured as the marquee's mean over the fog colour
// (marqueeOverFog): pictureContrast's title-stroke ratio falls with the
// marquee's size alone, fog or none, in a phone's ring shot.
test('portrait ring shot does not fog the front cabinet', async ({ page }) => {
  await open(page, '?reduced=1');
  const marquee = {};
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => {
      window.scene.resize();
      window.scene.debug.setAttract('cover');
      window.scene.show({ step: 0, index: 0, shot: 'ring' });
    });
    await page.evaluate(() => window.frame());
    marquee[w] = await page.evaluate(() => window.marqueeOverFog(0));
  }
  expect(marquee[360]).toBeGreaterThanOrEqual(0.9 * marquee[1280]);
});

// Grounding (Task 3): the room's live lights stay in budget, the three CRT
// lights follow the front, and nothing in the air moves under reduced motion.
test('live lights stay in budget', async ({ page }) => {
  const errors = await open(page, '?reduced=1');
  const lights = await page.evaluate(() => {
    const { scene, room } = window.scene.debug;
    const mine = new Set([...room.lights.rim, ...room.lights.crt]);
    const points = [];
    scene.traverse((o) => { if (o.isPointLight) points.push(o); });
    return { points: points.length, stray: points.filter((p) => !mine.has(p)).length, rim: room.lights.rim.length, crt: room.lights.crt.length };
  });
  expect(lights.points).toBeLessThanOrEqual(5);
  expect(lights.stray).toBe(0);
  expect(lights.rim).toBe(2);
  expect(lights.crt).toBeGreaterThan(0);
  expect(lights.crt).toBeLessThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('crt lights follow the front', async ({ page }) => {
  await open(page, '?reduced=1');
  await page.evaluate(() => window.scene.show({ step: 2, index: 2, shot: 'ring' }));
  await page.evaluate(() => window.frame());
  const near = await page.evaluate(() => {
    const { room, cabinets, scene } = window.scene.debug;
    scene.updateMatrixWorld(true);
    const screens = cabinets.map((c) => c.userData.screen.getWorldPosition(c.position.clone()));
    return room.lights.crt.map((l) => {
      const p = l.getWorldPosition(l.position.clone());
      const d = screens.map((s) => s.distanceTo(p));
      const i = d.indexOf(Math.min(...d));
      return { i, d: d[i], on: l.intensity > 0 };
    });
  });
  expect(near.length).toBe(3);
  for (const n of near) {
    expect([1, 2, 3]).toContain(n.i);
    expect(n.d).toBeLessThanOrEqual(1.5);
  }
  expect(new Set(near.map((n) => n.i))).toEqual(new Set([1, 2, 3]));
  // The front cabinet's light is lit.
  expect(near.find((n) => n.i === 2).on).toBe(true);
});

test('reduced motion keeps the haze still', async ({ page }) => {
  await open(page, '?reduced=1');
  const air = () => page.evaluate(() => {
    const { scene } = window.scene.debug;
    const mist = scene.getObjectByName('mist');
    const haze = scene.getObjectByName('haze');
    const dust = scene.getObjectByName('dust');
    return {
      mist: mist?.material.uniforms.uTime.value ?? null,
      haze: haze ? haze.children.map((s) => s.position.toArray().join()).join(';') : null,
      dust: dust ? dust.rotation.y : null,
    };
  });
  const a = await air();
  expect(a.mist).not.toBeNull();
  expect(a.haze).not.toBeNull();
  expect(a.dust).not.toBeNull();
  await page.waitForTimeout(1000);
  // Force a render, so a moving clock would show.
  await page.evaluate(() => window.scene.show({ step: 0, index: 0, shot: 'ring' }));
  await page.evaluate(() => window.frame());
  await page.evaluate(() => window.frame());
  expect(await air()).toEqual(a);
});

// The strip behind the front cabinet stays clear: no wall spill reaches into
// the quiet zone (+-0.2 rad round PI, 0.3 to 1.8 m up).
test('wall spill stays out of the quiet zone', async ({ page }) => {
  await open(page, '?reduced=1');
  const spills = await page.evaluate(async () => {
    const THREE = await import('three');
    const { inQuietZone, QUIET } = await import('../../assets/js/room-layout.js');
    const { scene } = window.scene.debug;
    scene.updateMatrixWorld(true);
    const out = [];
    scene.traverse((o) => {
      if (!o.name.startsWith('wall-spill')) return;
      const pos = o.geometry.attributes.position, v = new THREE.Vector3();
      let bad = 0;
      for (let k = 0; k < pos.count; k++) {
        v.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld);
        if (inQuietZone(Math.atan2(v.x, v.z)) && v.y > QUIET.low && v.y < QUIET.high) bad++;
      }
      out.push({ name: o.name, bad });
    });
    return out;
  });
  expect(spills.length).toBeGreaterThanOrEqual(5);
  for (const s of spills) expect(s.bad, s.name).toBe(0);
});
