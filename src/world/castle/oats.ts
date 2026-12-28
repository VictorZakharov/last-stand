// A shallow oat bin hung outside Sorrel's door. The loose grain on the
// palm meets this bed before it leaves for the muzzle.
import { PLACES, STABLE_DEEP } from '../../data/castle';
import { groundAt, within } from '../../data/castlePlan';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { board, framed } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

const left = 1.09, out = STABLE_DEEP + 0.159, high = 1.025;
const centre = within(PLACES.stable, left, out);
export const OAT_BED = new Vec3(centre.x, groundAt(centre.x, centre.z) + high, centre.z);
export const PALM_DEPTH = 0.0105;
export const SCOOP = 0.112;
export const remaining = (u: number) => smooth(clamp((0.74 - u) / 0.2, 0, 1));

export function oatsAtDoor(stable: Node, mats: CastleMats) {
  const bin = framed(stable, left, high, out);
  bin.name = 'oat bin';
  board(bin, 0.286, 0.022, 0.256, 0, -0.125, 0, mats.planks);
  for (const side of [-1, 1]) {
    board(bin, 0.017, 0.142, 0.256, side * 0.134, -0.103, 0, mats.planks);
    board(bin, 0.25, side < 0 ? 0.116 : 0.049, 0.017, 0, -0.103, side * 0.119, mats.planks);
    // Wrap both straps under the box, then fasten to the door stile.
    const x = side * 0.091;
    board(bin, 0.023, 0.014, 0.386, x, -0.139, -0.06, mats.iron);
    board(bin, 0.023, 0.157, 0.015, x, -0.139, -0.244, mats.iron);
    board(bin, 0.023, 0.066, 0.01, x, -0.132, 0.13, mats.iron);
    add(bin, shapes.sphere(0.007, 6, 4), mats.gold, x, -0.078, 0.135);
  }
  // Slope the grain down towards the low edge where his sleeve passes.
  board(bin, 0.25, 0.049, 0.221, 0, -0.103, 0, mats.straw);
  add(bin, shapes.sphere(1, 14, 8).scale(0.124, 0.057, 0.105), mats.straw, 0, -0.056, 0);
  for (let i = 0; i < 39; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 39);
    const grain = shapes.sphere(1, 5, 4).scale(0.005, 0.004, 0.011).rotateY(a);
    add(bin, grain, mats.straw, 0.113 * r * Math.sin(a), -0.056 + 0.058 * Math.sqrt(1 - 0.9 * r * r),
      0.099 * r * Math.cos(a));
  }
}
