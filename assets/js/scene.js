// The Arcade showroom: a warm near-black room, one overhead lamp, a turntable
// ring of cabinets and the two camera shots (ring and close). Owns the
// renderer, lights, ring, camera and animation.
import * as THREE from 'three';
import { CABINET, buildCabinet } from './cabinet.js';
import { floorRoughness, loadCover, stepUpTexture, toColor } from './textures.js';
import { buildRoom } from './room.js';
import { ATTRACT, attractAt, nextAttractSwitch, retimeAttract, ringAngle, ringRadius, screenPower } from './carousel-state.js';

const WARM = new THREE.Color('#ffe7cc');
const LAMP_Y = 3.35;          // lamp mouth height
const LAMP_FORWARD = 0.7;     // lamp sits this far in front of the front cabinet
const FOV = 36;
const TURN = { omega: 8.6, zeta: 0.72 };   // ring spring: ~0.7 s, ~4% overshoot
// On a portrait (phone) screen the frame is narrow, so the same spin sweeps
// cabinets across it faster: a softer spring, ~0.9 s, same overshoot.
const TURN_PORTRAIT = { omega: 6.6, zeta: 0.72 };
const CAMERA_MS = 800;
const CLOSE_TILT = 0.06;      // radians: the close shot looks this far down, near level, at player eye height
const CLOSE_MARGIN = 0.025;   // metres kept clear round the cabinet's top and sides in the close shot
// Control presses: a button travels in and lights, the stick tilts, the coin
// slots glow brighter. Seconds down, held, back up; reduced motion holds the
// pressed state for PRESS.still, then rests, with no motion between.
const PRESS = { down: 0.06, hold: 0.12, up: 0.16, still: 0.25 };
const PRESS_TRAVEL = 0.006;   // metres a button cap goes in
const PRESS_LIGHT = 0.9;      // a pressed cap's emissiveIntensity
const PRESS_TILT = 0.38;      // radians the stick leans
const FRONT_MIN = 0.36;       // portrait ring shot: front cabinet's share of the height
const FRONT_MIN_WIDE = 0.48;  // landscape ring shot: the same, wider frame
const RING_TARGET_Y = 1.74;    // landscape ring shot aims here on the front column
const RING_TILT = 0.12;       // landscape ring shot elevation (radians)
const LAMP_RIM_Y_MAX = 0.9;   // landscape ring shot: the shade rim sits at most this high (NDC)
const LAMP_TOP_Y_MAX = 0.94;  // landscape ring shot: and the whole shade, its cap included, is in frame

// Close-shot frame: points on the side panels' front edge, [z, y] in the
// cabinet's profile: the screen's foot and top, the hood's foot, its top
// front corner (over the marquee's top edge) and the top's front corner.
const CLOSE_FRAME = [[0.2, 1.02], [0.07, 1.44], [0.17, 1.5], [0.2, 1.74], [0.18, 1.8]];
// The control panel's front: its top front edge and the bottom of its front
// face (cabinet profile [z, y], at both side edges), so the close shot holds
// the whole panel, not just the caps.
export const CLOSE_PANEL = [[0.40, 0.93], [0.40, 0.86]];

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

// Closed-form damped spring towards 0: offset x0 and velocity v0 at t = 0.
function spring(x0, v0, t, { omega: w, zeta: z } = TURN) {
  const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * t);
  const c = Math.cos(wd * t), s = Math.sin(wd * t);
  return {
    x: e * (x0 * c + ((v0 + z * w * x0) / wd) * s),
    v: e * (v0 * c - ((z * w * v0 + w * w * x0) / wd) * s),
  };
}

// --- Room pieces -----------------------------------------------------------

function lampFixture() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#5a4a40', roughness: 0.4, metalness: 0.45 });
  const inner = new THREE.MeshStandardMaterial({
    color: '#fff2df', emissive: '#ffe2bd', emissiveIntensity: 0.9, roughness: 0.6, side: THREE.BackSide,
  });
  // Industrial shade: a lathed bowl, dark outside, lit inside.
  // Points run bottom to top so the lathe's normals face outward.
  const profile = [[0.28, 0], [0.27, 0.01], [0.19, 0.1], [0.1, 0.22], [0.07, 0.3], [0.05, 0.34]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), metal));
  const lining = new THREE.Mesh(new THREE.LatheGeometry(profile.map((p) => p.clone().multiplyScalar(0.97)), 40), inner);
  g.add(lining);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3e0').multiplyScalar(3) }));
  bulb.position.y = 0.11;
  g.add(bulb);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.08, 16), metal);
  cap.position.y = 0.37;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 6, 6),
    new THREE.MeshStandardMaterial({ color: '#120e0e', roughness: 0.8 }));
  cord.position.y = 0.41 + 3;
  g.add(cap, cord);
  return g;
}

const beamVertex = /* glsl */`
  varying float vH;
  varying vec3 vN;
  varying vec3 vView;
  uniform float uHeight;
  void main() {
    vH = position.y / uHeight + 0.5;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const beamFragment = /* glsl */`
  uniform vec3 uColor;
  uniform float uStrength;
  varying float vH;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float edge = pow(abs(dot(normalize(vN), normalize(vView))), 2.2);
    float along = smoothstep(0.0, 0.55, vH) * smoothstep(1.0, 0.93, vH);
    gl_FragColor = vec4(uColor * edge * along * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`;

function beamCone(height, radius) {
  const geo = new THREE.CylinderGeometry(0.2, radius, height, 48, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uStrength: { value: 0.05 }, uHeight: { value: height } },
    vertexShader: beamVertex, fragmentShader: beamFragment,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  return new THREE.Mesh(geo, mat);
}

const poolFragment = /* glsl */`
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float a = pow(clamp(1.0 - r, 0.0, 1.0), 1.6);
    gl_FragColor = vec4(uColor * a * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`;

function lightPool(size) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uStrength: { value: 0.32 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: poolFragment,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  return m;
}

function turntable(radius) {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.CircleGeometry(radius, 96),
    new THREE.MeshStandardMaterial({ color: '#1f1a1b', roughness: 0.42, metalness: 0.15 }));
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.002;
  deck.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.RingGeometry(radius - 0.025, radius, 96),
    new THREE.MeshStandardMaterial({ color: '#6b5f58', roughness: 0.3, metalness: 0.85 }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.003;
  rim.receiveShadow = true;
  g.add(deck, rim);
  return g;
}

// --- Environment ---------------------------------------------------------

// The reflections' world: a near-black warm room with a few soft boxes, after
// fcm5-brick-build's softboxes(). The lamp is the bright one overhead and a
// little in front; two tall dim strips stand off to the front sides and a
// faint broad panel sits behind the viewer. It lights almost nothing itself
// (the room stays one lamp in the dark); it gives clear coat, plastic and
// chrome something to reflect. Built once with PMREM; dispose the texture.
const ENV_BOXES = [
  // [colour, level, direction, width, height]: small and bright, so they show
  // as highlights on gloss and add little light to matte faces.
  ['#ffe2bd', 14, [0, 1, 0.35], 1.4, 1.4],         // the lamp
  ['#ffd7ae', 1.6, [-0.85, 0.15, 0.5], 0.5, 6],     // strips, front left and right
  ['#ffd7ae', 1.3, [0.85, 0.2, 0.55], 0.5, 6],
  ['#f6d3b0', 0.12, [0, 0.25, 1], 8, 3],            // the room behind the viewer
  ['#6a4a3a', 0.06, [0, -1, 0.2], 12, 12],          // warm floor bounce
];
export function createEnvironment(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#120d0c').multiplyScalar(0.5), side: THREE.BackSide })));
  for (const [colour, level, dir, w, h] of ENV_BOXES) {
    const box = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(level), side: THREE.DoubleSide }));
    box.position.fromArray(dir).normalize().multiplyScalar(10);
    box.lookAt(0, 0, 0);
    room.add(box);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.03).texture;
  env.userData = { kind: 'environment' };
  pmrem.dispose();
  room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

// The lit floor decal in front of the front cabinet: STEP UP, so a first
// visit knows the front cabinet takes a tap. A tap on it steps up too. Fixed
// to the room, not the ring.
function stepUpDecal() {
  const tex = stepUpTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color: new THREE.Color('#ffe2bd').multiplyScalar(0.55), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4,
  });
  const w = 0.62, h = (w * tex.image.height) / tex.image.width;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.name = 'step-up';
  m.rotation.x = -Math.PI / 2;
  return m;
}

// --- Disposal --------------------------------------------------------------

function disposeTree(root) {
  const textures = new Set();
  root.traverse((o) => {
    // Attract-mode pages not on screen right now belong to no material.
    for (const t of Object.values(o.userData?.attract?.pages || {})) if (t?.isTexture) textures.add(t);
    o.geometry?.dispose();
    // Instance matrices and colours live in their own buffers.
    if (o.isInstancedMesh) o.dispose();
    for (const m of [].concat(o.material || [])) {
      for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
      for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) textures.add(u.value);
      m.dispose();
    }
  });
  // Shared maps (textures.js marks them) are cached for every cabinet.
  for (const t of textures) if (!t.userData?.shared) t.dispose();
}

// --- Scene -----------------------------------------------------------------

export async function createArcadeScene(canvas, games, { reducedMotion = false, onProgress } = {}) {
  // Marquees, labels and cards are printed to canvas once: fonts first.
  await Promise.all(['40px Bungee', '16px Rubik', '500 16px Rubik'].map((f) => document.fonts.load(f).catch(() => [])));
  const count = games.length;
  const radius = ringRadius(count);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  // three r186 renders PCFSoftShadowMap as PCFShadowMap (with a warning) once
  // the first shadow is drawn; asking for it directly keeps the shaders that
  // compileAsync builds up front the ones the frames use.
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Background and fog come with the room (room.js).
  const scene = new THREE.Scene();
  const environment = createEnvironment(renderer);
  scene.environment = environment;

  // Low warm fill so back cabinets fall into shadow but keep their shape.
  scene.add(new THREE.HemisphereLight('#ffe4c8', '#1a1012', 0.22));

  // Floor: a faint sheen under the lamp, broken up by patches of polish and
  // dull (the roughness map, about 2 m a tile).
  const floorMap = floorRoughness();
  floorMap.repeat.set(40, 40);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({
    color: '#1c1718', roughness: 0.75, roughnessMap: floorMap, metalness: 0.05, envMapIntensity: 0.6,
  }));
  floor.name = 'floor';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const decal = stepUpDecal();
  decal.position.set(0, 0.006, radius + CABINET.depth / 2 + 0.42);
  scene.add(floor, turntable(radius + CABINET.depth * 0.75), decal);

  // The lamp: fixture, spotlight, beam and pool, all over the front position.
  const lampPos = new THREE.Vector3(0, LAMP_Y, radius + LAMP_FORWARD);
  const lamp = lampFixture();
  lamp.position.copy(lampPos);
  const spot = new THREE.SpotLight('#fff1dd', 55, 0, 0.5, 0.65, 2);
  spot.position.copy(lampPos).add(new THREE.Vector3(0, 0.08, 0));
  spot.target.position.set(0, 0.75, radius + 0.1);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = 0.5;
  spot.shadow.camera.far = 8;
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  spot.shadow.radius = 4;
  const beamH = LAMP_Y - 0.02;
  const beam = beamCone(beamH, 1.45);
  // Beam axis from the lamp mouth down to the spot's floor point.
  const beamFoot = new THREE.Vector3(0, 0, radius + 0.05);
  beam.position.set(0, beamH / 2, (lampPos.z + beamFoot.z) / 2);
  beam.rotation.x = Math.atan2(lampPos.z - beamFoot.z, beamH);
  const pool = lightPool(3.6);
  pool.position.set(0, 0.004, radius + 0.15);
  scene.add(lamp, spot, spot.target, beam, pool);

  // The ring: cabinets facing outward on the turntable.
  const ring = new THREE.Group();
  scene.add(ring);
  let loaded = 0;
  onProgress?.(0, count);
  const covers = await Promise.all(games.map(async (g) => {
    let tex = null;
    if (g.cover) tex = await loadCover(g.cover).catch(() => null);
    onProgress?.(++loaded, count);
    return tex;
  }));
  const colors = games.map((g) => toColor(g.cabinet));
  // The marquee is seen at a steep angle from the ring shot: full anisotropy keeps its words sharp.
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const cabinets = games.map((g, i) => {
    const cab = buildCabinet({
      color: g.cabinet, marquee: g.marquee, cover: covers[i], monogram: g.monogram, reducedMotion, howTo: g,
    });
    const a = (i * 2 * Math.PI) / count;
    cab.position.set(radius * Math.sin(a), 0, radius * Math.cos(a));
    cab.rotation.y = a;
    cab.userData.gameIndex = i;
    const marqueeMap = cab.userData.marquee.material.map;
    if (marqueeMap) { marqueeMap.anisotropy = anisotropy; marqueeMap.needsUpdate = true; }
    cab.traverse((o) => {
      if (!o.isMesh) return;
      const glow = o === cab.userData.screen || o.material?.blending === THREE.AdditiveBlending;
      o.castShadow = !glow;
      o.receiveShadow = !glow;
    });
    ring.add(cab);
    return cab;
  });

  // The arcade room round the ring: carpet, walls, neon, signs and the air.
  const room = buildRoom({
    scene, renderer, radius, floor, cabinets, colors, lampPos, reducedMotion,
    onChange: () => { if (reducedMotion) requestRender(); },
  });

  // --- Camera shots --------------------------------------------------------

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);

  // Smallest distance in [lo, hi] at which ok(d) holds (ok must be monotone).
  function search(ok, lo, hi) {
    for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  const probe = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);
  const place = (target, dir, d) => {
    probe.position.copy(target).addScaledVector(dir, d);
    probe.lookAt(target);
    probe.updateMatrixWorld();
    return probe;
  };

  // Ring shot: back and a little above, pulled back until the whole ring and
  // the lamp fit the frame at this aspect, then capped so the lit front
  // cabinet stays the subject: at least FRONT_MIN (portrait) or FRONT_MIN_WIDE
  // (landscape) of the height. Outer cabinets crop at the edges. Landscape
  // never comes closer than the distance that keeps the whole lamp shade and
  // the front cabinet's foot in frame, so the one fixture overhead stays in
  // the shot.
  const LAMP_RIM = 0.28;   // shade radius at its mouth (lampFixture profile)
  const rimPoints = Array.from({ length: 16 }, (_, k) => {
    const a = (k / 16) * 2 * Math.PI;
    return new THREE.Vector3(LAMP_RIM * Math.sin(a), LAMP_Y, lampPos.z + LAMP_RIM * Math.cos(a));
  });
  function ringPose(aspect) {
    const portrait = aspect < 1;
    const target = portrait ? new THREE.Vector3(0, 1.75, radius) : new THREE.Vector3(0, RING_TARGET_Y, radius);
    const tilt = portrait ? 0.08 : RING_TILT;   // stays below the lamp, seeing into the shade
    const dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    probe.aspect = aspect;
    probe.updateProjectionMatrix();
    const pts = [new THREE.Vector3(0, LAMP_Y + 0.45, lampPos.z)];
    const r = radius + CABINET.width / 2 + 0.05;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 2 * Math.PI;
      for (const y of [0, CABINET.height]) pts.push(new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)));
    }
    const fits = (points, xMax, yMax) => (dd) => {
      const cam = place(target, dir, dd);
      return points.every((p) => {
        const v = p.clone().project(cam);
        return Math.abs(v.x) <= xMax && Math.abs(v.y) <= yMax && v.z < 1;
      });
    };
    let d = search(fits(pts, 0.96, 0.94), 2, 60);
    const foot = new THREE.Vector3(0, 0, radius), top = new THREE.Vector3(0, CABINET.height, radius);
    const min = portrait ? FRONT_MIN : FRONT_MIN_WIDE;
    const small = (dd) => {
      const cam = place(target, dir, dd);
      return (top.clone().project(cam).y - foot.clone().project(cam).y) / 2 < min;
    };
    d = Math.min(d, search(small, 1, 60));
    if (!portrait) {
      const footFront = new THREE.Vector3(0, 0, radius + CABINET.depth / 2);
      const shadeTop = new THREE.Vector3(0, LAMP_Y + 0.38, lampPos.z);
      d = Math.max(d, search(fits([...rimPoints, foot, footFront], 0.96, LAMP_RIM_Y_MAX), 1, 60));
      d = Math.max(d, search(fits([shadeTop], 0.96, LAMP_TOP_Y_MAX), 1, 60));
    }
    return { pos: target.clone().addScaledVector(dir, d), target };
  }

  // Close shot: standing at the front cabinet, eyes level with the screen
  // (the camera looks down by CLOSE_TILT only), pulled back just far enough
  // that the whole lit marquee at the top, the joystick and buttons at the
  // bottom (the whole panel front) and both side edges frame the screen, with
  // a small margin. On a portrait screen, which has height to spare, the coin
  // door's slots are framed too: the coin slot is a play control.
  function closePose(aspect) {
    const ref = cabinets[0], u = ref.userData;
    ref.updateWorldMatrix(true, true);
    // A point in obj's local space, in world space with this cabinet at the front.
    const atFront = (obj, x, y, z = 0) =>
      ref.worldToLocal(obj.localToWorld(new THREE.Vector3(x, y, z))).add(new THREE.Vector3(0, 0, radius));
    const { w, h } = u.screenSize;
    const frame = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => atFront(u.screen, sx * w / 2, sy * h / 2));
    const m = CLOSE_MARGIN, x = CABINET.width / 2 + 0.0125 + m;
    const mq = u.marquee.geometry.parameters;
    for (const sx of [-1, 1]) {
      for (const [z, y] of CLOSE_FRAME) frame.push(new THREE.Vector3(sx * x, y, z + radius));
      frame.push(atFront(u.marquee, sx * mq.width / 2, mq.height / 2));
    }
    for (const sx of [-1, 1]) {
      // No margin here: the panel's front corners sit nearest the camera, so
      // in portrait they set the width (the CRT keeps over half of it).
      for (const [z, y] of CLOSE_PANEL) frame.push(new THREE.Vector3(sx * (x - m), y, z + radius));
    }
    if (aspect < 1) {
      // The two lit slots (coin group space: 0.055 either side, 0.018 to
      // 0.082 up), tight, so the CRT keeps its share of the width.
      for (const [x0, y0] of [[-0.072, 0.018], [0.072, 0.018], [-0.072, 0.082], [0.072, 0.082]]) frame.push(atFront(u.controls.coin, x0, y0));
    }
    const [hz, hy] = CLOSE_FRAME.at(-1);
    frame.push(new THREE.Vector3(0, hy + m, hz + radius));
    // The joystick's ball and the button caps, with a little room round each.
    for (const c of u.framePoints) {
      const p = atFront(c, 0, 0, 0);
      frame.push(p, p.clone().add(new THREE.Vector3(0, -0.02, 0)), p.clone().add(new THREE.Vector3(0, 0.03, 0)));
    }
    probe.aspect = aspect;
    probe.updateProjectionMatrix();
    const dir = new THREE.Vector3(0, Math.sin(CLOSE_TILT), Math.cos(CLOSE_TILT));
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), tanH = tanV * aspect;
    const camRight = new THREE.Vector3(), camUp = new THREE.Vector3();
    const start = frame.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(frame.length);
    const FIT = 0.97;
    // For a distance, centre the frame in view (moving the aim, not the
    // direction) and report whether it fits inside +-FIT.
    const fitAt = (d) => {
      const target = start.clone();
      let fits = false;
      for (let k = 0; k < 6; k++) {
        const cam = place(target, dir, d);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, behind = false;
        for (const p of frame) {
          const v = p.clone().project(cam);
          if (v.z >= 1 || v.z <= -1) behind = true;
          x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
        }
        fits = !behind && x0 >= -FIT && x1 <= FIT && y0 >= -FIT && y1 <= FIT;
        camRight.setFromMatrixColumn(cam.matrixWorld, 0);
        camUp.setFromMatrixColumn(cam.matrixWorld, 1);
        target.addScaledVector(camRight, ((x0 + x1) / 2) * tanH * d)
          .addScaledVector(camUp, ((y0 + y1) / 2) * tanV * d);
      }
      return { fits, target };
    };
    const d = search((dd) => fitAt(dd).fits, 0.3, 12);
    const { target } = fitAt(d);
    return { pos: target.clone().addScaledVector(dir, d), target };
  }

  // --- Animation state -----------------------------------------------------

  const view = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  const turnAnim = { target: 0, x0: 0, v0: 0, t0: 0, angle: 0, vel: 0, turn: TURN };
  const camAnim = { shot: 'ring', from: null, t0: -Infinity, blend: 0, blendFrom: 0 };

  // Poses depend only on the shot and the canvas's aspect, so the cache is
  // keyed on those. Cached because the ring fit is a search.
  const poses = new Map();
  const poseFor = (shot) => {
    const key = `${shot}:${camera.aspect.toFixed(4)}`;
    if (!poses.has(key)) {
      if (poses.size > 8) poses.clear();
      poses.set(key, shot === 'close' ? closePose(camera.aspect) : ringPose(camera.aspect));
    }
    return poses.get(key);
  };

  // Shots fill the whole canvas: the page lays nothing over it.
  function resize() {
    const width = canvas.clientWidth || 1, height = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (performance.now() - camAnim.t0 >= CAMERA_MS) {
      const p = poseFor(camAnim.shot);
      view.pos.copy(p.pos);
      view.target.copy(p.target);
    }
    if (reducedMotion) requestRender();
  }

  let frontIndex = 0;
  function show({ step, shot }) {
    const now = performance.now();
    frontIndex = ((step % count) + count) % count;
    const goal = ringAngle(step, count);
    if (reducedMotion) {
      Object.assign(turnAnim, { target: goal, x0: 0, v0: 0, t0: now, angle: goal, vel: 0 });
    } else {
      const turn = camera.aspect < 1 ? TURN_PORTRAIT : TURN;
      Object.assign(turnAnim, { target: goal, x0: turnAnim.angle - goal, v0: turnAnim.vel, t0: now, turn });
    }
    if (shot !== camAnim.shot || reducedMotion) {
      camAnim.shot = shot;
      camAnim.from = { pos: view.pos.clone(), target: view.target.clone() };
      camAnim.blendFrom = camAnim.blend;
      camAnim.t0 = reducedMotion ? -Infinity : now;
    }
    update(now);
    if (reducedMotion) requestRender();
  }

  // --- Control presses -------------------------------------------------------

  // pressed: { cab, part ('start' | 'back' | 'stick' | 'coin'), sign, t0 }.
  let pressed = null, pressTimer = 0, lastPick = null;
  const capRest = new Map();
  function pressAmount(t) {
    if (reducedMotion) return 1;
    if (t < PRESS.down) return t / PRESS.down;
    if (t < PRESS.down + PRESS.hold) return 1;
    return Math.max(0, 1 - (t - PRESS.down - PRESS.hold) / PRESS.up);
  }
  function poseControl({ cab, part, sign }, p) {
    const c = cab.userData.controls;
    if (part === 'start' || part === 'back') {
      const cap = c[part];
      if (!capRest.has(cap)) capRest.set(cap, cap.position.z);
      cap.position.z = capRest.get(cap) - PRESS_TRAVEL * p;
      cap.material.emissiveIntensity = PRESS_LIGHT * p;
    } else if (part === 'stick') {
      c.stick.rotation.y = sign * PRESS_TILT * p;
    } else if (part === 'coin') {
      cab.userData.coinBoost = p;
    }
  }
  // Which part a press of `action` moves on the front cabinet: the control
  // last picked there if it gives that action (the coin slot, say), else the
  // obvious one (a screen tap or a key press moves START).
  function pressPart(action) {
    if (action === 'back') return 'back';
    if (action === 'prev' || action === 'next') return 'stick';
    if (lastPick?.cab === cabinets[frontIndex] && lastPick.action === action && lastPick.part === 'coin') return 'coin';
    return 'start';
  }
  function press(action) {
    if (!['play', 'back', 'prev', 'next'].includes(action)) return;
    if (pressed) poseControl(pressed, 0);
    pressed = { cab: cabinets[frontIndex], part: pressPart(action), sign: action === 'prev' ? -1 : 1, t0: performance.now() };
    lastPick = null;
    update(performance.now());
    if (reducedMotion) {
      requestRender();
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => { pressTimer = 0; requestRender(); }, PRESS.still * 1000 + 30);
    }
  }

  // Attract mode: null cycles; 'cover' or 'howto' holds every CRT on that page.
  let forcedPage = null, forcedSub = 0;
  // Each cabinet's attract clock. Stepped up, the front cabinet's how-to pages
  // hold longer (ATTRACT.closeHowto), so they can be read; the others keep the
  // ring's timing. Retimed where the switch happens, so no page jumps.
  const clocks = cabinets.map(() => ({ howto: ATTRACT.howto, offset: 0 }));
  function retimeClocks(t) {
    let changed = false;
    cabinets.forEach((cab, i) => {
      const howto = camAnim.shot === 'close' && i === frontIndex ? ATTRACT.closeHowto : ATTRACT.howto;
      if (clocks[i].howto === howto) return;
      clocks[i] = retimeAttract(i, t, cab.userData.attract.howtoPages, clocks[i], howto);
      changed = true;
    });
    return changed;
  }
  const tint = new THREE.Color();
  function update(now) {
    // Ring.
    if (!reducedMotion) {
      const s = spring(turnAnim.x0, turnAnim.v0, (now - turnAnim.t0) / 1000, turnAnim.turn);
      turnAnim.angle = turnAnim.target + s.x;
      turnAnim.vel = s.v;
      if (Math.abs(s.x) < 1e-5 && Math.abs(s.v) < 1e-4) { turnAnim.angle = turnAnim.target; turnAnim.vel = 0; }
    }
    ring.rotation.y = turnAnim.angle;

    // Camera.
    const k = Math.min(1, (now - camAnim.t0) / CAMERA_MS);
    const e = easeInOut(k);
    const goal = poseFor(camAnim.shot);
    if (k >= 1 || !camAnim.from) {
      view.pos.copy(goal.pos);
      view.target.copy(goal.target);
    } else {
      view.pos.lerpVectors(camAnim.from.pos, goal.pos, e);
      view.target.lerpVectors(camAnim.from.target, goal.target, e);
    }
    camAnim.blend = lerp(camAnim.blendFrom, camAnim.shot === 'close' ? 1 : 0, k >= 1 ? 1 : e);
    camera.position.copy(view.pos);
    camera.lookAt(view.target);

    // Which cabinet is at the front, as a continuous position on the ring.
    const front = (-turnAnim.angle * count) / (2 * Math.PI);
    // The room's fog follows the camera so a portrait pull-back does not fog
    // the ring itself.
    const reach = Math.hypot(camera.position.x, camera.position.z);
    room.update(now, { reach, blend: camAnim.blend, front });
    const i0 = Math.floor(front), f = front - i0;
    const a = ((i0 % count) + count) % count, b = (a + 1) % count;
    tint.copy(colors[a]).lerp(colors[b], f);
    pool.material.uniforms.uColor.value.copy(WARM).lerp(tint, 0.7);
    beam.material.uniforms.uColor.value.copy(WARM).lerp(tint, 0.18);
    // Stepping up puts the camera inside the beam: fade it so it does not haze the screen.
    beam.material.uniforms.uStrength.value = 0.05 * (1 - 0.9 * camAnim.blend);
    spot.color.copy(WARM).lerp(tint, 0.12);

    if (pressed) {
      const t = (now - pressed.t0) / 1000;
      const done = t >= (reducedMotion ? PRESS.still : PRESS.down + PRESS.hold + PRESS.up);
      poseControl(pressed, done ? 0 : pressAmount(t));
      if (done) pressed = null;
    }

    const t = now / 1000;
    if (retimeClocks(t)) armAttract();
    cabinets.forEach((cab, i) => {
      let d = Math.abs(i - front) % count;
      d = Math.min(d, count - d);
      const power = screenPower(d);
      cab.userData.setPower(power);
      cab.userData.screen.material.uniforms.uFocus.value = camAnim.blend * Math.max(0, 1 - d);
      const a = attractAt(i, t, { reducedMotion, forced: forcedPage, pages: cab.userData.attract.howtoPages, clock: clocks[i] });
      cab.userData.attract.set(a.page, forcedPage ? forcedSub : a.sub, a.roll);
      cab.userData.tick(t);
    });
  }

  // --- Loop, visibility, context loss ---------------------------------------

  const lost = [];
  const onContextLost = () => { for (const fn of lost) fn(); };
  canvas.addEventListener('webglcontextlost', onContextLost);

  // The loop runs only while the canvas is on screen and the tab is shown.
  // With motion allowed it renders every frame (turns, dollies and the CRT
  // flicker); with reduced motion nothing moves on its own, so it renders
  // once on demand after a show, a resize or coming back into view.
  let frames = 0, onScreen = true, pending = 0;
  const render = () => { update(performance.now()); renderer.render(scene, camera); frames++; };
  const viewable = () => onScreen && !document.hidden;
  function requestRender() {
    if (pending || !viewable()) return;
    pending = requestAnimationFrame(() => { pending = 0; if (viewable()) render(); });
  }
  // With motion allowed the running loop shows attract mode's page switches.
  // With reduced motion a timer renders once at each switch instead, and only
  // while the canvas is viewable (schedule() re-arms it on return).
  let attractTimer = 0;
  function armAttract() {
    clearTimeout(attractTimer);
    attractTimer = 0;
    if (!reducedMotion || forcedPage || !viewable()) return;
    const wait = nextAttractSwitch(performance.now() / 1000, count, cabinets.map((c) => c.userData.attract.howtoPages), clocks);
    attractTimer = setTimeout(() => { attractTimer = 0; requestRender(); armAttract(); }, wait * 1000 + 30);
  }
  function schedule() {
    const run = viewable() && !reducedMotion;
    renderer.setAnimationLoop(run ? render : null);
    if (reducedMotion) requestRender();
    armAttract();
  }
  document.addEventListener('visibilitychange', schedule);
  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
      onScreen = entries.at(-1).isIntersecting;
      schedule();
    })
    : null;

  // Before the first frame (the page shows the canvas once this resolves):
  // upload every attract page, so a CRT's first switch to HOW TO PLAY does
  // not stall on a texture upload, and compile every shader the room needs
  // (in parallel where the browser can), so the first frames do not hitch.
  for (const cab of cabinets) {
    for (const t of Object.values(cab.userData.attract.pages)) if (t?.isTexture) renderer.initTexture(t);
  }
  // (compileAsync warns where the parallel-compile extension is missing, as
  // in Safari; there it would compile in turn anyway.)
  if (renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
  io?.observe(canvas);

  resize();
  show({ step: 0, index: 0, shot: 'ring' });
  schedule();

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  // Point the raycaster through a client-space point; false if the canvas has no size.
  function aim(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    ring.updateMatrixWorld(true);
    raycaster.setFromCamera(ndc, camera);
    return true;
  }

  // The front cabinet's nearest solid surface under a client point, with the
  // ring where it is heading: rapid stick moves land where the next cabinet's
  // stick will be, not on one sliding past. Glow overlays (the CRT halo) do
  // not count.
  function frontHit(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    const kept = ring.rotation.y;
    ring.rotation.y = turnAnim.target;
    try {
      if (!aim(clientX, clientY)) return null;
      for (const h of raycaster.intersectObject(cabinets[frontIndex], true)) {
        if (h.object.material?.blending !== THREE.AdditiveBlending) return h;
      }
      return null;
    } finally {
      ring.rotation.y = kept;
      ring.updateMatrixWorld(true);
    }
  }
  const pivot = new THREE.Vector3();
  // remember: false (a hover) leaves no pick behind for the next press, so
  // a key press after hovering the coin slot still moves START.
  function pickControl(clientX, clientY, { remember = true } = {}) {
    lastPick = null;
    // Not until the step-up dolly has landed: the second tap of a habitual
    // double-tap to step up must not press whatever it lands on (the screen
    // would launch the game).
    if (camAnim.shot !== 'close' || performance.now() - camAnim.t0 < CAMERA_MS) return null;
    const hit = frontHit(clientX, clientY);
    const cab = cabinets[frontIndex];
    let o = hit?.object;
    while (o && o !== cab && !o.userData?.action) o = o.parent;
    const action = o?.userData?.action;
    if (!action) return null;
    const part = o.name || action;
    let result = action;
    if (action === 'stick') {
      // Left or right of the stick's pivot on screen.
      const kept = ring.rotation.y;
      ring.rotation.y = turnAnim.target;
      ring.updateMatrixWorld(true);
      o.getWorldPosition(pivot).project(camera);
      ring.rotation.y = kept;
      ring.updateMatrixWorld(true);
      const r = canvas.getBoundingClientRect();
      result = clientX < r.left + ((pivot.x + 1) / 2) * r.width ? 'prev' : 'next';
    }
    if (remember) lastPick = { cab, part, action: result };
    return result;
  }

  // A spot on the front cabinet (or the STEP UP decal) as a client point,
  // where the page shows a focused control's chip: 'start', 'back', 'stick',
  // 'screen' (the glass's lower edge), 'side-left' and 'side-right' (beside
  // the cabinet at screen height) or 'decal'. Where the ring and camera are
  // now, so a chip follows the turn and the dolly.
  const spotV = new THREE.Vector3();
  function anchor(spot) {
    const r = canvas.getBoundingClientRect();
    const cab = cabinets[frontIndex], u = cab.userData;
    camera.updateMatrixWorld();
    ring.updateMatrixWorld(true);
    const v = spotV.set(0, 0, 0);
    if (spot === 'start' || spot === 'back') u.controls[spot].localToWorld(v);
    else if (spot === 'stick') u.framePoints[0].localToWorld(v);
    else if (spot === 'screen') u.screen.localToWorld(v.set(0, -u.screenSize.h / 2, 0));
    else if (spot === 'side-left' || spot === 'side-right') {
      cab.localToWorld(v.set((spot === 'side-left' ? -1 : 1) * (CABINET.width / 2 + 0.04), 1.3, 0));
    } else if (spot === 'decal') {
      decal.updateWorldMatrix(true, false);
      decal.localToWorld(v);
    } else return null;
    v.project(camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  return {
    show,
    resize,
    // Close shot only: the front cabinet's control under a client point, as
    // 'play' (START, the screen, the coin slot), 'back', 'prev' or 'next' (the
    // stick's left or right half), else null.
    pickControl,
    anchor,
    // Close shot: whether a client point lands on the front cabinet at all.
    hitsFront: (clientX, clientY) => frontHit(clientX, clientY) !== null,
    // Feedback for an action on the front cabinet: START (or the coin slot,
    // if that was picked) goes in and lights, BACK likewise, the stick tilts.
    press,
    pickAt(clientX, clientY) {
      if (!aim(clientX, clientY)) return null;
      const hit = raycaster.intersectObjects(cabinets, true)[0];
      for (let o = hit?.object; o; o = o.parent) if (o.userData?.gameIndex !== undefined) return o.userData.gameIndex;
      return null;
    },
    // Ring shot: whether a client point lands on the STEP UP decal (a
    // cabinet in front of it wins: check pickAt first).
    hitsDecal(clientX, clientY) {
      if (camAnim.shot !== 'ring' || !aim(clientX, clientY)) return false;
      decal.updateWorldMatrix(true, false);
      return raycaster.intersectObject(decal, false).length > 0;
    },
    onLost(fn) { lost.push(fn); },
    dispose() {
      renderer.setAnimationLoop(null);
      cancelAnimationFrame(pending);
      clearTimeout(attractTimer);
      clearTimeout(pressTimer);
      io?.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      disposeTree(scene);
      environment.dispose();
      renderer.dispose();
      lost.length = 0;
    },
    // Test-only. frames counts renders, so tests can see the loop idle.
    // attract(i) is cabinet i's page as last drawn, attractClock(i) its
    // clock ({ howto, offset }); setAttract('cover' |
    // 'howto', sub) holds every CRT on a page (how-to page `sub`, from 0;
    // clamped per cabinet; null resumes the cycle), for deterministic stills
    // and tests.
    debug: {
      scene, camera, ring, cabinets, renderer, lamp, room, get frames() { return frames; },
      attract: (i) => cabinets[i]?.userData.attract.page ?? null,
      attractClock: (i) => (clocks[i] ? { ...clocks[i] } : null),
      setAttract(page, sub = 0) {
        forcedPage = page === 'cover' || page === 'howto' ? page : null;
        forcedSub = Math.max(0, Math.floor(Number(sub) || 0));
        update(performance.now());
        armAttract();
        if (reducedMotion) requestRender();
      },
    },
  };
}
