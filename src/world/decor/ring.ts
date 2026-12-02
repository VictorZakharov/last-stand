// The Garnet Ring (data/decor.ts): a gold band with a garnet in four claws, standing in the slot of its open case's
// velvet pad, the case's lid swung back on its hinge, a brass clasp at its front.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the case: its width, the base's and the lid's height, its depth; how far the lid swings back (rad) */
const CASE = { w: 0.085, base: 0.042, lid: 0.028, d: 0.074, open: 1.8 };
/** the band: its radius and its wire's, how far it stands down in the pad's slot (m) */
const BAND = { r: 0.012, wire: 0.0024, sunk: 0.004 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the base, a velvet pad a little smaller inset on its top)
  slab(g, CASE.w, CASE.base, CASE.d, [0, 0, 0], F.leather);
  const padTop = CASE.base + 0.012;
  slab(g, CASE.w - 0.012, 0.012, CASE.d - 0.012, [0, CASE.base, 0], F.velvetRed);
  // (the lid, hinged along the base's back top edge and swung back past upright, velvet inside)
  const hinge = new Node();
  hinge.position.set(0, CASE.base, -CASE.d / 2);
  hinge.rotation.x = -CASE.open;
  g.add(hinge);
  // (its leather from the hinge's line, the velvet lining its inner face, laid a hair into the leather)
  slab(hinge, CASE.w, CASE.lid, CASE.d, [0, 0, CASE.d / 2], F.leather);
  slab(hinge, CASE.w - 0.012, 0.004, CASE.d - 0.012, [0, -0.003, CASE.d / 2], F.velvetRed);
  // (the clasp on the base's front)
  slab(g, 0.014, 0.012, 0.004, [0, CASE.base - 0.016, CASE.d / 2 + 0.002], F.brass);
  // (the ring upright in the pad's slot, its face to the room, the garnet in its claws on top)
  const y = padTop + BAND.r - BAND.sunk;
  part(g, shapes.torus(BAND.r, BAND.wire, 8, 28), F.gold, [0, y, 0]);
  const top = new Vec3(0, y + BAND.r + BAND.wire * 0.6, 0);
  setStone(g, 0.0055, top, new Vec3(0, 1, 0), F.garnet, F.gold);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    part(g, shapes.cylinder(0.0008, 0.0011, 0.007, 4), F.gold,
      [Math.cos(a) * 0.0055, top.y + 0.002, Math.sin(a) * 0.0055], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]);
  }
}
