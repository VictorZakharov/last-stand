// A group of tapered streamers in one reusable draw. Positions are local to
// the effect, colours linear. Width falls to zero before the strip ends.
import { floats, Geometry, Mesh, Vec3 } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { TAU } from '../util';

type Form = 'splinter' | 'flame' | 'flare' | 'comet' | 'cyclone' | 'veil' | 'charge' | 'petals';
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
        colors.push(red * light, green * light, blue * light, red * light * 0.14, green * light * 0.07, blue * light * 0.25);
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
    case 'flame':
      ribbon(10, 6, (i, t) => {
        const w = Math.sin(t * Math.PI);
        return [i * TAU / 6 + 3 * t, 0.38 + 1.5 * w, -1 + t * (7 + i % 3 * 2), w * 0.75, -w * 0.69, -0.5, 3, 1.15 * (1 - t) ** 2, 0.04];
      });
      break;
    case 'flare':
      ribbon(9, 14, (i, t) => {
        const w = Math.sin(Math.PI * t);
        return [i * TAU / 14 + 0.36 * t, 0.17 + t * (0.51 + 0.24 * Math.sin(i * 4)), t * t * (0.29 + 0.41 * (i % 3) / 2) + w * 0.15,
          0.25 * w, -0.12 * w, -0.2 * w, 3, 1.3 * (1 - t), 0.06];
      });
      break;
    case 'comet':
      ribbon(14, 5, (i, t) => {
        const w = Math.sin(Math.PI * t);
        return [i * TAU / 5 + t * 4, 0.1 + w * 0.34, t * (1 - 0.09 * i), 0.65 * w, -0.15 * w, -0.05, 0.36, 2.2 - 2 * t, 2.6];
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
      // Paired, pointed petals curl up and in towards the healed hero.
      ribbon(14, 8, (i, t) => {
        const w = Math.sin(Math.PI * t);
        const high = i % 2 === 0;
        return [i * TAU / 8 + t * 1.9, 0.31 + w * (high ? 0.33 : 0.52), t * (high ? 1.78 : 0.95),
          0.16 * w, w * 0.065, -0.14 * w, 2.3, 0.14 + 0.64 * t, 0.25 + 0.64 * t];
      });
      break;
    case 'charge':
      ribbon(12, 5, (i, t) => {
        const w = Math.sin(t * Math.PI), jag = Math.sin(123 * i + t * 55);
        return [i * TAU / 5 + 1.2 * t + jag * 0.24, t * 0.54, (i % 2 ? 1 : -1) * (w * 0.26 + jag * 0.08),
          w * 0.09, 0.01, w * 0.022, 0.42, 1.55, 4];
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

export function streams(form: Form, opacity = 1) {
  const m = new Mesh(streamers(form), streakLight(opacity));
  if (form === 'petals' || form === 'veil' || form === 'flare') m.material.map = filament();
  m.name = 'Mage ' + form;
  return m;
}

const up = new Vec3(0, 1, 0), back = new Vec3();
/** Turn the local tail (+Y) away from the direction of flight, including homing. */
export function trailBehind(mesh: Mesh, velocity: Vec3): void {
  if (velocity.lengthSq() > 1e-8) mesh.quaternion.setFromUnitVectors(up, back.copy(velocity).normalize().negate());
}
