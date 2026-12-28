// The flags the Wayfarer's Arch stands on in the ward (data/castle.ts): laid square to the wall behind it, in a kerb, their
// joints broken, a long sill where the path comes up to them. Set down on the bare earth, with its path run in under its feet,
// it read as left there by chance.
import { ARCH, ARCH_FLAGS } from '../../data/castle';
import type { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { framed } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** how high the flags' tops are over the earth, the kerb's over theirs, and how wide a kerb and a joint are (m) */
export const LANDING_HIGH = 0.035;
const KERB = { over: 0.03, wide: 0.24 };
const JOINT = 0.018;
/** the rows of flags from the back to the sill, and how many a row has, now one more and now one fewer */
const ROWS = 6;
const IN_ROW = 5;

/** A dressed stone from (x0, z0) to (x1, z1), its top at `top`. */
function dressed(node: Node, material: CastleMats['trim'], [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], top: number): void {
  const stone = add(node, shapes.roundedBox(x1 - x0 - JOINT, 0.12, z1 - z0 - JOINT, 1, 0.014), material, (x0 + x1) / 2, top - 0.06, (z0 + z1) / 2);
  stone.castShadow = false;
}

/** The landing laid under the arch, in `parent`. */
export function* archLanding(parent: Node, mats: CastleMats): Generator<void> {
  const random = mulberry(907);
  const node = framed(parent, ARCH.x, 0, ARCH.z, ARCH.turn);
  node.name = 'castle arch landing';
  const { half, back, out } = ARCH_FLAGS;
  const bed = add(node, shapes.plane(half * 2, back + out).rotateX(-Math.PI / 2), mats.earth, 0, 0.014, (out - back) / 2);
  bed.castShadow = false;
  const deep = (back + out - KERB.wide) / ROWS;
  for (let row = 0; row < ROWS; row++) {
    yield;
    const count = IN_ROW + (row % 2);
    const z = -back + row * deep;
    // (each row's joints moved a little off even)
    const cuts = Array.from({ length: count + 1 }, (_, k) => (k / count - 0.5) * half * 2 + (k && k < count ? (random() - 0.5) * 0.16 : 0));
    for (let k = 0; k < count; k++) {
      dressed(node, random() < 0.3 ? mats.marble : mats.trim, [cuts[k], cuts[k + 1]], [z, z + deep], LANDING_HIGH - random() * 0.006);
    }
  }
  yield;
  // (the sill, in three)
  const sill = [-half, -half * 0.36, half * 0.3, half];
  for (let k = 0; k < 3; k++) dressed(node, mats.trim, [sill[k], sill[k + 1]], [out - KERB.wide, out], LANDING_HIGH + 0.002 * k);
  // (its kerb, up either side and across behind)
  const stones = 5;
  for (const side of [-1, 1]) {
    yield;
    for (let k = 0; k < stones; k++) {
      const [from, to] = [k, k + 1].map((nth) => -back - KERB.wide + (nth / stones) * (back + out + KERB.wide));
      const [x0, x1] = side > 0 ? [half, half + KERB.wide] : [-half - KERB.wide, -half];
      dressed(node, mats.trim, [x0, x1], [from, to], LANDING_HIGH + KERB.over + (k % 2) * 0.003);
    }
  }
  for (let k = 0; k < stones; k++) {
    const [from, to] = [k, k + 1].map((nth) => (nth / stones - 0.5) * half * 2);
    dressed(node, mats.trim, [from, to], [-back - KERB.wide, -back], LANDING_HIGH + KERB.over - (k % 2) * 0.003);
  }
}
