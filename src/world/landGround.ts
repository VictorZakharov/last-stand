// The village's ground where it isn't level (`villageLand.ts`): the part of the ground's disk round the hill and the
// river, cut out of it (`groundDisk.ts`) and laid here in blocks of 4 m, each split fine only where the land rises or
// falls in it. The blocks meet point for point, and a skirt under the cut's edge closes any hair between it and the disk.
import { Geometry, floats, Vec3 } from '../engine/api/index.ts';
import type { Spot } from '../data/village';
import { landHeight, landNormal } from './villageLand';

const BLOCK = 4, PARTS = 10, STEP = BLOCK / PARTS;
/** the part of the ground laid here: the river's strip and the hill's, as one outline of whole blocks (x, z; m) */
const STRIP = { x0: -44, x1: -16, z0: -48, z1: 48 }, EAST = { x0: -16, x1: 8, z0: 4, z1: 40 };
/** and the river's past the palisade, up and down it: each a piece of its own, drawn only where it's in view */
const UP = { x0: STRIP.x0, x1: -24, z0: -100, z1: STRIP.z0 }, DOWN = { x0: STRIP.x0, x1: -24, z0: STRIP.z1, z1: 100 };
export const LAND_CUT: readonly Spot[] = [
  [UP.x0, UP.z0], [UP.x1, UP.z0], [UP.x1, STRIP.z0], [STRIP.x1, STRIP.z0], [STRIP.x1, EAST.z0], [EAST.x1, EAST.z0], [EAST.x1, EAST.z1],
  [STRIP.x1, EAST.z1], [STRIP.x1, STRIP.z1], [DOWN.x1, DOWN.z0], [DOWN.x1, DOWN.z1], [DOWN.x0, DOWN.z1],
];
const SKIRT = { wide: 0.4, down: 0.015 };

/** The ground inside `LAND_CUT`, its picture laid as the disk's of `radius` is: the village's, and the river's either way
 *  past it. */
export const landGround = (radius: number): Geometry[] => [laid(radius, [STRIP, EAST], true), laid(radius, [UP]), laid(radius, [DOWN])];

function laid(radius: number, rects: readonly { x0: number; x1: number; z0: number; z1: number }[], skirted = false): Geometry {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], up = new Vec3();
  const points = new Map<string, number>();
  const point = (x: number, z: number, y = landHeight(x, z)): number => {
    const key = `${Math.round(x * 100)},${Math.round(z * 100)},${y < 0 && y === -SKIRT.down ? 1 : 0}`, had = points.get(key);
    if (had !== undefined) return had;
    at.push(x, y, z);
    landNormal(x, z, up);
    normal.push(up.x, up.y, up.z);
    uv.push(x / (radius * 2) + 0.5, -z / (radius * 2) + 0.5);
    points.set(key, at.length / 3 - 1);
    return at.length / 3 - 1;
  };
  const uneven = new Map<string, boolean>();
  const rough = (x0: number, z0: number): boolean => {
    const inside = [STRIP, EAST, UP, DOWN].some((r) => x0 >= r.x0 && x0 < r.x1 && z0 >= r.z0 && z0 < r.z1);
    if (!inside) return false;
    const key = `${x0},${z0}`, had = uneven.get(key);
    if (had !== undefined) return had;
    let is = false;
    for (let j = 0; j <= PARTS && !is; j++) for (let i = 0; i <= PARTS && !is; i++) is = Math.abs(landHeight(x0 + i * STEP, z0 + j * STEP)) > 0.002;
    uneven.set(key, is);
    return is;
  };
  for (const r of rects) for (let z0 = r.z0; z0 < r.z1; z0 += BLOCK) for (let x0 = r.x0; x0 < r.x1; x0 += BLOCK) {
    if (rough(x0, z0)) {
      for (let j = 0; j < PARTS; j++) for (let i = 0; i < PARTS; i++) {
        const x = x0 + i * STEP, z = z0 + j * STEP;
        const a = point(x, z), b = point(x, z + STEP), c = point(x + STEP, z + STEP), d = point(x + STEP, z);
        // (split along the way that bends less, so a bank's edge isn't a saw's)
        if (Math.abs(at[a * 3 + 1] - at[c * 3 + 1]) < Math.abs(at[b * 3 + 1] - at[d * 3 + 1])) index.push(a, b, c, a, c, d);
        else index.push(a, b, d, b, c, d);
      }
      continue;
    }
    // (level: a fan from its middle, with a rough neighbour's points along the side they share)
    const middle = point(x0 + BLOCK / 2, z0 + BLOCK / 2), ring: number[] = [];
    const sides: [number, number, number, number, boolean][] = [
      [x0, z0, 0, 1, rough(x0 - BLOCK, z0)], [x0, z0 + BLOCK, 1, 0, rough(x0, z0 + BLOCK)],
      [x0 + BLOCK, z0 + BLOCK, 0, -1, rough(x0 + BLOCK, z0)], [x0 + BLOCK, z0, -1, 0, rough(x0, z0 - BLOCK)],
    ];
    for (const [x, z, dx, dz, fine] of sides) {
      const parts = fine ? PARTS : 1;
      for (let k = 0; k < parts; k++) ring.push(point(x + dx * BLOCK * k / parts, z + dz * BLOCK * k / parts));
    }
    ring.forEach((p, k) => index.push(middle, p, ring[(k + 1) % ring.length]));
  }
  if (skirted) LAND_CUT.forEach(([ax, az], k) => {
    const [bx, bz] = LAND_CUT[(k + 1) % LAND_CUT.length], ox = Math.abs(bz - az) > 0 ? SKIRT.wide : 0, oz = ox ? 0 : SKIRT.wide;
    const [x0, x1] = [Math.min(ax, bx), Math.max(ax, bx)], [z0, z1] = [Math.min(az, bz), Math.max(az, bz)], y = -SKIRT.down;
    const [a, b, c, d] = [point(x0 - ox, z0 - oz, y), point(x0 - ox, z1 + oz, y), point(x1 + ox, z1 + oz, y), point(x1 + ox, z0 - oz, y)];
    index.push(a, b, c, a, c, d);
  });
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('normal', floats(normal, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(index);
  return g;
}
