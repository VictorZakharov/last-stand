// Odo and Bertram share the approach to their boards. Hollis takes his
// own route from the library desk with the rest of his reading routine.
import { STEER, TURN_ON_SPOT, WALK } from '../data/tavern.ts';
import { CHESS_WALK_PACE } from './villagers.ts';

export class VisitorWalk {
  heading: number;
  private pace = 0;

  constructor(yaw: number) {
    this.heading = yaw;
  }

  turn(to: number, dt: number) {
    const by = to - this.heading;
    const angle = Math.atan2(Math.sin(by), Math.cos(by));
    const limit = (this.pace > 0.1 ? WALK.turn : TURN_ON_SPOT) * dt;
    this.heading += Math.max(-limit, Math.min(limit, angle));
    return Math.abs(angle);
  }

  step(at: { x: number; z: number }, route: [number, number][], dt: number, returning: boolean) {
    if (dt <= 0) return this.pace;
    while (route.length && Math.hypot(route[0][0] - at.x, route[0][1] - at.z) < 1e-6) route.shift();
    if (!route.length) return this.pace = 0;
    const [x, z] = route[0], dx = x - at.x, dz = z - at.z;
    const dist = Math.hypot(dx, dz), heading = Math.atan2(dx, dz);
    // Look into the bend over the last stride. Only the heading cuts the
    // corner. The feet still follow both clear segments round the furniture.
    let aim = heading;
    if (route.length > 1 && dist < STEER.look * 2) {
      const [u, v] = route[1];
      const by = Math.atan2(u - x, v - z) - heading;
      const lead = Math.atan2(Math.sin(by), Math.cos(by)) * 0.5;
      aim += Math.max(-0.85, Math.min(0.85, lead)) * (1 - dist / (STEER.look * 2));
    }
    this.turn(aim, dt);
    const forward = Math.cos(heading - this.heading);
    // Cancelling a visit replaces the whole route. Never carry the
    // outgoing stride backwards while turning to face the bar or counter.
    if (forward < Math.cos(STEER.turnFirst)) return this.pace = 0;
    const limit = WALK.speed * (returning ? 1 : CHESS_WALK_PACE);
    const target = Math.min(limit, route.length > 1 ? Infinity : Math.sqrt(2 * WALK.accel * dist)) * forward;
    this.pace = Math.min(limit, this.pace + Math.max(-1.5 * WALK.accel * dt, Math.min(WALK.accel * dt, target - this.pace)));
    let left = this.pace * dt;
    while (route.length && left > 0) {
      const [u, v] = route[0];
      const gap = Math.hypot(u - at.x, v - at.z);
      if (gap && Math.cos(Math.atan2(u - at.x, v - at.z) - this.heading) < 0) break;
      if (gap > left) {
        at.x += (u - at.x) * left / gap;
        at.z += (v - at.z) * left / gap;
        return this.pace;
      }
      at.x = u;
      at.z = v;
      left -= gap;
      route.shift();
    }
    const speed = this.pace - left / dt;
    if (!route.length) this.pace = 0;
    return speed;
  }
}
