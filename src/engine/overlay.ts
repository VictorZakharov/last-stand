// What the engine lays over its finished frame for the page (Bulwark's gpu/overlay.rs): the world's labels' atlas,
// each label's picture copied into it from the canvas it was painted on, and a row a label drawn in one instanced
// call after the grade, on the engine's own canvas (VictorZakharov/last-stand#973: three's canvas laid over the
// engine's for them, the browser blended a second canvas of the screen's pixels over the first each frame).
import { RUST, engineCanvas } from './index';
import { overChanged } from './frameChanged';

/** floats a row: its box on the screen (x, y, width, height, the engine's canvas's pixels), its slot's corners' uv,
 *  its share (Bulwark's `ROW_FLOATS`) */
export const OVERLAY_ROW = 9;

/** The engine's handle, none before it has started. */
const engine = () => RUST.bridge?.handle ?? null;

/** the engine's handle and the side its atlas was last made at (`overlayAtlas`, `overlayRepack`) */
let atlasMade: { handle: ReturnType<typeof engine>; side: number } = { handle: null, side: 0 };

/** The atlas `side` pixels square (made again, cleared, when that changes); false before the engine has started.
 *  Asked for as it is, nothing changes: marked a change each time, a paused frame whose label asked for it (the
 *  minimap's arrows, their sheet too tall for any slot, every frame) was drawn over the kept scene, never left as
 *  drawn (#1229). */
export function overlayAtlas(side: number): boolean {
  const handle = engine();
  if (!handle) return false;
  if (atlasMade.handle === handle && atlasMade.side === side) return true;
  atlasMade = { handle, side };
  overChanged('the atlas made');
  handle.overlay_atlas(side);
  return true;
}

/** The `w` by `h` pixels of `canvas` from `fromX`, `fromY` copied into the atlas at `x`, `y`; false if it can't be
 *  yet. */
export function overlayPaint(
  canvas: HTMLCanvasElement, fromX: number, fromY: number, w: number, h: number, x: number, y: number,
): boolean {
  overChanged('a text painted');
  return engine()?.overlay_paint(canvas, fromX, fromY, w, h, x, y) ?? false;
}

/** The atlas packed again on the GPU: made anew `side` pixels square, each of `moves` (from x, y, to x, y, width,
 *  height a picture) copied over from the old one; nothing else of it kept. */
export function overlayRepack(side: number, moves: Uint32Array): void {
  const handle = engine();
  overChanged('the atlas packed again');
  if (!handle) return;
  atlasMade = { handle, side };
  handle.overlay_repack(side, moves);
}

/**
 * The rows drawn over the engine's next frames: `count` of `rows`, each box in pixels of a frame `width` by `height`
 * (the page's frame, which it places by), drawn on the engine's canvas at its own size, the screen's pixels whatever
 * share of them the scene is drawn at (`drawRust`).
 */
export function overlayRows(rows: Float32Array, count: number, width: number, height: number): void {
  const handle = engine();
  const canvas = engineCanvas();
  if (!handle || !canvas) return;
  const sx = canvas.width / Math.max(1, width);
  const sy = canvas.height / Math.max(1, height);
  const used = rows.subarray(0, count * OVERLAY_ROW);
  if (sx !== 1 || sy !== 1) {
    for (let at = 0; at < used.length; at += OVERLAY_ROW) {
      used[at] *= sx;
      used[at + 1] *= sy;
      used[at + 2] *= sx;
      used[at + 3] *= sy;
    }
  }
  if (rowsChanged(used, canvas.width, canvas.height)) overChanged('the labels');
  handle.overlay_rows(used, canvas.width, canvas.height);
}

/** the rows and the canvas's size as last sent (`overlayRows`) */
let rowsSent = new Float32Array(0);
let sizeSent = '';

/** Whether `rows` on a canvas `width` by `height` differ from those last sent (kept as these). */
function rowsChanged(rows: Float32Array, width: number, height: number): boolean {
  const size = `${width}x${height}`;
  let same = size === sizeSent && rows.length === rowsSent.length;
  for (let at = 0; same && at < rows.length; at++) same = rows[at] === rowsSent[at];
  if (same) return false;
  rowsSent = rows.slice();
  sizeSent = size;
  return true;
}
