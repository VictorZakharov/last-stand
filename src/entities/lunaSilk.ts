// What Lunaveil's flight is drawn with: her shadow, the crests of her wind and the ribbons in her wake. Each strip runs
// from a bright edge to a dim one in a single additive draw.
import { floats, Geometry } from '../engine/api/index.ts';
import { GUST, SWOOP } from '../data/foes/lunaveil.ts';
import { TAU } from '../util.ts';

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

/** `moth`: her shadow, 1 m from its middle to a wing's tip. `gale`: a crest of wind, an arc 1 m out over her fan and 1 m
 *  high, laid back as a breaking wave. `wake`: two ribbons off her wing tips along a lane 1 m long. */
export function lunaSilk(form: 'moth' | 'gale' | 'wake'): Geometry {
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

  if (form === 'gale') {
    // torn into streaks that thin towards both ends, as wind carrying dust is seen
    const crest: Point = [0.3, 0.5, 0.52], foot: Point = [0, 0.01, 0.015], out = GUST.half * 0.94;
    for (const [at, high, back] of [[0.03, 0.42, 0], [0.3, 0.5, 0.05], [0.62, 0.38, 0.1]]) {
      strip(36, crest, foot, t => {
        const a = (2 * t - 1) * out, r = 1 - back - 0.02 * Math.sin(9 * t + 20 * at);
        const lift = high * Math.sin(Math.PI * t) ** 0.7;
        return [[Math.sin(a) * r, at + lift, Math.cos(a) * r], [Math.sin(a) * (r - 0.09), at, Math.cos(a) * (r - 0.09)]];
      }, t => Math.sin(Math.PI * t) * (0.5 + 0.5 * Math.sin(t * 31 + 40 * at)) ** 1.5);
    }
  } else if (form === 'wake') {
    const pale: Point = [0.85, 1.05, 1.35], dusk: Point = [0.06, 0.08, 0.2];
    for (const sign of [-1, 1]) {
      for (const [across, high, wide] of [[SWOOP.wide * 1.25, 1.75, 0.2], [SWOOP.wide * 0.72, 1.1, 0.12]]) {
        strip(28, pale, dusk, t => {
          const x = sign * (across + 0.14 * Math.sin(t * 11 + across)), y = high + 0.22 * Math.sin(t * 8 + sign);
          return [[x, y, t], [x - sign * wide * Math.sin(Math.PI * t), y - 0.05, t]];
        }, t => t * Math.min(1, (1 - t) * 6));
      }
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

/** The dust's reach on the floor, 1 m round: a thin bright lip at its edge, dim inside so the hero in it is seen. */
export function dustPatch(): Geometry {
  const xyz = [0, 0, 0], rgb = [0.09, 0.12, 0.02], faces: number[] = [];
  for (let i = 0; i <= 56; i++) {
    const x = Math.sin(i * TAU / 56), z = Math.cos(i * TAU / 56), k = xyz.length / 3;
    xyz.push(0.84 * x, 0, 0.84 * z, 0.95 * x, 0, 0.95 * z, x, 0, z);
    rgb.push(0.07, 0.1, 0.015, 0.75, 1.05, 0.16, 0, 0, 0);
    if (i) faces.push(0, k - 3, k, k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2);
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(xyz, 3));
  geometry.setAttribute('color', floats(rgb, 3));
  geometry.setIndex(faces);
  return geometry;
}
