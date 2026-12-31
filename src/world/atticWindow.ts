// The round window in the attic's front gable: a leaded rose in a heavy oak ring, a deep sill under it, and the two
// shutters inside that keep the attic dark until they're folded back.
import { Mesh, Node, type LitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ROUND_WINDOW } from '../data/houses/attic';
import { box, drum, keepApart, piece, type Mats } from './rooms';

/** Half the height of the window's hole `x` off its middle, 0 outside it. */
export const holeAt = (x: number): number => Math.sqrt(Math.max(0, ROUND_WINDOW.r ** 2 - x * x));

/** The window built into a gable's frame (x along it, facing +z into the room). */
export function roundWindow(end: Node, M: Mats): void {
  const { y, r } = ROUND_WINDOW;
  const eye = piece(end, 'round window');
  eye.position.set(0, y, 0);
  const ring = (radius: number, gauge: number, z: number, m: LitMaterial, sides = 8): Mesh => {
    const t = new Mesh(shapes.torus(radius, gauge, sides, 48), m);
    t.position.z = z;
    t.castShadow = t.receiveShadow = true;
    eye.add(t);
    return t;
  };
  const glass = drum(eye, r, r, 0.012, 0, 0, -0.09, M.glass, 40);
  glass.rotation.x = Math.PI / 2;
  glass.name = 'round window glass';
  // (the casing in and out, flat-faced: a torus pressed to a third of its depth)
  ring(r + 0.045, 0.075, 0.03, M.timber).scale.z = 0.7;
  ring(r + 0.045, 0.06, -0.1, M.timber).scale.z = 0.6;
  // (lead: a rose of eight petals round a small light in the middle, set in two rings)
  ring(r * 0.36, 0.011, -0.07, M.iron, 5);
  ring(r * 0.72, 0.008, -0.07, M.iron, 5);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, bar = box(eye, 0.016, r * 0.64, 0.02, 0, 0, 0, M.iron);
    bar.geometry.translate(0, r * 0.68, 0);
    bar.position.set(0, 0, -0.07);
    bar.rotation.z = a;
  }
  // a sill deep enough to stand a lamp on, on two brackets
  box(end, 1.5, 0.07, 0.42, 0, y - r - 0.17, 0.19, M.oak);
  for (const side of [-1, 1]) {
    box(end, 0.09, 0.3, 0.09, side * 0.56, y - r - 0.47, 0.06, M.timber);
    box(end, 0.075, 0.36, 0.075, side * 0.56, y - r - 0.46, 0.16, M.timber).rotation.x = 0.72;
  }
}

/** The shutters, hinged at the ring's sides, each boarded and strapped: built shut over the
 *  glass, and folded back flat to the gable's boards by world/atticMoves.ts, which finds each leaf by name. */
export function shutters(end: Node, M: Mats): void {
  const { y, r } = ROUND_WINDOW;
  const group = piece(end, 'attic shutters');
  keepApart(group);
  for (const side of [-1, 1]) {
    const leaf = new Node();
    leaf.name = `shutter ${side}`;
    leaf.position.set(side * (r + 0.1), y, 0.1);
    group.add(leaf);
    // (boards of a half round, its straight edge at the middle of the window)
    const boards = 5, w = (r + 0.09) / boards;
    for (let k = 0; k < boards; k++) {
      const off = (k + 0.5) * w, high = Math.sqrt(Math.max(0.02, (r + 0.09) ** 2 - (off + w * 0.35) ** 2));
      const board = box(leaf, w - 0.006, high * 2, 0.03, -side * (r + 0.1 - off), -high, 0, k % 2 ? M.oak : M.panel);
      board.castShadow = true;
    }
    for (const at of [-0.26, 0.26]) {
      box(leaf, r * 0.92, 0.045, 0.012, -side * (r * 0.5 + 0.06), at - 0.02, 0.02, M.iron);
      drum(leaf, 0.017, 0.017, 0.1, 0, at - 0.05, 0.005, M.iron, 8);
    }
    const pull = new Mesh(shapes.torus(0.035, 0.007, 6, 16), M.iron);
    pull.position.set(-side * (r + 0.02), 0, 0.035);
    leaf.add(pull);
  }
}
