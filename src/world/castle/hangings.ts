// The keep's tapestries as they hang (what they show is worked.ts'): each from its rod by loops, its cloth falling in
// shallow folds, a bar in its hem.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { turned } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { patchIn } from './sheet';
import { HANGING_SHEET, WORKED, type Worked } from './worked';

/** how far a hanging's rod stands off its wall, and how deep its folds are (m) */
const HUNG = { off: 0.09, folds: 0.018 };

/** A tapestry on a wall, its rod at `y`, `wide` by `long`. */
export function tapestry(node: Node, mats: CastleMats, x: number, y: number, wide: number, long: number, kind: Worked): void {
  const hung = new Node();
  hung.position.set(x, y, HUNG.off);
  node.add(hung);
  workedCloth(hung, mats, wide, long, kind);
  for (const side of [-1, 1]) {
    const bracket = side * (wide / 2 + 0.06);
    pole(hung, new Vec3(bracket, 0, 0), new Vec3(bracket, -0.05, -HUNG.off + 0.004), 0.012, mats.iron, 6);
    add(hung, shapes.cylinder(0.034, 0.034, 0.01, 9).rotateX(Math.PI / 2), mats.iron, bracket, -0.05, -HUNG.off + 0.006).castShadow = false;
  }
}

/** A worked cloth on its rod, the rod's middle at `hung`'s. */
export function workedCloth(hung: Node, mats: CastleMats, wide: number, long: number, kind: Worked): void {
  pole(hung, new Vec3(-wide / 2 - 0.13, 0, 0), new Vec3(wide / 2 + 0.13, 0, 0), 0.022, mats.timber);
  for (const side of [-1, 1]) {
    const knob = turned(hung, 'finial', 0.042, 0.12, side * (wide / 2 + 0.12), 0, 0, mats.gold, 9);
    knob.rotation.z = side * -Math.PI / 2;
  }
  const loops = Math.max(4, Math.round(wide / 0.32));
  for (let k = 0; k < loops; k++) {
    const loop = add(hung, shapes.cylinder(0.028, 0.028, 0.075, 9, 1, true), mats.madder, ((k + 0.5) / loops - 0.5) * wide, -0.006, 0);
    loop.rotation.z = Math.PI / 2;
    loop.castShadow = false;
  }
  const across = Math.max(8, Math.round(wide * 7));
  const cloth = shapes.plane(wide, long, across, 3);
  const { uv, position } = cloth.attributes;
  const { u0, u1, v0, v1 } = patchIn(HANGING_SHEET, WORKED[kind]);
  for (let k = 0; k < uv.count; k++) {
    const [u, v] = [uv.getX(k), uv.getY(k)];
    uv.setXY(k, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
    position.setZ(k, HUNG.folds * (0.35 + 0.65 * (1 - v)) * Math.sin(u * wide * 9 + Math.sin(u * 5 + v)));
  }
  cloth.computeVertexNormals();
  add(hung, cloth, mats.hanging, 0, -long / 2 - 0.026, 0);
  // (a lead bar in its hem, or it curls)
  pole(hung, new Vec3(-wide / 2 + 0.02, -long - 0.02, 0), new Vec3(wide / 2 - 0.02, -long - 0.02, 0), 0.011, mats.timber, 6).castShadow = false;
}
