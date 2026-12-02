// The Signet Ring (data/decor.ts): a heavy gold signet ring with a flat oval seal cut with a crest of crossed blades under a
// little tree, its shoulders carved with leaves, standing on a tapering ebony peg on a turned brass ring stand: a round foot,
// a baluster stem and a velvet-capped tray at its top, with a stick of red sealing wax and its impression beside it.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the ring and its beads satin: polished, each bead and the hoop's edge bloomed into a point of light by the fire)
  const { gold, brass } = satinMetals();
  // (the foot: a stepped round of brass, a baluster stem, a flared cup with a velvet cap; a peg of ebony tapering up out of it)
  part(g, turned([[0, 0], [0.12, 0], [0.124, 0.005], [0.115, 0.012], [0.09, 0.02], [0.05, 0.028], [0.028, 0.04], [0.02, 0.06], [0.03, 0.074],
    [0.02, 0.09], [0.034, 0.108], [0.062, 0.12], [0.07, 0.128], [0, 0.128]], 36), brass);
  ring(g, 0.068, 0.0028, gold, [0, 0.126]);
  ring(g, 0.12, 0.0026, gold, [0, 0.008]);
  part(g, shapes.cylinder(0.064, 0.064, 0.004, 28), F.velvetGreen, [0, 0.13, 0]);
  part(g, shapes.cone(0.03, 0.12, 16), F.ebony, [0, 0.19, 0], [0, 0, 0]);
  part(g, shapes.sphere(0.0075, 10, 8), F.ebony, [0, 0.253, 0]);
  // (the ring on the peg, seen from the side: a thick hoop of gold, the shoulders swelling to the oval seal)
  const hoop = new Node();
  hoop.position.set(0, 0.167, 0);
  hoop.scale.setScalar(1.5);
  g.add(hoop);
  part(hoop, shapes.torus(0.0195, 0.0058, 10, 28).rotateX(Math.PI / 2), gold);
  part(hoop, shapes.cylinder(0.0225, 0.0205, 0.01, 24).scale(1, 1, 1), gold, [0, 0.0, 0], [0, 0, 0]);
  // (the face: a flat oval of gold facing front, in a raised rim, a crest cut into it in darker lines)
  const face = new Node();
  face.position.set(0, 0, 0.0285);
  hoop.add(face);
  part(face, shapes.cylinder(1, 1, 0.009, 28).scale(0.0215, 1, 0.0255).rotateX(Math.PI / 2), gold, [0, 0.0, 0]);
  part(face, shapes.cylinder(1, 1, 0.002, 28).scale(0.0178, 1, 0.0218).rotateX(Math.PI / 2), brass, [0, 0.0, 0.0052]);
  part(face, shapes.box(0.003, 0.026, 0.0016), F.bronze, [0, 0.0, 0.0063], [0, 0, 0.7]);
  part(face, shapes.box(0.003, 0.026, 0.0016), F.bronze, [0, 0.0, 0.0063], [0, 0, -0.7]);
  part(face, shapes.sphere(0.0065, 8, 6), F.bronze, [0, 0.0085, 0.0065]);
  part(face, shapes.box(0.0016, 0.007, 0.0016), F.bronze, [0, 0.0, 0.0065]);
  // (the shoulders carved: a leaf on each side, where a polished bead each bloomed in the fire)
  for (const s of [-1, 1]) {
    part(hoop, shapes.sphere(1, 8, 6).scale(0.0075, 0.0034, 0.0042), gold, [s * 0.02, 0.013, 0.02], [0, s * 0.6, s * 0.5]);
  }
}
