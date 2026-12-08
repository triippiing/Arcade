// One classic 90s upright cabinet, built in code from an extruded side
// profile. Origin at floor centre, facing +Z. Profiles are [z, y] in metres.
import * as THREE from 'three';
import {
  HOW_TO_CARD, NORMAL_GAIN, drawHowToCard, drawHowToScreens, drawMarquee, drawMonogram, drawPanelArt, laminateRoughness,
  orangePeelNormal, satinRoughness, shade, stickerTexture, toColor,
} from './textures.js';
import { createCrtMaterial, createHaloMaterial, setScreenMap } from './crt.js';

export const CABINET = { height: 1.8, width: 0.66, depth: 0.8 };

const SIDE_T = 0.03;                          // side panel thickness
const INNER_W = CABINET.width - 2 * SIDE_T;   // front boards sit between the sides
const SCREEN = { w: 0.46, h: 0.345 };         // 4:3 tube face
const SCREEN_RECESS = 0.045;
const MARQUEE_INSET = 0.012;

// Side panel outline: kick, lower front, control panel, screen slope,
// marquee hood, sloped top, back.
const SIDE = [
  [0.30, 0], [0.30, 0.80], [0.40, 0.86], [0.40, 0.93], [0.20, 1.02], [0.07, 1.44],
  [0.17, 1.50], [0.20, 1.74], [0.18, 1.80], [-0.40, 1.74], [-0.40, 0],
];

// Shift a profile segment back along its outward normal.
function inset([z1, y1], [z2, y2], d) {
  const dz = z2 - z1, dy = y2 - y1, L = Math.hypot(dz, dy);
  const nz = dy / L, ny = -dz / L;
  return [[z1 - nz * d, y1 - ny * d], [z2 - nz * d, y2 - ny * d]];
}
const [SCREEN_A, SCREEN_B] = inset(SIDE[4], SIDE[5], SCREEN_RECESS);
const [MARQ_A, MARQ_B] = inset(SIDE[6], SIDE[7], MARQUEE_INSET);
const PANEL_A = [0.398, 0.93], PANEL_B = [0.20, 1.02];
const DOOR_A = [0.288, 0.115], DOOR_B = [0.288, 0.80];
const KICK_A = [0.275, 0], KICK_B = [0.275, 0.115];

// Front boards and box between the sides: kick plate recessed, lower front a
// little behind the side edges, control panel flush, screen deep in its bezel.
const INNER = [
  KICK_A, KICK_B, DOOR_A, DOOR_B, [0.398, 0.865], PANEL_A, PANEL_B,
  SCREEN_A, SCREEN_B, MARQ_A, MARQ_B, [0.178, 1.795], [-0.39, 1.735], [-0.39, 0],
];

const PALETTE = {
  trim: '#121113', bezel: '#09090b', steel: '#2b2c30', black: '#151417',
  chrome: '#c9ccd2', red: '#d42a2f', yellow: '#f2c21b', slot: '#ff5a1f',
};

function shapeOf(points) {
  const s = new THREE.Shape();
  points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  return s;
}

// Extrude a [z, y] profile across X, centred on x = cx, `width` wide.
function profileSlab(points, width, cx, bevel = 0.004) {
  const geo = new THREE.ExtrudeGeometry(shapeOf(points), {
    depth: width - 2 * bevel, steps: 1, curveSegments: 4,
    bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelOffset: -bevel, bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2 + bevel);
  geo.rotateY(-Math.PI / 2); // shape x -> world z, extrusion -> world x
  geo.translate(cx, 0, 0);
  return geo;
}

function roundedRect(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Plate in a face's local XY plane, `depth` thick towards +Z, optional hole.
function plate(shape, depth, bevel = 0.0015) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - 2 * bevel, 0.0005), curveSegments: 8,
    bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2,
  }).translate(0, 0, bevel);
}

// A group lying on the profile segment p1 -> p2: local +Y runs along it,
// local +Z is its outward normal, origin at its midpoint.
function face([z1, y1], [z2, y2]) {
  const g = new THREE.Group();
  g.position.set(0, (y1 + y2) / 2, (z1 + z2) / 2);
  g.rotation.x = Math.atan2(z2 - z1, y2 - y1);
  g.userData.length = Math.hypot(z2 - z1, y2 - y1);
  return g;
}

function mesh(geo, mat, shadows = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  return m;
}

// Cylinder standing out of a face along local +Z.
function post(r, h, mat, x, y, z0, segments = 24) {
  const m = mesh(new THREE.CylinderGeometry(r, r, h, segments).rotateX(Math.PI / 2), mat);
  m.position.set(x, y, z0 + h / 2);
  return m;
}

function sideStripes(color) {
  const geo = (pts) => {
    const g = new THREE.ShapeGeometry(shapeOf(pts));
    g.rotateY(-Math.PI / 2);
    return g;
  };
  const wide = geo([[-0.40, 0.16], [-0.40, 0.30], [0.30, 0.58], [0.30, 0.44]]);
  const thin = geo([[-0.40, 0.33], [-0.40, 0.355], [0.30, 0.635], [0.30, 0.61]]);
  const mat = (c) => new THREE.MeshStandardMaterial({
    color: c, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const out = new THREE.Group();
  const dark = mat(shade(color, -0.55)), light = mat('#efe6d6');
  for (const sx of [-1, 1]) {
    const x = sx * (CABINET.width / 2 + 0.0006);
    const a = mesh(wide, dark, false), b = mesh(thin, light, false);
    a.position.x = b.position.x = x;
    a.receiveShadow = b.receiveShadow = true;
    out.add(a, b);
  }
  return out;
}

function tMoulding(mat) {
  const group = new THREE.Group();
  for (const sx of [-1, 1]) {
    const x = sx * (INNER_W / 2 + SIDE_T / 2);
    const path = new THREE.CurvePath();
    for (let i = 0; i < SIDE.length - 1; i++) {
      const [z1, y1] = SIDE[i], [z2, y2] = SIDE[i + 1];
      path.add(new THREE.LineCurve3(new THREE.Vector3(x, y1, z1), new THREE.Vector3(x, y2, z2)));
    }
    group.add(mesh(new THREE.TubeGeometry(path, 700, 0.0125, 8, false), mat));
  }
  return group;
}


// The coin door. Its two lit coin slots, housings and reject buttons are one
// group (the coin control); the FREE PLAY sticker sits above them.
function coinDoor(steel, chrome, slotMats) {
  const g = new THREE.Group();
  g.add(mesh(plate(roundedRect(0.25, 0.30, 0.012), 0.01), steel));
  g.add(mesh(plate(roundedRect(0.226, 0.276, 0.008), 0.004, 0.001).translate(0, 0, 0.01), steel));
  const coin = new THREE.Group();
  coin.name = 'coin';
  for (const sx of [-1, 1]) {
    const housing = mesh(plate(roundedRect(0.058, 0.1, 0.008, sx * 0.055, 0.05), 0.012), chrome);
    housing.position.z = 0.012;
    const lit = mesh(new THREE.PlaneGeometry(0.034, 0.064), slotMats.glow, false);
    lit.position.set(sx * 0.055, 0.05, 0.0245);
    const slit = mesh(new THREE.PlaneGeometry(0.004, 0.04), slotMats.slit, false);
    slit.position.set(sx * 0.055, 0.052, 0.0250);
    const ret = post(0.009, 0.01, chrome, sx * 0.055, -0.03, 0.012, 16);
    coin.add(housing, lit, slit, ret);
  }
  g.add(coin, post(0.011, 0.012, chrome, 0, -0.1, 0.012, 20));
  const sticker = mesh(new THREE.PlaneGeometry(0.16, 0.04), new THREE.MeshStandardMaterial({
    map: stickerTexture(), roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2,
  }), false);
  sticker.name = 'sticker';
  sticker.receiveShadow = true;
  sticker.position.set(0, 0.118, 0.0142);
  sticker.raycast = () => {};
  g.add(sticker);
  return { group: g, coin };
}

// Arcade push button cap: domed, with a softly rounded rim. Origin at its
// middle (as the old cylinder's), so the close shot frames it the same and it
// can travel down along +Z.
const BUTTON = { r: 0.0165, h: 0.016 };
function buttonCapGeometry() {
  const { r, h } = BUTTON;
  const profile = [[0, 0], [r, 0], [r, h - 0.003], [r - 0.0015, h - 0.0006], [r * 0.7, h - 0.0004], [0, h - 0.0012]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 28).rotateX(Math.PI / 2).translate(0, 0, -h / 2);
}

// Joystick, START and BACK on the control panel, in the panel face's space
// (+Y up the slope, +Z out of it). The stick (shaft and ball) pivots at its
// foot; the dust washer stays put.
export const PANEL_LAYOUT = { stick: [-0.13, 0], start: [0.05, 0.012], back: [0.13, 0.03] };
function panelControls({ stickMat, startMat, backMat, black, chrome }) {
  const g = new THREE.Group();
  const [sx, sy] = PANEL_LAYOUT.stick;
  g.add(post(0.032, 0.004, black, sx, sy, 0.001));
  const stick = new THREE.Group();
  stick.name = 'stick';
  stick.position.set(sx, sy, 0.004);
  stick.add(post(0.006, 0.075, chrome, 0, 0, 0, 12));
  const ball = mesh(new THREE.SphereGeometry(0.022, 24, 16), stickMat);
  ball.position.set(0, 0, 0.086);
  stick.add(ball);
  g.add(stick);
  const capGeo = buttonCapGeometry();
  const button = ([x, y], mat, name) => {
    g.add(post(0.021, 0.007, black, x, y, 0.001));
    const cap = mesh(capGeo, mat);
    cap.name = name;
    cap.position.set(x, y, 0.001 + BUTTON.h / 2);
    g.add(cap);
    return cap;
  };
  const start = button(PANEL_LAYOUT.start, startMat, 'start');
  const back = button(PANEL_LAYOUT.back, backMat, 'back');
  return { group: g, stick, ball, start, back };
}

// Invisible pick targets round the small controls, so a finger finds them:
// about 44 CSS px at a phone's close shot, where the stick's ball is about
// 20 px. Each is a child of its control, so the parent walk finds the
// action. They never render (material.visible false) but still raycast.
// START and BACK sit 82 mm apart, so their discs (40 mm radius) do not meet.
export const PICK = { stick: 0.05, button: 0.04, coin: [0.17, 0.13] };
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
function proxy(geo, name) {
  const m = new THREE.Mesh(geo, proxyMat);
  m.name = name;
  m.castShadow = m.receiveShadow = false;
  return m;
}
function addPickProxies({ stick, start, back }, coin) {
  // The stick: a column from the panel to over the ball (stick space, +Z up it).
  const col = proxy(new THREE.CylinderGeometry(PICK.stick, PICK.stick, 0.115, 20).rotateX(Math.PI / 2), 'stick-pick');
  col.position.z = 0.115 / 2;
  stick.add(col);
  // START and BACK: a low disc round each cap (cap space, centred on the cap).
  for (const cap of [start, back]) {
    cap.add(proxy(new THREE.CylinderGeometry(PICK.button, PICK.button, 0.024, 24).rotateX(Math.PI / 2), `${cap.name}-pick`));
  }
  // The coin slots: one box over both housings (coin door space).
  const [w, h] = PICK.coin;
  const box = proxy(new THREE.BoxGeometry(w, h, 0.03), 'coin-pick');
  box.position.set(0, 0.035, 0.02);
  coin.add(box);
}

// Glossy moulded plastic. Emissive starts off; a pressed button lights by
// raising emissiveIntensity. Only the cabinet paint has a real clear coat
// (MeshPhysicalMaterial, the costly shader on phones): small glossy parts are
// standard materials, smoother and reflecting a little more of the room to
// read the same.
function glossyPlastic(color) {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.11, envMapIntensity: 2.2,
    emissive: color, emissiveIntensity: 0,
  });
}

// howTo: { blurb, controls, isNew, cabinet } for the how-to-play card (a game
// object will do).
export function buildCabinet({ color, marquee, cover = null, monogram = '', reducedMotion = false, howTo = null } = {}) {
  // Sprayed paint under a clear coat: satin base, glossy coat with a faint
  // orange-peel dimpling that breaks up the lamp's reflection.
  const peel = 0.35 / NORMAL_GAIN;
  const body = new THREE.MeshPhysicalMaterial({
    color: toColor(color), roughness: 1, roughnessMap: satinRoughness(), metalness: 0,
    clearcoat: 0.6, clearcoatRoughness: 0.14, clearcoatNormalMap: orangePeelNormal(),
    clearcoatNormalScale: new THREE.Vector2(peel, peel),
  });
  const trim = new THREE.MeshStandardMaterial({ color: PALETTE.trim, roughness: 0.3, envMapIntensity: 2.6 });
  const black = new THREE.MeshStandardMaterial({ color: PALETTE.black, roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: PALETTE.steel, roughness: 0.34, metalness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: PALETTE.chrome, roughness: 0.1, metalness: 1 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: PALETTE.bezel, roughness: 0.27, envMapIntensity: 2.2 });
  const slotMats = {
    glow: new THREE.MeshStandardMaterial({ color: PALETTE.slot, emissive: PALETTE.slot, emissiveIntensity: 1.8 }),
    slit: new THREE.MeshBasicMaterial({ color: '#120604' }),
  };

  const group = new THREE.Group();
  group.name = 'cabinet';

  // Body: two side panels and the box of front boards between them.
  for (const sx of [-1, 1]) {
    group.add(mesh(profileSlab(SIDE, SIDE_T, sx * (INNER_W / 2 + SIDE_T / 2)), body));
  }
  group.add(mesh(profileSlab(INNER, INNER_W, 0, 0.003), body));
  group.add(tMoulding(trim), sideStripes(color));

  // Kick plate.
  const kick = face(KICK_A, KICK_B);
  kick.add(mesh(plate(roundedRect(INNER_W - 0.01, kick.userData.length - 0.01, 0.004), 0.004), steel));
  group.add(kick);

  // Coin door.
  const door = face(DOOR_A, DOOR_B);
  const { group: doorParts, coin } = coinDoor(steel, chrome, slotMats);
  doorParts.position.y = -0.04;
  door.add(doorParts);
  group.add(door);

  // Control panel: worn laminate overlay with printed labels, the joystick,
  // START and BACK, and the how-to-play card.
  const panel = face(PANEL_A, PANEL_B);
  const OW = INNER_W - 0.02, OH = panel.userData.length - 0.02;
  const at = (x, y) => ({ u: (x + OW / 2) / OW, v: 1 - (y + OH / 2) / OH });
  const [stx, sty] = PANEL_LAYOUT.stick, [sbx, sby] = PANEL_LAYOUT.start, [bbx, bby] = PANEL_LAYOUT.back;
  const LABEL = 0.016 / OH;   // 16 mm type
  const labels = [
    { arrow: 'left', ...at(stx - 0.05, sty), size: LABEL },
    { arrow: 'right', ...at(stx + 0.05, sty), size: LABEL },
    { text: 'START', ...at(sbx - 0.075, sby), size: LABEL },
    { text: 'BACK', ...at(bbx + 0.058, bby), size: LABEL },
  ];
  const overlay = mesh(new THREE.PlaneGeometry(OW, OH), new THREE.MeshStandardMaterial({
    map: drawPanelArt(color, labels), roughness: 0.8, roughnessMap: laminateRoughness(),
  }));
  overlay.position.z = 0.0008;
  const controlSet = panelControls({
    stickMat: glossyPlastic(PALETTE.red), startMat: glossyPlastic(PALETTE.red), backMat: glossyPlastic(PALETTE.yellow),
    black, chrome,
  });
  // The card runs from just right of the stick to the panel's right edge,
  // between the buttons and the screen: the strip of panel every close shot
  // shows (the front of the panel falls below a laptop's frame).
  const printed = drawHowToCard({ cabinet: color, ...(howTo || {}) });
  const cardTex = new THREE.CanvasTexture(printed.canvas);
  cardTex.colorSpace = THREE.SRGBColorSpace;
  cardTex.anisotropy = 8;
  cardTex.userData = { kind: 'card', capHeightPx: printed.capHeightPx };
  const CARD_X0 = -0.1, CARD_X1 = OW / 2 - 0.008, CARD_W = CARD_X1 - CARD_X0;
  const CARD_H = (CARD_W * HOW_TO_CARD.h) / HOW_TO_CARD.w;
  const card = mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), new THREE.MeshStandardMaterial({
    map: cardTex, roughness: 0.4, envMapIntensity: 1.2,
    polygonOffset: true, polygonOffsetFactor: -2,
  }), false);
  card.name = 'how-to-play';
  card.receiveShadow = true;
  card.position.set((CARD_X0 + CARD_X1) / 2, OH / 2 - 0.004 - CARD_H / 2, 0.0012);
  card.raycast = () => {};
  panel.add(overlay, controlSet.group, card);
  group.add(panel);

  // Screen: bezel with a hole, the bulged CRT glass and its halo.
  const screenFace = face(SCREEN_A, SCREEN_B);
  const L = screenFace.userData.length;
  const bezelShape = roundedRect(INNER_W, L, 0.004);
  bezelShape.holes.push(roundedRect(SCREEN.w, SCREEN.h, 0.03));
  const bezel = mesh(plate(bezelShape, 0.006, 0.001), bezelMat);
  const map = cover || drawMonogram(monogram, color);
  const crt = createCrtMaterial(map, { reducedMotion });
  const glass = new THREE.PlaneGeometry(SCREEN.w, SCREEN.h, 32, 24);
  const pos = glass.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / (SCREEN.w / 2), v = pos.getY(i) / (SCREEN.h / 2);
    pos.setZ(i, 0.002 + 0.012 * (1 - u * u) * (1 - v * v));
  }
  glass.computeVertexNormals();
  const screen = new THREE.Mesh(glass, crt);
  screen.name = 'screen';
  // The tube's front glass: reflections only (black, added on top), so the
  // room shows in it at a glancing angle without greying the picture.
  const reflection = new THREE.Mesh(glass, new THREE.MeshStandardMaterial({
    color: 0x000000, roughness: 0.05, metalness: 0, envMapIntensity: 0.8,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1,
  }));
  reflection.name = 'screen-glass';
  reflection.raycast = () => {};
  screen.add(reflection);
  const haloSize = { w: SCREEN.w + 0.1, h: SCREEN.h + 0.1 };
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(haloSize.w, haloSize.h),
    createHaloMaterial(map, SCREEN, haloSize));
  halo.position.z = 0.0075;
  halo.renderOrder = 1;
  screenFace.add(bezel, screen, halo);
  group.add(screenFace);

  // Marquee: lit panel in a black frame under the hood. It reflects little of
  // the room, so the title keeps its contrast.
  const marqFace = face(MARQ_A, MARQ_B);
  const ML = marqFace.userData.length;
  const MW = INNER_W - 0.02, MH = MW / 4;
  const frameShape = roundedRect(INNER_W, ML, 0.004);
  frameShape.holes.push(roundedRect(MW, MH, 0.006));
  const marqTex = drawMarquee(marquee, color);
  const marqMat = new THREE.MeshStandardMaterial({
    map: marqTex, emissive: '#ffffff', emissiveMap: marqTex, emissiveIntensity: 1.35, roughness: 0.4,
    envMapIntensity: 0.3,
  });
  const marq = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), marqMat);
  marq.name = 'marquee';
  marq.position.z = 0.002;
  marqFace.add(mesh(plate(frameShape, 0.008, 0.001), black), marq);
  group.add(marqFace);

  group.updateMatrixWorld(true);
  const screenCenter = screen.localToWorld(new THREE.Vector3());
  group.worldToLocal(screenCenter);

  // The controls Task 2 picks and moves: each its own object with an action.
  // A hit on a part (the ball, a coin housing) finds its control by walking up
  // the parents.
  screen.userData.action = 'play';
  controlSet.start.userData.action = 'play';
  controlSet.back.userData.action = 'back';
  controlSet.stick.userData.action = 'stick';
  coin.userData.action = 'play';
  coin.userData.glow = slotMats.glow;
  addPickProxies(controlSet, coin);

  // Attract mode: the CRT (and its halo) shows the picture or one of the
  // HOW TO PLAY pages (one, or two when the text needs them).
  const howtoPages = drawHowToScreens({ cabinet: color, ...(howTo || {}) });
  const attract = {
    page: 'cover',
    sub: 0,
    howtoPages: howtoPages.length,
    pages: { cover: map, ...Object.fromEntries(howtoPages.map((t, k) => [`howto${k}`, t])) },
    // Show `page` ('cover' | 'howto'), how-to page `sub`, with the switch's roll at `roll` (0 at rest).
    set(page, sub = 0, roll = 0) {
      const next = page === 'howto' ? 'howto' : 'cover';
      const k = next === 'howto' ? Math.min(howtoPages.length - 1, Math.max(0, sub)) : 0;
      if (next !== attract.page || k !== attract.sub) {
        const tex = next === 'howto' ? howtoPages[k] : map;
        setScreenMap(crt, tex);
        setScreenMap(halo.material, tex);
        attract.page = next;
        attract.sub = k;
      }
      crt.uniforms.uRoll.value = roll;
    },
  };

  const base = { marquee: marqMat.emissiveIntensity, slot: slotMats.glow.emissiveIntensity };
  group.userData = {
    screen,
    marquee: marq,
    card,
    attract,
    controls: { start: controlSet.start, back: controlSet.back, stick: controlSet.stick, coin, screen },
    // The joystick's ball and the button caps: what the close shot keeps in frame.
    framePoints: [controlSet.ball, controlSet.start, controlSet.back],
    screenCenter,
    screenSize: { ...SCREEN },
    // A coin-slot press (0 to 1, set by the scene) glows the slots brighter
    // on top of the power level.
    coinBoost: 0,
    setPower(p) {
      const v = Math.min(1, Math.max(0, Number(p) || 0));
      crt.uniforms.uPower.value = v;
      halo.material.uniforms.uPower.value = v;
      marqMat.emissiveIntensity = base.marquee * (0.25 + 0.75 * v);
      slotMats.glow.emissiveIntensity = base.slot * (0.3 + 0.7 * v) * (1 + 1.6 * group.userData.coinBoost);
    },
    tick(t) {
      crt.uniforms.uTime.value = t;
    },
  };
  return group;
}
