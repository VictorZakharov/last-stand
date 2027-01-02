import { clamp, smooth } from '../../util.ts';

/** The feet follow the team. Glance back over the same shoulder while the
 * escort crosses the road behind him, even if the axle is on a bend. */
export function roadGaze() {
  let weight = 0, angle = 0, shoulder = 0, target = 0;
  return (elapsed: number, dt: number, fresh: boolean, x: number, z: number, yaw: number,
    waitFor?: { x: number; z: number } | null) => {
    if (fresh) weight = angle = shoulder = target = 0;
    if (waitFor) {
      const dx = waitFor.x - x, dz = waitFor.z - z;
      const relative = Math.atan2(dx, dz) - yaw;
      const bearing = Math.atan2(Math.sin(relative), Math.cos(relative));
      const back = Math.abs(bearing) > 2.55;
      if (!shoulder || !back) shoulder = Math.abs(bearing) > 2.98 ? 1 : Math.sign(bearing) || 1;
      target = back ? shoulder * 1.9 : clamp(bearing, -1.9, 1.9);
    } else if (!weight) shoulder = 0;
    weight = clamp(weight + (waitFor ? dt / 0.85 : -dt / 0.66), 0, 1);
    const hold = smooth(weight);
    // The road borrows the first 40 seconds of the yard's walk. Check the
    // line and scan the verge on independent beats across those boundaries.
    const down = Math.max(0, Math.cos(0.4 * elapsed + 0.58 * Math.sin(0.17 * elapsed))) ** 9;
    const side = Math.max(0, Math.sin(0.28 * elapsed + 0.64 * Math.sin(0.12 * elapsed))) ** 10;
    const idle = 0.055 * Math.sin(elapsed * 0.7) - 0.66 * down + 0.45 * side;
    const desired = idle * (1 - hold) + hold * target;
    angle += clamp(desired - angle, -2.65 * dt, 2.65 * dt);
    const turn = angle * 0.37;
    const glance = angle - turn - clamp(angle - turn, -1.05, 1.05);
    const nod = (0.15 * down - 0.05 * side) * (1 - hold);
    return { angle, turn, glance, nod, hold };
  };
}
