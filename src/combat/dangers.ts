// The dangers a player sees on the floor, for the AI heroes to keep out of as one does (entities/heroDangers.ts): a
// ring or a lane marked for a blow to come, ground that burns, a cloud. Each is noted by the effect that draws it, so
// what an AI hero reads is never more than what's shown.
import { G } from '../state';

/** A danger (`boss`: a boss's own blow): all within `reach` m of the line from (x0, z0) to (x1, z1), from `from` till `until` (G.time). */
export interface Danger {
  x0: number; z0: number; x1: number; z1: number; reach: number; from: number; until: number; made: number; boss: boolean;
  /** Only a slam is withdrawn when this particular attacker is interrupted. The page also owns a ring. */
  slam?: number;
  ring?: { cancel(): void };
}

export const DANGERS: Danger[] = [];

/** how long a blow is taken to land for (s) */
const LANDS_FOR = 0.15;

/** Ground that hurts now, for `life` s: a line (a spot: its ends the same). */
export function groundHurts(x0: number, z0: number, x1: number, z1: number, reach: number, life: number): void {
  note({ x0, z0, x1, z1, reach, from: G.time, until: G.time + life, made: G.time, boss: false });
}

/** A mark on the floor for a blow landing in `warn` s and over in `lasts` s more. */
export function blowMarked(x0: number, z0: number, x1: number, z1: number, reach: number, warn: number, boss: boolean, lasts = LANDS_FOR): Danger {
  return note({ x0, z0, x1, z1, reach, from: G.time + warn, until: G.time + warn + lasts, made: G.time, boss });
}

/** A mark gone before its blow (its foe fallen or dazed), or every one there is. */
export function forgetDanger(danger?: Danger): void {
  if (!danger) { DANGERS.length = 0; return; }
  const at = DANGERS.indexOf(danger);
  if (at >= 0) DANGERS.splice(at, 1);
}

/** Only live warnings need cancellation. Expired ones leave with their danger instead of hanging off
 * both the attacker's death and daze lists for the rest of the wave. */
export function cancelSlams(id: number): void {
  for (let i = DANGERS.length - 1; i >= 0; i--) {
    const mark = DANGERS[i];
    if (mark.slam !== id) continue;
    mark.ring?.cancel();
    DANGERS.splice(i, 1);
  }
}

function note(danger: Danger): Danger {
  // (those over let go)
  for (let i = DANGERS.length - 1; i >= 0; i--) {
    if (DANGERS[i].until <= G.time) DANGERS.splice(i, 1);
  }
  DANGERS.push(danger);
  return danger;
}

/** How far (x, z) is inside a danger (m; under 0 outside it). */
export function insideOf(d: Danger, x: number, z: number): number {
  const lx = d.x1 - d.x0, lz = d.z1 - d.z0, long = lx * lx + lz * lz;
  const k = long ? Math.max(0, Math.min(1, ((x - d.x0) * lx + (z - d.z0) * lz) / long)) : 0;
  return d.reach - Math.hypot(x - d.x0 - lx * k, z - d.z0 - lz * k);
}
