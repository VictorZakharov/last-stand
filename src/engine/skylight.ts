// A place lit by its own sky (Bulwark's `bake_diffuse`, gpu/light_cache/transport.rs: two bounces of diffuse light
// into the light cache): within a volume the sky as each point sees it past what stands round it, and the light the
// sun's lit faces send on, stand for the sky's even fill (lit/pixel.wgsl). Under a roof the sky goes but for what
// its door and windows let in; a sunlit floor lights the walls and ceiling round it; a courtyard's walls darken its
// corners; out in the open the sky stays as the fill had it. A room says what stands in it as boxes
// (`Room.skylight`: the castle's stones and cores); the light cache bakes it while that room is shown, from the
// frame's own sun and sky (`engine/lightCache.ts`), and the village's lamps again once it's gone.
import type { Core } from './core';
import { GLOBALS } from './globals';
import { perfClock } from '../core/perfClock';

/** What a room's sky lights: its volume's low and high corners and a cell's side (m), and what stands in it as
 *  boxes, ten floats each: middle, half sizes, turn round y (as a node's) and its colour (what it sends on, 0 to 1). */
export interface Skylight {
  low: readonly [number, number, number];
  high: readonly [number, number, number];
  cell: number;
  boxes: Float32Array;
  /** how far the eye opens in the dark there (Bulwark's `set_dark_adaptation`): at most how many times a large area's
   *  light is brought up, toward what light (a hall lit by its door and windows alone reads black beside the open
   *  sky round it, as the eye otherwise only ever closes to a bright area) */
  eye: { most: number; goal: number };
}

/** the most cells the engine bakes (`Voxels::new`): a million, and 256 a side */
const MOST_CELLS = 1_000_000, MOST_SIDE = 256;

/** The finest cell, no finer than `sky.cell`, whose volume the engine holds (m). */
export function cellOf(sky: Skylight): number {
  const sides = [0, 1, 2].map((axis) => sky.high[axis] - sky.low[axis]);
  let cell = Math.max(sky.cell, Math.max(...sides) / MOST_SIDE);
  const cells = (side: number): number => sides.reduce((all, extent) => all * Math.ceil(extent / side), 1);
  while (cells(cell) > MOST_CELLS) cell *= 1.01;
  return cell;
}

/** The light a bake is made by: the sun's way and light, and the fill's two halves, the sky's and the ground's (what
 *  a ray out of the volume meets over the horizon and under it), as the last frame's globals hold them (the room's
 *  own once a frame of it has been drawn). */
export function skyLightNow(core: Core): number[] {
  const g = core.globals;
  return [...g.subarray(GLOBALS.sunDir, GLOBALS.sunDir + 3), ...g.subarray(GLOBALS.sunColor, GLOBALS.sunColor + 3),
    ...g.subarray(GLOBALS.hemiSky, GLOBALS.hemiSky + 3), ...g.subarray(GLOBALS.hemiGround, GLOBALS.hemiGround + 3)];
}

/** `sky` baked by `light` (`skyLightNow`): whether the engine took it, its cells and how long it took the page (ms). */
export function bakeSky(core: Core, sky: Skylight, light: number[]): { baked: boolean; cells: number; cell: number;
  ms: number } {
  const began = perfClock.now();
  const cell = cellOf(sky);
  const baked = core.engine.bake_diffuse(new Float32Array([...sky.low, ...sky.high, cell]), sky.boxes,
    new Float32Array(0), new Float32Array(light));
  core.freshViews();
  const cells = [0, 1, 2].reduce((all, axis) => all * Math.ceil((sky.high[axis] - sky.low[axis]) / cell), 1);
  return { baked, cells, cell, ms: perfClock.now() - began };
}
