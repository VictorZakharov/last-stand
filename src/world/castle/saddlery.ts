// A horse's own gear off its back: a riding saddle on its striped cloth, a bridle on a peg (the stable's, the armoury's).
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { Laid, newOutline, sawnOut } from './eased';
import { board, boss, fine, framed, stud } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { bent } from './wares';
import { overARail, wovenPatch, type Woven } from './woollens';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the saddle over its beam (m): how round it sits, half its length, how far round its seat comes (rad) */
const SEAT = { r: 0.165, half: 0.235, round: 1.02 };
/** how high its seat rises to the pommel (z over 0) and the cantle behind */
const rises = (z: number): number => (z > 0 ? 0.075 * (z / SEAT.half) ** 2.6 : 0.1 * (-z / SEAT.half) ** 2.8);

/** The seat: one skin over the tree from pommel to cantle, dished along its middle. */
function seat(node: Node, mats: CastleMats): void {
  const laid = new Laid();
  const [along, across] = [14, 14];
  let before: number[] = [];
  for (let row = 0; row <= along; row++) {
    const z = (row / along - 0.5) * 2 * SEAT.half;
    const line = Array.from({ length: across + 1 }, (_, k) => {
      const side = (k / across) * 2 - 1;
      const angle = side * SEAT.round * (0.94 + 0.12 * Math.abs(z / SEAT.half));
      const out = SEAT.r + rises(z) * Math.max(0, 1 - (side * 1.15) ** 2) + 0.012 * Math.cos(side * Math.PI) * (1 - (z / SEAT.half) ** 2);
      return laid.corner(V(Math.sin(angle) * out * 1.12, Math.cos(angle) * out - SEAT.r, z), V(Math.sin(angle), Math.cos(angle), 0), z * 1.7, angle * 0.3);
    });
    if (row) for (let k = 1; k <= across; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], V(((k - 0.5) / across) * 2 - 1, 0.5, 0));
    before = line;
  }
  const made = laid.geometry();
  made.computeVertexNormals();
  add(node, made, mats.leather);
}

/** An arch of leathered wood standing at the seat's end: its arms down either side of the beam, its top `high` over it. */
function arch(node: Node, mats: CastleMats, z: number, high: number, lean: number, gilt: number): void {
  const cut = newOutline();
  const wide = SEAT.r * 1.22;
  cut.moveTo(-wide, -0.2);
  cut.quadraticCurveTo(-wide * 1.06, high * 0.5, -wide * 0.55, high * 0.92);
  cut.quadraticCurveTo(0, high * 1.14, wide * 0.55, high * 0.92);
  cut.quadraticCurveTo(wide * 1.06, high * 0.5, wide, -0.2);
  cut.lineTo(wide * 0.8, -0.19);
  cut.quadraticCurveTo(wide * 0.72, -0.01, 0, 0.006);
  cut.quadraticCurveTo(-wide * 0.72, -0.01, -wide * 0.8, -0.19);
  const one = framed(node, 0, 0, z);
  one.rotation.x = lean;
  add(one, sawnOut(cut, 0.032, 9, 0.008), mats.leather);
  // (its edge bound in brass nails, a star at its middle)
  for (let k = -4; k <= 4; k++) {
    const share = k / 4.4;
    stud(framed(one, 0, 0, 0, gilt > 0 ? 0 : Math.PI), share * wide * 0.9 * (gilt > 0 ? 1 : -1), high * (0.98 - 0.42 * share * share) - 0.02, 0.0162, 0.0075,
      mats.gold);
  }
  boss(one, mats, 'star', 0.026, 0, high * 0.5, gilt * 0.0165, { turn: gilt > 0 ? 0 : Math.PI });
}

/** The flap down one side, its stitching, and on it the stirrup's leather, its iron, and a girth's end with its buckle. */
function flap(node: Node, mats: CastleMats, side: number): void {
  const hung = framed(node, side * 0.176, -0.1, 0.015, (side * Math.PI) / 2);
  hung.rotation.order = 'YXZ';
  hung.rotation.x = -0.1;
  const outline = (inset: number): Vec3[] => {
    const [wide, foot] = [0.185 - inset, -0.4 + inset];
    return [V(-wide, 0.03 - inset, 0), V(-wide * 0.98, -0.16, 0), V(-wide * 0.92, foot + 0.08, 0), V(-wide * 0.5, foot + 0.005, 0), V(0, foot, 0),
      V(wide * 0.5, foot + 0.005, 0),
      V(wide * 0.92, foot + 0.08, 0), V(wide * 0.98, -0.16, 0), V(wide, 0.03 - inset, 0)];
  };
  const cut = newOutline();
  new shapes.CatmullRom3(outline(0)).getPoints(30).forEach(({ x, y }, k) => { if (k) cut.lineTo(x, y); else cut.moveTo(x, y); });
  add(hung, sawnOut(cut, 0.011, 1, 0.003), mats.leather);
  fine(bent(hung, outline(0.018).map((at) => at.setZ(0.0065)), 0.0022, mats.canvas, 40, 4));
  // --- the stirrup: its leather doubled, a buckle at its head, a bow of steel with a broad tread ---
  for (const off of [-0.004, 0.004]) fine(board(hung, 0.027, 0.42, 0.0045, -side * 0.02 + off, -0.42, 0.0125 + (off > 0 ? 0.005 : 0), mats.timber, { ease: 0.001 }));
  const iron = framed(hung, -side * 0.02, -0.43, 0.018, 0.5 * side);
  fine(bent(iron, [V(-0.058, -0.125, 0), V(-0.06, -0.08, 0), V(-0.036, -0.02, 0), V(0, 0.004, 0), V(0.036, -0.02, 0), V(0.06, -0.08, 0), V(0.058, -0.125, 0)],
    0.0062, mats.steel, 18, 6));
  fine(board(iron, 0.124, 0.01, 0.046, 0, -0.134, 0, mats.steel, { ease: 0.003 }));
  fine(add(iron, shapes.torus(0.014, 0.004, 5, 12), mats.steel, 0, 0.014, 0));
  fine(add(hung, shapes.torus(0.017, 0.0036, 5, 14), mats.gold, -side * 0.016, -0.06, 0.024)).scale.y = 1.2;
  // (a girth's end below the flap)
  fine(board(hung, 0.045, 0.2, 0.006, side * 0.085, -0.52, -0.004, mats.sack, { ease: 0.001 }));
  fine(add(hung, shapes.torus(0.02, 0.004, 5, 12), mats.steel, side * 0.085, -0.525, 0.001));
}

/** A saddle over a beam along z, its seat's top about y 0 and its pommel to +z: a striped cloth hung either side of the
 *  beam, the seat between two nailed arches, a stitched flap, a stirrup and a girth to a side. */
export function saddle(node: Node, mats: CastleMats, cloth: Woven): void {
  const under = framed(node, 0, 0, 0, Math.PI / 2);
  overARail(under, mats.woollen, -SEAT.r * 0.86, 0, SEAT.r * 0.92, { wide: 0.72, front: 0.36, back: 0.36, folds: 3, deep: 0.018,
    seed: cloth === 'red' ? 2 : 6, patch: wovenPatch(cloth) });
  seat(node, mats);
  arch(node, mats, SEAT.half + 0.004, 0.13, 0.14, 1);
  arch(node, mats, -SEAT.half - 0.006, 0.165, -0.24, -1);
  for (const side of [-1, 1]) flap(node, mats, side);
}

/** A bridle hung from a peg against z = 0: its crown, its cheeks, the bit and the reins looped back up. */
export function bridle(node: Node, mats: CastleMats): void {
  for (const side of [-1, 1]) {
    fine(bent(node, [V(0, 0.02, 0.03), V(side * 0.06, -0.03, 0.03), V(side * 0.075, -0.2, 0.026), V(side * 0.055, -0.36, 0.024)], 0.008, mats.leather, 9, 5));
    fine(add(node, shapes.torus(0.026, 0.005, 5, 11), mats.steel, side * 0.055, -0.385, 0.026));
    fine(bent(node, [V(side * 0.055, -0.41, 0.026), V(side * 0.1, -0.58, 0.03), V(side * 0.03, -0.68, 0.034), V(0, -0.69, 0.034)], 0.006, mats.leather, 9, 4));
  }
  fine(pole(node, V(-0.055, -0.385, 0.03), V(0.055, -0.385, 0.03), 0.007, mats.steel, 6));
  fine(bent(node, [V(-0.07, -0.1, 0.03), V(0, -0.125, 0.045), V(0.07, -0.1, 0.03)], 0.008, mats.leather, 7, 5));
  fine(bent(node, [V(-0.066, -0.27, 0.028), V(0, -0.3, 0.05), V(0.066, -0.27, 0.028)], 0.008, mats.leather, 7, 5));
  stud(node, 0, -0.118, 0.05, 0.012, mats.gold);
}
