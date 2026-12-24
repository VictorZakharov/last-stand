// How the tavern's keeper steps sideways at his work (the bar wiped along its length): as a man sidles, his leading
// foot stepped out first and the other closed up after it, a hip's width kept between them. Left to the gait, a body
// going this slowly has whichever foot is furthest off its stance stepped back to it, and as he set off along the bar
// that was the trailing one: it landed 7.6 cm from the other (`lab tavern`, #1689).
import type { FootSpot } from '../entities/models/keeper';

interface Place { x: number; z: number }

/** about how far he goes a step (m), and how much of his going along must be across the way he faces to sidle (a share) */
const SIDLE = { step: 0.3, across: 0.7 };

/**
 * His feet's places (left, right) going sideways from `from` to `to`, facing `facing`, `k` of the way (0 to 1), each
 * standing foot `half` off his middle (room m), or null where he isn't going across the way he faces.
 *
 * The way is cut into even steps. Through the first half of each his leading foot steps out to the next step's end,
 * through the second the trailing one closes up to it.
 */
export function sidleSpots(from: Place, to: Place, k: number, facing: number, half: number): [FootSpot, FootSpot] | null {
  const wayX = to.x - from.x, wayZ = to.z - from.z, far = Math.hypot(wayX, wayZ);
  // (to his left, room m: the way his left foot stands off his middle)
  const leftX = Math.cos(facing), leftZ = -Math.sin(facing);
  const toLeft = wayX * leftX + wayZ * leftZ;
  if (far < 1e-3 || Math.abs(toLeft) < SIDLE.across * far) return null;
  const steps = Math.max(1, Math.round(far / SIDLE.step));
  const gone = Math.min(k, 1) * steps, step = Math.min(Math.floor(gone), steps - 1), closing = gone - step >= 0.5;
  const at = (side: 1 | -1): FootSpot => {
    const leads = side === Math.sign(toLeft);
    const share = (leads || closing ? step + 1 : step) / steps;
    return { x: from.x + wayX * share + side * half * leftX, z: from.z + wayZ * share + side * half * leftZ, yaw: facing };
  };
  return [at(1), at(-1)];
}
