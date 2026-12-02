// The Gold Pocket Watch (data/decor.ts): a gold hunter's watch open on a little stand, its case engraved with a ring of
// scrolls, a white dial with twelve numerals' ticks, a minute track, a gilt moon and two blued hands, its crown and bow with
// a ring at the top and a fine chain of gold links lying in a loop beside it, on a velvet cushion on a turned brass stand.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

const CASE = 0.07;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the stand: a round brass foot, a turned stem and a velvet cushion tilted back, the watch propped on it)
  part(g, turned([[0, 0], [0.1, 0], [0.104, 0.005], [0.096, 0.012], [0.06, 0.02], [0.03, 0.03], [0.014, 0.05], [0.018, 0.064], [0.012, 0.076], [0.04, 0.084],
    [0, 0.086]], 32), F.brass);
  const cushion = new Node();
  cushion.position.set(0, 0.092, 0);
  cushion.rotation.x = 0.55;
  g.add(cushion);
  part(cushion, shapes.cylinder(0.088, 0.088, 0.02, 32), F.velvetRed, [0, 0.0, 0]);
  ring(cushion, 0.088, 0.006, F.velvetRed, [0, 0.0, 0]);
  ring(cushion, 0.094, 0.0018, F.gold, [0, -0.006, 0]);
  // (the watch lying on it: a case with a rolled edge, engraved ring of scrolls, a glass over the dial)
  const watch = new Node();
  watch.position.set(0, 0.014, 0);
  watch.rotation.y = Math.PI;
  watch.scale.setScalar(0.9);
  cushion.add(watch);
  part(watch, turned([[0, 0], [CASE, 0], [CASE + 0.003, 0.003], [CASE + 0.003, 0.012], [CASE - 0.002, 0.016], [0, 0.016]], 40), F.gold);
  ring(watch, CASE + 0.003, 0.0024, F.gold, [0, 0.008]);
  part(watch, shapes.cylinder(CASE - 0.006, CASE - 0.006, 0.002, 40), F.wax, [0, 0.0165, 0]);
  ring(watch, CASE - 0.006, 0.0016, F.gold, [0, 0.0175]);
  for (let k = 0; k < 60; k++) {
    const a = k * Math.PI / 30;
    const major = k % 5 === 0;
    part(watch, shapes.box(major ? 0.0034 : 0.0012, 0.0008, major ? 0.011 : 0.005), F.ebony,
      [Math.sin(a) * (CASE - 0.016), 0.0176, Math.cos(a) * (CASE - 0.016)], [0, a, 0]);
  }
  part(watch, shapes.cylinder(0.011, 0.011, 0.0008, 20), F.gold, [0, 0.0178, 0.02]);
  part(watch, shapes.cylinder(0.011, 0.011, 0.0008, 20), F.gold, [0.03, 0.0178, -0.01]);
  part(watch, shapes.box(0.003, 0.0014, 0.04), F.sapphire, [0, 0.0185, 0.0], [0, 0.6, 0]);
  part(watch, shapes.box(0.0034, 0.0014, 0.052), F.sapphire, [0.0, 0.0188, 0.0], [0, -2.0, 0]);
  part(watch, shapes.sphere(0.004, 8, 6), F.gold, [0, 0.0192, 0]);
  part(watch, shapes.sphere(CASE - 0.004, 32, 6, 0, Math.PI * 2, 0, 0.35).scale(1, 0.12, 1), F.glass, [0, 0.0168 - 0.004, 0]);
  // (the crown and the bow at the top: a fluted winding crown and a loop with a ring through it)
  part(watch, shapes.cylinder(0.008, 0.008, 0.012, 12).rotateX(Math.PI / 2), F.gold, [0, 0.008, CASE + 0.008]);
  part(watch, turned([[0, 0], [0.007, 0.0], [0.007, 0.012], [0, 0.012]], 12), F.gold, [0, 0.008, CASE + 0.016], [Math.PI / 2, 0, 0]);
  part(watch, shapes.torus(0.012, 0.0022, 6, 18, Math.PI * 1.2), F.gold, [0, 0.016, CASE + 0.012], [0, 0, 0]);
  part(watch, shapes.torus(0.014, 0.002, 6, 18).rotateX(Math.PI / 2), F.gold, [0, 0.008, CASE + 0.03], [0, 0, 0]);
  // (the chain: a loop of little gold links from the ring to the cushion's edge and back)
  for (let k = 0; k < 18; k++) {
    const a = 0.5 + k * 0.28;
    const at: [number, number, number] = [Math.sin(a) * 0.03 + (k * 0.0018), 0.004, CASE + 0.044 + (1 - Math.cos(a)) * 0.03];
    part(watch, shapes.torus(0.0034, 0.0009, 4, 8), F.gold, at, [k % 2 ? 0 : Math.PI / 2, a, 0]);
  }
  line(watch, [0, 0.008, CASE + 0.032], [0.0, 0.004, CASE + 0.048], 0.0009, F.gold, 4);
}
