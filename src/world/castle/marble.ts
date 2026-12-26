// The keep's marble: a warm white in soft clouds, fine grey-brown veins running through it and fading out, hairlines off
// them. Painted once, as the first thing that shows it is built, and shared by every stone cut of it.
import { latticeFbm } from '../../core/patterns';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';

/** the picture's side, and the side of the coarse grid its soft fields are worked out on (px) */
const SIZE = 1024, COARSE = 256;
const WHITE = [229, 220, 204], CLOUD = [206, 197, 182], VEIN = [142, 131, 117];

/** A soft tiling field worked out coarsely, read between its points: the veins' lines are cut from it at full size, so
 *  they stay sharp. */
function soft(field: (u: number, v: number) => number): (x: number, y: number) => number {
  const kept = new Float32Array(COARSE * COARSE);
  for (let k = 0; k < kept.length; k++) kept[k] = field((k % COARSE) / COARSE, Math.floor(k / COARSE) / COARSE);
  const step = COARSE / SIZE;
  return (x, y) => {
    const [across, down] = [x * step, y * step];
    const [left, top] = [Math.floor(across), Math.floor(down)];
    const [right, low] = [(left + 1) % COARSE, ((top + 1) % COARSE) * COARSE];
    const [a, b] = [across - left, down - top];
    const row = top * COARSE;
    return (kept[row + left] * (1 - a) + kept[row + right] * a) * (1 - b) + (kept[low + left] * (1 - a) + kept[low + right] * a) * b;
  };
}

let made: CanvasTexture | null = null;

/** The marble's colours, tiling. */
export function marbleMap(): CanvasTexture {
  if (made) return made;
  const bend = latticeFbm(3, 3, 9, 4), run = latticeFbm(2, 2, 14, 4), thread = latticeFbm(5, 5, 33, 3);
  const bent = (u: number, v: number, by: number): readonly [number, number] => [u + by * (bend(u, v) - 0.5), v + by * (bend(v, u) - 0.5)];
  const clouds = soft(latticeFbm(3, 3, 5, 3)), fade = soft(latticeFbm(4, 4, 21, 2));
  const veins = soft((u, v) => run(...bent(u, v, 0.2))), hairs = soft((u, v) => thread(...bent(u, v, 0.12)));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(SIZE, SIZE);
  let grain = 7;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cloud = Math.min(1, Math.max(0, (clouds(x, y) - 0.35) * 2));
      const shown = Math.min(1, Math.max(0, (fade(x, y) - 0.42) * 3));
      const off = Math.abs(veins(x, y) - 0.5), hair = Math.abs(hairs(x, y) - 0.5);
      // (a line a few hairs wide, and only a breath of its colour about it: broad and soft it read as a coffee stain)
      const vein = shown * (0.5 * Math.max(0, 1 - off / 0.0035) + 0.11 * Math.max(0, 1 - off / 0.035) ** 2)
        + (1 - shown) * 0.2 * Math.max(0, 1 - hair / 0.004) * cloud;
      grain = (Math.imul(grain, 1103515245) + 12345) & 0x7fffffff;
      const speck = ((grain >> 16) % 7) - 3;
      for (let c = 0; c < 3; c++) {
        const stone = WHITE[c] + (CLOUD[c] - WHITE[c]) * cloud + speck;
        image.data[(y * SIZE + x) * 4 + c] = stone + (VEIN[c] - stone) * vein;
      }
      image.data[(y * SIZE + x) * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  made = new CanvasTexture(canvas);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.colorSpace = SRGBColorSpace;
  return made;
}
