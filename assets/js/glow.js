// Painted light and shade for anything standing in the room: a soft additive
// glow on the floor, a soft additive spill on a wall, and a contact shadow
// under a foot. No live lights. The gradient textures are drawn once and
// shared by every patch (userData.shared, so a scene teardown keeps them).
import * as THREE from 'three';

const cache = {};
// Painted light is not a thing to tap: raycasts pass through it.
const noHit = (m) => { m.raycast = () => {}; return m; };

function gradient(key, draw) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  draw(c.getContext('2d'), 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;
  return (cache[key] = t);
}

// White at the centre falling smoothly to nothing at the edge: the glow and
// the spill. Drawn white, tinted by the material colour.
const soft = () => gradient('soft', (g, n) => {
  const grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.7, 'rgba(255,255,255,0.15)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, n, n);
});

// A dark core under the foot that fades out: the contact shadow (the spike's blob).
const blob = () => gradient('blob', (g, n) => {
  const grd = g.createRadialGradient(n / 2, n / 2, n * 0.18, n / 2, n / 2, n / 2);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, n, n);
});

// White in a horizontal band, falling to nothing at top and bottom: spill
// along a tube.
const band = () => gradient('band', (g, n) => {
  const grd = g.createLinearGradient(0, 0, 0, n);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.5, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, n, n);
});

function additive(map, colour, strength) {
  return new THREE.MeshBasicMaterial({
    map, color: new THREE.Color(colour).multiplyScalar(strength), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

// A soft glow lying on the floor, w wide (x) and d deep (z), centred on its
// origin; strength scales the colour. Sits a hair above the floor.
export function floorGlow(colour, w, d, strength = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), additive(soft(), colour, strength));
  m.material.polygonOffset = true;
  m.material.polygonOffsetFactor = -2;
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  m.renderOrder = 1;
  m.name = 'floor-glow';
  return noHit(m);
}

// A soft spill on a wall, w by h, facing +z (turn it with lookAt, like a
// sign). On a curved wall pass bend, the wall's radius from the patch: the
// patch then follows the curve, concave toward +z, so its edges do not cut
// into the wall.
export function wallSpill(colour, w, h, strength = 0.5, { bend = 0 } = {}) {
  let geo;
  if (bend > 0) {
    const half = w / (2 * bend);
    geo = new THREE.CylinderGeometry(bend, bend, h, Math.max(4, Math.ceil(half * 48)), 1, true, Math.PI - half, 2 * half);
    geo.translate(0, 0, bend);
  } else {
    geo = new THREE.PlaneGeometry(w, h);
  }
  const mat = additive(soft(), colour, strength);
  mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(geo, mat);
  m.name = 'wall-spill';
  return noHit(m);
}

// A band of spill round a cylindrical wall of radius r, h tall, centred at
// height y: the glow of a tube along the wall, seen from inside.
export function bandSpill(colour, r, y, h, strength = 0.5) {
  const mat = additive(band(), colour, strength);
  mat.side = THREE.BackSide;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 96, 1, true), mat);
  m.position.y = y;
  m.name = 'wall-spill-band';
  return noHit(m);
}

// Dark at the foot of a wall, fading upward and out to both sides: the shade
// a thing standing against the wall leaves there.
const foot = () => gradient('foot', (g, n) => {
  const up = g.createLinearGradient(0, n, 0, 0);
  up.addColorStop(0, 'rgba(0,0,0,1)');
  up.addColorStop(0.45, 'rgba(0,0,0,0.6)');
  up.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = up;
  g.fillRect(0, 0, n, n);
  const side = g.createLinearGradient(0, 0, n, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.25, 'rgba(0,0,0,1)');
  side.addColorStop(0.75, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = side;
  g.fillRect(0, 0, n, n);
});

// A soft shade on a wall behind something standing there, w by h, darkest at
// the foot; strength is its opacity there. Shaped and turned like wallSpill.
export function wallShade(w, h, strength = 0.6, { bend = 0 } = {}) {
  const m = wallSpill('#000000', w, h, 1, { bend });
  m.material.dispose();
  m.material = new THREE.MeshBasicMaterial({
    map: foot(), color: '#000000', transparent: true, opacity: strength, depthWrite: false, side: THREE.DoubleSide,
  });
  m.name = 'wall-shade';
  return m;
}

// A soft contact shadow under a foot w wide and d deep (it spreads a little
// past them).
export function contactShadow(w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.7, d + 0.7), new THREE.MeshBasicMaterial({
    map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.name = 'contact-shadow';
  return noHit(m);
}
