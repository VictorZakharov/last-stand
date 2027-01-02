// Shared between the outdoor routines and the route-clearance checks.
import { PORTICO, TERRACE, type Spot } from '../data/village';
import { Vec3 } from '../engine/api/index';
import { clamp, lerp, smooth } from '../util';
import { windingLine } from './villagePlan';

const { front, stairFoot, high, x: centre } = TERRACE;

/** A work stop can be halfway along the route. The next bend past it
 * belongs to a later walk, as does anyone waiting around that bend. */
export function beforeStop(at: number, goal: number, ahead: number) {
  return Math.abs(goal - at) <= ahead ? goal : at + Math.sign(goal - at) * ahead;
}

// Check the whole braking stride. Testing only its endpoint misses a
// visitor who has already come closer than half a stride.
function across(x: number, z: number, from: Vec3, next: Vec3) {
  const dx = next.x - from.x, dz = next.z - from.z;
  const along = (x - from.x) * dx + (z - from.z) * dz;
  if (along <= 0) return false;
  const fraction = Math.min(1, along / (dx * dx + dz * dz));
  const gapX = x - from.x - fraction * dx, gapZ = z - from.z - fraction * dz;
  return gapX * gapX + gapZ * gapZ < 0.88 * 0.88;
}

/** Wait behind someone on our flight, never someone standing below it. */
export function inTheWay(player: { obj: { position: Vec3 }; vel?: Vec3 }, from: Vec3, next: Vec3) {
  // Player.pos is the flat pathfinding position, even on the Hall terrace.
  const p = player.obj.position;
  if (Math.abs(p.y - next.y) >= 0.85) return false;
  if (across(p.x, p.z, from, next)) return true;
  // Notice a crossing visitor before they are directly in front. Look
  // no further than one footfall, even for a rushing or dodging hero.
  const v = player.vel;
  if (!v || (!v.x && !v.z)) return false;
  const dt = Math.min(0.14, 0.55 / Math.hypot(v.x, v.z));
  return across(p.x + v.x * dt, p.z + v.z * dt, from, next);
}

// Finish a turn before the first tread, go straight up the flight, then
// pass in front of the column bases. Neither route crosses the doorway,
// the chest, the lectern, the fountain benches or the central stair lane.
export function hallWalk(side: number) {
  const lane = centre + side * 1.34;
  const approach = -5.17, landing = front - 1.29;
  const bay = centre + side * (PORTICO.x[0] + PORTICO.x[1]) / 2;
  const square: Spot[] = side < 0
    ? [[-3.97, -0.68], [-3.8, -2.52], [-3.15, -4.52]]
    : [[3.65, -1.51], [2.26, -3.04], [0.38, -4.16]];
  const line = windingLine([...square, [lane, -5.92], [lane, stairFoot], [lane, front + 0.37],
    [lane + side * 0.43, front - 0.77], [bay - side * 0.66, front - 1.02], [bay, PORTICO.z - 0.15]], 0.09);
  const count = line.length - 1;
  let length = 0;
  for (let i = 1; i <= count; i++) length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  function point(at: number, p: Vec3, shift = 0) {
    const u = count * clamp(at / length, 0, 1), i = Math.min(count - 1, Math.floor(u)), f = u - i;
    const x = lerp(line[i][0], line[i + 1][0], f), z = lerp(line[i][1], line[i + 1][1], f);
    // Be in the selected lane a stride before the first tread. Otherwise a
    // visitor waiting at the foot still cuts off every route to shelter.
    const blend = shift && smooth(clamp((approach - z) / 1.42, 0, 1)) * smooth(clamp((z - landing) / 1.2, 0, 1));
    // The torso rises continuously. The gait puts each sole on the actual stone under it.
    return p.set(lerp(x, lane + shift, blend), high * clamp((stairFoot - z + 0.16) / (stairFoot - front), 0, 1), z);
  }
  // Both approaches start on common paving. Recheck there before
  // committing to the bend, never shift lanes halfway up the flight.
  function atBend(z: number, ahead: number) {
    return z >= approach && ahead < approach || z <= landing && ahead > landing;
  }
  const sample = new Vec3();
  function passage(visitors: readonly { x: number; z: number }[]) {
    // A visitor can block the bend onto the stairs or off them without
    // stepping on a single tread. Check the whole stretch that changes lane.
    const stairs = visitors.filter(p => p.z <= approach && p.z >= landing);
    if (!stairs.length) return 0;
    for (const shift of [0, side * 0.52, -side * 0.95]) {
      let clear = true;
      for (let at = 0; at <= length && clear; at += 0.08) {
        point(at, sample, shift);
        clear = stairs.every(p => Math.hypot(p.x - sample.x, p.z - sample.z) > 0.93);
      }
      if (clear) return shift;
    }
    return 0;
  }
  // A wider arc takes longer at the same pace. Keep progress in metres
  // along the original route so a change of lane cannot move either end.
  function advance(at: number, shift: number, step: number, from: Vec3) {
    if (!shift || !step || from.z > -5 || from.z < front - 1.5) return step;
    point(at + step, sample, shift);
    return step * Math.abs(step) / Math.max(Math.abs(step) * 0.5, Math.hypot(sample.x - from.x, sample.z - from.z));
  }
  return { point, length, passage, atBend, advance, park: side < 0 ? 4.25 : 4.85 };
}
