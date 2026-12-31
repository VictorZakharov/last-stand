// How `lab sparkle` (`sparkle.ts`) reads a thing's highlight light and judges it: the light in its box on the screen,
// what the frame drawn as it is has over the frame with the glossy materials made rough, frame by frame; a thing
// sparkles where that light flickers (its change against the line between its frames before and after, a share of
// its light) or blinks (a frame over twice both its neighbours).
import { Box3, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { Canvas } from './light';
import type { Thing } from './sparkleThings';

/** a thing whose highlight light over a walk is under this (pixels' luma, shares of white, a frame) is too faint to
 *  read: a highlight's change by a pixel or two of its light is no sparkle where it has no more */
export const LEAST_LIGHT = 1;
/** a thing's flicker may be this share of its light at most, and it may blink this many times a walk: on main
 *  (#1066's bottles, no specular anti-aliasing) the shelves' glass read 1.4 to 1.9 and blinked up to 33 times, the
 *  canary's speck 1.9; with the engine's sampled highlight (Bulwark's `sampled_alpha`) none read over 0.41 at any
 *  level, a highlight sliding off a bottle's edge or behind its label. At Low and Very low (no point light's shine,
 *  the baked light's alone) three bottles blinked 3 times at a flicker of 0.15 to 0.2, as many on main */
export const FLICKER_MOST = 0.5;
/** Maximum number of tolerated highlight interruptions. */
export const BLINKS_MOST = 4;
/** a blink: a frame's light over this many times both its neighbours', and by at least `BLINK_LEAST` (a pixel's
 *  white, halved) and `BLINK_SHARE` of the thing's mean light: by half a pixel's white alone, a brass rim of
 *  Odo's of 17.6 in a frame (roughness 0.38) blinked 8 times at a flicker of 0.07, its dim frames 3% of its light */
const BLINK_TIMES = 2;
const BLINK_LEAST = 0.5;
const BLINK_SHARE = 0.5;

/** A box of the canvas, its pixels from the bottom left (as the canvas is read). */
export interface PixelBox {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

/** What a walk read of a thing: its highlight light frame by frame, NaN in a frame it wasn't on the screen in (its
 *  box off the canvas or a corner behind the camera's near plane). */
export interface Series {
  thing: Thing;
  light: number[];
}

/** A thing as judged: its mean light, its flicker, its blinks and the frame of its largest change. */
export interface Judged {
  thing: Thing;
  mean: number;
  flicker: number;
  blinks: number;
  worstFrame: number;
}

/** `box`'s place on a canvas `width` by `height` as the game's camera sees it now; null where it's behind the camera
 *  or off the canvas. */
export function onCanvas(box: Box3, width: number, height: number): PixelBox | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        const seen = new Vec3(x, y, z).applyMatrix4(G.camera.matrixWorldInverse);
        if (seen.z > -G.camera.near) return null;
        const ndc = new Vec3(x, y, z).project(G.camera);
        xs.push((ndc.x + 1) / 2 * width);
        ys.push((ndc.y + 1) / 2 * height);
      }
    }
  }
  const left = Math.max(0, Math.floor(Math.min(...xs)));
  const right = Math.min(width, Math.ceil(Math.max(...xs)));
  const bottom = Math.max(0, Math.floor(Math.min(...ys)));
  const top = Math.min(height, Math.ceil(Math.max(...ys)));
  return right > left && top > bottom ? { left, bottom, right, top } : null;
}

/** A pixel's luma, at `at` (its first channel's index): its light as the eye weighs its channels. */
function lumaAt(pixels: Float32Array, at: number): number {
  return 0.2126 * pixels[at] + 0.7152 * pixels[at + 1] + 0.0722 * pixels[at + 2];
}

/** The highlights' light within `box`: what `shown`'s pixels have over `matte`'s. */
export function highlightIn(shown: Canvas, matte: Canvas, box: PixelBox): number {
  let light = 0;
  for (let y = box.bottom; y < box.top; y++) {
    for (let x = box.left; x < box.right; x++) {
      const at = (y * shown.width + x) * 4;
      light += Math.max(0, lumaAt(shown.pixels, at) - lumaAt(matte.pixels, at));
    }
  }
  return light;
}

/** The frames of `light` seen with both their neighbours (a frame unseen is NaN: read as dark, the next frame seen
 *  would rise from nothing). */
function judgedFrames(light: number[]): number[] {
  const frames: number[] = [];
  for (let frame = 1; frame < light.length - 1; frame++) {
    if (![light[frame - 1], light[frame], light[frame + 1]].some(Number.isNaN)) frames.push(frame);
  }
  return frames;
}

/** `series` judged over the frames it was seen in with both neighbours: its flicker (its change against the line
 *  between its neighbours, a share of its light), its blinks, and the frame its change was largest. */
export function judge(series: Series): Judged {
  const { light } = series;
  const frames = judgedFrames(light);
  const total = frames.reduce((sum, frame) => sum + light[frame], 0);
  const mean = total / Math.max(1, frames.length);
  const leastRise = Math.max(BLINK_LEAST, mean * BLINK_SHARE);
  let changed = 0;
  let blinks = 0;
  let worst = 0;
  let worstFrame = 1;
  for (const frame of frames) {
    const change = Math.abs(light[frame] - (light[frame - 1] + light[frame + 1]) / 2);
    changed += change;
    if (change > worst) {
      worst = change;
      worstFrame = frame;
    }
    const neighbours = Math.max(light[frame - 1], light[frame + 1]);
    if (light[frame] > neighbours * BLINK_TIMES && light[frame] - neighbours > leastRise) blinks++;
  }
  return { thing: series.thing, mean, flicker: total > 0 ? changed / total : 0, blinks, worstFrame };
}

/** Whether a judged thing sparkles. */
export function sparkles(judged: Judged): boolean {
  return judged.flicker > FLICKER_MOST || judged.blinks > BLINKS_MOST;
}

/** A judged thing as a line says it. */
export function judgedLine(one: Judged, said: string): string {
  const read = `flicker ${one.flicker.toFixed(2)}, ${one.blinks} blinks, light ${one.mean.toFixed(1)}`;
  return `${read}: ${said}`;
}
