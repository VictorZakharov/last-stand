// What the armoury's walls are lined and hung with: oak boarding to the waist, pole arms on their hooks, mail shirts on
// their hangers, the longbows and their quivers, and the riders' nine pegs, each with its plate and nothing on it.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { arrow } from './armouryPieces';
import { gathered } from './drapery';
import { newOutline, sawnOut } from './eased';
import { board, fine, framed, frieze, raked, stud, turned } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { bent, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** how high the boarding stands (m) */
const BOARDED = 1.12;

/** Oak boards up a wall to the waist, from `from` to `to` along x: a skirting at their foot, a moulded rail on their heads. */
export function boarding(wall: Node, mats: CastleMats, from: number, to: number, y0: number): void {
  const long = to - from;
  // (each piece let into the wall by its own depth and stopped short by its own length, and the walls across the keep a
  // hair thicker, so no two faces lie in one plane where they meet)
  const thick = y0 ? 0.0025 : 0;
  const node = framed(wall, (from + to) / 2, y0, 0);
  // (the boards stand, so their grain runs up)
  const face = shapes.plane(long, BOARDED);
  const { uv, position } = face.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, position.getX(k) * 0.6, position.getY(k) * 0.6);
  fine(add(node, face, mats.boards, 0, BOARDED / 2, 0.024));
  for (const side of [-1, 1]) fine(board(node, 0.05 + thick, BOARDED, 0.032 + thick, side * (long / 2 - 0.025), 0, 0.014, mats.timber, { ease: 0.004 }));
  fine(board(node, long - 0.004, 0.15, 0.036 + thick, 0, 0, 0.018, mats.timber, { ease: 0.008 }));
  fine(board(node, long + 0.004, 0.05, 0.054 + thick, 0, BOARDED - (thick ? 0.002 : 0.0035), 0.023, mats.timber, { ease: 0.012 }));
  fine(board(node, long - 0.008, 0.07, 0.042 + thick, 0, BOARDED - 0.07, 0.015, mats.timber, { ease: 0.006 }));
  // (the ledges' nails, a pair to a board or so)
  const pairs = Math.round(long / 0.62);
  for (let k = 0; k < pairs; k++) for (const y of [0.24, 0.94]) stud(node, ((k + 0.5) / pairs - 0.5) * long, y, 0.025, 0.007, mats.iron);
}

/** The nine riders' pegs on their rail, `wide` about x at y: a brass plate under each for whose it is, and nothing hung. */
export function ridersPegs(node: Node, mats: CastleMats, wide: number, y: number): void {
  board(node, wide, 0.24, 0.045, 0, y - 0.12, 0.0225, mats.timber);
  frieze(node, mats, 'vine', wide - 0.08, 0.08, 0, y + 0.06, 0.045);
  for (const side of [-1, 1]) turned(node, 'finial', 0.036, 0.1, side * (wide / 2 - 0.03), y + 0.12, 0.024, mats.gold, 9);
  for (let k = 0; k < 9; k++) {
    const x = ((k + 0.5) / 9 - 0.5) * (wide - 0.1);
    raked(node, 'short', 0.02, V(x, y, 0.04), V(x, y + 0.07, 0.21), mats.planks, 8);
    fine(board(node, 0.17, 0.052, 0.006, x, y - 0.098, 0.047, mats.gold, { ease: 0.002 }));
    for (const line of [0.012, 0.028]) fine(board(node, 0.1 + ((k * 7) % 3) * 0.012, 0.006, 0.002, x, y - 0.098 + line, 0.0505, mats.dark, { ease: 0 }));
    for (const side of [-1, 1]) stud(node, x + side * 0.073, y - 0.072, 0.05, 0.005, mats.iron);
  }
}

type PoleArm = 'halberd' | 'glaive' | 'partisan';

/** A blade for a pole, its socket at 0 and its point along +x. */
function blade(kind: PoleArm): ReturnType<typeof newOutline> {
  const cut = newOutline();
  if (kind === 'halberd') {
    cut.moveTo(0, -0.016);
    cut.lineTo(0.05, -0.02);
    cut.lineTo(0.03, -0.15);
    cut.quadraticCurveTo(0.15, -0.2, 0.27, -0.135);
    cut.lineTo(0.215, -0.02);
    cut.lineTo(0.27, -0.016);
    cut.lineTo(0.58, 0);
    cut.lineTo(0.27, 0.016);
    cut.lineTo(0.21, 0.02);
    cut.quadraticCurveTo(0.17, 0.08, 0.06, 0.13);
    cut.quadraticCurveTo(0.1, 0.06, 0.08, 0.02);
    cut.lineTo(0, 0.016);
  } else if (kind === 'glaive') {
    cut.moveTo(0, -0.018);
    cut.lineTo(0.05, -0.03);
    cut.quadraticCurveTo(0.35, -0.085, 0.56, 0.05);
    cut.quadraticCurveTo(0.36, 0.012, 0.16, 0.022);
    cut.lineTo(0.13, 0.062);
    cut.lineTo(0.09, 0.022);
    cut.lineTo(0, 0.018);
  } else {
    cut.moveTo(0, -0.016);
    cut.lineTo(0.06, -0.02);
    cut.quadraticCurveTo(0.07, -0.1, 0.16, -0.13);
    cut.quadraticCurveTo(0.13, -0.06, 0.2, -0.045);
    cut.lineTo(0.52, 0);
    cut.lineTo(0.2, 0.045);
    cut.quadraticCurveTo(0.13, 0.06, 0.16, 0.13);
    cut.quadraticCurveTo(0.07, 0.1, 0.06, 0.02);
    cut.lineTo(0, 0.016);
  }
  return cut;
}

/** Pole arms lying along a wall one over another on iron hooks, the lowest at y. */
export function poleArms(node: Node, mats: CastleMats, y: number): void {
  const arms: readonly PoleArm[] = ['halberd', 'glaive', 'partisan', 'halberd'];
  const step = 0.32;
  for (const x of [-0.95, 0.75]) {
    board(node, 0.12, step * arms.length + 0.1, 0.04, x, y - 0.16, 0.02, mats.timber);
    for (const end of [0, 1]) turned(node, 'finial', 0.03, 0.08, x, y - 0.16 + end * (step * arms.length + 0.1) - (end ? 0 : 0.08), 0.02, mats.gold, 8);
  }
  arms.forEach((kind, k) => {
    const at = y + k * step;
    for (const x of [-0.95, 0.75]) {
      fine(bent(node, [V(x, at + 0.03, 0.04), V(x, at - 0.03, 0.08), V(x, at - 0.03, 0.125), V(x, at + 0.03, 0.15)], 0.008, mats.iron, 8, 5));
    }
    // (turned about by turns, so their heads don't crowd one end)
    const one = framed(node, 0, at, 0.1, k % 2 ? Math.PI : 0);
    pole(one, V(-1.5, 0, 0), V(1.02, 0, 0), 0.018, mats.planks, 9);
    for (const grip of [-0.55, 0.3]) pole(one, V(grip - 0.13, 0, 0), V(grip + 0.13, 0, 0), 0.0215, mats.leather, 9);
    vessel(one, [[0, 0], [0.02, 0], [0.023, 0.05], [0.014, 0.12], [0, 0.13]], -1.5, 0, 0, mats.iron, 8).rotation.z = Math.PI / 2;
    pole(one, V(0.94, 0, 0), V(1.1, 0, 0), 0.024, mats.forged, 9);
    const head = add(one, sawnOut(blade(kind), 0.009, 6, 0.002), mats.forged, 1.08, 0, 0);
    head.name = kind;
    // (a tassel of the garrison's blue where the head meets the pole)
    gathered(one, mats.blue, 0.97, -0.13, 0, 0.12, (down) => 0.022 + 0.018 * down, { folds: 6, deep: 0.3, rows: 3 });
  });
}

/** Mail shirts on their hangers along a rail at y, `count` of them about x. */
export function mailShirts(node: Node, mats: CastleMats, count: number, y: number): void {
  const pitch = 0.62;
  board(node, count * pitch, 0.1, 0.03, 0, y - 0.03, 0.039, mats.timber);
  for (let k = 0; k < count; k++) {
    const one = framed(node, (k - (count - 1) / 2) * pitch, y, 0.18, ((k * 5) % 3 - 1) * 0.12);
    fine(bent(one, [V(0, 0.02, -0.13), V(0, 0.05, -0.06), V(0, 0.01, 0)], 0.007, mats.iron, 6, 5));
    fine(pole(one, V(-0.2, -0.06, 0), V(0.2, -0.06, 0), 0.014, mats.planks, 7));
    const long = 0.72 + (k % 2) * 0.08;
    const wide = (down: number): number => 0.205 * (down < 0.07 ? 0.42 + 0.58 * Math.sqrt(down / 0.07) : 1 - 0.08 * Math.sin((down - 0.09) * 5) + 0.06 * down);
    gathered(one, mats.mail, 0, -0.03 - long, 0, long, wide, { folds: 6, deep: 0.07, flat: 0.5, rows: 14 });
    for (const side of [-1, 1]) {
      const sleeve = framed(one, side * 0.15, -0.075, 0);
      sleeve.rotation.z = side * 0.42;
      gathered(sleeve, mats.mail, 0, -0.3, 0, 0.32, (down) => (0.062 + 0.018 * down) * Math.min(1, 0.3 + down * 4), { folds: 4, deep: 0.08, flat: 0.8, rows: 7 });
      // (a brass ring's edge to hem and cuffs)
      gathered(sleeve, mats.gold, 0, -0.305, 0, 0.014, () => 0.083, { folds: 4, deep: 0.08, flat: 0.8, rows: 1 }).castShadow = false;
    }
    fine(add(one, shapes.torus(0.066, 0.011, 5, 14).rotateX(Math.PI / 2), mats.leather, 0, -0.03, 0)).scale.z = 0.62;
  }
}

/** The longbows between their two rails, `count` about x, their feet at y; a quiver hung at either end. */
export function bowRack(node: Node, mats: CastleMats, count: number, y: number): void {
  const [pitch, high] = [0.27, 1.72];
  const wide = count * pitch + 0.75;
  for (const [up, name] of [[0.34, 'braid'], [1.34, 'vine']] as const) {
    board(node, wide, 0.11, 0.04, 0, y + up - 0.055, 0.02, mats.timber);
    frieze(node, mats, name, wide - 0.06, 0.075, 0, y + up, 0.04);
  }
  for (let k = 0; k < count; k++) {
    const x = (k - (count - 1) / 2) * pitch;
    const tip = 0.055;
    const line = [-1, -0.62, -0.2, 0.2, 0.62, 1].map((share) => V(x + 0.15 * (1 - share * share) - tip, y + high / 2 + (share * high) / 2, 0.085));
    fine(bent(node, line, 0.0125, k % 2 ? mats.planks : mats.timber, 18, 7));
    fine(pole(node, line[0], line[5], 0.002, mats.canvas, 3));
    pole(node, V(x + 0.15 - tip, y + high / 2 - 0.075, 0.085), V(x + 0.15 - tip, y + high / 2 + 0.075, 0.085), 0.018, mats.leather, 8);
    for (const end of [line[0], line[5]]) fine(add(node, shapes.sphere(0.013, 7, 5), mats.page, end.x, end.y, end.z));
    for (const up of [0.36, 1.36]) fine(pole(node, V(x + 0.03, y + up, 0.03), V(x + 0.03, y + up + 0.02, 0.12), 0.008, mats.iron, 6));
  }
  for (const side of [-1, 1]) {
    const quiver = framed(node, side * (wide / 2 - 0.13), y + 0.42, 0.12);
    quiver.rotation.z = side * 0.09;
    vessel(quiver, [[0, 0], [0.05, 0], [0.058, 0.02], [0.062, 0.3], [0.078, 0.56], [0.082, 0.57], [0.07, 0.565], [0, 0.4]], 0, 0, 0, mats.leather, 12);
    for (const [up, r] of [[0.05, 0.061], [0.31, 0.065], [0.52, 0.078]]) fine(add(quiver, shapes.torus(r, 0.005, 4, 14).rotateX(Math.PI / 2), mats.gold, 0, up, 0));
    for (let k = 0; k < 7; k++) {
      const [ax, az] = [Math.cos(k * 2.4) * 0.042 * Math.sqrt(k / 6), Math.sin(k * 2.4) * 0.042 * Math.sqrt(k / 6)];
      arrow(quiver, mats, V(ax * 0.5, 0.1, az * 0.5), V(ax * 1.35, 0.74 + (k % 3) * 0.02, az * 1.35), k % 3 ? mats.canvas : mats.blue);
    }
    fine(bent(quiver, [V(0, 0.5, -0.07), V(side * -0.1, 0.72, -0.06), V(0, 0.92, -0.07)], 0.008, mats.leather, 8, 4));
  }
}

/** A rush mat, plaited and bound at its edge, `wide` by `deep`. */
export function rushMat(node: Node, mats: CastleMats, wide: number, deep: number): void {
  fine(board(node, wide, 0.012, deep, 0, 0, 0, mats.sack, { ease: 0.004 }));
  const plaits = Math.round(deep / 0.13);
  for (let k = 1; k < plaits; k++) fine(board(node, wide - 0.06, 0.004, 0.012, 0, 0.0115, (k / plaits - 0.5) * deep, mats.leather, { ease: 0 }));
  for (const side of [-1, 1]) {
    fine(board(node, wide, 0.006, 0.055, 0, 0.012, side * (deep / 2 - 0.026), mats.leather, { ease: 0.002 }));
    fine(board(node, 0.055, 0.0075, deep, side * (wide / 2 - 0.026), 0.012, 0, mats.leather, { ease: 0.002 }));
  }
}
