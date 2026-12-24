// How a hero goes along a ladder's way (entities/ladderClimb.ts poses him `t` seconds up it): up or down only while the
// player holds that way, and stopped with both hands and feet on their rungs. Let go in the middle of a step, he ends
// that step; turned back, he turns back at once. Over the platform's edge and off at the foot he ends what he began by
// himself. From Victor's review of #1693: the player climbs, and can change direction half way.
import { bodyAt, CLIMB, CLIMB_LONG, RESTS } from '../entities/ladderClimb';

/** Where he is on it: how far up its way (s), how fast he goes (1 a steady climb, less than none down), and which way
 *  he last went. */
export interface Way { t: number; v: number; dir: 1 | -1 }

/** how quickly he gets going and stops (1/s), and how fast he ends a step nobody holds him to */
const EASES = 11, SETTLES = 0.75;
const FIRST = RESTS[0], LAST = RESTS[RESTS.length - 1], NEAR = 1e-4;

/** Whether he's at an end of it, coming on or going off: nothing there to stop on. */
export const atAnEnd = (t: number): boolean => t < FIRST - NEAR || t > LAST + NEAR;

/** `way` gone on `dt` s, `asked` for (1 up, -1 down, less: slower, 0: nothing held), stopping short of a rung there's
 *  no `room` for. Whether he's off it, and at which end. */
export function goOn(way: Way, asked: number, dt: number, room: (dir: 1 | -1) => boolean): 'foot' | 'head' | null {
  if (asked) way.dir = asked > 0 ? 1 : -1;
  const resting = RESTS.some((t) => Math.abs(t - way.t) < NEAR), free = room(way.dir);
  const target = resting ? (free ? asked : 0) : asked || way.dir * (atAnEnd(way.t) ? 1 : SETTLES);
  way.v += (target - way.v) * (1 - Math.exp(-EASES * dt));
  const to = way.t + way.v * dt, up = way.v > 0;
  const rung = !asked || !free
    ? RESTS.filter((t) => (up ? t > way.t + NEAR && t <= to : t < way.t - NEAR && t >= to)).at(up ? 0 : -1) : undefined;
  way.t = Math.min(CLIMB_LONG, Math.max(0, rung ?? to));
  if (rung !== undefined || (resting && !target)) {
    way.v = 0;
    way.t = rung ?? RESTS.reduce((best, t) => (Math.abs(t - way.t) < Math.abs(best - way.t) ? t : best));
  }
  if (way.t >= CLIMB_LONG && way.dir > 0) return 'head';
  return way.t <= 0 && way.dir < 0 ? 'foot' : null;
}

/** how far apart two on one ladder keep, feet to feet (m): the lower's head under the upper's boots, though both begin a
 *  step toward the other at once, and a slow link shows each a step late (at 2.1, with 300 ms there and back, 1.8) */
export const APART = 2.4;
/** Whether one `t` up a ladder has room for his next rung `dir`'s way, by how far up it the `others` are. */
export function roomFor(t: number, dir: 1 | -1, others: readonly number[]): boolean {
  const { y } = bodyAt(t);
  return others.every((other) => {
    const gap = (bodyAt(other).y - y) * dir;
    return gap < 0.05 || gap > APART + CLIMB.step + 0.05;
  });
}
