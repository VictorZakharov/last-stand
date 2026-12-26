// The ward and keep share a single texture per design, independent of how many props use it.
import { readCtx2d } from '../../core/textures';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { surfacePixels, surfaceSize, type Surface, WARD_PAINT } from './surfaces';
import { prepare } from './wardPrep';

const painted = new Map<Surface, CanvasTexture>();
let pending: Promise<void> | undefined;
const ready = new Map<Surface, ImageData>();

/** No worker needed in the studio. A failed or unsupported worker leaves the same paints for the page. */
export function paintAhead(): Promise<void> {
  return pending ??= prepare('paint').then((images) => {
    images?.forEach((image, k) => { if (!painted.has(WARD_PAINT[k])) ready.set(WARD_PAINT[k], image); });
  });
}

export function surface(kind: Surface): CanvasTexture {
  const kept = painted.get(kind);
  if (kept) return kept;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = surfaceSize(kind);
  const ctx = readCtx2d(canvas);
  ctx.putImageData(ready.get(kind) ?? surfacePixels(kind, ctx), 0, 0);
  ready.delete(kind);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  painted.set(kind, map);
  return map;
}
