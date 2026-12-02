// The Brass Compass (data/decor.ts): a mariner's compass in a brass case, its glass over a card painted with the thirty-two
// points and a red fleur-de-lis north, its needle on a pivot, the lid swung up on its hinge with a gilt ring set round it
// for the thumb, all lying in an open walnut presentation box lined in green velvet, its own lid up behind it.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the box: its width, depth and the walls' height and thickness; the case's radius and height */
const BOX = { w: 0.26, d: 0.22, high: 0.045, wall: 0.012 };
const CASE = { r: 0.075, high: 0.03 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the box: a floor and four walls in walnut, a brass edge, the velvet lining, a hinge and the lid raised behind)
  slab(g, BOX.w, 0.012, BOX.d, [0, 0, 0], F.walnut);
  for (const s of [-1, 1]) {
    slab(g, BOX.wall, BOX.high, BOX.d, [s * (BOX.w / 2 - BOX.wall / 2), 0.012, 0], F.walnut);
    slab(g, BOX.w - BOX.wall * 2, BOX.high, BOX.wall, [0, 0.012, s * (BOX.d / 2 - BOX.wall / 2)], F.walnut);
  }
  slab(g, BOX.w - BOX.wall * 2, 0.008, BOX.d - BOX.wall * 2, [0, 0.012, 0], F.velvetGreen);
  slab(g, BOX.w + 0.002, 0.003, 0.004, [0, 0.012 + BOX.high, BOX.d / 2], F.brass);
  const lid = new Node();
  lid.position.set(0, 0.012 + BOX.high, -BOX.d / 2);
  lid.rotation.x = -1.62;
  g.add(lid);
  slab(lid, BOX.w, 0.012, BOX.d, [0, 0, BOX.d / 2 - BOX.d / 2], F.walnut).position.z = BOX.d / 2;
  part(lid, shapes.box(BOX.w - 0.024, 0.004, BOX.d - 0.024), F.velvetGreen, [0, -0.0015, BOX.d / 2]);
  part(lid, shapes.box(0.05, 0.002, 0.012), F.brass, [0, -0.0035, BOX.d - 0.03]);
  for (const s of [-1, 1]) part(g, shapes.cylinder(0.005, 0.005, 0.03, 8).rotateZ(Math.PI / 2), F.brass, [s * 0.07, 0.057, -BOX.d / 2]);
  // (the case in the box, a velvet cradle round it)
  const at = 0.02;
  part(g, turned([[0, at], [CASE.r + 0.012, at], [CASE.r + 0.012, at + 0.004], [0, at + 0.004]], 32), F.velvetGreen);
  part(g, turned([[0, at + 0.004], [CASE.r + 0.003, at + 0.004], [CASE.r + 0.006, at + 0.01], [CASE.r, at + CASE.high - 0.004],
    [CASE.r - 0.004, at + CASE.high], [0, at + CASE.high]], 36), F.brass);
  ring(g, CASE.r + 0.004, 0.003, F.gold, [0, at + 0.012]);
  const top = at + CASE.high;
  // (the card: a pale disc ringed in degrees, the points as a star of thin spokes, a red north, gilt cardinal ticks)
  part(g, shapes.cylinder(CASE.r - 0.007, CASE.r - 0.007, 0.003, 36), F.wax, [0, top - 0.002, 0]);
  ring(g, CASE.r - 0.012, 0.0012, F.ebony, [0, top], [0, 0], 36);
  for (let k = 0; k < 36; k++) {
    const a = k * Math.PI / 18;
    const r = CASE.r - 0.016;
    part(g, shapes.box(0.0014, 0.0008, k % 9 === 0 ? 0.009 : 0.004), F.ebony, [Math.sin(a) * r, top - 0.0003, Math.cos(a) * r], [0, a, 0]);
  }
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8;
    const long = k % 4 === 0 ? 0.052 : k % 2 === 0 ? 0.04 : 0.028;
    part(g, shapes.box(0.0045, 0.0008, long), k === 0 ? F.ruby : F.ebony,
      [Math.sin(a) * long / 2, top - 0.0004, Math.cos(a) * long / 2], [0, a, 0]);
  }
  // (the glass dome over it in a gilt bezel, the needle on its pivot, a little cap on it)
  part(g, shapes.sphere(CASE.r - 0.005, 28, 8, 0, Math.PI * 2, 0, 0.5).scale(1, 0.22, 1), F.glass, [0, top - 0.0133, 0]);
  ring(g, CASE.r - 0.004, 0.0034, F.gold, [0, top]);
  part(g, shapes.box(0.004, 0.0015, 0.098), F.steel, [0, top + 0.002, 0], [0, 0.38, 0]);
  part(g, shapes.cone(0.0045, 0.03, 4).rotateX(Math.PI / 2), F.ruby, [Math.sin(0.38) * 0.03, top + 0.0023, Math.cos(0.38) * 0.03],
    [0, 0.38, 0]);
  part(g, shapes.sphere(0.0045, 8, 6), F.gold, [0, top + 0.004, 0]);
  // (the thumb ring on its hinge at the case's front and the case's own hinged lid, raised)
  ring(g, 0.012, 0.0022, F.gold, [0, at + 0.022, CASE.r - 0.0005], [Math.PI / 2, 0]);
  const caseLid = new Node();
  caseLid.position.set(0, top, -CASE.r + 0.006);
  caseLid.rotation.x = -1.65;
  g.add(caseLid);
  part(caseLid, shapes.cylinder(CASE.r, CASE.r, 0.006, 36), F.brass, [0, 0.002, CASE.r]);
  ring(caseLid, CASE.r - 0.008, 0.0022, F.gold, [0, -0.0015, CASE.r]);
  part(caseLid, shapes.cylinder(CASE.r - 0.016, CASE.r - 0.016, 0.002, 28), F.sapphire, [0, -0.0025, CASE.r]);
}
