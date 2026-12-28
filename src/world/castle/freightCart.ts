// The shafts and axle of the smith's donkey cart (#1706), with Highwarden's
// iron-shod spoked wheels and an open bed for the two-man chest.
import { Node, Vec3, type SkinnedMesh } from '../../engine/api/index.ts';
import type { Donkey } from '../../entities/models/donkey';
import { mergeRoom } from '../rooms';
import { board, framed, stud } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { bent } from './wares';
import { cartWheel } from './wheel';
import { rollerWays } from './freightRollers';
import { DELIVERY, wheelTravel } from './freightRoute';
import { CART_TUGS as TUGS, saddlePoint } from './freightStrap';

/** Axle, bed and draft in the animal's frame, +z forward, in metres. */
export const CART = {
  floor: 0.655, front: -0.96, tail: -2.2, half: 0.44, axle: -1.6, wheel: 0.5, track: DELIVERY.track,
  hinge: 0.405, // Leave the outside hip room to swing as the shafts pivot.
};
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

function deck(bed: Node, m: CastleMats): void {
  const { floor, front, tail, half, axle, wheel, track } = CART;
  const long = front - tail, mid = (front + tail) / 2;
  // Recess the roller banks between fixed ledges. The chest's two skids
  // rest on the last rollers while their follower frame is down.
  for (const side of [-1, 1]) {
    board(bed, 0.059, 0.035, long, side * 0.41, floor - 0.035, mid, m.planks);
    board(bed, 0.36, 0.008, long, side * 0.196, floor - 0.035, mid, m.timber, { ease: 0.002 });
  }
  board(bed, 0.03, 0.035, long, 0, floor - 0.035, mid, m.iron);
  for (const z of [front - 0.03, axle + 0.3, axle - 0.3, tail + 0.03]) {
    board(bed, half * 2 + 0.06, 0.05, 0.06, 0, floor - 0.085, z, m.timber);
  }
  board(bed, half * 2 + 0.05, 0.112, 0.12, 0, wheel - 0.042, axle, m.timber);
  pole(bed, V(-track, wheel, axle), V(track, wheel, axle), 0.024, m.iron);
  // The cargo clears the low strips on three sides. A higher headboard keeps
  // loose parcels off the shafts when braking on the ramp.
  board(bed, 0.92, 0.015, 0.024, 0, floor, tail - 0.012, m.iron);
  for (const y of [0, 0.13]) board(bed, 0.94, 0.127, 0.032, 0, floor + y, front + 0.016, m.planks);
  for (const s of [-1, 1]) {
    board(bed, 0.026, 0.05, long, s * (half + 0.013), floor - 0.035, mid, m.timber);
    board(bed, 0.065, 0.067, long + 0.05, s * 0.374, floor - 0.15, mid, m.timber);
    board(bed, 0.045, 0.36, 0.044, s * 0.387, floor - 0.1, front + 0.054, m.timber);
    board(bed, 0.078, 0.09, 0.019, s * 0.375, floor - 0.075, tail - 0.033, m.iron);
    for (const y of [0.052, 0.172]) stud(bed, s * 0.387, floor + y, front + 0.076, 0.012, m.iron);
    for (const y of [-0.055, -0.004]) stud(bed, s * 0.375, floor + y, tail - 0.043, 0.009, m.gold).rotation.y = Math.PI;
    bent(bed, [V(s * 0.398, 0.533, front - 0.4), V(s * 0.43, 0.553, front),
      V(s * 0.408, 0.606, -0.68), V(s * CART.hinge, 0.655, -0.36)], 0.025, m.planks, 14, 9);
    for (const z of [front - 0.08, front - 0.34]) {
      board(bed, 0.09, 0.09, 0.03, s * 0.394, floor - 0.163, z, m.iron);
    }
  }
  mergeRoom(bed);
}

/** The curved butt carries a single rigid timber and its ironwork. As the
 * shoulders rock or the donkey turns, the tug slides along that timber. */
function shaft(bed: Node, donkey: Donkey, m: CastleMats, side: number) {
  const bearing = framed(bed, side * CART.hinge, 0.655, -0.36);
  const eye = V(side * TUGS.x, TUGS.y, TUGS.z);
  // Leave room for the tug to slide forward in reverse. Splay the iron
  // outward after the last 3 cm so his foreleg can swing past on a turn.
  const heel = V(0, 0, 0.608), tip = V(side * 0.06, 0, 0.694);
  const name = side > 0 ? 'near shaft' : 'off shaft';
  pole(bearing, V(0, 0, 0), heel, 0.02, m.planks, 10).name = name;
  stud(bearing, 0, 0, heel.z, 0.022, m.iron);
  pole(bearing, heel, tip, 0.022, m.iron, 10).name = name + ' ferrule';
  const cap = stud(bearing, tip.x, 0, tip.z, 0.022, m.iron);
  cap.name = name + ' cap';
  cap.rotation.y = Math.atan2(tip.x, tip.z - heel.z);
  // The loop is skinned with the shoulder as well as the trunk. Its points
  // all have the weights at its hanger (donkeyTack). Follow those weights
  // at the centre of the eye, including when it backs round a corner.
  const leather = donkey.root.getObjectByName('donkey leather') as SkinnedMesh;
  const centre = saddlePoint(leather, eye, eye.clone().add(V(0, 0.027, 0.021)));
  const axis = V(0, 0, 1), through = new Vec3();
  return () => {
    bed.worldToLocal(centre(through)).sub(bearing.position).normalize();
    bearing.quaternion.setFromUnitVectors(axis, through);
  };
}

/** Each wheel rolls by its own distance. The bed tips about their axle. */
export function freightCart(parent: Node, m: CastleMats, donkey: Donkey) {
  const { track, wheel, axle } = CART;
  const cart = framed(parent, 0, 0, 0);
  cart.name = 'provisions cart';
  const bed = framed(cart, 0, 0, 0);
  bed.name = 'provisions bed';
  deck(bed, m);
  const roll = rollerWays(bed, m, CART.floor);
  const sides = [-1, 1].map((side) => {
    const spin = framed(cart, side * track, wheel, axle);
    spin.name = side > 0 ? 'near wheel' : 'off wheel';
    const frame = framed(spin, 0, 0, 0, side * Math.PI / 2);
    frame.scale.z = 0.88;
    cartWheel(frame, m, wheel);
    mergeRoom(spin);
    return { spin, side, flex: shaft(bed, donkey, m, side) };
  });
  return {
    bed,
    draw(height: number, distance: number, yaw: number, lift: number, bank: number, time: number) {
      roll(time);
      cart.position.copy(donkey.root.position).setY(height);
      cart.rotation.set(0, yaw, bank);
      const pitch = -Math.atan2(lift, TUGS.z - axle);
      const c = Math.cos(pitch), s = Math.sin(pitch);
      bed.rotation.x = pitch;
      bed.position.set(0, wheel - (wheel * c - axle * s), axle - (wheel * s + axle * c));
      for (const { spin, side, flex } of sides) {
        const rise = height + side * track * Math.tan(bank);
        spin.rotation.x = wheelTravel(distance, yaw, side, rise, time) / wheel;
        flex();
      }
    },
  };
}
