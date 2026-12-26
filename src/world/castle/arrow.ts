import { type Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { fine, framed, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** An arrow from its point to its nock, three feathers to it. */
export function arrow(node: Node, mats: CastleMats, point: Vec3, nock: Vec3, feather: Paint): void {
  const along = nock.clone().sub(point);
  const long = along.length();
  const one = framed(node, point.x, point.y, point.z);
  one.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), along.normalize());
  fine(add(one, shapes.cylinder(0.0055, 0.0055, long, 5), mats.planks, 0, long / 2, 0));
  for (let k = 0; k < 3; k++) {
    fine(add(framed(one, 0, long - 0.135, 0, (TAU * k) / 3), shapes.plane(0.026, 0.115).translate(0.017, 0.058, 0), feather));
  }
}
