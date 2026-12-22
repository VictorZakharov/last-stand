// A row of blunt teeth, each a rounded block of its own set along a curve: laid into the jaw's own sculpt they melted
// into a ridge.
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { mulberry } from '../../../util';
import type { Tone } from './bodyForm';
import { tinted } from './pieces';

export interface TeethRow {
  /** the gum's line on the left, from the middle back (m): mirrored for the right */
  along: Vec3Tuple[];
  /** how many a side; the front one's width, height and depth (m), and the last one's share of it */
  count: number;
  size: Vec3Tuple;
  back: number;
  /** 1 standing up from the gum, -1 hanging from it */
  up: 1 | -1;
  /** how unevenly they stand, and the ones missing (from the left's back, 0, to the right's) */
  uneven: number;
  missing?: number[];
  seed: number;
}

/** The point `along` (0 to 1) a line of points, and the way it goes there. */
function onLine(points: Vec3[], along: number): { at: Vec3; way: Vec3 } {
  const lengths = points.slice(1).map((point, i) => point.distanceTo(points[i]));
  let left = along * lengths.reduce((sum, length) => sum + length, 0);
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  return { at: points[i].clone().lerp(points[i + 1], left / lengths[i]), way: points[i + 1].clone().sub(points[i]).normalize() };
}

/** Where the left half of a row of `count` teeth a side stands along its gum, from the middle back. */
export function rowPlaces(along: Vec3Tuple[], count: number): { at: Vec3; way: Vec3 }[] {
  const line = along.map((point) => new Vec3(...point));
  return Array.from({ length: count }, (_, i) => onLine(line, (i + 0.5) / count));
}

/** The row as one geometry. */
export function teeth({ along, count, size: [wide, high, deep], back, up, uneven, missing = [], seed }: TeethRow, tone: Tone): Geometry {
  const random = mulberry(seed);
  const places = rowPlaces(along, count);
  const parts: Geometry[] = [];
  let place = 0;
  for (const side of [1, -1]) {
    for (let i = 0; i < count; i++) {
      const { at, way } = places[i];
      const share = 1 + (back - 1) * (i / Math.max(1, count - 1));
      const [tall, tilt, twist] = [1 + (random() - 0.5) * uneven, (random() - 0.5) * uneven * 0.5, (random() - 0.5) * uneven * 0.6];
      if (missing.includes(place++)) continue;
      const block = shapes.sphere(1, 8, 6);
      const { position } = block.attributes;
      // (a ball drawn out towards a block: flat faces, round edges, a little narrower at the gum)
      for (let k = 0; k < position.count; k++) {
        const squared = (value: number): number => Math.sign(value) * Math.abs(value) ** 0.5;
        const y = squared(position.getY(k));
        const narrow = 1 - 0.16 * (1 - y * up) * 0.5;
        position.setXYZ(k, squared(position.getX(k)) * wide * 0.5 * share * narrow, y * high * 0.5 * share * tall, squared(position.getZ(k)) * deep * 0.5 * share);
      }
      block.computeVertexNormals();
      const light = 0.86 + random() * 0.2;
      block.rotateZ(tilt).rotateY(Math.atan2(-way.z, way.x) * side + twist);
      parts.push(tinted(block.translate(at.x * side, at.y + up * high * 0.32 * share * tall, at.z), tone.map((value) => value * light) as Tone));
    }
  }
  return mergeGeometries(parts)!;
}
