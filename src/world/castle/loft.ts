// The keep's loft, under its slates: its boards and ties, its rafters, and what a household puts up there and forgets. All of it
// is seen only from above, as the slates are left out for whoever walks round them (keepRoof.ts). Before, it was bare boards.
import { SLATED } from '../../data/castleRoof';
import type { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { chest, stool } from './furniture';
import { board, fine, framed } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { rolledRug } from './rugs';
import { barrel, crate, sack } from './stores';

/** how many ties cross it, and so how far apart (m) */
const TIES = 9;
/** its floor inside its walls (m) */
const LONG = SLATED.half * 2 - 1.1, ACROSS = SLATED.deep * 2 - 1.5;

/** The loft's floor, y at the walls' top: boards, the ties across them and a plate along either eave, and what's kept on it. */
export function loft(node: Node, mats: CastleMats): void {
  const boards = 19, wide = ACROSS / boards;
  for (let k = 0; k < boards; k++) board(node, LONG, 0.03 - (k % 3) * 0.004, wide - 0.012, 0, 0, (k + 0.5) * wide - ACROSS / 2, mats.planks, { ease: 0.004 });
  for (const side of [-1, 1]) board(node, LONG, 0.14, 0.24, 0, 0.03, side * (ACROSS / 2 - 0.3), mats.timber, { ease: 0.02 });
  for (let k = 0; k < TIES; k++) board(node, 0.22, 0.2, ACROSS - 0.9, (k / (TIES - 1) - 0.5) * (LONG - 0.8), 0.03, 0, mats.timber, { ease: 0.02 });
  for (const side of [-1, 1]) board(node, LONG - 0.6, 0.12, 0.18, 0, 0.23, side * ACROSS * 0.2, mats.timber, { ease: 0.02 });
  putBy(framed(node, 0, 0.032, 0), mats);
}

/** What's been put by up there, a heap to a bay, on the back slope's side of the ridge: the one the camera looks in by. */
function putBy(node: Node, mats: CastleMats): void {
  /** the middle of the bay `nth` from the west (x) */
  const bay = (nth: number): number => ((nth + 0.5) / (TIES - 1) - 0.5) * (LONG - 0.8);
  const heap = (nth: number, fill: (there: Node) => void, z = 0): void => fill(framed(node, bay(nth), 0, z - 4.9));
  heap(0, (there) => {
    chest(there, mats, -0.4, -1.2, 1.05, 0.2);
    chest(there, mats, 0.35, 0.9, 0.95, -0.5);
    sack(there, mats, 0.7, 0, -0.6, 0.9);
  });
  heap(1, (there) => {
    crate(there, mats, -0.5, 0, 0.6, 0.8, 0.12);
    crate(there, mats, 0.45, 0, 0.85, 0.7, -0.3);
    crate(there, mats, -0.2, 0.83, 0.65, 0.55, 0.5);
    barrel(there, mats, 0.3, -0.9, 0.9);
  });
  heap(2, (there) => {
    for (const [z, turn, kind] of [[0.2, 0.08, 'madder'], [0.62, -0.05, 'indigo'], [1.35, 0.3, 'runner']] as const) {
      rolledRug(framed(there, 0, 0, z, turn), mats, 1.9, 0.15, kind);
    }
  }, -0.8);
  heap(3, (there) => {
    stool(there, mats, -0.6, 0.4);
    stool(there, mats, 0.1, 1.1);
    underASheet(framed(there, 0.35, 0, -0.5, 0.25), mats, 1.5, 0.8, 0.95);
  });
  heap(4, (there) => {
    // (the scaffold's poles and boards, from when the roof was last mended)
    for (let k = 0; k < 6; k++) {
      const pole = fine(add(there, shapes.cylinder(0.05, 0.06, 3.6, 8).rotateX(Math.PI / 2), k % 3 ? mats.timber : mats.planks, -0.7 + k * 0.14, 0.06 + (k % 2) * 0.09, 0.2));
      pole.rotation.y = (k - 2.5) * 0.015;
    }
    for (let k = 0; k < 4; k++) board(there, 0.28, 0.035, 2.6, 0.62 + (k % 2) * 0.05, k * 0.037, 0.3, mats.planks, { ease: 0.004 });
  });
  heap(5, (there) => {
    for (const [x, z, size] of [[-0.6, 0.5, 1], [0.3, 0.2, 0.92], [-0.1, 1.2, 0.86]]) barrel(there, mats, x, z, size);
  }, -0.4);
  heap(6, (there) => {
    underASheet(framed(there, -0.3, 0, 0.5, -0.12), mats, 1.1, 1.3, 1.25);
    crate(there, mats, 0.75, 0, -0.7, 0.65, 0.4);
    sack(there, mats, 0.6, 0, 0.3, 1);
    sack(there, mats, 0.95, 0, 0.75, 0.85);
  });
  heap(7, (there) => {
    // (slates by for the next gale, stood on edge in rows)
    for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) {
      const slate = fine(board(there, 0.6, 0.42, 0.02, -0.4 + row * 0.7, 0, -0.2 + k * 0.045 + (row % 2) * 0.1, mats.slate, { ease: 0 }));
      slate.rotation.x = -0.14;
    }
    chest(there, mats, 0.1, 1.4, 1, 0.1);
  });
}

/** Furniture under a dust sheet, `wide` by `deep` and `high`: its corners show in the linen, which spreads a little at the floor. */
function underASheet(node: Node, mats: CastleMats, wide: number, deep: number, high: number): void {
  const cloth = shapes.box(1, 1, 1, 14, 9, 10);
  const { position } = cloth.attributes;
  for (let k = 0; k < position.count; k++) {
    const [x, y, z] = [position.getX(k), position.getY(k) + 0.5, position.getZ(k)];
    const spread = 1 + 0.13 * (1 - y) ** 2, fold = 0.035 * (1 - y) * Math.sin((Math.abs(x) > 0.49 ? z : x) * 31);
    // (a chair's back stands under its far end)
    const top = y > 0.98 ? 0.62 + 0.38 * Math.min(1, Math.max(0, (0.1 - z) * 4)) + 0.03 * Math.cos(x * 9) : y * (z < 0 ? 0.98 : 0.6);
    position.setXYZ(k, x * wide * spread + Math.sign(x) * fold, top * high, z * deep * spread + Math.sign(z) * fold);
  }
  cloth.computeVertexNormals();
  add(node, cloth, mats.canvas);
}

/** The rafters, a pair at each tie, the ridge they meet at and a purlin under each slope: under the slates, and all that's seen of
 *  the roof's shape as they're seen through. `slope(turn)`: a frame on the back or the front one, z down it. */
export function rafters(slope: (turn: number) => Node, mats: CastleMats, long: number): void {
  const span = SLATED.half * 2 - 1.9;
  for (const turn of [0, Math.PI]) {
    const side = slope(turn);
    for (let k = 0; k < 9; k++) board(side, 0.15, 0.2, long - 0.75, (k / 8 - 0.5) * span, -0.36, (long - 0.75) / 2, mats.timber, { ease: 0.02 });
    board(side, span + 0.3, 0.16, 0.2, 0, -0.52, long * 0.5, mats.timber, { ease: 0.02 });
    board(side, span + 0.3, 0.26, 0.1, 0, -0.42, 0.06, mats.timber, { ease: 0.02 });
    // (the laths its lowest slates hang on)
    for (const up of [0.35, 0.79, 1.23]) board(side, span + 0.5, 0.045, 0.06, 0, -0.15, long - up, mats.planks, { ease: 0 });
  }
}
