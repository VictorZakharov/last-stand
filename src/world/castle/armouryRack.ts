// The watch's stores, beside the spear stand. The riders' empty places belong
// to the other end of this wall. Only this woodwork goes through decorWorker.
import { INSIDE } from '../../data/castleKeep';
import { Vec3, type Node } from '../../engine/api/index.ts';
import { board, frieze, stud } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';

// The two end pairs of hooks are for a sharpened blade and a return.
// A sword's origin here is halfway up its leather wrapping.
export const ISSUE_RACK = { x: -9.11, z: -INSIDE.z, pitch: 0.294, grip: 1.22, reach: 0.27 };
export const swordSlot = (slot: number) => ISSUE_RACK.pitch * (slot - 3);
export const shieldSlot = (slot: number) => (slot - 1) * 0.63;
export const cuffsSlot = (slot: number) => (slot - 1) * 0.605;

export function issueRack(frame: Node, m: CastleMats) {
  for (const side of [-1, 1]) {
    const x = side * 1.075;
    board(frame, 0.085, 2.48, 0.325, x, 0, 0.19, m.timber, { ease: 0.014 });
    for (const y of [0.12, 1.11, 1.54, 2.37]) stud(frame, x, y, 0.3525, 0.021, m.gold);
  }
  board(frame, 2.095, 0.115, 0.303, 0, 0, 0.185, m.timber, { ease: 0.01 });
  board(frame, 2.095, 0.115, 0.068, 0, 1.05, 0.069, m.planks);
  board(frame, 2.095, 0.06, 0.32, 0, 1.516, 0.19, m.planks);
  board(frame, 2.095, 0.145, 0.081, 0, 1.896, 0.068, m.timber);
  board(frame, 2.25, 0.093, 0.348, 0, 2.466, 0.2, m.timber, { ease: 0.012 });
  frieze(frame, m, 'braid', 2.19, 0.052, 0, 2.512, 0.374);
  for (let i = 0; i < 7; i++) {
    const x = swordSlot(i);
    if (i > 4) board(frame, 0.205, 0.083, 0.009, x, 1.066, 0.107, i === 6 ? m.madder : m.blue);
    for (const side of [-1, 1]) {
      const at = x + side * 0.052;
      pole(frame, new Vec3(at, 1.103, 0.1), new Vec3(at, 1.113, 0.319), 0.011, m.cast, 10);
      stud(frame, at, 1.113, 0.319, 0.016, m.gold);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = shieldSlot(i);
    pole(frame, new Vec3(x, 1.97, 0.09), new Vec3(x, 1.97, 0.213), 0.036, m.cast);
  }
}
