// The nine riders' places in the armoury: a carved arcade on the wall, a niche to each with a star over it, the name on a
// brass plate and a peg that nothing hangs on. A bench of nine empty lockers stands below, one candle and a few flowers
// on it.
import { KEEP_PLACES } from '../../data/castleKeep';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { newOutline, pointed, SECTIONS, sawnOut } from './eased';
import { board, boss, fine, frieze, stud, trim, turned } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { bent, chamberstick, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

export const RIDERS = 9;
/** the arcade (m): its foot and its head, how wide a niche is and its arch, how far its face stands off the wall */
const PLACES = { foot: 1.02, high: 1.72, pitch: 0.43, half: 0.165, spring: 1.12, rise: 0.27, off: 0.062 };

function pegEnd(index: number, out: Vec3): Vec3 {
  return out.set((index - (RIDERS - 1) / 2) * PLACES.pitch, PLACES.foot + 1.145, 0.185);
}

/** The brass tip of each peg, in the keep's frame. */
export function riderPeg(index: number, out: Vec3): Vec3 {
  const [x, z] = KEEP_PLACES.ridersPlaces;
  pegEnd(index, out);
  out.x += x;
  out.z += z;
  return out;
}

/** The arcade on its wall's face, about x 0. */
export function ridersPlaces(node: Node, mats: CastleMats): void {
  const { foot, high, pitch, half, spring, rise, off } = PLACES;
  const wide = RIDERS * pitch;
  board(node, wide, high, 0.02, 0, foot, 0.012, mats.planks);
  const front = newOutline();
  front.moveTo(-wide / 2, 0);
  front.lineTo(wide / 2, 0);
  front.lineTo(wide / 2, high);
  front.lineTo(-wide / 2, high);
  for (let k = 0; k < RIDERS; k++) {
    const niche = new shapes.Path();
    pointed(niche, (k - (RIDERS - 1) / 2) * pitch, 0.13, half, spring, rise);
    front.holes.push(niche);
  }
  add(node, sawnOut(front, 0.036, 8, 0.004), mats.timber, 0, foot, off - 0.018);
  trim(node, SECTIONS.cornice, wide + 0.03, off, 0.075, 0.12, 0, foot + high - 0.02, 0, mats.timber);
  board(node, wide + 0.05, 0.05, off + 0.02, 0, foot - 0.02, (off + 0.02) / 2, mats.timber, { ease: 0.01 });
  frieze(node, mats, 'vine', wide - 0.02, 0.085, 0, foot + 0.072, off + 0.0008);
  for (const side of [-1, 1]) turned(node, 'finial', 0.045, 0.15, side * (wide / 2 - 0.02), foot + high + 0.09, 0.05, mats.gold, 11);
  for (let k = 0; k <= RIDERS; k++) {
    const x = (k - RIDERS / 2) * pitch;
    turned(node, 'post', 0.019, spring - 0.14, x, foot + 0.14, off + 0.012, mats.planks, 9);
    boss(node, mats, 'rosette', 0.024, x, foot + spring + 0.03, off + 0.001);
  }
  for (let k = 0; k < RIDERS; k++) {
    const x = (k - (RIDERS - 1) / 2) * pitch;
    boss(node, mats, 'star', 0.052, x, foot + high - 0.125, off + 0.001);
    // (the peg: pale ash, a brass collar at its root and a brass ball at its end)
    const [root, end] = [V(x, foot + 1.1, 0.02), pegEnd(k, new Vec3())];
    pole(node, root, end, 0.0145, mats.crumb, 10);
    add(node, shapes.sphere(0.023, 12, 9), mats.gold, end.x, end.y, end.z);
    fine(add(node, shapes.cylinder(0.034, 0.037, 0.01, 14).rotateX(Math.PI / 2), mats.gold, x, foot + 1.101, 0.027));
    fine(board(node, 0.2, 0.052, 0.006, x, foot + 0.142, off + 0.001, mats.gold, { ease: 0.002 }));
    fine(board(node, 0.1 + ((k * 7) % 4) * 0.014, 0.011, 0.002, x, foot + 0.163, off + 0.0046, mats.dark, { ease: 0 }));
    for (const side of [-1, 1]) stud(node, x + side * 0.088, foot + 0.168, off + 0.004, 0.005, mats.iron);
  }
}

/** The bench under it, its back to the wall at z 0: nine lockers with nothing in them, a candle lit and a cup of flowers. */
export function ridersBench(node: Node, mats: CastleMats): void {
  const [wide, deep, high] = [RIDERS * PLACES.pitch, 0.42, 0.5];
  board(node, wide + 0.05, 0.05, deep, 0, high - 0.05, deep / 2, mats.planks, { ease: 0.012 });
  board(node, wide, 0.045, deep - 0.05, 0, 0.075, deep / 2 - 0.01, mats.planks);
  board(node, wide - 0.02, 0.075, deep - 0.09, 0, 0, deep / 2 - 0.015, mats.timber);
  for (let k = 0; k <= RIDERS; k++) {
    const x = (k - RIDERS / 2) * (PLACES.pitch - 0.0045);
    board(node, 0.034, high - 0.17, deep - 0.05, x, 0.12, deep / 2 - 0.01, mats.timber, { ease: 0.005 });
    boss(node, mats, 'rosette', 0.0155, x, high - 0.075, deep - 0.0325);
  }
  frieze(node, mats, 'braid', wide - 0.02, 0.03, 0, high - 0.066, deep - 0.0348);
  chamberstick(node, mats, 0.02, high, 0.2, 0.13);
  vessel(node, [[0, 0], [0.034, 0], [0.04, 0.02], [0.034, 0.07], [0.04, 0.085], [0.034, 0.085], [0.028, 0.06], [0, 0.05]], 0.24, high, 0.17, mats.clay, 14);
  for (let k = 0; k < 7; k++) {
    const angle = k * 2.4, r = 0.012 + k * 0.006;
    const head = V(0.24 + Math.cos(angle) * r * 1.5, high + 0.17 + ((k * 3) % 4) * 0.014, 0.17 + Math.sin(angle) * r * 1.5);
    fine(bent(node, [V(0.24 + Math.cos(angle) * 0.012, high + 0.06, 0.17 + Math.sin(angle) * 0.012), head.clone().lerp(V(0.24, high + 0.06, 0.17), 0.4),
      head], 0.0022, mats.leaf, 5, 4));
    for (let petal = 0; petal < 5; petal++) {
      const way = petal * 1.257 + k;
      fine(add(node, shapes.sphere(1, 7, 5).scale(0.0105, 0.004, 0.0065).rotateY(-way), k % 3 ? mats.velvet : mats.canvas, head.x + Math.cos(way) * 0.0095,
        head.y, head.z + Math.sin(way) * 0.0095));
    }
    fine(add(node, shapes.sphere(0.0048, 7, 5), mats.gold, head.x, head.y + 0.0025, head.z));
  }
}
