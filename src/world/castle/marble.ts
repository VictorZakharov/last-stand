// The great stair's marble: a warm white with soft clouds and a few thin grey-gold veins, painted as the castle is built.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { latticeFbm } from '../../core/patterns';

const SIZE = 512;
const WHITE = [226, 216, 198], CLOUD = [196, 186, 170], VEIN = [138, 124, 104];

/** The marble's colours, tiling. */
export function marbleMap(): CanvasTexture {
  const clouds = latticeFbm(3, 3, 5, 3), bend = latticeFbm(3, 3, 9, 4), run = latticeFbm(2, 2, 14, 4), fade = latticeFbm(4, 4, 21, 2);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE, v = y / SIZE;
      const cloud = Math.min(1, Math.max(0, (clouds(u, v) - 0.35) * 2));
      const off = Math.abs(run(u + 0.18 * (bend(u, v) - 0.5), v + 0.18 * (bend(v, u) - 0.5)) - 0.5);
      const vein = Math.max(0, 1 - off / 0.006) * Math.min(1, Math.max(0, (fade(u, v) - 0.38) * 4)) * 0.6;
      for (let c = 0; c < 3; c++) {
        const stone = WHITE[c] + (CLOUD[c] - WHITE[c]) * cloud;
        image.data[(y * SIZE + x) * 4 + c] = stone + (VEIN[c] - stone) * vein;
      }
      image.data[(y * SIZE + x) * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  return map;
}
