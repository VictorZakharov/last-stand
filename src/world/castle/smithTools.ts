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
/** the shoe's own size: its iron's middle line, and how thick it is (m); the anvil's face under it */
const SHOE = { r: 0.062, thick: 0.013, face: 0.842 };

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

/** The tongs built along `grip`'s +y with the shoe in their jaws. `settle` lays the shoe level, on the anvil's face if
 *  she's `striking` it, once the tongs are where they go. */
export function tongsOf(grip: Node, mats: CastleMats): { settle(root: Node, striking: boolean): void } {
  for (const side of [-1, 1]) {
    fine(bent(grip, [V(side * 0.016, -0.085, 0), V(side * 0.0115, 0.04, 0), V(side * 0.013, 0.16, 0), V(side * 0.004, TONGS.rivet, side * 0.004),
      V(-side * 0.021, TONGS.rivet + 0.05, 0), V(-side * 0.01, TONGS.jaws - 0.03, 0)], 0.0062, mats.iron, 18, 6));
  }
  fine(add(grip, shapes.cylinder(0.011, 0.011, 0.02, 8).rotateX(Math.PI / 2), mats.steel, 0, TONGS.rivet, 0));
  const held = shoe(mats);
  held.position.y = TONGS.jaws;
  // (the bits, one over the shoe's iron and one under it, whichever way her wrist has rolled the reins)
  for (const side of [-1, 1]) {
    const bite = side * (SHOE.thick * 0.66 + 0.004);
    // (from where the reins end, steep over it, down flat along the iron)
    const back = side > 0 ? [V(-0.009, 0.032, -0.012), V(-0.004, 0.019, -0.006)] : [V(0.009, 0.024, -0.022), V(0.004, 0.002, -0.019)];
    fine(bent(held, [...back, V(0, bite, side > 0 ? 0.003 : -0.002), V(0.0095, bite, 0.017)], 0.0068, mats.iron, 12, 6));
  }
  grip.add(held);
  const tip = new Vec3(), back = new Vec3(), level = new Quat(), about = new Quat(), up = V(0, 1, 0);
  return {
    settle(root, striking) {
      grip.updateWorldMatrix(true, false);
      grip.localToWorld(tip.set(0, TONGS.jaws, 0));
      grip.localToWorld(back.set(0, 0, 0));
      // (level, its middle on from the jaws the way the tongs point)
      level.setFromAxisAngle(up, Math.atan2(tip.x - back.x, tip.z - back.z));
      held.quaternion.copy(grip.getWorldQuaternion(about).invert().multiply(level));
      if (striking) tip.y = root.position.y + SHOE.face + SHOE.thick * 0.66;
      held.position.copy(grip.worldToLocal(tip));
    },
  };
}
