// The Moonstone Brooch (data/decor.ts): an oval silver brooch, a pale moonstone cabochon in a smooth bezel, a ring of
// eight seed pearls round it and a twisted rope border round the plate, hung by a loop on the front of a silver jewel
// tree: a turned walnut foot, a tapering stem with a knop, four branches curling up, a pearl drop hung from the lower two.
// (laid on a velvet board in an easel it read with the tray of gems as two open boxes, "both like a laptop", from
// Victor's review of #1076: a tree is a silhouette no other curio has)
// (two rings of forty-two polished beads, scrolls like handles and a stray sapphire read as fairy lights round a dish:
// from play, Kenneth's on the rings, "apply the same eye to the brooch")
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, turned } from '../decorKit';
import { rope, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the tree: its foot's radius, the foot's height, the stem's height (m) */
const TREE = { foot: 0.055, base: 0.022, high: 0.24 };
/** its branches: the side, how far up the stem each leaves it, how far out and how far up it reaches (m) */
const BRANCHES: readonly (readonly [number, number, number, number])[] = [
  [-1, 0.05, 0.072, 0.03], [1, 0.06, 0.068, 0.03], [-1, 0.17, 0.06, 0.05], [1, 0.18, 0.056, 0.048],
];
/** the brooch: its plate's radius across (along x it's `long` times that), the moonstone's, its middle's height */
const PLATE = { r: 0.026, long: 1.3 };
const MOON = 0.0135;
const PIN_AT = TREE.base + 0.112;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const satin = satinMetals();
  // (the tree's foot: a turned walnut round with a moulded edge)
  part(g, turned([[0, 0], [TREE.foot, 0], [TREE.foot + 0.003, 0.005], [TREE.foot - 0.004, 0.012], [0.016, 0.018],
    [0.008, TREE.base], [0, TREE.base]], 32), F.walnut);
  // (its trunk: a silver stem tapering up from inside the foot, a knop a third of the way, a finial at its top)
  part(g, shapes.cylinder(0.0034, 0.0062, TREE.high, 14), satin.silver, [0, TREE.base - 0.002 + TREE.high / 2, 0]);
  part(g, shapes.sphere(0.0085, 14, 10).scale(1, 0.7, 1), satin.silver, [0, TREE.base + TREE.high * 0.3, 0]);
  const top = TREE.base - 0.002 + TREE.high;
  part(g, shapes.sphere(0.006, 12, 8), satin.silver, [0, top + 0.004, 0]);
  // (four branches out and up from the trunk, a little bud at each end; a pearl drop hung from the two lowest)
  for (const [side, from, reach, rise] of BRANCHES) {
    const a: P3 = [0, TREE.base + from, 0];
    const mid: P3 = [side * reach * 0.6, TREE.base + from + rise * 0.55, 0];
    const end: P3 = [side * reach, TREE.base + from + rise, 0];
    line(g, a, mid, 0.0024, satin.silver, 6);
    line(g, mid, end, 0.002, satin.silver, 6);
    part(g, shapes.sphere(0.0034, 8, 6), satin.silver, end);
    if (rise < 0.04) {
      line(g, end, [end[0], end[1] - 0.026, 0], 0.0007, satin.silver, 4);
      part(g, shapes.sphere(0.006, 10, 8).scale(1, 1.25, 1), F.pearl, [end[0], end[1] - 0.033, 0]);
    }
  }
  // (the brooch hung on the trunk's front by a little loop, its face to the room)
  part(g, shapes.torus(0.0055, 0.0014, 6, 14), satin.silver, [0, PIN_AT + PLATE.r + 0.004, 0.0062]);
  const pin = new Node();
  pin.position.set(0, PIN_AT, 0.0064);
  pin.rotation.x = Math.PI / 2;
  g.add(pin);
  // (the plate: an oval of silver with a raised moulded edge, the rope border laid round it)
  part(pin, turned([[0, 0], [PLATE.r, 0], [PLATE.r * 1.02, 0.002], [PLATE.r, 0.004], [PLATE.r * 0.9, 0.0045], [0, 0.0045]], 48)
    .scale(PLATE.long, 1, 1), satin.silver);
  part(pin, rope(PLATE.r * 1.04, 0.0032).scale(PLATE.long, 1, -1), satin.silver, [0, 0.0045, 0]);
  // (the seed pearls round the bezel, each in a little cup)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const at: P3 = [Math.sin(a) * PLATE.r * 0.76 * PLATE.long, 0.0062, Math.cos(a) * PLATE.r * 0.76];
    part(pin, turned([[0, 0], [0.0032, 0], [0.0034, 0.0016], [0, 0.0016]], 12), satin.silver, [at[0], 0.0044, at[2]]);
    part(pin, shapes.sphere(0.0028, 10, 8), F.pearl, at);
  }
  // (the moonstone: an oval cabochon, domed, in a smooth bezel rising round its foot)
  part(pin, turned([[0, 0], [MOON * 1.12, 0], [MOON * 1.12, 0.004], [MOON * 1.04, 0.0055], [MOON * 0.98, 0.0035], [0, 0.0035]], 40)
    .scale(PLATE.long * 0.92, 1, 1), satin.silver, [0, 0.0046, 0]);
  part(pin, shapes.sphere(MOON, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(PLATE.long * 0.92, 0.5, 1), F.moonstone,
    [0, 0.0081, 0]);
}
