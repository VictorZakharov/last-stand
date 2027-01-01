// The stares a player sees coming (Lunaveil's wing eyes), for the AI heroes to turn from as one does
// (entities/heroBrain.ts). Noted by the effect that shows it, as the floor's marks are (dangers.ts).
import { G } from '../state';
import type { XZ } from '../types';

/** A stare that takes whoever looks at it at `at` (G.time); `takes` says whether it would take a hero so. */
export interface Stare { x: number; z: number; at: number; takes: (pos: XZ, facing: number) => boolean }

const STARES: Stare[] = [];

/** A stare that comes in `warn` s, shown now. */
export function stareComes(x: number, z: number, warn: number, takes: Stare['takes']): Stare {
  for (let i = STARES.length - 1; i >= 0; i--) if (STARES[i].at < G.time) STARES.splice(i, 1);
  const stare = { x, z, at: G.time + warn, takes };
  STARES.push(stare);
  return stare;
}

/** A stare broken off (its foe fallen or dazed), or every one there is. */
export function forgetStare(stare?: Stare): void {
  if (!stare) { STARES.length = 0; return; }
  const at = STARES.indexOf(stare);
  if (at >= 0) STARES.splice(at, 1);
}

/** The stare due within `within` s that a hero at `pos` would meet if he looked at it, if there is one. */
export function stareDue(pos: XZ, within: number): Stare | null {
  return STARES.find(({ x, z, at, takes }) => at >= G.time && at - G.time < within
    && takes(pos, Math.atan2(x - pos.x, z - pos.z))) ?? null;
}
