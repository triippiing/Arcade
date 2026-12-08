// CRT screen material: the cover (or monogram) shown as a 90s tube. Barrel
// curvature, scan lines, an RGB phosphor mask, vignette, edge bloom, a faint
// fixed highlight of the overhead lamp on the glass, and (motion allowed) a
// subtle flicker, and the roll that switches attract-mode pages. Also the
// halo that carries the glow onto the bezel.
import * as THREE from 'three';

export const SCREEN_ASPECT = 4 / 3;

// object-fit: cover crop of the map into the 4:3 screen, as uv scale + offset.
export function coverCrop(map, aspect = SCREEN_ASPECT) {
  const img = map && map.image;
  const w = img && (img.naturalWidth || img.videoWidth || img.width);
  const h = img && (img.naturalHeight || img.videoHeight || img.height);
  const crop = new THREE.Vector4(1, 1, 0, 0);
  if (!w || !h) return crop;
  const a = w / h;
  if (a > aspect) { crop.x = aspect / a; crop.z = (1 - crop.x) / 2; }
  else { crop.y = a / aspect; crop.w = (1 - crop.y) / 2; }
  return crop;
}

const vertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  uniform sampler2D uMap;
  uniform vec4 uCrop;
  uniform float uTime;
  uniform float uPower;
  uniform float uFocus;
  uniform float uFlicker;
  uniform float uRoll;     // attract-mode page switch, 0 to 1 across it; 0 at rest
  varying vec2 vUv;

  const float LINES = 150.0;   // visible scan lines top to bottom
  const float TRIADS = 100.0;  // phosphor triads left to right

  vec2 barrel(vec2 uv, float k) {
    vec2 c = uv * 2.0 - 1.0;
    c *= 1.0 + k * dot(c, c);
    return c * 0.5 + 0.5;
  }

  vec3 tap(vec2 uv, float bias) {
    vec2 t = clamp(uv, 0.0, 1.0) * uCrop.xy + uCrop.zw;
    return texture2D(uMap, t, bias).rgb;
  }

  void main() {
    float k = mix(0.07, 0.11, uFocus);
    vec2 uv = barrel(vUv, k);
    // Picture area inside the curved tube, with a soft rounded edge.
    vec2 d = abs(uv - 0.5) * 2.0;
    vec2 qc = d - vec2(0.9);
    float sd = length(max(qc, 0.0)) + min(max(qc.x, qc.y), 0.0) - 0.1;
    float inside = 1.0 - smoothstep(-0.012, 0.0, sd);

    // Page switch: the picture rolls up a frame and back with a horizontal
    // tear, dimming at the height of it, as a tube losing sync does.
    float rs = sin(3.14159265 * uRoll);
    vec2 puv = vec2(uv.x + rs * 0.012 * sin(uv.y * 90.0 + uRoll * 40.0), fract(uv.y + rs * 0.45));

    // Convergence: red and blue a hair apart, more at the edges.
    vec2 ca = (uv - 0.5) * 0.0035;
    vec3 col;
    col.r = tap(puv + ca, 0.0).r;
    col.g = tap(puv, 0.0).g;
    col.b = tap(puv - ca, 0.0).b;
    vec3 bloom = tap(puv, 3.5);
    col = (col * 1.08 + bloom * 0.28) * (1.0 - 0.55 * rs);

    // Scan lines and phosphor mask fade out where they would alias (far shots).
    float lineW = fwidth(uv.y * LINES);
    float lineFade = 1.0 - smoothstep(0.45, 0.9, lineW);
    float scan = 0.5 + 0.5 * cos(uv.y * LINES * 6.2831853);
    float scanAmt = mix(0.32, 0.55, uFocus) * lineFade;
    // Brighter pixels bloom across the dark gap between lines.
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col *= 1.0 - scanAmt * (1.0 - scan) * (1.0 - 0.45 * luma);

    // Aperture-grille mask: soft R, G, B stripes anchored to the glass.
    float triW = fwidth(uv.x * TRIADS);
    float maskFade = 1.0 - smoothstep(0.25, 0.5, triW);
    float ph = uv.x * TRIADS * 6.2831853;
    vec3 mask = 0.5 + 0.5 * cos(vec3(ph, ph - 2.0943951, ph - 4.1887902));
    col *= mix(vec3(1.0), 0.45 + 1.1 * mask, mix(0.3, 0.55, uFocus) * maskFade);

    // Vignette inside the tube.
    vec2 q = clamp(uv, 0.0, 1.0);
    float vig = pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.22);
    col *= mix(0.55, 1.0, vig);

    // Flicker and a slow rolling band, only when motion is allowed.
    float flick = 1.0 - uFlicker * (0.025 * (0.5 + 0.5 * sin(uTime * 57.0)) +
      0.035 * smoothstep(0.0, 0.08, 0.08 - abs(fract(uv.y * 0.6 - uTime * 0.11) - 0.5)));
    col *= flick;

    // Outside the picture: dark glass lit by the bloom spilling past the edge.
    vec3 spill = textureLod(uMap, vec2(0.5) * uCrop.xy + uCrop.zw, 10.0).rgb
      * 0.3 * (1.0 - smoothstep(0.0, 0.05, sd)) + vec3(0.006);
    col = mix(spill, col, inside);
    col *= uPower;

    // Faint fixed reflection of the lamp (above, slightly left) on the glass.
    vec2 g = (vUv - vec2(0.36, 0.84)) * vec2(1.0, 1.7);
    float lamp = exp(-dot(g, g) * 30.0) * 0.06 + exp(-dot(g, g) * 420.0) * 0.1;
    float sheen = smoothstep(0.6, 1.0, vUv.y) * 0.025;
    col += vec3(1.0, 0.96, 0.9) * (lamp + sheen);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createCrtMaterial(map, { reducedMotion = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uCrop: { value: coverCrop(map) },
      uTime: { value: 0 },
      uPower: { value: 1 },
      uFocus: { value: 0 },
      uFlicker: { value: reducedMotion ? 0 : 1 },
      uRoll: { value: 0 },
    },
    vertexShader,
    fragmentShader,
    toneMapped: false,
  });
}

// Additive glow on the bezel around the screen: the picture's blurred colour
// falling off with distance from the screen rectangle.
const haloFragment = /* glsl */`
  uniform sampler2D uMap;
  uniform vec4 uCrop;
  uniform float uPower;
  uniform vec2 uScreen;   // screen size in metres
  uniform vec2 uSize;     // halo plane size in metres
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    vec2 e = abs(p) - uScreen * 0.5;
    float dist = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
    if (dist < -0.004) discard;
    // The picture's colour near this edge, from the smallest mips only, so
    // the glow is a soft wash rather than a smear of edge pixels.
    vec2 near = clamp(p / uScreen + 0.5, 0.06, 0.94);
    vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 o = (vec2(float(i / 2), float(i - 2 * (i / 2))) - 0.5) * 0.16;
      c += textureLod(uMap, clamp(near + o, 0.0, 1.0) * uCrop.xy + uCrop.zw, 6.5).rgb;
    }
    c = c * 0.25 + textureLod(uMap, vec2(0.5) * uCrop.xy + uCrop.zw, 10.0).rgb * 0.25;
    float glow = exp(-max(dist, 0.0) / 0.02) * smoothstep(-0.004, 0.002, dist);
    gl_FragColor = vec4(c * glow * 0.45 * uPower, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createHaloMaterial(map, screen, size) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uCrop: { value: coverCrop(map) },
      uPower: { value: 1 },
      uScreen: { value: new THREE.Vector2(screen.w, screen.h) },
      uSize: { value: new THREE.Vector2(size.w, size.h) },
    },
    vertexShader,
    fragmentShader: haloFragment,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    toneMapped: false,
  });
}

// Point a CRT or halo material at another picture (attract mode's pages).
export function setScreenMap(material, map) {
  material.uniforms.uMap.value = map;
  material.uniforms.uCrop.value.copy(coverCrop(map));
}
