// Forged iron on a creature: a pauldron's lames, each a band of a dome with its edge rolled and its rivets, flat plates
// cut to an outline with a bevel round them, rivets, and chains hung between two points.
import { mergeGeometries, Quat, Vec3, type Geometry, type Vec3Tuple } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { lathe, taperTube } from '../shapes';
import type { Tone } from './bodyForm';
import { still } from './cloth';
import { flat } from './drawn';
import { stood, tinted } from './pieces';

const plain = (geometry: Geometry): Geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
/** Geometries as one, their corners their own. */
export const together = (parts: Geometry[]): Geometry => mergeGeometries(parts.map(plain))!;

/** A rivet of radius `r`, standing at `at` along `way`. */
export const rivet = (r: number, at: Vec3Tuple, way: Vec3Tuple, tone: Tone): Geometry => (
  stood(tinted(lathe([[r, 0], [r * 0.86, r * 0.45], [r * 0.45, r * 0.72], [0.001, r * 0.78]], 7), tone), at, way)
);

/** A lame: a band of a dome (its axis +y) of radii `half`, from `high` to `low` (rad down from its top), the lower edge
 *  carried down by `dip` where `turn` faces its middle (+x), its iron and its worn edge. */
export interface Lame {
  half: Vec3Tuple;
  high: number;
  low: number;
  dip: number;
  /** how far round it reaches either side of its middle (rad) */
  round: number;
  /** how far its lower edge is flared out (m) */
  flare?: number;
  rivets?: number;
  /** its columns, and the steps of its rolled edge: fewer for one seen from afar */
  cols?: number;
  rim?: number;
}
export function lame({ half, high, low, dip, round, flare = 0.02, rivets = 0, cols = 22, rim = 30 }: Lame, iron: Tone, worn: Tone, edge = 0.008): Geometry {
  const point = (u: number, v: number, off = 0): Vec3 => {
    const turn = (u - 0.5) * 2 * round;
    const foot = low + dip * Math.cos(turn * Math.PI / round / 2) ** 2;
    const down = high + (foot - high) * v;
    // (its lower edge stood off what lies under it)
    const flared = off + flare * v ** 3;
    return new Vec3(
      Math.sin(down) * Math.cos(turn) * (half[0] + flared), Math.cos(down) * (half[1] + off), Math.sin(down) * Math.sin(turn) * (half[2] + flared),
    );
  };
  const band = still({
    cols, rows: 5, hem: () => 1, hole: () => false, size: [0.3, 0.2],
    at: (u, v, out) => out.copy(point(1 - u, v)), tone: (u, v) => iron.map((c) => c * (0.8 + 0.3 * v + 0.12 * Math.sin(u * 40))) as Tone,
  });
  // (and its inside, where it stands off the body)
  const inside = band.clone();
  const { position, normal } = inside.attributes;
  for (let i = 0; i < position.count; i++) {
    const inward = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    position.setXYZ(i, position.getX(i) - inward[0] * edge * 0.6, position.getY(i) - inward[1] * edge * 0.6, position.getZ(i) - inward[2] * edge * 0.6);
    normal.setXYZ(i, -inward[0], -inward[1], -inward[2]);
  }
  const wound = Array.from(inside.index!.array);
  inside.setIndex(wound.map((_, k) => wound[k % 3 === 0 ? k : k % 3 === 1 ? k + 1 : k - 1]));
  const along = Array.from({ length: 19 }, (_, k) => point(k / 18, 1, 0.001));
  const rolled = tinted(taperTube(along, () => edge, rim, 6), worn);
  const studs = Array.from({ length: rivets }, (_, k) => {
    const at = point((k + 0.5) / rivets, 0.72, 0.002);
    return rivet(edge * 1.5, at.toArray(), [at.x / half[0], at.y / half[1], at.z / half[2]], worn);
  });
  return together([band, inside, rolled, ...studs]);
}

/** A flat polygon (its corners counter-clockwise, seen from ahead of it), of one tone. */
const polygon = (corners: Vec3[], tone: Tone): Geometry => (
  flat(corners.slice(2).flatMap((corner, k) => [corners[0].clone(), corners[k + 1].clone(), corner.clone()]), tone, 1)
);

/** A flat plate of outline `edge` (x, y; counter-clockwise, convex), `thick` deep towards +z, its rim bevelled `bevel` m
 *  in and rubbed bright. */
export function plate(edge: [number, number][], thick: number, bevel: number, iron: Tone, worn: Tone): Geometry {
  const middle: [number, number] = [0, 1].map((axis) => edge.reduce((sum, at) => sum + at[axis], 0) / edge.length) as [number, number];
  const ring = (inward: number, z: number): Vec3[] => edge.map(([x, y]) => {
    const [dx, dy] = [middle[0] - x, middle[1] - y];
    const long = Math.hypot(dx, dy);
    return new Vec3(x + dx / long * inward, y + dy / long * inward, z);
  });
  const [back, front, inner] = [ring(0, 0), ring(0, thick * 0.6), ring(bevel, thick)];
  const side = (low: Vec3[], high: Vec3[], tone: Tone): Geometry[] => edge.map((_, k) => {
    const next = (k + 1) % edge.length;
    return polygon([low[k], low[next], high[next], high[k]], tone);
  });
  return together([
    ...side(back, front, iron), ...side(front, inner, worn), polygon(inner, iron), polygon([...back].reverse(), iron),
  ]);
}

/** A chain from the first of `points` to the last, sagging as they do: links `long` m, their iron `r` thick, every
 *  other one turned a quarter. */
export function chain(points: Vec3[], long: number, r: number, tone: Tone): Geometry {
  const links: Geometry[] = [];
  const legs = points.slice(1).map((at, k) => at.distanceTo(points[k]));
  const whole = legs.reduce((sum, leg) => sum + leg, 0);
  const pitch = long - r * 2.6;
  const count = Math.max(1, Math.round(whole / pitch));
  const at = (gone: number): Vec3 => {
    let left = Math.max(0, Math.min(whole, gone));
    for (const [k, leg] of legs.entries()) {
      if (left <= leg || k === legs.length - 1) return points[k].clone().lerp(points[k + 1], left / leg);
      left -= leg;
    }
    return points[0].clone();
  };
  for (let k = 0; k < count; k++) {
    const middle = at((k + 0.5) * whole / count);
    const way = at((k + 1) * whole / count).sub(at(k * whole / count)).normalize();
    const link = tinted(shapes.torus(long * 0.36, r, 5, 8).scale(0.72, long / 2 / (long * 0.36 + r), 1), tone);
    link.rotateY(k % 2 ? Math.PI / 2 : 0);
    links.push(plain(link.applyQuaternion(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), way)).translate(middle.x, middle.y, middle.z)));
  }
  return mergeGeometries(links)!;
}

/** Points of a chain hung from `from` to `to`, its middle `sag` m under them, `out` a push away from what it hangs on. */
export const hungBetween = (from: Vec3Tuple, to: Vec3Tuple, sag: number, out: Vec3Tuple = [0, 0, 0]): Vec3[] => (
  Array.from({ length: 13 }, (_, k) => {
    const t = k / 12;
    const low = 4 * t * (1 - t);
    return new Vec3(...from).lerp(new Vec3(...to), t).add(new Vec3(out[0] * low, out[1] * low - sag * low, out[2] * low));
  })
);
