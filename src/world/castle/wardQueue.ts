// The keep staff, patrol and receiving crew share one straight line on
// the front steps. Order the approaches before the turn onto that line.
import { FRONT, FRONT_FOOT } from '../../data/castlePlan.ts';

interface Walker { x: number; z: number }
export const FOOT_Z = FRONT_FOOT + 0.86;
const toFoot = (p: Walker) => Math.hypot(p.x, p.z - FOOT_Z);
const along = (p: Walker, approaching: boolean) => approaching ? toFoot(p) : p.z - FOOT_Z;

export class WardQueue {
  private readonly climbing = new Map<Walker, boolean>();
  private readonly descending = new Set<Walker>();

  get busy() { return !!(this.climbing.size || this.descending.size); }

  /** A worker stopped by a visitor just outside the door must clear
   * the landing before the next one can come through. */
  get freeToLeave() {
    if (this.climbing.size) return false;
    for (const p of this.descending) if (p.z < FRONT.edge + 0.1) return false;
    return true;
  }

  has(who: Walker) {
    return this.climbing.has(who) || this.descending.has(who);
  }

  clear(who: Walker) {
    this.climbing.delete(who);
    this.descending.delete(who);
  }

  descend(who: Walker) {
    this.descending.add(who);
  }

  /** Reserve one stride, including the frame about to move. The caller
   * stops immediately, with both soles on the stones until released. */
  wait(who: Walker, approach: boolean, changing: boolean, dt: number) {
    const gap = 0.91 + dt;
    if (this.descending.has(who)) {
      for (const p of this.descending) {
        if (p === who) break;
        if (p.z - who.z < gap) return true;
      }
      return false;
    }
    const d = along(who, approach);
    if (d > 7 && !this.climbing.has(who)) {
      // Extend the line only for someone close behind its tail. Walkers
      // on the far side of the flight need no reservation this far out.
      let joining = false;
      for (const p of this.climbing.keys()) {
        if (Math.hypot(p.x - who.x, p.z - who.z) < gap) { joining = true; break; }
      }
      if (!joining) return false;
    }
    this.climbing.set(who, approach);
    if ((changing || this.descending.size) && d < 1.32 + dt) return true;
    // Those already climbing go first. On the paving, prefer the nearest
    // to the foot, breaking a tie in arrival order. Leave extra room as
    // the leader rounds the corner and passes the trailing shoulder.
    let earlier = true;
    for (const [p, coming] of this.climbing) {
      if (p === who) { earlier = false; continue; }
      const ahead = d - along(p, coming);
      if (ahead < 0 || (!earlier && ahead === 0)) continue;
      if (ahead < gap || Math.hypot(p.x - who.x, p.z - who.z) < gap) return true;
    }
    return false;
  }
}
