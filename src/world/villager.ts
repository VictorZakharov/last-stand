// A man of the village at an errand that may take him over its ground and in at Odo's shop door (shopWay.ts): his feet on
// the ground there, up its steps and on the shop's floor, his head ducked under the door's. The smith and Odo are two.
import { type Node, Vec3 } from '../engine/api/index.ts';
import type { Place } from '../data/swordPickup';
import { damp } from '../util';
import { type Doer, Errands, type Mark } from './errands';
import { DUCK, ducksAt, groundThere } from './shopWay';

export class Villager extends Errands {
  private high = 0;

  /** `lies`: where his ground lies in the village. */
  constructor(doer: Doer, ground: Node, at: Mark, readonly lies: Place) { super(doer, ground, at); }

  /** where he is in the village */
  get stands(): { x: number; z: number } {
    const { lies, at } = this, c = Math.cos(lies.yaw), s = Math.sin(lies.yaw);
    return { x: lies.x + at.x * c + at.z * s, z: lies.z - at.x * s + at.z * c };
  }

  /** First occupied step ahead, expressed in the same village frame as the party. */
  inWay<T extends { x: number; z: number }>(heroes: readonly T[]): T | null {
    const { intent, lies } = this;
    if (!heroes.length || (!intent.x && !intent.z)) return null;
    const at = this.stands, c = Math.cos(lies.yaw), s = Math.sin(lies.yaw);
    const dx = intent.x * c + intent.z * s, dz = intent.z * c - intent.x * s;
    let first: T | null = null, gap = 0.55;
    for (const hero of heroes) {
      const x = hero.x - at.x, z = hero.z - at.z;
      if (x * x + z * z > 2.25) continue;
      const room = this.room(dx, dz, x, z);
      if (room < gap) { first = hero; gap = room; }
    }
    return first;
  }

  /** The ground under him followed; at once, where he's put there. */
  protected feels(dt: number, atOnce = false): void {
    const { x, z } = this.stands, to = groundThere(x, z);
    this.high = atOnce ? to : damp(this.high, to, 11, dt);
  }
  override floor(): number { return this.high; }
  /** (how high's told over the ground under him: a shop's floor's a step up) */
  override mine(x: number, y: number, z: number, out = new Vec3()): Vec3 { super.mine(x, y, z, out); out.y += this.high; return out; }

  /** what goes by his fists once they're where they are: a lead he has hold of */
  after: (() => void) | null = null;
  override follow(dt: number): void { super.follow(dt); this.after?.(); }
  /** where his fists are (the world) */
  held(out: [Vec3, Vec3]): void { this.doer.fists(out); }

  override settle(lean: number, twist = 0, sink = 0.02, tip = 0): void {
    const { x, z } = this.stands, ducks = ducksAt(x, z);
    super.settle(lean + DUCK.lean * ducks, twist, sink + DUCK.sink * ducks, tip);
  }
}
