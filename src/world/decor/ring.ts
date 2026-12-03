// The Garnet Ring (data/decor.ts): a gold solitaire, a round garnet cut deep in six claws, its band a polished D
// tapering up its shoulders, slid down a jeweller's ring cone of ebony till it sits, its stone turned to the room: the
// cone on a turned brass foot, a gold band round its tip.
// (it stood in the slit of a velvet roll in a leather box with its lid raised, one of the open boxes that read alike
// from the room, "both like a laptop", from Victor's review of #1076; before that its band stood edge on to the room,
// a stick under the stone)
import { Node } from '../../engine/api/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import { jewellersRing, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the ring, about three times a real one's size so it reads from the room */
const RING = { inside: 0.024, thick: 0.0054, wide: 0.0075, taper: 0.35, stone: 0.0094, long: 1, claws: 6, pearls: 0 };
/** the cone: its foot's height, its radius at its foot and its tip, its tip's height (m) */
const CONE = { foot: 0.024, from: 0.033, to: 0.006, top: 0.25 };

/** The cone's radius at height `y`. */
const coneAt = (y: number): number => CONE.from + (CONE.to - CONE.from) * (y - CONE.foot) / (CONE.top - CONE.foot);

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the foot: a round brass base, moulded, a collar the cone stands in)
  part(g, turned([[0, 0], [0.058, 0], [0.06, 0.005], [0.054, 0.011], [0.04, 0.016], [0.038, CONE.foot],
    [0, CONE.foot]], 32), F.brass);
  // (the cone: ebony, smooth, rounded over at its tip; a thin gold band round it near the top)
  part(g, turned([[0, CONE.foot - 0.002], [CONE.from, CONE.foot - 0.002], [CONE.to, CONE.top - 0.004],
    [CONE.to * 0.6, CONE.top - 0.001], [0, CONE.top]], 28), F.ebony);
  ring(g, coneAt(CONE.top - 0.03) + 0.0006, 0.0012, F.gold, [0, CONE.top - 0.03]);
  // (the ring round the cone where its band's inside meets it, lying level, its stone toward the room)
  const sits = CONE.foot + (CONE.from - RING.inside) / (CONE.from - CONE.to) * (CONE.top - CONE.foot);
  const band = new Node();
  band.position.set(0, sits, 0);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  jewellersRing(band, RING, satinMetals().gold, F.garnet, F.pearl);
}
