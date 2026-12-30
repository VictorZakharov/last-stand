// What stands in the forge and round it, each by its own outline on the ground (world m): what the smith goes round with
// a crate in his arms (`npm run lab:test`, smithWay), and what the grass is told of that's stood on the lawn after it's
// grown (world/places/forge.ts `standsLater`). Read off the plan (data/forge.ts, data/swordPickup.ts), never measured by hand.
import { ANVIL, BELLOWS, BENCH, COAL, FORGE, FRAME, GRINDSTONE, HEARTH, QUENCH, STOCK, SWORD_RACK, forgeToWorld } from './forge';
import { CRATE, HAY, STACK, TRESTLE_STAND, TRESTLES } from './swordPickup';

/** One of them: its middle, its half sides (across it, along it) turned `yaw`, or round (`r`); how high it stands
 *  (m), and from what height where it's off the ground. */
export interface Solid { name: string; x: number; z: number; yaw: number; half: readonly [number, number]; r?: number; high: number; from?: number }

/** One laid out in the forge's own frame. */
function inForge(name: string, x: number, z: number, halfX: number, halfZ: number, high: number, turn = 0): Solid {
  const [wx, wz] = forgeToWorld(x, z);
  return { name, x: wx, z: wz, yaw: FORGE.facing + turn, half: [halfX, halfZ], high };
}
const round = (name: string, x: number, z: number, r: number, high: number): Solid => ({ ...inForge(name, x, z, r, r, high), r });

/** how far off the ground the lowest spare crate lies (m) */
export const LIES = 0.016;
/** Brought to the lawn with the donkey's crew (game/swordPickup.ts): the spare crates, the hay crib. */
export const COMES_LATER: readonly Solid[] = [
  { name: 'spare crates', ...STACK, half: [CRATE.wide / 2, CRATE.long / 2], high: CRATE.high, from: LIES },
  { name: 'hay crib', ...HAY.crib },
];
/** Out on the lawn: those, and the crate's trestles. */
export const ON_LAWN: readonly Solid[] = [
  { name: 'trestles', ...TRESTLES, half: [TRESTLE_STAND.long / 2, TRESTLE_STAND.apart + TRESTLE_STAND.foot.out] }, ...COMES_LATER,
];

/** Under the roof, on its paving. */
export const ON_FLOOR: readonly Solid[] = [
  inForge('back wall', 0, FRAME.back, FRAME.postX + 0.15, 0.17, FRAME.beam),
  inForge('side wall', -FRAME.postX, (FRAME.back - 0.5) / 2, 0.18, (-0.5 - FRAME.back) / 2, 1.28),
  inForge('hearth', HEARTH.x, (HEARTH.front + HEARTH.back) / 2, HEARTH.half, (HEARTH.front - HEARTH.back) / 2, HEARTH.hood),
  inForge('left post', -FRAME.postX, FRAME.front, FRAME.post / 2, FRAME.post / 2, FRAME.beam),
  inForge('right post', FRAME.postX, FRAME.front, FRAME.post / 2, FRAME.post / 2, FRAME.beam),
  round('anvil', ANVIL.x, ANVIL.z, 0.36, ANVIL.top),
  round('quenching tub', QUENCH.x, QUENCH.z, QUENCH.r, QUENCH.high),
  inForge('bench', BENCH.x, BENCH.z, BENCH.deep / 2, BENCH.long / 2, BENCH.high),
  inForge('grindstone', GRINDSTONE.x, GRINDSTONE.z, 0.3, 0.43, 1),
  inForge('coal', COAL.x, COAL.z, COAL.half[0], COAL.half[1], COAL.high),
  inForge('bellows', BELLOWS.x, BELLOWS.z, 0.5, 0.4, 1.1),
  inForge('bars', STOCK.x, STOCK.z, STOCK.half, STOCK.half, 0.8),
  inForge('sword rack', SWORD_RACK.x, SWORD_RACK.z, SWORD_RACK.half + 0.1, 0.12, SWORD_RACK.rail + 0.2, SWORD_RACK.facing),
];

/** How far (x, z) is outside `solid` (m; under 0, how deep in it). */
export function outside(solid: Solid, x: number, z: number): number {
  const dx = x - solid.x, dz = z - solid.z;
  if (solid.r) return Math.hypot(dx, dz) - solid.r;
  const c = Math.cos(solid.yaw), s = Math.sin(solid.yaw);
  const across = Math.abs(dx * c - dz * s) - solid.half[0], along = Math.abs(dx * s + dz * c) - solid.half[1];
  return Math.min(Math.max(across, along), 0) + Math.hypot(Math.max(across, 0), Math.max(along, 0));
}
