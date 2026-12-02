// The Silver Snuff Box (data/decor.ts): a round silver snuff box with a gold band and a chased lid of concentric rings,
// the lid swung open on its hinge and set with a garnet, a gilt lining and a pinch of brown snuff inside, a little silver
// spoon laid by it, on a green velvet pad on a turned walnut tray with a brass rim.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, turned } from '../decorKit';
import { rope, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the box's radius and height, the lid's thickness, how far it swings open (rad: nearly upright, its chased inside
 *  facing the room level; at 1.2 it faced down at the hearth under the mantel and mirrored the fire as a glow, and past
 *  upright its rim lay flush on the drum's) */
const BOX = { r: 0.058, high: 0.032, lid: 0.014, open: 1.5 };
const TRAY = 0.014;
/** the well's depth under the box's rim (m) */
const WELL = 0.008;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (its silver and brass satin: polished, the lid's face and the drum bloomed whole by the hearth's fire)
  const metals = satinMetals();
  part(g, turned([[0, 0], [0.135, 0], [0.139, 0.004], [0.132, 0.01], [0.13, TRAY], [0, TRAY]], 40), F.walnut);
  ring(g, 0.134, 0.0028, metals.brass, [0, TRAY - 0.002]);
  part(g, shapes.cylinder(0.118, 0.118, 0.003, 40), F.velvetGreen, [0, TRAY + 0.001, 0]);
  const base = TRAY + 0.003;
  const box = new Node();
  box.position.set(0.01, base, 0.004);
  g.add(box);
  // (the body: a silver drum, its foot moulded, a gold band at its waist, a gilt lining and the snuff)
  // (its well hollowed to a flat floor, the snuff heaped in it: a top sloping in by a hair lay on the lining, flickering)
  part(box, turned([[0, 0], [BOX.r, 0], [BOX.r + 0.003, 0.004], [BOX.r, 0.008], [BOX.r, BOX.high], [BOX.r - 0.004, BOX.high],
    [BOX.r - 0.006, BOX.high - WELL], [0, BOX.high - WELL]], 36), metals.silver);
  ring(box, BOX.r + 0.0008, 0.0026, metals.gold, [0, BOX.high * 0.55]);
  ring(box, BOX.r, 0.002, metals.silver, [0, BOX.high]);
  const heap = (BOX.r - 0.012) * 0.2;
  part(box, shapes.sphere(BOX.r - 0.012, 24, 6, 0, Math.PI * 2, 0, 0.7).scale(1, 0.2, 1), F.ebony,
    [0, BOX.high - WELL - heap * Math.cos(0.7) + 0.0004, 0]);
  // (the lid: hinged along the back edge, swung up; its face chased with rings, a garnet at its middle, a gold rim)
  const hinge = new Node();
  hinge.position.set(0, BOX.high, -BOX.r);
  hinge.rotation.x = -BOX.open;
  box.add(hinge);
  // (the lid's silver brushed, as the tray under a ring is: what fire it still catches spread soft)
  part(hinge, shapes.cylinder(BOX.r, BOX.r, BOX.lid, 36), metals.brushed, [0, BOX.lid / 2, BOX.r]);
  // (the chasing and its border satin gold, the border a twisted rope: sixteen polished beads round it bloomed in the
  // fire as a ring of lights)
  const satin = metals.gold;
  for (const r of [0.048, 0.038, 0.028]) ring(hinge, r, 0.0013, satin, [0, -0.0004, BOX.r]);
  part(hinge, rope(0.0535, 0.0026), satin, [0, -0.0002, BOX.r]);
  setStone(hinge, 0.0105, new Vec3(0, -0.001, BOX.r), new Vec3(0, -1, 0), F.garnet, satin);
  ring(hinge, BOX.r - 0.001, 0.002, satin, [0, BOX.lid - 0.002, BOX.r]);
  part(hinge, shapes.cylinder(0.0048, 0.0048, 0.034, 8).rotateZ(Math.PI / 2), satin, [0, 0.002, 0.0]);
  // (the spoon laid on the velvet: a long silver handle ending in a little bowl)
  const spoon = new Node();
  spoon.position.set(-0.07, base + 0.0015, 0.074);
  spoon.rotation.y = -0.5;
  g.add(spoon);
  part(spoon, shapes.box(0.07, 0.0022, 0.006), metals.silver, [0.035, 0.0012, 0]);
  part(spoon, shapes.sphere(1, 10, 6).scale(0.012, 0.0045, 0.009), metals.silver, [0.075, 0.0025, 0]);
  part(spoon, shapes.sphere(0.0045, 6, 4), metals.silver, [-0.0005, 0.003, 0]);
}
