// The ward and keep share a single texture per design, independent of how many props use it.
import { readCtx2d } from '../../core/textures';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { surfacePixels, surfaceSize, type Surface, WARD_PAINT } from './surfaces';
import { prepare } from './wardPrep';
import { hedgePaint } from './hedgePaint';

let hedge: ImageData[] | undefined;
let waitingHedge: (() => void) | undefined;
export function fillHedge(colour: CanvasRenderingContext2D, normal: CanvasRenderingContext2D): void {
  const fill = () => {
    if (hedge?.length === 2) {
      colour.putImageData(hedge[0], 0, 0);
      normal.putImageData(hedge[1], 0, 0);
      hedge = undefined;
    } else hedgePaint(colour, normal);
  };
  if (pending && !finished) waitingHedge = fill;
  else fill();
}

const painted = new Map<Surface, CanvasTexture>();
let pending: Promise<void> | undefined;
const ready = new Map<Surface, ImageData>();
const waiting = new Map<Surface, (pixels?: ImageData) => void>();
let finished = false;

/** No worker needed in the studio. A failed or unsupported worker leaves the same paints for the page. */
export function paintAhead(): Promise<void> {
  return pending ??= prepare('paint').then((images) => {
    finished = true;
    WARD_PAINT.forEach((kind, k) => {
      const fill = waiting.get(kind), image = images?.[k];
      if (fill) fill(image);
      else if (image && !painted.has(kind)) ready.set(kind, image);
    });
    waiting.clear();
    hedge = images?.slice(WARD_PAINT.length);
    waitingHedge?.();
    waitingHedge = undefined;
  });
}

export function surface(kind: Surface): CanvasTexture {
  const kept = painted.get(kind);
  if (kept) return kept;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = surfaceSize(kind);
  const ctx = readCtx2d(canvas);
  const map = new CanvasTexture(canvas);
  const fill = (pixels?: ImageData): void => {
    ctx.putImageData(pixels ?? surfacePixels(kind, ctx), 0, 0);
    map.needsUpdate = true;
  };
  // Geometry needs the material identity now, the pixels only at upload.
  if (pending && !finished && WARD_PAINT.includes(kind)) waiting.set(kind, fill);
  else fill(ready.get(kind));
  ready.delete(kind);
  if (kind !== 'lancets' && kind !== 'rose') map.wrapS = map.wrapT = RepeatWrapping;
  if (kind === 'straw' || kind === 'velvet') map.anisotropy = 8;
  map.colorSpace = SRGBColorSpace;
  painted.set(kind, map);
  return map;
}
