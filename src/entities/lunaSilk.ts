// A salvo shares its silk. Each strip runs from a bright edge to a dim one in a single additive draw.
import { floats, Geometry, type Mesh } from '../engine/api/index.ts';
import { TAU } from '../util.ts';

type Point = [number, number, number];
type Strip = (t: number) => [Point, Point];
export type Flight = 'echo' | 'blade' | 'star';

const TIP = 0.7;

/** Stretch the tail as it falls, keeping the lower point on course for the floor. */
export function dropStar(mesh: Mesh, t: number, floor: number, aim: number): void {
  const fall = t ** 4, size = Math.min(1, t * 4);
  const length = size * (0.72 + 1.24 * fall);
  mesh.position.y = floor + 4.5 * (1 - fall) + TIP * length;
  mesh.rotation.y = aim + 3.6 * t;
  mesh.scale.set(size, length, size);
}

export function lunaSilk(form: Flight | 'compass'): Geometry {
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  function strip(steps: number, lip: Point, shade: Point, path: Strip): void {
    for (let i = 0; i <= steps; i++) {
      const [a, b] = path(i / steps);
      const k = points.length / 3;
      points.push(...a, ...b);
      colors.push(...lip, ...shade);
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }

  if (form === 'blade') {
    // Pearl cutting edge, violet fan and two threads pulled from the tips.
    for (const [offset, width, lift] of [[0, 0.12, 0.07], [0.1, 0.74, 0.4], [0.94, 0.09, 0.5], [1.23, 0.045, 0.6]]) {
      strip(24, offset === 0 ? [3, 2.2, 4] : [0.64, 0.08, 2.6], [0.09, 0.02, 0.38], t => {
        const u = 2 * t - 1, arch = 1 - u * u;
        const x = u * 1.25, y = 0.22 * u + lift * arch, z = (1.24 - offset) * arch - 0.58;
        return [[x, y, z], [x, y + width * arch * 0.42, z - width * arch]];
      });
    }
  } else if (form === 'echo') {
    // Two pairs of scalloped wings and the eyespots on the forewings.
    const mint: Point = [0.25, 2.2, 1.65], dusk: Point = [0.01, 0.04, 0.13];
    for (const sign of [-1, 1]) {
      for (const rear of [false, true]) {
        strip(28, mint, dusk, t => {
          const arch = Math.sin(Math.PI * t);
          const x = (rear ? 0.6 : 0.88) * arch * (1 + 0.044 * Math.sin(7 * Math.PI * t));
          const z = rear ? 0.04 + t * 0.65 : 0.05 - t * 0.58;
          return [[sign * x, 0, z], [sign * x * 0.71, 0, z * 0.73]];
        });
      }
      strip(16, mint, dusk, t => {
        const x = Math.cos(TAU * t), z = Math.sin(TAU * t);
        return [[sign * (0.46 + x * 0.12), 0, -0.19 + z * 0.12], [sign * (0.46 + x * 0.05), 0, -0.19 + z * 0.05]];
      });
    }
  } else {
    // Match the compass on the ground to the comet above it, even seen straight down.
    const gold: Point = [2.4, 0.88, 0.09], ember: Point = [0.26, 0.045, 0.01];
    for (let i = 0; i < 8; i++) {
      const angle = i * TAU / 8, x = Math.sin(angle), z = Math.cos(angle);
      const length = i % 2 ? 0.52 : 0.89;
      strip(2, gold, ember, t => {
        const w = t === 0.5 ? 0.09 : 0;
        const r = t === 0.5 ? 0.21 : t * length;
        return [[r * x + w * z, 0, r * z - w * x], [r * x - w * z, 0, r * z + w * x]];
      });
    }
    if (form === 'star') {
      for (let i = 0; i < 3; i++) {
        const angle = i * TAU / 3;
        strip(2, [4, 3.2, 1.5], gold, t => {
          const w = t === 0.5 ? 0.28 : 0, x = w * Math.cos(angle), z = w * Math.sin(angle);
          const y = t === 0 ? -TIP : t === 1 ? 1.42 : 0;
          return [[0, y, 0], [x, y, z]];
        });
        strip(20, gold, [0.18, 0.025, 0], t => {
          const a = angle + 4.4 * t, r = 0.44 * Math.sin(Math.PI * t), y = t * 2.45;
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          return [[x, y, z], [0.63 * x, y, 0.63 * z]];
        });
      }
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(points, 3));
  geo.setAttribute('color', floats(colors, 3));
  geo.setIndex(indices);
  return geo;
}
