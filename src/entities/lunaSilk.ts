// What Lunaveil's fight is drawn with: her shadow, the threads of light and silk, and the ring of dust she sheds. Each
// strip runs from a bright edge to a dim one in a single additive draw.
import { floats, Geometry } from '../engine/api/index.ts';
import { RING } from '../data/foes/lunaveil.ts';
import { TAU } from '../util.ts';
import { ROUND } from './lunaRing.ts';

type Point = [number, number, number];
type Strip = (t: number) => [Point, Point];

/** A luna moth's right wings laid flat, her head towards +z: the forewing swept to its tip, the hindwing drawn out into
 *  its streamer. The mark she hunts under (Moonfall). */
const WINGS: readonly (readonly [number, number])[][] = [
  [[0.05, 0.17], [0.36, 0.42], [0.74, 0.6], [0.99, 0.6], [0.94, 0.36], [0.8, 0.12], [0.46, 0], [0.06, 0]],
  [[0.05, 0.02], [0.4, -0.03], [0.68, -0.1], [0.73, -0.32], [0.56, -0.52], [0.47, -0.72], [0.52, -1], [0.36, -0.78],
    [0.28, -0.52], [0.07, -0.26]],
];

/** The point `t` of the way round a closed line through `points`, smooth at each. */
function round(points: readonly (readonly [number, number])[], t: number): [number, number] {
  const n = points.length, at = t * n, i = Math.floor(at) % n, k = at - Math.floor(at);
  const [a, b, c, d] = [-1, 0, 1, 2].map(step => points[(i + step + n) % n]);
  const along = (axis: 0 | 1): number => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * k
    + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * k * k + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * k ** 3);
  return [along(0), along(1)];
}

/** `moth`: her shadow, 1 m from its middle to a wing's tip. `thread`: a thread 1 m long down +z, 1 m wide at its
 *  root and narrowing, two strips crossed so it's seen from any side. */
export function lunaSilk(form: 'moth' | 'thread'): Geometry {
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  function strip(steps: number, lip: Point, shade: Point, path: Strip, glow = (_t: number) => 1): void {
    for (let i = 0; i <= steps; i++) {
      const [a, b] = path(i / steps), lit = glow(i / steps);
      const k = points.length / 3;
      points.push(...a, ...b);
      colors.push(...lip.map(c => c * lit), ...shade.map(c => c * lit));
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }

  if (form === 'thread') {
    const core: Point = [1, 0.95, 0.85], edge: Point = [0.05, 0.04, 0.03];
    for (const upright of [0, 1]) for (const side of [-1, 1]) {
      strip(16, core, edge, t => {
        const wide = side * (0.5 - 0.3 * t);
        return [[0, 0, t], [upright ? 0 : wide, upright ? wide : 0, t]];
      });
    }
  } else {
    const rim: Point = [0.9, 2.3, 2.5], inner: Point = [0.1, 0.34, 0.5], heart: Point = [0.03, 0.08, 0.16];
    for (const sign of [-1, 1]) {
      for (const [w, points] of WINGS.entries()) {
        const middle = w ? [0.4, -0.26] : [0.56, 0.3];
        const drawn = (t: number, share: number): Point => {
          const [x, z] = round(points, t);
          return [sign * (middle[0] + (x - middle[0]) * share), 0, middle[1] + (z - middle[1]) * share];
        };
        strip(56, rim, inner, t => [drawn(t, 1), drawn(t, 0.86)]);
        strip(56, inner, heart, t => [drawn(t, 0.86), drawn(t, 0.34)]);
        strip(20, [2.3, 1.5, 2.6], inner, t => {
          const x = Math.cos(TAU * t), z = Math.sin(TAU * t), size = w ? 0.075 : 0.1;
          return [[sign * (middle[0] + x * size), 0, middle[1] + z * size],
            [sign * (middle[0] + x * size * 0.5), 0, middle[1] + z * size * 0.5]];
        });
      }
      // her feathered antennae, and half her body
      strip(12, rim, inner, t => {
        const x = 0.03 + 0.24 * t ** 0.7, z = 0.3 + 0.3 * t, wide = 0.035 * Math.sin(Math.PI * Math.min(1, t + 0.12));
        return [[sign * x, 0, z + wide], [sign * (x + wide), 0, z - wide]];
      });
      strip(16, rim, inner, t => {
        const z = 0.32 - 0.8 * t, wide = 0.07 * Math.sin(Math.PI * t) ** 0.6;
        return [[sign * wide, 0, z], [0, 0, z]];
      });
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(points, 3));
  geo.setAttribute('color', floats(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/** the steps the ring of dust is laid in, and the indices to each: shown to the first n steps, that much of it is shed */
export const BAND = { steps: 96, each: 18 } as const;

/** The ring of dust on the floor, its outer edge 1 m from its middle, the middle of its gap down +z and shed from one
 *  side of that round to the other: a thin bright lip where it reaches to, dim inside so a hero in it is seen. */
export function dustBand(): Geometry {
  const xyz: number[] = [], rgb: number[] = [], faces: number[] = [];
  const across = [[1 - RING.thick, 0.05], [1 - RING.thick * 0.55, 0.3], [0.965, 1], [1, 0.12]] as const;
  for (let i = 0; i <= BAND.steps; i++) {
    const a = RING.gap + ROUND * i / BAND.steps, k = xyz.length / 3;
    for (const [out, lit] of across) {
      xyz.push(Math.sin(a) * out, 0, Math.cos(a) * out);
      rgb.push(0.75 * lit, 1.05 * lit, 0.16 * lit);
    }
    if (i) for (let j = 0; j < 3; j++) faces.push(k - 4 + j, k - 3 + j, k + j, k + j, k - 3 + j, k + 1 + j);
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(xyz, 3));
  geometry.setAttribute('color', floats(rgb, 3));
  geometry.setIndex(faces);
  return geometry;
}
