import { type Node, Vec3 } from '../engine/api/index.ts';
import type { Blade } from '../types';
import { SwordMomentum } from './swordMomentum';

/** One windup, one hand. Require displacement of the striking part
 *  AND rotation about the grip on the way into contact. Back-and-forth
 *  jitter can't accumulate distance. An early flourish followed by a
 *  stationary touch fails the shorter window. Times are cast seconds. */
export class SwingPath {
  momentum?: SwordMomentum;
  private points: { t: number; head: Vec3; arm: Vec3 }[] = [];

  track(root: Node, blade: Blade | undefined, t: number, reach: number, gameTime?: number): boolean {
    if (!blade?.to.parent) return false;
    // A rigid weapon contributes zero even on a running half turn.
    blade.to.updateWorldMatrix(true, false);
    blade.from.updateWorldMatrix(false, false);
    const local = (node: Node) => root.worldToLocal(node.getWorldPosition(new Vec3()));
    const head = local(blade.from).lerp(local(blade.to), 0.7);
    if (gameTime !== undefined) (this.momentum ??= new SwordMomentum()).sample(gameTime, head);
    return this.sample(t, head, head.clone().sub(local(blade.to.parent)), reach);
  }

  sample(t: number, head: Vec3, arm: Vec3, reach: number): boolean {
    while (this.points.length && t - this.points[0].t > 0.175) this.points.shift();
    let swept = false, moving = false;
    for (const p of this.points) {
      const distance = p.head.distanceTo(head);
      if (distance >= reach && p.arm.distanceTo(arm) >= 0.23) swept = true;
      if (t - p.t <= 0.065 && distance >= 0.18) moving = true;
    }
    const last = this.points.at(-1);
    if (!last || t - last.t >= 0.008) this.points.push({ t, head, arm });
    return swept && moving;
  }
}
