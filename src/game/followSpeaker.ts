// Walk to a speaker who is still working. Keep the route round furniture
// unless the speaker moves half a metre, or a final shorter step would
// leave the hero waiting just outside talking distance.
type Point = { x: number; z: number };
type Pair = readonly [number, number];

export function followSpeaker(hero: Point, goal: Point, from: Pair, now: Pair, reach: number): boolean {
  const moved = Math.hypot(now[0] - from[0], now[1] - from[1]);
  if (moved > 0.5) return true;
  // A fresh target is 15 cm inside reach. Allow the worker to breathe
  // and turn, and never replan frame after frame for a blocked spot.
  return moved > 0.05 && Math.hypot(goal.x - hero.x, goal.z - hero.z) < 0.6
    && Math.hypot(goal.x - now[0], goal.z - now[1]) >= reach - 0.04;
}
