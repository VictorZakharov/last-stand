// The Moonstone Brooch (data/decor.ts): an oval silver brooch, a pale moonstone cabochon in a smooth bezel, a ring of
// eight seed pearls round it and a twisted rope border round the plate, laid on a navy velvet board in a walnut easel:
// a slanted board with a brass lip, a strut behind it, and a little tray at its foot.
// (two rings of forty-two polished beads, scrolls like handles and a stray sapphire read as fairy lights round a dish:
// from play, Kenneth's on the rings, "apply the same eye to the brooch")
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, turned } from '../decorKit';
import { rope, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the board's width, its length up the slope, its tilt back from upright (rad) */
const BOARD = { w: 0.2, long: 0.2, lean: 0.62 };
/** the brooch: its plate's radius across (along x it's `long` times that), the moonstone's */
const PLATE = { r: 0.036, long: 1.3 };
const MOON = 0.019;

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
  const satin = satinMetals();
  // (the plate: an oval of silver with a raised moulded edge, the rope border laid round it)
  part(pin, turned([[0, 0], [PLATE.r, 0], [PLATE.r * 1.02, 0.002], [PLATE.r, 0.004], [PLATE.r * 0.9, 0.0045], [0, 0.0045]], 48)
    .scale(PLATE.long, 1, 1), satin.silver);
  part(pin, rope(PLATE.r * 1.04, 0.0042, PLATE.long), satin.silver, [0, 0.0045, 0]);
  // (the seed pearls round the bezel, each in a little cup)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const at: [number, number, number] = [Math.sin(a) * PLATE.r * 0.76 * PLATE.long, 0.0065, Math.cos(a) * PLATE.r * 0.76];
    part(pin, turned([[0, 0], [0.0042, 0], [0.0044, 0.0016], [0, 0.0016]], 12), satin.silver, [at[0], 0.0044, at[2]]);
    part(pin, shapes.sphere(0.0038, 10, 8), F.pearl, at);
  }
  // (the moonstone: an oval cabochon, domed, in a smooth bezel rising round its foot)
  part(pin, turned([[0, 0], [MOON * 1.12, 0], [MOON * 1.12, 0.004], [MOON * 1.04, 0.0055], [MOON * 0.98, 0.0035], [0, 0.0035]], 40)
    .scale(PLATE.long * 0.92, 1, 1), satin.silver, [0, 0.0044, 0]);
  part(pin, shapes.sphere(MOON, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(PLATE.long * 0.92, 0.5, 1), F.moonstone,
    [0, 0.0079, 0]);
}
