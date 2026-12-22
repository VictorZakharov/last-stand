// How the faces of the Hollow Husk's crystals glow.
import type { CanvasTexture } from '../../../../engine/api/index.ts';
import { canvasOf, readCtx2d, toTexture } from '../../../../core/textures';

let glow: CanvasTexture | null = null;

/** How a crystal's faces glow: across, face by face, from dull to bright; down, brightest near its root, where the
 *  light in it comes from, dimming to a clear point. */
export function shardGlow(): CanvasTexture {
  if (glow) return glow;
  const [wide, high] = [16, 64];
  const canvas = canvasOf(wide, high);
  const g = readCtx2d(canvas);
  for (let y = 0; y < high; y++) {
    const up = 1 - y / (high - 1);   // (v 0 is the picture's foot)
    const light = 0.1 + 0.9 * Math.max(0, 1 - Math.abs(up - 0.16) / 0.7) ** 1.5;
    for (let x = 0; x < wide; x++) {
      const level = Math.round(255 * light * (0.12 + 0.88 * (x / (wide - 1)) ** 1.4));
      g.fillStyle = `rgb(${level},${level},${level})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  const made = toTexture(canvas, true, 1);
  glow = made;
  return made;
}
