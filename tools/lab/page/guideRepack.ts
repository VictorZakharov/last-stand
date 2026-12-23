// tools/lab guidewalk's repack held still: a guide page made whole, the atlas packed again on it, and the frame after
// held to the frame before, pixel for pixel. A repack moves each label's pixels to a slot of a fresh atlas on the GPU
// (`moveLabels` in src/ui/overlay/layer.ts, Bulwark's `overlay_repack`), and a move copied from the wrong place, or
// a panel left reading the old slot, shows on the page as words torn or gone.
import type { Lab, Pictured } from './lab';
import { bothShown, pixelsApart, whereApart, type Apart } from './framesApart';
import { drawnCanvas, webGpuPixels } from './pixels';
import { render } from '../../../src/core/renderer';
import { overChanged } from '../../../src/engine/frameChanged';
import { atlasPlant, atlasRepacks, repackNow } from '../../../src/ui/overlay/layer';

/** frames stepped before each read, for the page and the atlas to settle */
const SETTLE = 3;
/** the share of the frame's pixels that may differ (the grain and the like): a torn word is far more */
const MOST_DIFFER = 0.0005;

/** What a repack held still did to the frame. */
export interface RepackHeld {
  /** labels the repack moved on the GPU */
  moved: number;
  /** pixels apart from the frame before, and the frame's pixels */
  differ: number;
  total: number;
  /** where they are, the most any is, and that part of both frames where too many are */
  where: Apart['where'];
  most: number;
  shown: Pictured | null;
}

/** The frame as drawn now, read in the task that drew it. */
function frameNow(): ImageData {
  // (drawn in this task, to be read in it: a still frame with nothing changed is left as drawn)
  overChanged('the lab');
  render();
  const canvas = drawnCanvas();
  return webGpuPixels({ left: 0, top: 0, width: canvas.width, height: canvas.height });
}

/** The page shown now held through a repack, the clock stood still; `offBy` px is the canary's move off its label. */
export async function repackHeld(lab: Lab, offBy: number): Promise<RepackHeld> {
  window.__labClock.flow(false);
  try {
    await lab.step(SETTLE);
    const before = frameNow();
    const movedBefore = atlasRepacks.moved;
    atlasPlant.moveOff = offBy;
    repackNow();
    await lab.step(SETTLE);
    const after = frameNow();
    const total = before.width * before.height;
    const { count: differ, where, most } = pixelsApart(before, after);
    const shown = where && differ > total * MOST_DIFFER
      ? bothShown('a still page before and after a repack', ['before', before], ['after', after], where)
      : null;
    return { moved: atlasRepacks.moved - movedBefore, differ, total, where, most, shown };
  } finally {
    atlasPlant.moveOff = 0;
    window.__labClock.flow(true);
  }
}

/** The line it reads as, and its problem where the frame changed or nothing moved. */
export function repackLine(held: RepackHeld): { line: string; problem: string | null } {
  const share = held.differ / held.total;
  const line = `a repack on a still page: ${held.moved} labels moved, ${held.differ} pixels changed`
    + ` (${(share * 100).toFixed(3)}% of the frame${whereApart(held)})`;
  if (held.moved === 0) return { line, problem: 'a repack on a still page moved no label' };
  if (share > MOST_DIFFER) return { line, problem: `a repack changed the frame: ${line}` };
  return { line, problem: null };
}
