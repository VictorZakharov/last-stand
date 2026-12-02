// The Amulet under Glass (data/decor.ts; one of the goods on Odo's display table, from play: "its items should be buyable
// curios too"): a sapphire in a gold oval, a twisted gold rope round it and a bail at its head, leaning back on a plump
// velvet cushion, its chain of links laid round the cushion's crown; a glass cloche over it with a turned knob, its rim
// in a brass ring let into a moulded walnut base. Its fine gold is satin (jewelKit.ts): polished, its rope of eighteen
// beads and its forty links bloomed in the fire as fairy lights, as the sapphire ring's did (from play, Kenneth's).
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, turned } from '../decorKit';
import { rope, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the base's top, the cushion's radius and squash, the cloche's rim radius and height (m) */
const BASE = 0.024;
const CUSHION = { r: 0.058, squash: 0.36 };
const CLOCHE = { r: 0.074, high: 0.19, wall: 0.0025 };
/** the chain: its links' count, the loop's radius round the cushion's middle and how far back its middle lies */
const CHAIN = { links: 40, loop: 0.036, back: 0.008 };

/** The cushion's top's height over its middle at (x, z) (its squashed sphere). */
const cushionAt = (x: number, z: number): number =>
  CUSHION.r * CUSHION.squash * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (CUSHION.r * CUSHION.r)));

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const fine = satinMetals().gold;
  // (the base: a moulded walnut disc, a cove under its lip, a brass ring its cloche stands in)
  part(g, turned([[0, 0], [0.088, 0], [0.09, 0.004], [0.086, 0.008], [0.082, 0.012], [0.084, 0.018], [0.08, BASE],
    [0, BASE]], 40), F.walnut);
  ring(g, CLOCHE.r, 0.003, F.brass, [0, BASE + 0.0015, 0], [0, 0], 48);
  // (the cushion, plump and squashed, its seam piped in gold cord, four tassels at its corners)
  const middle = BASE + CUSHION.r * CUSHION.squash * 0.92;
  part(g, shapes.sphere(CUSHION.r, 24, 14).scale(1, CUSHION.squash, 1), F.velvetBlue, [0, middle, 0]);
  ring(g, CUSHION.r * 0.995, 0.0022, F.gold, [0, middle, 0], [0, 0], 40);
  for (let k = 0; k < 4; k++) {
    const angle = Math.PI / 4 + k * Math.PI / 2;
    const at: [number, number, number] = [Math.sin(angle) * CUSHION.r * 0.97, middle - 0.004, Math.cos(angle) * CUSHION.r * 0.97];
    part(g, shapes.sphere(0.0042, 8, 6), F.gold, at);
    part(g, shapes.cone(0.0038, 0.012, 8), F.gold, [at[0], at[1] - 0.008, at[2]], [Math.PI, 0, 0]);
  }
  const crown = middle + CUSHION.r * CUSHION.squash;
  // (the chain: links round a loop on the cushion's crown, each a little ring turned along the loop, every other one on
  // its edge)
  const link = shapes.torus(0.0034, 0.0008, 5, 10);
  for (let k = 0; k < CHAIN.links; k++) {
    const angle = (k / CHAIN.links) * Math.PI * 2;
    const x = Math.sin(angle) * CHAIN.loop, z = -CHAIN.back + Math.cos(angle) * CHAIN.loop * 0.9;
    const mesh = part(g, link, fine, [x, middle + cushionAt(x, z) + 0.0009, z]);
    const along = new Vec3(Math.cos(angle), 0, -Math.sin(angle) * 0.9).normalize();
    mesh.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(1, 0, 0), along));
    if (k % 2) mesh.quaternion.multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), Math.PI / 2));
  }
  // (the pendant: leaning back against the cushion at the chain's front, its oval frame, a back plate, a rope of beads
  // round it, the stone set facing out, a bail and a little drop under it)
  const pendant = new Node();
  const front = -CHAIN.back + CHAIN.loop * 0.9;
  pendant.position.set(0, crown - 0.004 + 0.022, front + 0.006);
  pendant.rotation.x = -0.55;
  g.add(pendant);
  const oval = new Node();
  oval.scale.set(1, 1.25, 1);
  pendant.add(oval);
  part(oval, shapes.cylinder(0.019, 0.019, 0.003, 28).rotateX(Math.PI / 2), fine, [0, 0, -0.0025]);
  part(oval, shapes.torus(0.0195, 0.0026, 8, 32), fine);
  part(oval, rope(0.0232, 0.0026).rotateX(Math.PI / 2), fine, [0, 0, 0.0004]);
  setStone(oval, 0.0135, new Vec3(0, 0, 0.0005), new Vec3(0, 0, 1), F.sapphire, fine);
  part(pendant, shapes.torus(0.0045, 0.0013, 6, 14), fine, [0, 0.0305, -0.0005], [0, Math.PI / 2, 0]);
  part(pendant, shapes.sphere(0.003, 8, 6), fine, [0, -0.0285, 0]);
  setStone(pendant, 0.0042, new Vec3(0, -0.0345, 0.0005), new Vec3(0, -0.4, 1), F.sapphire, fine);
  // (the cloche: a shell of glass, its wall's two faces round a rounded rim, a shoulder, a neck and a turned knob)
  const { r, high, wall } = CLOCHE;
  const outside: [number, number][] = [[r, 0], [r, high * 0.55], [r * 0.95, high * 0.7], [r * 0.8, high * 0.82],
    [r * 0.55, high * 0.92], [r * 0.25, high * 0.98], [0, high]];
  const inside = outside.map(([x, y]) => [Math.max(0, x - wall), Math.min(y, high - wall)] as [number, number]).reverse();
  part(g, turned([...inside, ...outside], 40), F.glass, [0, BASE, 0]);
  part(g, turned([[0, 0], [0.009, 0], [0.006, 0.006], [0.006, 0.01], [0.012, 0.016], [0.011, 0.022], [0.006, 0.026],
    [0, 0.027]], 18), F.glass, [0, BASE + high - 0.001, 0]);
}
