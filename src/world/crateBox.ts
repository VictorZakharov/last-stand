// A crate of swords as it goes about (world/swordPickup.ts): where it is and what it stands on, a place on it, what lies
// in it. There are two, turn about: one goes off to Odo's shop full as the other waits empty on the forge's stack.
import { Quat, Vec3 } from '../engine/api/index.ts';
import { CART, CRATE, type Crate } from './donkeyCart';
import type { DonkeyTeam } from './donkeyTeam';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0);
/** how high it stands on the cart's floor and on its dropped tailboard, how far behind the tail its middle is set down
 *  there, and its middle in the bed (the cart's frame) */
export const ON = { bed: CART.floor + 0.003, board: CART.floor + 0.019, back: 0.4, z: (CART.front + CART.tail) / 2 };

export class CrateBox {
  /** its foot's middle (the village's frame; the cart's bed's while it's on it), its turn, and how its far end is tipped up (rad) */
  readonly at = V();
  yaw = 0;
  tip = 0;
  /** what it's on: `away`, it's nowhere */
  on: 'trestles' | 'hands' | 'cart' | 'floor' | 'stack' | 'away' = 'stack';
  /** how many swords lie in it */
  full = 0;
  private readonly turn = new Quat();
  private readonly q = new Quat();

  constructor(readonly crate: Crate, private readonly team: DonkeyTeam) {}

  put(on: CrateBox['on'], x: number, y: number, z: number, yaw: number): void {
    this.on = on;
    this.at.set(x, y, z);
    this.yaw = yaw;
    this.tip = 0;
  }

  /** `count` swords lying in it. */
  fill(count: number): void {
    this.full = count;
    this.crate.swords.forEach((sword, k) => {
      sword.visible = k < count;
      this.crate.lie(k, sword.position, sword.quaternion);
    });
  }

  private turned(): Quat {
    const yaw = this.on === 'cart' ? this.team.yaw : this.yaw;
    return this.turn.setFromAxisAngle(UP, yaw).multiply(this.q.setFromAxisAngle(X, -this.tip));
  }
  /** A point of its own frame (x to its left, y up, z along it) in the village's. */
  point(x: number, y: number, z: number, out = V()): Vec3 {
    if (this.on === 'cart') return this.team.onCart(out.set(x, this.at.y + y, this.at.z + z));
    return out.set(x, y, z).applyQuaternion(this.turned()).add(this.at);
  }
  /** and a way of its */
  way(x: number, y: number, z: number, out = V()): Vec3 { return out.set(x, y, z).applyQuaternion(this.turned()); }

  /** Its node stood where it is, or out of sight. */
  lay(seen: (x: number, z: number) => boolean): void {
    const { node } = this.crate;
    this.point(0, 0, 0, node.position);
    if (this.on === 'cart') this.team.cart.body.getWorldQuaternion(node.quaternion); else node.quaternion.copy(this.turned());
    node.visible = this.on !== 'away' && seen(node.position.x, node.position.z);
    node.updateMatrixWorld(true);
  }

  /** Where a man stands by its side (`side` 1 its left), `ahead` of its middle, facing along it, or back down it. */
  beside(side: 1 | -1, ahead: number, back = false): { x: number; z: number; yaw: number } {
    const p = this.point(side * BESIDE, 0, back ? ahead : -ahead), yaw = this.on === 'cart' ? this.team.yaw : this.yaw;
    return { x: p.x, z: p.z, yaw: yaw + (back ? Math.PI : 0) };
  }
  /** Where he stands at its end (`end` 1 its far one), `gap` off it, facing it. */
  byEnd(end: 1 | -1, gap: number): { x: number; z: number; yaw: number } {
    const p = this.point(0, 0, end * (CRATE.long / 2 + gap)), yaw = this.on === 'cart' ? this.team.yaw : this.yaw;
    return { x: p.x, z: p.z, yaw: yaw + (end > 0 ? Math.PI : 0) };
  }
}
/** how far either side of its middle the men who carry it by its ropes walk (m) */
const BESIDE = 0.52;
