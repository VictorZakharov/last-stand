// A group of tapered streamers in one reusable draw. Positions are local to
// the effect, colours linear. Width falls to zero before the strip ends.
import { floats, Geometry, Mesh, Vec3 } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { clamp, makeFbm, TAU } from '../util';

type Form = 'splinter' | 'corona' | 'flame' | 'flare' | 'cyclone' | 'veil' | 'charge' | 'petals';
const cache = new Map<Form, Geometry>();

export function streamers(form: Form): Geometry {
  const cached = cache.get(form);
  if (cached) return cached;
  const pos: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = [];
  // Each strip has a hot lip and a dim trailing edge. The angular width
  // and radial flare are independent so a strip reads end-on as well.
  function ribbon(n: number, count: number, path: (i: number, t: number) => number[]) {
    for (let i = 0; i < count; i++) {
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const [a, r, y, w, dr, dy, red, green, blue] = path(i, t);
        const k = pos.length / 3;
        pos.push(Math.sin(a) * r, y, Math.cos(a) * r,
          Math.sin(a + w) * (r + dr), y + dy, Math.cos(a + w) * (r + dr));
        uv.push(0, t, 1, t);
        const light = Math.min(1, t * 9, (1 - t) * 5);
        colors.push(red * light, green * light, blue * light);
        if (form === 'flare') colors.push(red * light, green * light, blue * light);
        else colors.push(red * light * 0.14, green * light * 0.07, blue * light * 0.25);
        if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
  }
  switch (form) {
    case 'splinter':
      // The leading point runs along -Y, the violet tail splits in two.
      ribbon(4, 4, (i, t) => [i * TAU / 4, 0.004, t * 0.86 - 0.3, 0, Math.sin(t * Math.PI) * 0.155, 0, 4, 2.5, 4]);
      ribbon(12, 2, (i, t) => {
        const w = Math.sin(t * Math.PI);
        return [i * Math.PI + t * 7, 0.04 + w * 0.17, t * 1.45 - 0.17, w * 0.44, w * 0.04, -0.06, 3 - t * 2, 0.22, 4];
      });
      break;
    case 'corona':
      // Short incandescent ridges curl round the leading face. Leave dark
      // gaps so the white kernel is still distinct in daylight.
      ribbon(8, 5, (i, t) => {
        const a = t * Math.PI, w = Math.sin(a);
        return [i * TAU / 5 + 2.4 * t, 1.68 * w, -1.56 * Math.cos(a),
          0.96 * w, -0.54 * w, 0.34 * w, 4.2, 1.9 - t * 1.65, 0.18];
      });
      break;
    case 'flame':
      // Convect narrow tongues down the sides of the comet. Unequal lengths
      // and a second, tighter stream keep the tail from reading as a cone.
      ribbon(10, 5, (i, t) => {
        const w = Math.sin(t * Math.PI), wave = Math.sin(12 * t + i * 4);
        const a = i * TAU / 5 + 5.6 * t + wave * 0.22;
        const r = 0.66 + 1.75 * Math.sin(Math.PI * Math.sqrt(t)) + 0.38 * w * wave;
        return [a, r, -1.4 + t * (9 + i % 3 * 2), w * 0.81, -w * 1.08, -0.63 * w,
          6.8 - 3.8 * t, 2.3 * (1 - t) ** 3, 0.045];
      });
      ribbon(5, 2, (i, t) => [i * Math.PI - t * 2.8, 0.08, t * 8, 0, 1.4 * Math.sin(t * Math.PI), 0,
        3.1, 1.65 * (1 - t), 0.09]);
      break;
    case 'flare':
      // Wide, curved billows. Their roots push out first, the hot centres
      // roll up and the ragged crowns draw back into the rising air.
      ribbon(9, 7, (i, t) => {
        const w = Math.sin(t * Math.PI), bend = Math.sin(i * 13.7), height = 0.83 + 0.2 * Math.cos(i * 4);
        const a = i * TAU / 7 + bend * (0.16 + 0.48 * t) - 0.53;
        const r = 0.19 + 0.47 * Math.sin(2.62 * t) + 0.13 * bend + 0.12 * Math.sin(8 * t + i);
        return [a, r, height * t, 0.79 + 0.52 * w, 0.14 * w * bend, -0.11 * w,
          5.8 - 2 * t, 2.8 * (1 - t) + 0.28, 0.32 * (1 - t)];
      });
      break;
    case 'cyclone':
      // Three low tongues spiral in from the perimeter. Filaments carried
      // up the outside separate from the main body at the crest.
      ribbon(24, 3, (i, t) => [i * TAU / 3 + t * 5.2, 1.06 - 0.92 * t, 0.04 + 0.21 * t ** 3,
        0.05, 0.12 * Math.sin(Math.PI * t), 0.07, 2.2, 0.66, 0.13]);
      ribbon(30, 5, (i, t) => {
        const w = Math.sin(Math.PI * t);
        const eddy = Math.sin(t * 18 + i) + 0.42 * Math.sin(33 * t - i);
        const tongue = w * (0.48 + 0.35 * Math.sin(37 * t + i) + 0.17 * Math.cos(51 * t));
        return [i * TAU / 5 - t * (6.3 + i * 0.47), 0.17 + 0.96 * t ** 1.65 + 0.061 * eddy, 0.05 + t * (1.04 + 0.12 * Math.sin(i * 9)),
          tongue * 0.24, tongue * 0.04, tongue * 0.055, 2.35, 0.98 - 0.58 * t, 0.1];
      });
      break;
    case 'veil':
      ribbon(20, 5, (i, t) => {
        const w = Math.sin(t * Math.PI);
        return [i * TAU / 5 + 4.8 * t, 0.11 + 0.43 * w, t, w * 0.22, w * 0.09, -0.02, 0.26, 1.95, 1.65 + Math.sin(t * 10)];
      });
      break;
    case 'petals':
      // Each gold vein rises inside a rose petal, returning to the same
      // point at its tip. Both whorls share the one draw.
      ribbon(10, 8, (i, t) => {
        const w = Math.sin(Math.PI * t), high = i % 2 === 0;
        return [i * TAU / 8 + t * 1.25, 0.22 + w * (high ? 0.53 : 0.72), t * (high ? 1.88 : 1.08),
          0.38 * w, w * 0.13, -0.24 * w, 3.4, 0.12 + 1.1 * t * t, 0.24 + 0.42 * t];
      });
      ribbon(4, 8, (i, t) => {
        const w = Math.sin(Math.PI * t), high = i % 2 === 0;
        return [i * TAU / 8 + t * 1.25 - 0.09 * w, 0.22 + w * (high ? 0.53 : 0.72), t * (high ? 1.88 : 1.08),
          0.06 * w, w * 0.045, 0, 4, 2.3, 0.68];
      });
      break;
    case 'charge':
      // Paired leaders fork out of the crystal, white at their roots,
      // thinning into blue-violet at the extremes.
      ribbon(10, 6, (i, t) => {
        const w = Math.sin(t * Math.PI), jag = Math.sin(47 * i + t * 43);
        return [i * TAU / 6 + 1.9 * t + jag * 0.36, t * 0.68,
          (i % 2 ? 1 : -1) * (w * 0.28 + jag * 0.12), w * 0.16, 0.02, w * 0.047,
          0.45 + 2.8 * (1 - t) ** 3, 0.52 + 2.5 * (1 - t), 5.3];
      });
      break;
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(pos, 3));
  geo.setAttribute('color', floats(colors, 3));
  geo.setAttribute('uv', floats(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  cache.set(form, geo);
  return geo;
}

export function streakLight(opacity = 1) {
  const mat = additive(0xffffff, 1, opacity);
  mat.vertexColors = true;
  return mat;
}

// Broad ribbons dissolve into a bright filament and its finer echo.
// The two stops at the edges keep the silhouette soft even at arm's length.
let silk: ReturnType<typeof textureFromCanvas> | undefined;
function filament() {
  if (silk) return silk;
  const canvas = canvasOf(128, 16), c = ctx2d(canvas);
  const wash = c.createLinearGradient(0, 0, 128, 0);
  for (const [x, a] of [[0, 0], [0.07, 0.52], [0.13, 1], [0.18, 0.85], [0.4, 0.32],
    [0.68, 0.1], [0.73, 0.64], [0.78, 0.18], [1, 0]]) {
    wash.addColorStop(x, 'rgba(255,255,255,' + a + ')');
  }
  c.fillStyle = wash;
  c.fillRect(0, 0, 128, 16);
  return silk = textureFromCanvas(canvas);
}

// A shared turbulent edge for Cinderburst. Warp the larger pockets with
// finer noise so the hot seams break into cooler, translucent wisps.
let fire: ReturnType<typeof textureFromCanvas> | undefined;
function billow() {
  if (fire) return fire;
  const size = 128, canvas = canvasOf(size), c = ctx2d(canvas);
  const pixels = c.createImageData(size, size), p = pixels.data;
  const noise = makeFbm(718, 5, 5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size, v = (y + 0.5) / size, i = 4 * (y * size + x);
    const warp = noise(u * 1.6, v * 1.4) - 0.5;
    const gas = noise(u + warp * 0.32, v * 0.82 - warp * 0.26);
    const heat = clamp((gas - 0.29) * 2.3, 0, 1);
    const edge = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    p[i] = 255;
    p[i + 1] = 62 + 193 * heat;
    p[i + 2] = 180 * heat;
    p[i + 3] = 255 * clamp((edge + gas * 0.92 - 0.72) * 2.8, 0, 1) * (0.12 + 0.88 * heat);
  }
  c.putImageData(pixels, 0, 0);
  return fire = textureFromCanvas(canvas);
}

export function streams(form: Form, opacity = 1) {
  const m = new Mesh(streamers(form), streakLight(opacity));
  if (form === 'flame' || form === 'petals' || form === 'veil') m.material.map = filament();
  if (form === 'flare') m.material.map = billow();
  m.name = 'Mage ' + form;
  return m;
}

const up = new Vec3(0, 1, 0), back = new Vec3();
/** Turn the local tail (+Y) away from the direction of flight, including homing. */
export function trailBehind(mesh: Mesh, velocity: Vec3): void {
  if (velocity.lengthSq() > 1e-8) mesh.quaternion.setFromUnitVectors(up, back.copy(velocity).normalize().negate());
}
