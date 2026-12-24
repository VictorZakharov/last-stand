// How far a thing's shadow falls under the sky's light, for what the village's frame leaves out (`doorways.ts`,
// `behindWalls.ts`): the engine's one walk makes the frame's list and the sun's, so what's left out casts nothing, and
// under a low sun a thing hidden behind a building may throw its shadow out past it. What a thing keeps from the light
// lies in the hull of its box, from the ground up, and the shadows of its top corners on the ground.
import type { Box3, DirectionalLight } from '../engine/api/index.ts';

/** how far a shadow falls along the ground for each metre of the height it's cast from, along x and z */
export interface ShadowFall { x: number; z: number }

const _fall: ShadowFall = { x: 0, z: 0 };

/** How `light`'s shadows fall now, or null where it casts none (it aims at the world's middle: `arenaRig.ts`). */
export function fallOf(light: DirectionalLight): ShadowFall | null {
  const { x, y, z } = light.position;
  if (!light.castShadow || light.intensity <= 0 || y <= 0) return null;
  _fall.x = -x / y;
  _fall.z = -z / y;
  return _fall;
}

/** `out` set to the box round `box` and its shadow on the ground. */
export function withShadow(box: Box3, fall: ShadowFall | null, out: Box3): Box3 {
  out.copy(box);
  if (!fall) return out;
  const east = fall.x * box.max.y, south = fall.z * box.max.y;
  out.min.x += Math.min(east, 0);
  out.max.x += Math.max(east, 0);
  out.min.z += Math.min(south, 0);
  out.max.z += Math.max(south, 0);
  out.min.y = Math.min(out.min.y, 0);
  return out;
}
