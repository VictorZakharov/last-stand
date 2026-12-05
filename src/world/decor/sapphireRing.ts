// The Sapphire Ring (data/decor.ts): a silver ring as a jeweller would show it: its band a polished D tapering up its
// shoulders to four claws, an oval sapphire cut deep set east to west in them, a halo of seed pearls round its girdle;
// standing upright in the slit between the two rolls of a small velvet ring cushion, so its band shows whole above them,
// in a shallow dish of brushed silver on three ball feet with a plain rolled rim.
// (its band seen edge on, a halo of big pearls and forty beads round the dish's rim, it read as "a flower or lollipop on
// a stick", the beads as fairy lights: from play, Kenneth's)
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, turned } from '../decorKit';
import { jewellersRing, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the dish's floor, the cushion's two rolls (their radius, length and the slit between them) */
const FLOOR = 0.02;
const ROLL = { r: 0.022, long: 0.07, slit: 0.0034 };
/** the ring, about three times a real one's size so it reads from the room (at twice, its stone was a blue dot) */
const RING = { inside: 0.025, thick: 0.0052, wide: 0.0074, taper: 0.38, stone: 0.0098, long: 1.25, claws: 4, pearls: 14 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const satin = satinMetals();
  // (the dish: three ball feet, a shallow bowl rising to a plain rolled rim, all of one turning)
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.5;
    part(g, shapes.sphere(0.011, 10, 8), satin.brushed, [Math.sin(a) * 0.058, 0.009, Math.cos(a) * 0.058]);
  }
  part(g, turned([[0, 0.012], [0.055, 0.012], [0.08, 0.018], [0.087, 0.025], [0.09, 0.031], [0.088, 0.035],
    [0.083, 0.035], [0.08, 0.029], [0.075, 0.025], [0.055, FLOOR], [0, FLOOR]], 48), satin.brushed);
  // (the cushion: two plump velvet rolls side by side across the dish, the ring held in the slit between them)
  const rollY = FLOOR + ROLL.r * 0.92;
  for (const side of [-1, 1]) {
    part(g, shapes.capsule(ROLL.r, ROLL.long, 8, 20).rotateZ(Math.PI / 2), F.velvetRed,
      [0, rollY, side * (ROLL.r + ROLL.slit / 2)]);
  }
  // (the ring upright in the slit, its foot down between the rolls, leaning a little towards the room)
  const ring = new Node();
  ring.position.set(0, rollY + RING.inside + RING.thick * 0.4, 0);
  ring.rotation.x = 0.22;
  g.add(ring);
  jewellersRing(ring, RING, satin.silver, F.sapphire, F.pearl);
}
