// The Last Wagon. The quest assigns targets, and the brigand's own clock decides when a blow lands.
import type { Enemy } from '../enemy';

type Approach = (e: Enemy, dx: number, dz: number, dist: number, speed: number, reach: number) => void;
type Aim = (e: Enemy) => { x: number; z: number } | null;
let order: { aim: Aim; hit?: (e: Enemy) => void } | null = null;
const chops = new WeakMap<Enemy, Enemy['action']>();

/** A point on the near face of the load, or null for brigands fighting the escort. Clear on leaving the road. */
export function setRaidTarget(aim: Aim | null, hit?: (e: Enemy) => void): void {
  order = aim && { aim, hit };
}

export function raidCargo(e: Enemy, seek: Approach, splinters?: (x: number, z: number) => void): boolean {
  const job = order;
  // Finish the swing we started. A defender drawing his attention can spoil a chop, never redirect its damage.
  if (e.action && e.action === chops.get(e)) return true;
  if (e.action || !job) return false;
  const p = job.aim(e);
  if (!p) return false;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, dist = Math.hypot(dx, dz);
  e.faceTo(p.x, p.z);
  const d = e.def;
  if (dist > 1.18) {
    // In the last step close straight on the side board. Steering round this obstacle would miss the wagon.
    if (dist > 2.1) seek(e, dx, dz, dist, 1, Math.min(e.speed, dist - 0.65));
    else e.desired.set(dx, 0, dz).multiplyScalar(Math.min(e.speed, 6 * (dist - 1.04)) / dist);
    return true;
  }
  if (e.cd > 0 || !e.inFront(p.x, p.z, 0.45)) return true;
  const dur = d.windup + d.recover;
  e.cd = d.cooldown;
  e.startAction('attack', dur, [[d.windup / dur, () => {
    const now = job === order && job.aim(e);
    if (now && e.alive && Math.hypot(now.x - e.pos.x, now.z - e.pos.z) <= d.range && e.inFront(now.x, now.z, 0.65)) {
      job.hit?.(e);
      splinters?.(now.x, now.z);
    }
  }]]);
  chops.set(e, e.action);
  return true;
}
