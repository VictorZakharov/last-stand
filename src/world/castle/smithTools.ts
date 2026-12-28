// What Maud works with at the anvil: her tongs, and the shoe held in them, which lies flat on the anvil's face while she
// strikes it and goes with the tongs to the fire and the trough.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fine } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** the tongs from her fist: where their rivet is and where their jaws close (m) */
const TONGS = { rivet: 0.3, jaws: 0.43 };
/** Bearing in the smith's frame, on the anvil and in the fork on the block. */
export const tongBearing = V(-0.45, -0.67, 0.59).normalize();
/** the shoe's own size: its iron's middle line and how thick it is (m) */
const SHOE = { r: 0.062, thick: 0.013 };

/** The shoe, hottest at its toe and gone dark at its heels, one heel at its root and its middle on along +z. */
function shoe(mats: CastleMats): Node {
  const node = new Node();
  node.name = 'hot shoe';
  const heats = [mats.iron, mats.ember, mats.glowing, mats.glowing, mats.glowing, mats.ember, mats.iron];
  const arc = (Math.PI * 1.5) / heats.length;
  heats.forEach((heat, k) => {
    const part = fine(add(node, shapes.torus(SHOE.r, k % 6 ? SHOE.thick : SHOE.thick * 0.88, 6, 5, arc + 0.03).rotateX(Math.PI / 2), heat, -0.05, 0, SHOE.r - 0.022));
    // (one heel in the jaws, its iron running on from them, its gap to her other side)
    part.rotation.y = -k * arc + Math.PI * 0.2;
    part.scale.y = 0.66;
  });
  return node;
}

/** Each rein continues through the rivet to the iron. Return the bearing that
 * keeps the shoe level. The whole assembly travels with the left hand. */
export function tongsOf(grip: Node, mats: CastleMats): Vec3 {
  const up = V(0, 1, 0), shaft = tongBearing;
  const held = shoe(mats);
  held.position.y = TONGS.jaws;
  held.quaternion.setFromUnitVectors(up, shaft).invert()
    .multiply(new Quat().setFromAxisAngle(up, Math.atan2(shaft.x, shaft.z)));
  const heel = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(held.quaternion).add(held.position);
  for (const side of [-1, 1]) {
    const bite = -side * (SHOE.thick * 0.66 + 0.004);
    // Curve the lower jaw round the end of the shoe before closing on its underside.
    const back = side < 0 ? heel(0.011, 0.035, -0.019) : heel(-0.009, 0.003, -0.024);
    bent(grip, [
      V(side * 0.016, -0.085, 0), V(side * 0.0115, 0.04, 0), V(side * 0.013, 0.16, 0),
      V(side * 0.004, TONGS.rivet, side * 0.004), V(-side * 0.021, TONGS.rivet + 0.05, 0),
      back, heel(0, bite, -0.006), heel(0.008, bite, 0.017),
    ], 0.0062, mats.iron, 36, 6).name = 'smith jaw';
  }
  fine(add(grip, shapes.cylinder(0.011, 0.011, 0.02, 8).rotateX(Math.PI / 2), mats.steel, 0, TONGS.rivet, 0));
  grip.add(held);
  return shaft;
}
