// The mortar, softened arrises, mineral veins and chipped edges all come from the same tiled relief.
// Keep the height field only while making the normals. Both rooms share the finished pairs.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Vec2 } from '../../engine/api/index.ts';
import { mulberry } from '../../util';

const N = 512;
const maps = new Map<boolean, { map: CanvasTexture; normalMap: CanvasTexture }>();

function texture(pixels: ImageData, colour: boolean): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  canvas.getContext('2d')!.putImageData(pixels, 0, 0);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  if (colour) map.colorSpace = SRGBColorSpace;
  return map;
}

function make(paving: boolean) {
  const random = mulberry(paving ? 417 : 514);
  const colour = new ImageData(N, N), normal = new ImageData(N, N);
  const stone = new Float32Array(N * N), height = new Float32Array(N * N);
  // Periodic value noise, with distinct scales for weather stains, tooling and grit.
  for (let grid = 4; grid <= 128; grid *= 2) {
    const table = Float32Array.from({ length: grid * grid }, () => random() - 0.5);
    const weight = 2.5 / Math.sqrt(grid);
    for (let y = 0; y < N; y++) {
      const v = y * grid / N, j = Math.floor(v), t = v - j;
      const a = j * grid, b = ((j + 1) % grid) * grid;
      for (let x = 0; x < N; x++) {
        const u = x * grid / N, i = Math.floor(u), s = u - i, next = (i + 1) % grid;
        stone[y * N + x] += weight * ((1 - t) * (table[a + i] * (1 - s) + table[a + next] * s)
          + t * (table[b + i] * (1 - s) + table[b + next] * s));
      }
    }
  }
  const rows = paving ? 3 : 6, cols = 3;
  const tones = Array.from({ length: rows * cols }, () => random() - 0.5);
  const grain = colour.data;
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
    const dust = random() - 0.5, cloud = stone[k];
    const v = (y + cloud * 2 + N) * rows / N;
    const row = Math.floor(v);
    const u = (x + stone[(k + 7169) % stone.length] * 2 + N) * cols / N + (paving ? 0 : row % 2 * 0.5);
    const col = Math.floor(u);
    const tint = tones[row % rows * cols + col % cols];
    const edge = Math.min((0.5 - Math.abs(v - row - 0.5)) * N / rows, (0.5 - Math.abs(u - col - 0.5)) * N / cols);
    const worn = Math.max(0, Math.min(1, (edge - 1.25 - dust - Math.max(0, cloud) * 2) / 4));
    const vein = Math.max(0, 1 - Math.abs(cloud + 0.14 + dust * 0.036) * 26);
    const pock = random() < 0.008 ? random() : 0;
    const value = 124 + 87 * worn + 32 * tint + cloud * 24 + dust * 18 + vein * 13 - pock * 62;
    const p = k * 4;
    grain[p] = value + tint * 11;
    grain[p + 1] = value - 3;
    grain[p + 2] = value - 6 - tint * 16;
    grain[p + 3] = 255;
    height[k] = worn * (2.5 + tint) + cloud * 0.85 + 0.12 * dust - pock * 0.65;
  }
  const data = normal.data;
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
    const dx = (height[y * N + (x + N - 1) % N] - height[y * N + (x + 1) % N]) * 0.5;
    const dy = (height[((y + 1) % N) * N + x] - height[((y + N - 1) % N) * N + x]) * 0.5;
    const s = 127 / Math.sqrt(1 + dx * dx + dy * dy);
    data[k * 4] = 128 + dx * s;
    data[k * 4 + 1] = 128 + dy * s;
    data[k * 4 + 2] = 128 + s;
    data[k * 4 + 3] = 255;
  }
  return { map: texture(colour, true), normalMap: texture(normal, false) };
}

export function masonry(paving: boolean, scale: number) {
  if (!maps.has(paving)) maps.set(paving, make(paving));
  return { ...maps.get(paving)!, normalScale: new Vec2(scale, scale), roughness: 0.91 };
}
