// Pictures kept of what the minimaps draw many of, each painted once and laid down with one `drawImage` from then on:
// the battleground's props (`minimapProps.ts`) and the village's trees (`villageMinimap.ts`). Painted afresh each
// time, one prop breaking traced every twig of every dead tree again (12,800 canvas calls, a frame of 94 to 114 ms),
// and each step of the village's zoom every leaf of its wood. Kept on the CPU, as what they're laid on is
// (`readCtx2d`).
import { keptByMaker } from '../core/canvasMaker';
import { canvasOf, readCtx2d } from '../core/textures';

/** Paints something round the origin, in metres. */
type Paint = (c: CanvasRenderingContext2D) => void;

interface Stamp {
  key: string;
  canvas: HTMLCanvasElement;
  /** from its corner to its middle (px) */
  half: number;
}

/** what a harness reads: how many stamps have been painted, and what it holds (`lab minimap --redraws --canary`):
 *  `off` paints everything afresh each time, `tight` keeps half of each picture, `short` repaints half of each patch
 *  of the battleground (`minimapArena.ts`) */
export const MINIMAP_STAMPS = { painted: 0, off: false, tight: false, short: false };

/** the parts of a pixel a stamp's middle is told apart by */
const SUBPIXELS = 256;

/** the stamps kept for what stays where it is, by their pixels a unit and the object they're of */
const placedStamps = keptByMaker(() => new Map<number, WeakMap<object, Stamp>>());
/** the stamps kept to be laid anywhere at any size, by the object they're of and their pixels a metre */
const looseStamps = keptByMaker(() => new Map<number, WeakMap<object, HTMLCanvasElement>>());

/** What `paint` draws round (`x`, `z`) of `c`'s units, no farther than `reach` of them and `spill` pixels, as `of`'s
 *  stamp: painted for its very pixels, so it's as sharp as painted there. `c` may be scaled and moved, not turned. */
export function layPlaced(c: CanvasRenderingContext2D, of: object, look: string, x: number, z: number, reach: number,
  spill: number, paint: Paint): void {
  if (MINIMAP_STAMPS.off) {
    paint(c);
    return;
  }
  const { a: scale, e, f } = c.getTransform();
  // (kept by where in its pixel its middle falls, so it's laid as it is on a part of the picture too)
  const middleX = Math.round((x * scale + e) * SUBPIXELS) / SUBPIXELS;
  const middleY = Math.round((z * scale + f) * SUBPIXELS) / SUBPIXELS;
  const pixelX = Math.floor(middleX);
  const pixelY = Math.floor(middleY);
  const tight = MINIMAP_STAMPS.tight ? 0.5 : 1;
  const key = `${look}|${middleX - pixelX}|${middleY - pixelY}|${tight}`;
  const placed = placedStamps();
  let kept = placed.get(scale);
  if (!kept) placed.set(scale, kept = new WeakMap());
  let stamp = kept.get(of);
  if (stamp?.key !== key) {
    const half = Math.ceil((reach * scale + spill) * tight) + 1;
    const canvas = canvasOf(half * 2, half * 2);
    const own = readCtx2d(canvas);
    own.setTransform(scale, 0, 0, scale, e - pixelX + half, f - pixelY + half);
    own.lineJoin = c.lineJoin;
    own.lineCap = c.lineCap;
    paint(own);
    stamp = { key, canvas, half };
    kept.set(of, stamp);
    MINIMAP_STAMPS.painted++;
  }
  c.save();
  c.resetTransform();
  c.drawImage(stamp.canvas, pixelX - stamp.half, pixelY - stamp.half);
  c.restore();
}

/** `of`'s stamp at `density` px a metre, `reach` m round its middle, painted by `paint` where there's none yet. */
export function looseStamp(of: object, density: number, reach: number, paint: Paint): HTMLCanvasElement {
  const loose = looseStamps();
  let kept = loose.get(density);
  if (!kept) loose.set(density, kept = new WeakMap());
  let canvas = kept.get(of);
  if (!canvas) {
    const side = Math.ceil(reach * 2 * density);
    canvas = canvasOf(side, side);
    const own = readCtx2d(canvas);
    own.translate(side / 2, side / 2);
    own.scale(density, density);
    own.lineJoin = own.lineCap = 'round';
    paint(own);
    kept.set(of, canvas);
    MINIMAP_STAMPS.painted++;
  }
  return canvas;
}
