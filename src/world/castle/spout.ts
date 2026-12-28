// The dragons that throw the rain off the keep's roof.
import { Mesh, Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { Laid, newOutline } from './eased';
import { fine, framed } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { put } from './wallwork';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** a spout's wing from its shoulder (0, 0), out and up: its long finger, and the scallops between its bones back to the body */
const WING = [[0.05, 0.3], [0.2, 0.52], [0.24, 0.36], [0.36, 0.34], [0.33, 0.2], [0.42, 0.1], [0.26, 0.05], [0.22, -0.08]] as const;

/** A dragon stretched out from the crown, its wings half open, the rain off the roof let go at its jaws (its frame: out along +z). */
export function spout(node: Node, mats: CastleMats): void {
  const stone = (geometry: Geometry, x: number, y: number, z: number): Mesh => put(node, geometry, mats.trim, x, y, z);
  // (its body and its neck, thick at the wall and slim behind the jaws)
  const spine = [[-0.1, 0.17, -0.05], [-0.06, 0.18, 0.16], [0.0, 0.14, 0.36], [0.07, 0.095, 0.55], [0.1, 0.08, 0.7]] as const;
  const laid = new Laid();
  let before: number[] = [];
  spine.forEach(([y, r, z], row) => {
    const ring = Array.from({ length: 11 }, (_, k) => {
      const angle = (TAU * k) / 10;
      return laid.corner(V(Math.sin(angle) * r, y + Math.cos(angle) * r * 1.1, z), V(Math.sin(angle), Math.cos(angle), 0.1), k / 10, row / 4);
    });
    if (row) for (let k = 1; k <= 10; k++) laid.quad(before[k - 1], before[k], ring[k], ring[k - 1], V(Math.sin((TAU * (k - 0.5)) / 10),
      Math.cos((TAU * (k - 0.5)) / 10), 0));
    before = ring;
  });
  stone(laid.geometry(), 0, 0, 0);
  // (its head: the brow, a jaw above and one dropped below, the dark between them)
  stone(shapes.sphere(1, 10, 7).scale(0.092, 0.085, 0.12), 0, 0.12, 0.76);
  fine(stone(shapes.cylinder(0.035, 0.078, 0.2, 7).scale(1, 1, 0.62).rotateX(Math.PI / 2 - 0.02), 0, 0.125, 0.9));
  fine(stone(shapes.cylinder(0.026, 0.06, 0.18, 7).scale(1, 1, 0.42).rotateX(Math.PI / 2 + 0.4), 0, 0.025, 0.86));
  fine(put(node, shapes.sphere(1, 7, 5).scale(0.045, 0.03, 0.08), mats.dark, 0, 0.068, 0.87));
  for (const side of [-1, 1]) {
    fine(stone(shapes.cone(0.032, 0.3, 6).rotateX(-0.95).rotateY(side * 0.3), side * 0.085, 0.26, 0.64));
    fine(put(node, shapes.sphere(0.014, 6, 4), mats.dark, side * 0.075, 0.15, 0.82));
    // (a wing held up and back, its bones standing out of it)
    const wing = framed(node, side * 0.13, 0.03, 0.24, side * 0.5);
    wing.rotation.z = -side * 0.32;
    wing.scale.setScalar(1.55);
    const outline = newOutline();
    outline.moveTo(0, 0);
    for (const [out, up] of WING) outline.lineTo(side * out, up);
    outline.lineTo(0, 0);
    put(wing, shapes.extrude(outline, { depth: 0.022, bevelEnabled: false }), mats.trim, 0, 0, 0);
    [WING[1], WING[3], WING[5]].forEach(([out, up], k) => fine(pole(wing, V(0, 0, 0.011), V(side * out, up, 0.011), 0.0155 + k * 0.0018, mats.trim, 5)));
    // (a haunch, and the foot it grips the corbel with)
    stone(shapes.sphere(1, 8, 6).scale(0.065, 0.12, 0.1), side * 0.15, -0.14, 0.2);
    fine(stone(shapes.sphere(1, 7, 5).scale(0.045, 0.035, 0.09), side * 0.15, -0.25, 0.27));
  }
  for (let k = 0; k < 5; k++) fine(stone(shapes.cone(0.022, 0.075 - k * 0.006, 4), 0, 0.12 + k * 0.012, 0.1 + k * 0.125));
}
