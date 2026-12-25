// The way through Odo's shop door, for the men who carry his swords in (odoErrand.ts, smithTrip.ts). All they do is told
// in the village's frame, in at the door and on behind the front of his cottage, where his shop's room would lie
// (`inShop`): seen from the village they're gone once they're in; seen by a hero in the shop, the same men and the same
// crate are drawn in its room as it stands (`ShopStage`), so there's never two of either.
import { Mat4, Node, Quat, Vec3 } from '../engine/api/index.ts';
import { HOUSES } from '../data/houses';
import type { Place } from '../data/swordPickup';
import { COTTAGES } from '../data/village';
import { clamp, smooth } from '../util';
import { groundHeight } from './ground';
import { COTTAGE } from './villagePlan';

/** his shop, and a place before it in its own frame (x across, z out from its door's face) */
export const SHOP = COTTAGES[3];
const FACE = (COTTAGE.d / 2) * SHOP.size;
export function byShop(x: number, z: number, yaw = 0): Place {
  const c = Math.cos(SHOP.facing), s = Math.sin(SHOP.facing);
  return { x: SHOP.x + x * c + (z + FACE) * s, z: SHOP.z - x * s + (z + FACE) * c, yaw: SHOP.facing + yaw };
}
/** a place of the village's in that frame */
export function fromShop(x: number, z: number): { x: number; out: number } {
  const c = Math.cos(SHOP.facing), s = Math.sin(SHOP.facing), dx = x - SHOP.x, dz = z - SHOP.z;
  return { x: dx * c - dz * s, out: dx * s + dz * c - FACE };
}

/** his door: its sill's height, its upper step's, how wide its leaf is, how far it opens (rad), and where on it a hand
 *  goes (m) */
export const DOOR = { sill: 0.594, step: 0.446, wide: 0.92, opens: 1.45, hand: 1.02 };
/** a man's duck under its low head: from how far in to how far out it's whole, how far before and after it he bends to
 *  it (m), how far he bends (rad), and sinks at the knees (m) */
const DUCKS = { from: -0.55, to: 0.12, eases: 0.55, lean: 0.62, sink: 0.13 };

/** how far the room's front wall's inner face is in from the cottage's front (m) */
const WALL = 0.3;
const [, HZ] = HOUSES.merchant.half;
/** a place in the shop's own room (its frame: x across, z to its door) as the village has it */
export const inShop = (x: number, z: number, yaw = 0): Place => byShop(x, z - HZ - WALL, yaw);

/** how far out of the door's face (x, z) of the village is (m), or null beside it */
export function outOfDoor(x: number, z: number): number | null {
  const at = fromShop(x, z);
  return at.out < -0.4 || Math.abs(at.x) < 1 ? at.out : null;
}
/** the ground under a man there: the shop's floor within, on out over its upper step */
export function groundThere(x: number, z: number): number {
  const out = outOfDoor(x, z);
  return out !== null && out < 0.33 ? DOOR.step : groundHeight(x, z);
}
/** how far he's ducked there (0 to 1) */
export function ducksAt(x: number, z: number): number {
  const out = outOfDoor(x, z) ?? 9, past = Math.max(DUCKS.from - out, out - DUCKS.to, 0);
  return smooth(clamp(1 - past / DUCKS.eases, 0, 1));
}
export const DUCK = { lean: DUCKS.lean, sink: DUCKS.sink };

/** past this far in (m, out of the door's face) nobody in the village sees him; and in the shop, he's come through its
 *  door once he's this far in */
const GONE = -0.95, COME = -0.12;

/** Where the men and the crate are drawn: in the village, or while a hero's in the shop, in its room. */
export class ShopStage {
  /** what they're drawn under: the village's frame, wherever it lies */
  readonly node = new Node();
  /** the shop's room while a hero's in it, or null: they're drawn in the village */
  room: Node | null = null;

  constructor(private readonly village: Node) {
    this.node.name = 'swords and men';
    this.node.userData.noMerge = true;
    village.add(this.node);
  }

  /** Taken into `room`, or back out to the village (null). */
  show(room: Node | null): void {
    if (room === this.room) return;
    this.room = room;
    const { node } = this;
    if (room) {
      // (the village's frame laid so that its shop's inside falls on the room)
      const o = inShop(0, 0);
      const m = new Mat4().compose(new Vec3(o.x, DOOR.step, o.z), new Quat().setFromAxisAngle(UP, SHOP.facing), new Vec3(1, 1, 1)).invert();
      m.decompose(node.position, node.quaternion, node.scale);
      room.add(node);
    } else {
      node.position.set(0, 0, 0);
      node.quaternion.identity();
      this.village.add(node);
    }
    node.updateMatrixWorld(true);
  }

  /** Whether what stands at (x, z) of the village is seen where the hero is. */
  sees(x: number, z: number): boolean {
    const { x: across, out } = fromShop(x, z), within = out < (this.room ? COME : GONE) && Math.abs(across) < 5;
    return this.room ? within : !within;
  }
}

const UP = new Vec3(0, 1, 0);
