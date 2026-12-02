// The Garnet Ring (data/decor.ts): a gold solitaire, a round garnet cut deep in six claws, its band a polished D
// tapering up its shoulders, standing upright in the slit of a velvet roll so its band shows whole to the room, in a
// leather ring box open on its hinge: the box's body gold-tooled, its lid raised and lined in cream silk with a little
// brass catch. (Its band stood edge on to the room, a stick under the stone.)
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import { jewellersRing, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the ring, about three times a real one's size so it reads from the room */
const RING = { inside: 0.024, thick: 0.0054, wide: 0.0075, taper: 0.35, stone: 0.0094, long: 1, claws: 6, pearls: 0 };
/** the box's breadth, depth and height (m) */
const BOX = { w: 0.21, d: 0.16, high: 0.06 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the box's body: dark leather, a gold line tooled round its edge, a hollow lined in velvet)
  slab(g, BOX.w, BOX.high, BOX.d, [0, 0, 0], F.leather);
  slab(g, BOX.w + 0.004, 0.004, BOX.d + 0.004, [0, BOX.high * 0.5, 0], F.gold);
  // (the foot's gold line a mm up from the bottom: level with it, the two bottoms flickered)
  slab(g, BOX.w + 0.004, 0.003, BOX.d + 0.004, [0, 0.001, 0], F.gold);
  slab(g, BOX.w - 0.02, 0.006, BOX.d - 0.02, [0, BOX.high, 0], F.velvetRed);
  const top = BOX.high + 0.006;
  // (the roll the ring stands in: a plump velvet cylinder with a slit along its top, ends capped)
  const rollY = top + 0.014, rollR = 0.026;
  part(g, shapes.cylinder(rollR, rollR, 0.13, 24).rotateZ(Math.PI / 2), F.velvetRed, [0, rollY, 0]);
  part(g, shapes.box(0.12, 0.002, 0.003), F.ebony, [0, rollY + rollR - 0.0005, 0]);
  // (the ring in the slit, its foot down in the roll, its band whole above it, leaning a little towards the room)
  const band = new Node();
  band.position.set(0, rollY + rollR - 0.006 + RING.inside + RING.thick, 0);
  band.rotation.x = 0.18;
  g.add(band);
  jewellersRing(band, RING, satinMetals().gold, F.garnet, F.pearl);
  // (the lid: raised behind, a leather shell with a cream silk lining and a tooled gold edge; a brass hinge and a front catch)
  const lid = new Node();
  lid.position.set(0, BOX.high + 0.004, -BOX.d / 2);
  lid.rotation.x = -1.78;
  g.add(lid);
  part(lid, shapes.box(BOX.w, 0.02, BOX.d), F.leather, [0, 0.01, BOX.d / 2]);
  part(lid, shapes.box(BOX.w - 0.02, 0.004, BOX.d - 0.02), F.wax, [0, -0.0012, BOX.d / 2]);
  part(lid, shapes.box(BOX.w + 0.004, 0.003, BOX.d + 0.004), F.gold, [0, 0.015, BOX.d / 2]);
  part(lid, shapes.cylinder(0.014, 0.014, 0.002, 20), F.gold, [0, 0.0205, BOX.d / 2]);
  part(g, shapes.cylinder(0.0045, 0.0045, 0.07, 8).rotateZ(Math.PI / 2), F.brass, [0, BOX.high + 0.004, -BOX.d / 2]);
  part(g, shapes.box(0.018, 0.012, 0.006), F.brass, [0, BOX.high - 0.012, BOX.d / 2 + 0.003]);
}
