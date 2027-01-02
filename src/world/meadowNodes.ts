// What the village's meadow's looks read (engine/looks/meadow.ts: the blades placed from their instance's cell, the
// ground's sward under them): a ring's uniforms as meadow.ts sets them, before each frame draws it, and its numbers.
import type { Texture, Vec2, Vec4 } from '../engine/api/index.ts';

/** A ring's uniforms as `meadow.ts` sets them. */
export interface BladeUniforms {
  uOrigin: { value: Vec2 };
  uCell: { value: number };
  uWider: { value: number };
  uCombed: { value: number };
  uS: { value: number };
  /** the tiles drawn, the first cell of each as a pair of floats */
  tiles: Float32Array;
  uFocus: { value: Vec2 };
  offset: Vec2;
  uEye: { value: Vec2 };
  uBand: { value: Vec4 };
  uByStrand: { value: number };
  uStrandsBy: { value: number };
  uTime: { value: number };
  uMeadow: { value: Texture };
  uMeadowHalf: { value: number };
  uSolid: { value: Texture };
  uRoom: { value: number };
}

/** `meadow.ts`'s numbers for a blade's width and how its strands rise. */
export interface BladeNumbers { widthInCells: number; grows: number; strandCut: number; strandsRise: number }
