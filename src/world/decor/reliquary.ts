// The Skull Reliquary (data/decor.ts; an artifact): a skull from the crypt's ossuary kept in a gilt cage: the skull on a
// crimson cushion on a round gilt base, the cage's eight ribs rising from a ring round the base and curving over it to a
// crown with a little cross, a ring of garnets round the base.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the base: its radius and height; the cushion's top; the cage's radius and how high its ribs reach (m) */
const BASE = { r: 0.068, high: 0.026 };
const CUSHION = BASE.high + 0.018;
const CAGE = { r: 0.064, high: 0.17, ribs: 8 };
/** the skull's middle and its size (m) */
const SKULL = { y: CUSHION + 0.044, r: 0.04 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the base: gilt, moulded, a ring of garnets round its side)
  part(g, turned([[0, 0], [BASE.r + 0.006, 0], [BASE.r + 0.008, 0.006], [BASE.r, 0.012], [BASE.r, BASE.high - 0.004],
    [BASE.r - 0.004, BASE.high], [0, BASE.high]], 40), F.gold);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    part(g, shapes.sphere(0.0045, 8, 6), F.garnet, [Math.sin(a) * (BASE.r + 0.001), 0.018, Math.cos(a) * (BASE.r + 0.001)]);
  }
  // (the cushion: crimson, plump, gold cord round it)
  part(g, shapes.sphere(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(BASE.r * 0.82, CUSHION - BASE.high, BASE.r * 0.82),
    F.velvetRed, [0, BASE.high, 0]);
  ring(g, BASE.r * 0.82, 0.002, F.gold, [0, BASE.high + 0.001]);
  // (the skull, its face to the room: the cranium, cheekbones, a jaw, hollows for its eyes and nose, a row of teeth)
  const skull = new Node();
  skull.position.set(0, SKULL.y, 0);
  g.add(skull);
  const r = SKULL.r;
  part(skull, shapes.sphere(1, 24, 16).scale(r * 0.92, r * 0.9, r * 1.08), F.bone, [0, r * 0.12, -r * 0.08]);
  part(skull, shapes.sphere(1, 18, 12).scale(r * 0.78, r * 0.62, r * 0.7), F.bone, [0, -r * 0.3, r * 0.22]);
  part(skull, shapes.box(r * 1.0, r * 0.32, r * 0.6), F.bone, [0, -r * 0.72, r * 0.32]);
  for (const side of [-1, 1]) {
    part(skull, shapes.sphere(1, 12, 10).scale(r * 0.25, r * 0.22, r * 0.12), F.ebony, [side * r * 0.34, -r * 0.12, r * 0.78]);
    part(skull, shapes.sphere(1, 10, 8).scale(r * 0.2, r * 0.13, r * 0.25), F.bone, [side * r * 0.6, -r * 0.38, r * 0.48]);
  }
  part(skull, shapes.cone(r * 0.11, r * 0.22, 3).rotateZ(Math.PI), F.ebony, [0, -r * 0.42, r * 0.84]);
  for (let k = 0; k < 8; k++) {
    part(skull, shapes.box(r * 0.09, r * 0.17, r * 0.05), F.ivory, [(k - 3.5) * r * 0.105, -r * 0.62, r * 0.63]);
  }
  // (the cage: a ring at its foot, eight ribs up and over, a crown where they meet, a cross on it)
  ring(g, CAGE.r, 0.0026, F.gold, [0, BASE.high + 0.002]);
  for (let k = 0; k < CAGE.ribs / 2; k++) {
    const turn = (k / CAGE.ribs) * Math.PI * 2;
    const rib = shapes.torus(1, 0.0024 / CAGE.r, 5, 32, Math.PI).scale(CAGE.r, CAGE.high - BASE.high, CAGE.r);
    part(g, rib, F.gold, [0, BASE.high + 0.002, 0], [0, turn, 0]);
  }
  ring(g, CAGE.r * 0.72, 0.0022, F.gold, [0, BASE.high + (CAGE.high - BASE.high) * 0.7]);
  const top = CAGE.high + 0.002;
  part(g, turned([[0, 0], [0.008, 0], [0.006, 0.006], [0.003, 0.009], [0, 0.009]], 14), F.gold, [0, top - 0.002, 0]);
  part(g, shapes.box(0.003, 0.026, 0.003), F.gold, [0, top + 0.018, 0]);
  part(g, shapes.box(0.016, 0.003, 0.003), F.gold, [0, top + 0.022, 0]);
}
