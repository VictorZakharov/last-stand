// Glowing veins (or sap, or lava's cracks) on a body sculpted whole: one picture laid over it from the front, the depth
// leant into its width, each side's its own way, so no side that's seen is one stretched column. The veins are listed
// where they run in the body (m, at rest) and grown in the picture, each wandering about its heading and forking.
import type { CanvasTexture, Vec3Tuple } from '../../../engine/api/index.ts';
import { canvasOf, readCtx2d, toTexture } from '../../../core/textures';
import { mulberry } from '../../../util';

/** How a body's points lie on its picture. */
export interface VeinChart {
  /** the picture (px), and how much of the body it covers, across and up from the ground (m) */
  size: [number, number];
  covers: [number, number];
  /** how much of a point's depth goes into its place across, and how far off the middle that is whole (m) */
  lean: number;
  round: number;
}

/** Where a point of the body (at rest, m) lies on a chart's picture (uv). */
export type VeinPlace = (x: number, y: number, z: number) => [number, number];

export const veinPlaceOf = ({ covers, lean, round }: VeinChart): VeinPlace => (x, y, z) => (
  [0.5 + (x - z * lean * Math.max(-1, Math.min(1, x / round))) / covers[0], y / covers[1]]
);

/** `place` with each side moved `out` m from the middle: an arm hanging by the thighs would share their veins. */
export const movedOut = (place: VeinPlace, { covers }: VeinChart, out: number): VeinPlace => (x, y, z) => {
  const [u, v] = place(x, y, z);
  return [u + Math.sign(x) * out / covers[0], v];
};

/** A vein: where it begins (m), its heading (rad, 0 to its left, a quarter turn down), its width (px), its length (m)
 *  and how many times it forks; and the places it's drawn at (its chart's own, if it says none). */
export interface Vein {
  from: Vec3Tuple;
  heading: number;
  width: number;
  long: number;
  forks: number;
  at?: VeinPlace[];
}

export const DOWN = Math.PI / 2;
/** a vein's step (m), and how far it may turn at each (rad) */
const STEP = 0.014;
const WANDER = 0.6;

/** The veins' picture, white on black. */
export function veinPicture(chart: VeinChart, veins: Vein[], seed = 11): CanvasTexture {
  const canvas = canvasOf(...chart.size);
  const g = readCtx2d(canvas);
  const own = [veinPlaceOf(chart)];
  g.fillStyle = '#000';
  g.fillRect(0, 0, ...chart.size);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  veins.forEach(({ from, heading, width, long, forks, at }, i) => {
    for (const place of at ?? own) {
      const [u, v] = place(...from);
      const start: [number, number] = [u * chart.size[0], (1 - v) * chart.size[1]];
      grow(g, mulberry(seed + i * 7), start, heading, width, Math.round(long / STEP), forks, STEP / chart.covers[1] * chart.size[1]);
    }
  });
  return toTexture(canvas, true, 1);
}

/** One vein and its forks, `pixels` a step: it wanders, but keeps coming back to its heading. */
function grow(g: CanvasRenderingContext2D, random: () => number, from: [number, number], heading: number, width: number,
  steps: number, forks: number, pixels: number): void {
  const points: [number, number][] = [from];
  let turn = heading;
  for (let i = 0; i < steps; i++) {
    turn += (random() - 0.5) * WANDER + (heading - turn) * 0.3;
    const [x, y] = points[points.length - 1];
    points.push([x + Math.cos(turn) * pixels, y + Math.sin(turn) * pixels]);
  }
  for (const [wide, light] of [[width * 3.2, 0.1], [width, 0.8]]) {
    g.lineWidth = wide;
    g.strokeStyle = `rgba(255,255,255,${light})`;
    g.beginPath();
    g.moveTo(...points[0]);
    for (const point of points) g.lineTo(...point);
    g.stroke();
  }
  if (forks === 0) return;
  for (let k = 0; k < 2; k++) {
    const at = points[1 + Math.floor(random() * (points.length - 1))];
    const aside = (random() < 0.5 ? -1 : 1) * (0.2 + random() * 0.28);
    grow(g, random, at, heading + aside, width * 0.66, Math.max(3, Math.round(steps * 0.45)), forks - 1, pixels);
  }
}
