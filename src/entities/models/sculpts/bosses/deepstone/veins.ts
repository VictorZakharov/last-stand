// The guardians' slate up close: fine pale veins wandering through it, a mottle and a grain, as one tile read triplanar
// (entities/models/triplanar.ts), so a vein runs on over a plate's edge. Its colour is near grey, some 0.6 between the
// veins: the plates' own tones are their vertices'.
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from '../../../../../engine/api/index.ts';
import { canvasOf, ctx2d } from '../../../../../core/textures';
import { clamp, mulberry } from '../../../../../util';

const SIZE = 512;
/** the light a texel keeps between veins, what a vein adds and what a crack takes */
const BODY = 0.76;
const VEIN = 0.24;
const CRACK = 0.34;

type Noise = (x: number, y: number) => number;

/** A noise of `cells` cells across the tile, 0 to 1, that comes round at its edges. */
function tiling(cells: number, seed: number): Noise {
  const random = mulberry(seed);
  const grid = Float32Array.from({ length: cells * cells }, () => random());
  const at = (x: number, y: number): number => grid[((y % cells + cells) % cells) * cells + ((x % cells + cells) % cells)];
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const [px, py] = [(x / SIZE) * cells, (y / SIZE) * cells];
    const [cx, cy] = [Math.floor(px), Math.floor(py)];
    const [u, v] = [ease(px - cx), ease(py - cy)];
    const [low, high] = [cy, cy + 1].map((row) => at(cx, row) * (1 - u) + at(cx + 1, row) * u);
    return low * (1 - v) + high * v;
  };
}

/** How strongly each texel is a line's: `count` lines that wander across the tile, each `long` texels at the least and
 *  the most, `wide` texels across its middle, dying away at its ends; some fork. */
function wandering(seed: number, count: number, long: [number, number], wide: number): Float32Array {
  const random = mulberry(seed);
  const lines = new Float32Array(SIZE * SIZE);
  const mark = (x: number, y: number, strength: number, r: number): void => {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const [px, py] = [Math.round(x) + dx, Math.round(y) + dy];
        const i = ((py % SIZE + SIZE) % SIZE) * SIZE + ((px % SIZE + SIZE) % SIZE);
        lines[i] = Math.max(lines[i], strength * Math.exp(-(((px - x) ** 2 + (py - y) ** 2) / (r * r))));
      }
    }
  };
  const walk = (from: [number, number], heading: number, steps: number, strength: number, forks: number): void => {
    let [[x, y], way, bend] = [from, heading, 0];
    for (let k = 0; k < steps; k++) {
      bend = bend * 0.9 + (random() - 0.5) * 0.02;
      way += bend + (random() < 0.025 ? (random() - 0.5) * 0.7 : 0);
      x += Math.cos(way);
      y += Math.sin(way);
      const ends = Math.min(1, k / 40, (steps - k) / 40);
      mark(x, y, strength * ends * (0.75 + 0.25 * Math.sin(k * 0.05)), wide * (0.7 + 0.3 * ends));
      if (forks && random() < 0.008) walk([x, y], way + (random() < 0.5 ? 0.6 : -0.6), steps * 0.35, strength * 0.7, forks - 1);
    }
  };
  for (let k = 0; k < count; k++) {
    // (most run one way, as a stone's bedding does)
    const way = random() < 0.65 ? 0.5 + (random() - 0.5) * 0.7 : random() * Math.PI * 2;
    walk([random() * SIZE, random() * SIZE], way, long[0] + random() * (long[1] - long[0]), 0.35 + 0.65 * random() ** 2, 2);
  }
  return lines;
}

function texture(canvas: HTMLCanvasElement, colour: boolean): CanvasTexture {
  const made = new CanvasTexture(canvas);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  made.needsUpdate = true;
  return made;
}

let maps: { map: CanvasTexture; normalMap: CanvasTexture } | null = null;

/** The slate's colour and its relief, made once. */
export function veined(): { map: CanvasTexture; normalMap: CanvasTexture } {
  if (maps) return maps;
  const [mottle, patch, grit] = [tiling(24, 13), tiling(5, 17), mulberry(19)];
  const veins = wandering(23, 30, [160, 620], 1.05);
  const cracks = wandering(29, 15, [70, 260], 0.9);
  const heights = new Float32Array(SIZE * SIZE);
  const colour = canvasOf(SIZE);
  const image = ctx2d(colour).createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const grain = grit();
      const cloud = 0.1 * (mottle(x, y) - 0.5) + 0.06 * (patch(y, x) - 0.5) + 0.1 * (grain - 0.5);
      const level = clamp(BODY + cloud + VEIN * veins[i] - CRACK * cracks[i], 0, 1);
      heights[i] = 0.4 * mottle(x, y) + 0.35 * veins[i] - 0.9 * cracks[i] + 0.22 * grain;
      image.data.set([level * 255, level * 253, level * 249, 255], i * 4);
    }
  }
  ctx2d(colour).putImageData(image, 0, 0);
  const relief = canvasOf(SIZE);
  const slopes = ctx2d(relief).createImageData(SIZE, SIZE);
  const height = (x: number, y: number): number => heights[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [dx, dy] = [height(x + 1, y) - height(x - 1, y), height(x, y + 1) - height(x, y - 1)];
      const long = Math.hypot(dx, dy, 1);
      slopes.data.set([(-dx / long * 0.5 + 0.5) * 255, (dy / long * 0.5 + 0.5) * 255, (0.5 / long + 0.5) * 255, 255], (y * SIZE + x) * 4);
    }
  }
  ctx2d(relief).putImageData(slopes, 0, 0);
  return (maps = { map: texture(colour, true), normalMap: texture(relief, false) });
}
