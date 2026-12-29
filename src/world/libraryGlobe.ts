// The library's globe as it's painted (houses/library.ts): lands and seas from noise round the ball itself, so no seam
// shows and nothing pinches at its poles, tinted by height, inked along their coasts with the sea's lines off them as an
// old chart has, under a net of degrees. It was seven blobs of circles, "childish beside the paintings" (from review).
import type { CanvasTexture } from '../engine/api/index.ts';
import { valueNoise3 } from '../core/patterns';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';

const mix = (from: number, to: number, t: number): number => from + (to - from) * t;
/** its picture (px): once round it, and from pole to pole */
const W = 768, H = 384;
/** how much of it is land: the noise's height at the coast */
const COAST = 0.535;
type RGB = readonly [number, number, number];
/** its seas far out and by the shore, its lands from the coast up to their peaks, its ink */
const DEEP: RGB = [30, 66, 80], SHELF: RGB = [72, 122, 124], INK: RGB = [58, 38, 20], ICE: RGB = [226, 216, 190];
const LANDS: readonly (readonly [number, RGB])[] = [
  [0, [206, 182, 124]], [0.045, [168, 160, 92]], [0.09, [122, 128, 70]], [0.14, [150, 116, 70]], [0.2, [196, 168, 128]],
];

/** The land's height at a point of the ball (0 to 1): broad masses, broken up at their coasts. */
function heightAt(x: number, y: number, z: number): number {
  let sum = 0, share = 0.54, at = 1.65;
  for (let octave = 0; octave < 5; octave++) {
    sum += valueNoise3(x * at + 11, y * at + 7, z * at + 5, 771 + octave) * share;
    share *= 0.5;
    at *= 2.05;
  }
  return sum;
}
const blend = (from: RGB, to: RGB, t: number): RGB => [mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2], to[2], t)];
function landAt(up: number): RGB {
  for (let k = 1; k < LANDS.length; k++) {
    if (up < LANDS[k][0]) return blend(LANDS[k - 1][1], LANDS[k][1], (up - LANDS[k - 1][0]) / (LANDS[k][0] - LANDS[k - 1][0]));
  }
  return LANDS[LANDS.length - 1][1];
}

/** The globe's picture. */
export function globeMap(): CanvasTexture {
  const canvas = canvasOf(W, H), cx = ctx2d(canvas), image = cx.createImageData(W, H), heights = new Float32Array(W * H);
  for (let v = 0; v < H; v++) {
    const lat = ((v + 0.5) / H) * Math.PI, ring = Math.sin(lat), y = Math.cos(lat);
    for (let u = 0; u < W; u++) {
      const turn = ((u + 0.5) / W) * Math.PI * 2;
      heights[v * W + u] = heightAt(Math.cos(turn) * ring, y, Math.sin(turn) * ring);
    }
  }
  for (let v = 0; v < H; v++) {
    const pole = Math.abs((v + 0.5) / H - 0.5) * 2;
    for (let u = 0; u < W; u++) {
      const at = v * W + u, up = heights[at] - COAST;
      // (lit from the upper left, as a chart's hills are)
      const slope = heights[at] - heights[Math.min(H - 1, v + 1) * W + (u + 1) % W];
      let colour: RGB;
      if (up > 0) {
        colour = blend(landAt(up), INK, Math.max(0, Math.min(0.55, -slope * 22)));
        colour = blend(colour, ICE, Math.max(0, Math.min(1, slope * 16)) * 0.5);
        if (pole > 0.86) colour = blend(colour, ICE, Math.min(1, (pole - 0.86) * 12));
        if (up < 0.007) colour = blend(colour, INK, 0.85);
      } else {
        const off = -up;
        colour = blend(SHELF, DEEP, Math.min(1, off / 0.11));
        // (three lines off the coast, each fainter)
        for (const [line, dark] of [[0.014, 0.4], [0.026, 0.27], [0.04, 0.16]]) if (Math.abs(off - line) < 0.0026) colour = blend(colour, INK, dark);
        if (pole > 0.93) colour = blend(colour, ICE, Math.min(0.9, (pole - 0.93) * 16));
      }
      const grain = 1 + (valueNoise3(u * 0.31, v * 0.31, 3, 19) - 0.5) * 0.12;
      for (let k = 0; k < 3; k++) image.data[at * 4 + k] = colour[k] * grain;
      image.data[at * 4 + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  // (its net of degrees, the line and the tropics in red)
  const line = (x0: number, y0: number, x1: number, y1: number): void => { cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); };
  cx.lineWidth = 0.9;
  cx.strokeStyle = 'rgba(44, 28, 14, 0.42)';
  for (let k = 0; k < 24; k++) line((k + 0.5) * W / 24, H / 12, (k + 0.5) * W / 24, H * 11 / 12);
  for (let k = 1; k < 12; k++) if (k !== 6) line(0, k * H / 12, W, k * H / 12);
  cx.lineWidth = 1.6;
  cx.strokeStyle = 'rgba(134, 34, 22, 0.75)';
  line(0, H / 2, W, H / 2);
  cx.setLineDash([9, 5]);
  for (const s of [-1, 1]) line(0, H * (0.5 + s * 0.13), W, H * (0.5 + s * 0.13));
  return textureFromCanvas(canvas);
}
