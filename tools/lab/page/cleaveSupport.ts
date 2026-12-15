interface Point { x: number; y: number; z: number }

/** Root-relative positions of the hips and shoulders (right first), plus support in world space. */
export interface DriveSample {
  hips: Point;
  shoulders: Point[];
  yaw: number;
  planted: boolean[];
}

// Look back through the last 133 ms. Require a continuous
// foothold, a belt turn in the attacking direction by one tick before
// contact, and follow-through from the shoulder. On the low pass it
// rises out of the crouch while looking over the shoulder.
export function driveOf(path: DriveSample[], side: number, factor: number, low: boolean) {
  if (path.length <= factor) throw new Error('Cleave contact before the windup');
  const end = path[path.length - 1], leading = path[path.length - 1 - factor];
  const arm = side > 0 ? 0 : 1;
  const held = [0, 0];
  let support = 0, turn = 0, travel = 0, transfer = 0;
  for (const p of path.slice(0, -factor)) {
    for (let i = 0; i < 2; i++) {
      held[i] = p.planted[i] ? held[i] + 1 : 0;
      support = Math.max(support, held[i]);
    }
    const a = leading.hips, b = p.hips;
    transfer = Math.max(transfer, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
    const angle = (leading.yaw - p.yaw) * side;
    turn = Math.max(turn, Math.atan2(Math.sin(angle), Math.cos(angle)));
    const axis = low ? 'y' : 'z';
    travel = Math.max(travel, end.shoulders[arm][axis] - p.shoulders[arm][axis]);
  }
  const foot = support / (60 * factor);
  const ok = foot >= 1 / 30 && turn >= 0.09 && transfer >= 0.04 && travel >= 0.10;
  const text = Math.round(foot * 1000) + 'ms/' + Math.round(turn * 180 / Math.PI)
    + '°/' + Math.round(transfer * 100) + 'cm/' + Math.round(travel * 100) + 'cm' + (low ? ' up' : '');
  return { ok, text };
}
