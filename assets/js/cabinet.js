// One classic 90s upright cabinet, built in code from an extruded side
// profile. Origin at floor centre, facing +Z. Profiles are [z, y] in metres.
import * as THREE from 'three';
import { drawMarquee, drawMonogram, drawPanelArt, satinRoughness, shade, toColor } from './textures.js';
import { createCrtMaterial, createHaloMaterial } from './crt.js';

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

function coinDoor(steel, chrome, slotMats) {
  const g = new THREE.Group();
  g.add(mesh(plate(roundedRect(0.25, 0.30, 0.012), 0.01), steel));
  g.add(mesh(plate(roundedRect(0.226, 0.276, 0.008), 0.004, 0.001).translate(0, 0, 0.01), steel));
  for (const sx of [-1, 1]) {
    const housing = mesh(plate(roundedRect(0.058, 0.1, 0.008, sx * 0.055, 0.05), 0.012), chrome);
    housing.position.z = 0.012;
    const lit = mesh(new THREE.PlaneGeometry(0.034, 0.064), slotMats.glow, false);
    lit.position.set(sx * 0.055, 0.05, 0.0245);
    const slit = mesh(new THREE.PlaneGeometry(0.004, 0.04), slotMats.slit, false);
    slit.position.set(sx * 0.055, 0.052, 0.0250);
    const ret = post(0.009, 0.01, chrome, sx * 0.055, -0.03, 0.012, 16);
    g.add(housing, lit, slit, ret);
  }
  g.add(post(0.011, 0.012, chrome, 0, -0.1, 0.012, 20));
  return g;
}

function controls(stickMat, buttonMats, black, chrome) {
  const g = new THREE.Group();
  g.add(post(0.032, 0.004, black, -0.13, 0, 0.001));
  g.add(post(0.006, 0.075, chrome, -0.13, 0, 0.004, 12));
  const ball = mesh(new THREE.SphereGeometry(0.022, 24, 16), stickMat);
  ball.position.set(-0.13, 0, 0.09);
  g.add(ball);
  const tops = [ball];
  [[0.05, 0.012], [0.13, 0.03]].forEach(([x, y], i) => {
    g.add(post(0.021, 0.007, black, x, y, 0.001));
    const cap = post(0.0165, 0.016, buttonMats[i], x, y, 0.001);
    g.add(cap);
    tops.push(cap);
  });
  g.userData.tops = tops;   // the joystick's ball and the button caps
  return g;
}

export function buildCabinet({ color, marquee, cover = null, monogram = '', reducedMotion = false } = {}) {
  const body = new THREE.MeshStandardMaterial({
    color: toColor(color), roughness: 1, roughnessMap: satinRoughness(), metalness: 0.05,
  });
  const trim = new THREE.MeshStandardMaterial({ color: PALETTE.trim, roughness: 0.38 });
  const black = new THREE.MeshStandardMaterial({ color: PALETTE.black, roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: PALETTE.steel, roughness: 0.42, metalness: 0.75 });
  const chrome = new THREE.MeshStandardMaterial({ color: PALETTE.chrome, roughness: 0.22, metalness: 1 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: PALETTE.bezel, roughness: 0.28 });
  const slotMats = {
    glow: new THREE.MeshStandardMaterial({ color: PALETTE.slot, emissive: PALETTE.slot, emissiveIntensity: 1.8 }),
    slit: new THREE.MeshBasicMaterial({ color: '#120604' }),
  };
  const plastic = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 });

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
  const doorParts = coinDoor(steel, chrome, slotMats);
  doorParts.position.y = -0.04;
  door.add(doorParts);
  group.add(door);

  // Control panel: laminate overlay, joystick and two buttons.
  const panel = face(PANEL_A, PANEL_B);
  const overlay = mesh(new THREE.PlaneGeometry(INNER_W - 0.02, panel.userData.length - 0.02),
    new THREE.MeshStandardMaterial({ map: drawPanelArt(color), roughness: 0.35 }));
  overlay.position.z = 0.0008;
  const controlSet = controls(plastic(PALETTE.red), [plastic(PALETTE.red), plastic(PALETTE.yellow)], black, chrome);
  panel.add(overlay, controlSet);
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
  const haloSize = { w: SCREEN.w + 0.1, h: SCREEN.h + 0.1 };
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(haloSize.w, haloSize.h),
    createHaloMaterial(map, SCREEN, haloSize));
  halo.position.z = 0.0075;
  halo.renderOrder = 1;
  screenFace.add(bezel, screen, halo);
  group.add(screenFace);

  // Marquee: lit panel in a black frame under the hood.
  const marqFace = face(MARQ_A, MARQ_B);
  const ML = marqFace.userData.length;
  const MW = INNER_W - 0.02, MH = MW / 4;
  const frameShape = roundedRect(INNER_W, ML, 0.004);
  frameShape.holes.push(roundedRect(MW, MH, 0.006));
  const marqTex = drawMarquee(marquee, color);
  const marqMat = new THREE.MeshStandardMaterial({
    map: marqTex, emissive: '#ffffff', emissiveMap: marqTex, emissiveIntensity: 1.35, roughness: 0.4,
  });
  const marq = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), marqMat);
  marq.name = 'marquee';
  marq.position.z = 0.002;
  marqFace.add(mesh(plate(frameShape, 0.008, 0.001), black), marq);
  group.add(marqFace);

  group.updateMatrixWorld(true);
  const screenCenter = screen.localToWorld(new THREE.Vector3());
  group.worldToLocal(screenCenter);

  const base = { marquee: marqMat.emissiveIntensity, slot: slotMats.glow.emissiveIntensity };
  group.userData = {
    screen,
    marquee: marq,
    controls: controlSet.userData.tops,
    screenCenter,
    screenSize: { ...SCREEN },
    setPower(p) {
      const v = Math.min(1, Math.max(0, Number(p) || 0));
      crt.uniforms.uPower.value = v;
      halo.material.uniforms.uPower.value = v;
      marqMat.emissiveIntensity = base.marquee * (0.25 + 0.75 * v);
      slotMats.glow.emissiveIntensity = base.slot * (0.3 + 0.7 * v);
    },
    tick(t) {
      crt.uniforms.uTime.value = t;
    },
  };
  return group;
}
