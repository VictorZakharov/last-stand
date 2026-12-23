// The blacksmith's forge (built by world/places/forge.ts and the world/forge*.ts it takes its parts from, its smith by
// world/smithLife.ts): where it stands and what stands in it, in its own frame: x across it, z out from its middle
// to the yard before it, its open face at +z. One plan the builder, the smith's walk and the lab read.
import { COTTAGES, type Spot } from './village';

/** the cottage's place it stands on: the plan's one with no walls (`Cottage.open`), so its path, its roof on the map and
 *  the room the trees and lamps leave it are that cottage's */
const PLOT = COTTAGES.find((c) => c.open)!;

/** The forge's middle and the way its open face looks (rad about y: 0 faces +z). */
export const FORGE = { x: PLOT.x, z: PLOT.z, facing: PLOT.facing };

/** A point of the forge's own frame in the village's. */
export function forgeToWorld(x: number, z: number): Spot {
  const c = Math.cos(FORGE.facing), s = Math.sin(FORGE.facing);
  return [FORGE.x + x * c + z * s, FORGE.z - x * s + z * c];
}

/** Its timbers and roof (m): the posts' middles either side, at the back and at the front, the beams' foot; the ridge
 *  (its z and height) and the eaves (z before and behind, height), the roof's half length. */
export const FRAME = {
  postX: 3.1, back: -2.2, front: 0.95, post: 0.26, beam: 2.92, beamHigh: 0.3,
  ridgeZ: -0.55, ridge: 4.75, eaveFront: 1.6, eaveBack: -2.7, eave: 3.06, half: 3.75,
};
/** Its paved floor (m): from and to, across and out, and how high its stones stand. */
export const FLOOR = { x0: -3.75, x1: 3.75, z0: -2.45, z1: 2.75, high: 0.016 };
/** The hearth: its middle across, its back and front (z), its half width, its bed's height, the fire's middle and
 *  radius, and the stack that rises off its hood (its half sides, its top). */
export const HEARTH = {
  x: -0.9, back: -2.38, front: -0.95, half: 1.05, high: 0.84, fire: { x: -0.9, y: 0.96, z: -1.44, r: 0.43 },
  mouth: { half: 0.68, spring: 1.42 }, hood: 2.3, stack: { half: 0.44, z: -1.72, from: 3.3, top: 6.15 },
};
/** What stands in the forge: each one's middle (x, z), and its height or size where the smith's hands need it (m). */
export const ANVIL = { x: -0.45, z: 1.8, top: 0.86 };
export const QUENCH = { x: 0.62, z: 1.72, r: 0.33, high: 0.76, water: 0.68 };
export const GRINDSTONE = { x: 2.2, z: 1.85, axle: 0.82, r: 0.36, thick: 0.11 };
export const BENCH = { x: 2.72, z: -0.55, high: 0.88, long: 1.7, deep: 0.62, blocks: 0.062 };
export const SWORD_RACK = { x: -2.75, z: 1.62, facing: 1.02, half: 0.78, rail: 1.36, slots: 5, gap: 0.27 };
export const COAL = { x: -2.5, z: -1.5, half: [0.45, 0.62], high: 0.5 };
export const BELLOWS = { x: 0.62, z: -1.5 };
/** The bars waiting to be forged, stood in their crate by the hearth's west cheek, and the crate's half side and height. */
export const STOCK = { x: HEARTH.x - HEARTH.half - 0.04, z: HEARTH.front + 0.2, half: 0.13, high: 0.34 };
/** Its two lanterns: the hooks they hang from (under the front beam, over the bench's end), and how far down. */
export const LANTERNS = [[-1.95, 2.9, 0.95, 0.34], [2.55, 2.96, -0.35, 0.42]] as const;
