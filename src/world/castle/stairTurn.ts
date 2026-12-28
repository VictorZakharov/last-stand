import { clamp, smooth } from '../../util';

/** Turn into the next stride while the leading boot is still crossing
 * the landing. Keep the foot target on the reserved path through the queue. */
export function stairTurn(way: number, left: number, end: readonly number[], next: readonly number[]) {
  if (left >= 0.68) return way;
  const after = Math.atan2(next[0] - end[0], next[1] - end[1]);
  const bend = Math.atan2(Math.sin(after - way), Math.cos(after - way));
  return way + clamp(0.64 * bend, -1.24, 1.24) * smooth(1 - left / 0.68);
}
