import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { fine, framed, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** A log from `from` to `to`, its bark on (or peeled, `skin`) and both its ends sawn. */
export function log(node: Node, mats: CastleMats, from: Vec3, to: Vec3, r: number, skin: Paint = mats.bark): void {
  const along = to.clone().sub(from);
  const long = along.length();
  const one = framed(node, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  one.quaternion.setFromUnitVectors(new Vec3(0, 0, 1), along.normalize());
  add(one, shapes.cylinder(r * 0.94, r, long, 9, 1, true).rotateX(Math.PI / 2), skin);
  for (const end of [-1, 1]) {
    const face = fine(add(one, shapes.circle(r, 9), mats.planks, 0, 0, (end * long) / 2));
    if (end < 0) face.rotation.y = Math.PI;
  }
}

/** The coals heaped in a bowl, `r` across its middle at y: alight in the midst, grey at its rim. */
export function bowlOfCoals(node: Node, mats: CastleMats, r: number, y: number, seed: number): void {
  const rng = mulberry(seed);
  fine(add(node, shapes.sphere(1, 16, 5, 0, TAU, 0, Math.PI / 2).scale(r, r * 0.3, r), mats.char, 0, y - 0.01, 0));
  for (let k = 0; k < 34; k++) {
    const [angle, out] = [k * 2.4, Math.sqrt((k + 0.5) / 34)];
    const size = r * (0.13 + rng() * 0.1);
    const coal = add(node, shapes.dodecahedron(size), rng() > out * 1.1 - 0.15 ? mats.ember : rng() > 0.5 ? mats.ash : mats.char,
      Math.cos(angle) * out * r * 0.76, y + r * (0.08 + 0.3 * Math.sqrt(1 - out * out * 0.92)), Math.sin(angle) * out * r * 0.76);
    fine(coal).rotation.set(rng() * TAU, rng() * TAU, 0);
  }
}
