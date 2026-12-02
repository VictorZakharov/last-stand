// The Moonstone Brooch (data/decor.ts): a silver brooch, a pale moonstone cabochon in a ring of prongs, a rope border of
// beads, six seed pearls and a floral scroll each side, its pin across the back, laid on a navy velvet board in a walnut
// easel: a slanted board with a brass lip, a strut behind it, and a little tray at its foot.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';
import { Vec3 } from '../../engine/api/index.ts';

/** the board's width, its length up the slope, its tilt back from upright (rad) */
const BOARD = { w: 0.2, long: 0.2, lean: 0.62 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the tray at the foot, with a brass lip; the slanted board on it)
  slab(g, 0.24, 0.016, 0.16, [0, 0, 0.0], F.walnut);
  slab(g, 0.236, 0.006, 0.012, [0, 0.016, 0.074], F.brass);
  const board = new Node();
  board.position.set(0, 0.018, 0.03);
  board.rotation.x = Math.PI / 2 - BOARD.lean;
  g.add(board);
  const rest = -(BOARD.long / 2);
  part(board, shapes.box(BOARD.w, 0.012, BOARD.long), F.walnut, [0, 0, rest]);
  part(board, shapes.box(BOARD.w - 0.02, 0.006, BOARD.long - 0.02), F.velvetBlue, [0, 0.008, rest]);
  part(board, shapes.box(BOARD.w, 0.004, 0.008), F.brass, [0, 0.01, 0.014]);
  // (the strut behind it)
  part(g, shapes.box(0.016, 0.1, 0.01), F.walnut, [0, 0.07, -0.045], [0.55, 0, 0]);
  // (the brooch, in the board's frame, its face up out of the velvet)
  const pin = new Node();
  pin.position.set(0, 0.012, rest);
  board.add(pin);
  const up = new Vec3(0, 1, 0);
  part(pin, shapes.cylinder(0.052, 0.054, 0.006, 40), F.silver, [0, 0.003, 0]);
  part(pin, shapes.torus(0.052, 0.004, 6, 40).rotateX(Math.PI / 2), F.silver, [0, 0.008, 0]);
  for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12;
    part(pin, shapes.sphere(0.0036, 7, 5), F.silver, [Math.sin(a) * 0.052, 0.012, Math.cos(a) * 0.052]);
  }
  // (an inner rope of beads, six seed pearls, scrolls to each side)
  for (let k = 0; k < 18; k++) {
    const a = k * Math.PI / 9;
    part(pin, shapes.sphere(0.0028, 6, 4), F.silver, [Math.sin(a) * 0.036, 0.0075, Math.cos(a) * 0.036]);
  }
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3 + 0.5;
    part(pin, shapes.sphere(0.0048, 8, 6), F.pearl, [Math.sin(a) * 0.044, 0.01, Math.cos(a) * 0.044]);
  }
  for (const s of [-1, 1]) {
    part(pin, shapes.torus(0.014, 0.0034, 6, 16, Math.PI * 1.4).rotateX(Math.PI / 2), F.silver, [s * 0.066, 0.004, 0], [0, 0, 0]);
    part(pin, shapes.sphere(0.007, 8, 6), F.silver, [s * 0.075, 0.004, 0.012]);
    part(pin, turned([[0, 0], [0.0055, 0], [0.0052, 0.0018], [0.0038, 0.0038], [0, 0.0046]], 14), F.moonstone, [s * 0.068, 0.004, -0.012]);
  }
  // (the moonstone cabochon in six prongs)
  part(pin, shapes.sphere(0.026, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), F.moonstone, [0, 0.008, 0]);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    part(pin, shapes.sphere(0.0042, 6, 5), F.silver, [Math.sin(a) * 0.027, 0.012, Math.cos(a) * 0.027]);
  }
  setStone(pin, 0.0048, new Vec3(0, 0.02, 0.042), up, F.sapphire, F.silver);
}
