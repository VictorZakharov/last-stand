// The training yard's fence as a bound on skills (issue #1193): aimed casts aimed outside it are refused, and what
// flies across it fades within `YARD_FADE` past it and deals nothing out there. Only in the lobby's village; a run's
// biomes keep their own arena bound.
import { G } from '../state';
import { TRIAL } from './trialState';
import { YARD, YARD_FADE, inYard, yardClearance, worldToYard } from '../data/village';

export { YARD_FADE, yardClearance };

function outdoorsInVillage(): boolean {
  return G.mode === 'menu' && G.arena?.place === 'village' && !G.arena.room && !G.arena.hallShown;
}

/** Houses use their own coordinates, which can overlap the outdoor training yard. */
export function inVillageYard(x: number, z: number): boolean {
  return outdoorsInVillage() && inYard(x, z);
}

let practiceOutsideFence = false;
/** Let the lab shoot at outdoor scenery that is outside the fence. */
export function armedEverywhere(on: boolean): void {
  practiceOutsideFence = on;
}

/** Combat is available in runs, in the village's outdoor training yard, and in the stone chamber while its trial is
 *  fought (game/trialFight.ts). */
export function combatAllowedAt(x: number, z: number): boolean {
  return G.mode === 'run' || TRIAL.on || (practiceOutsideFence ? outdoorsInVillage() : inVillageYard(x, z));
}

/** The lab's canary holds the fence off: nothing contained, as before the fix. */
let yardHeldOff = false;
/** Hold the yard's fence off (`off`: nothing contained) for the lab's canary. */
export function holdYardOff(off: boolean): void {
  yardHeldOff = off;
}
/** Whether the fence binds skills now: the lobby's village standing where the player is. */
export function yardBinds(): boolean {
  return !yardHeldOff && !TRIAL.on && G.mode === 'menu' && G.arena?.place === 'village';
}
/** Whether an aim at (x, z) is outside the yard and a placed cast there must be refused (red preview, no cast). */
export function yardAimBlocked(x: number, z: number): boolean {
  return yardBinds() && yardClearance(x, z) < 0;
}
/** How much of what flies stands inside the fence (1) to gone past it (0): fading within `YARD_FADE` past it. */
export function yardFadeAt(x: number, z: number): number {
  if (!yardBinds()) return 1;
  const clear = yardClearance(x, z);
  if (clear >= 0) return 1;
  if (clear <= -YARD_FADE) return 0;
  return (clear + YARD_FADE) / YARD_FADE;
}
/** Whether what happens at (x, z) deals damage there: nothing past the fence's fade band does. */
export function yardHarmAt(x: number, z: number): boolean {
  if (!yardBinds()) return true;
  return yardClearance(x, z) > -YARD_FADE;
}

/** How far in from the fence's line an arrow is stopped (m): before the slab that keeps bodies off the rails, whose gaps
 *  an arrow would stand in with nothing round it. */
export const FENCE_IN = 0.08;
/** How far (m) a flight from (x, z), inside the fence, goes along the unit way (`dx`, `dz`) before the fence stops it. */
export const yardAcross = (x: number, z: number, dx: number, dz: number): number => yardDashLen(x, z, dx, dz, FENCE_IN);

/** How far (m) a dash from (x, z) along (`dx`, `dz`) may go before leaving the yard's fence, staying `margin` m
 *  in from it (0 where it already stands past that). The yard is convex, so the whole dash stays in with its end. */
export function yardDashLen(x: number, z: number, dx: number, dz: number, margin = 0.2): number {
  const c = Math.cos(YARD.turn), s = Math.sin(YARD.turn);
  const ddx = dx * c - dz * s, ddz = dx * s + dz * c;
  const [lx, lz] = worldToYard(x, z);
  const minX = -YARD.halfX + margin, maxX = YARD.halfX - margin;
  const minZ = -YARD.halfZ + margin, maxZ = YARD.halfZ - margin;
  let t = Infinity;
  if (ddx > 1e-9) t = Math.min(t, (maxX - lx) / ddx);
  else if (ddx < -1e-9) t = Math.min(t, (minX - lx) / ddx);
  if (ddz > 1e-9) t = Math.min(t, (maxZ - lz) / ddz);
  else if (ddz < -1e-9) t = Math.min(t, (minZ - lz) / ddz);
  return t < 0 || !isFinite(t) ? Math.max(0, t) : t;
}
