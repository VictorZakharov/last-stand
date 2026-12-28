// The pass's firs: a straight trunk and tiers of boughs, each bough a card bent down under its own weight with a painted
// frond on it (`treePictures.ts`), short at the crown and long at the skirt. Grown a metre high, its foot at the origin, as
// the village's trees are (`ezTrees.ts`), for instancing. Plain geometry.
import { Attribute, Geometry, Vec3 } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../../util';

/** A fir as it's grown: how many tiers it has, how wide its skirt is (of its height), where its skirt begins, and how far
 *  its boughs hang */
interface Grown { seed: number; tiers: number; skirt: number; from: number; hang: number }
/** the kinds: an old one full to the ground, a slim one, a wind-worn one with its foot bare */
export const FIRS: readonly Grown[] = [
  { seed: 71, tiers: 19, skirt: 0.215, from: 0.07, hang: 0.5 },
  { seed: 72, tiers: 18, skirt: 0.165, from: 0.1, hang: 0.62 },
  { seed: 73, tiers: 14, skirt: 0.2, from: 0.24, hang: 0.4 },
];

/** A fir's two geometries: its trunk's bark and its boughs. */
export interface Fir { bark: Geometry; boughs: Geometry }

/** One fir grown. */
export function growFir({ seed, tiers, skirt, from, hang }: Grown): Fir {
  const rng = mulberry(seed);
  const at: number[] = [], ways: number[] = [], uv: number[] = [], faces: number[] = [];
  const out = new Vec3(), aside = new Vec3(), spot = new Vec3(), way = new Vec3();
  const bough = (high: number, turn: number, long: number, wide: number, lift: number): void => {
    out.set(Math.sin(turn), 0, Math.cos(turn));
    aside.set(out.z, 0, -out.x);
    const first = at.length / 3;
    // (up off the trunk a little, over, and down at its tip)
    [0, 0.5, 1].forEach((share, row) => {
      const y = high + long * (lift * share - hang * share * share * 1.5);
      const half = wide * [0.34, 0.5, 0.3][row];
      for (const side of [-1, 1]) {
        spot.copy(out).multiplyScalar(long * share).addScaledVector(aside, side * half);
        at.push(spot.x, y - (row === 1 ? 0 : 0.02 * long), spot.z);
        // (lit as the round of the whole tree, not as a card)
        way.copy(out).multiplyScalar(0.75).addScaledVector(aside, side * 0.35);
        way.y = 0.72;
        way.normalize();
        ways.push(way.x, way.y, way.z);
        uv.push(side * 0.5 + 0.5, share);
      }
    });
    for (const row of [0, 2]) faces.push(first + row, first + row + 1, first + row + 3, first + row, first + row + 3, first + row + 2);
  };
  for (let tier = 0; tier < tiers; tier++) {
    const up = tier / (tiers - 1);
    const high = from + (0.965 - from) * up ** 0.9;
    const reach = skirt * (1 - up) ** 0.86 + 0.02;
    const count = Math.max(5, Math.round(8.6 - up * 3.6));
    const turned = rng() * TAU;
    for (let k = 0; k < count; k++) {
      // (its boughs at heights of their own between one tier and the next: ring over ring, it was a stack of plates)
      const long = reach * (0.72 + rng() * 0.52) * 1.12;
      bough(high + (rng() - 0.5) * (1.15 / tiers) * (1 - up * 0.6), turned + ((k + (rng() - 0.5) * 0.4) / count) * TAU, long, long * (1.12 + up * 0.5), 0.34 + up * 0.5);
    }
  }
  // (its leader, two cards crossed)
  for (const turn of [0.3, 0.3 + Math.PI / 2]) {
    const first = at.length / 3;
    for (const [side, y] of [[-1, 0.9], [1, 0.9], [-1, 1], [1, 1]]) {
      at.push(Math.sin(turn) * side * 0.022, y, Math.cos(turn) * side * 0.022);
      ways.push(Math.sin(turn) * side * 0.6, 0.8, Math.cos(turn) * side * 0.6);
      uv.push(side * 0.5 + 0.5, y > 0.95 ? 1 : 0.2);
    }
    faces.push(first, first + 1, first + 3, first, first + 3, first + 2);
  }
  const boughs = new Geometry();
  boughs.setAttribute('position', new Attribute(new Float32Array(at), 3));
  boughs.setAttribute('normal', new Attribute(new Float32Array(ways), 3));
  boughs.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  boughs.setIndex(faces);
  boughs.computeBoundingSphere();
  boughs.computeBoundingBox();
  const bark = shapes.cylinder(0.004, 0.021, 1, 6, 1).translate(0, 0.47, 0);
  bark.computeBoundingSphere();
  bark.computeBoundingBox();
  return { bark, boughs };
}
