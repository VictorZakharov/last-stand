// The drags and right clicks of `lab village`'s item checks (villageDrag.ts) as they're made and timed: a drop's own
// work, the slowest of the frames after it by the browser's clock, and how the kit left the stash's cells. A frame
// past its limit is a hitch a player sees only if the game makes it: another program holding the machine makes one
// too, and on a lent PC with other jobs running a swap's slowest frame read 59 to 114 ms where the chest open and
// still read 61. So a swap past the limit is made again (`overEveryTime`): the game's own cost is there each time.
import { boxOf } from './lab';
import type { Lab, PagePoint } from './lab';
import { panelsDrawn, takenSaid } from './panelsTaken';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { kitSent, panelsRemoved } from '../../../src/ui/kit/kitCounts';

/** how far the mouse moves off its press before the drag's way to its target (css px): past the kit's threshold */
export const PULL = 14;

/** the frames timed after a drop, and the most the slowest of them may take (ms): a hitch a player sees. With 54
 *  items held it was 24 to 28 on this PC, 13 to 17 of it the kit making every cell's panel again as the stash's list
 *  of cells changed; with the cells' panels kept (`followKeyed` in ui/kit/sheet.ts) it's 17 to 19 */
const FRAMES_AFTER = 8;
/** Maximum duration of an item interaction frame in milliseconds. */
export const FRAME_MOST_MS = 30;
/** the most panels a swap may take away and make again: only the item moving in or out of the stash and the changed
 *  equipment slot's icon (5 to 9 as it stands; with `#equip` and `.sitem.up` marks rebuilt, 44 to 61; with the whole
 *  stash rebuilt, 378) */
export const PANELS_MOST = 30;
/** the least a part of a frame takes to be named (ms) */
const PART_NAMED_MS = 1;

/** Read elapsed time independently of the lab’s simulation clock. */
export const realNow = (): number => window.__labClock.realNow();

/** the least width and height (css px) a stash cell may be drawn at: read off an unlaid `#inventory` (e.g.
 *  `.menu-right` starting `display: none` on a sideways phone), cells past #0 collapsed to 0 px (2 px with their
 *  border) when `widthReads.ts` skipped first-layout wakeups */
export const CELL_LEAST_PX = 16;

/** A drop as it was timed: the drop's own work (the page's handlers, in the mouse's release), the slowest of the
 *  frames after it and that frame's parts. */
export interface DropTimed {
  drop: number;
  slowest: number;
  parts: string;
  /** the panels the kit took away for it, and how many times it sent the engine anything (a panel made, a style, a
   *  look, a picture, a move) */
  removed: number;
  sent: number;
  /** whose panels those taken away were (`panelsTaken.ts`) */
  taken: string;
  /** the stash's cells read as drawn, how many stand before the cell before them, and how many are collapsed */
  cells: number;
  outOfOrder: number;
  collapsed: number;
}

/** The stash's cells as drawn against their order on the page: how many were read, how many stand before the
 *  one before them (row by row, left to right), and how many are drawn narrower or shorter than `CELL_LEAST_PX`. The
 *  kit keeps a cell's panel as the list changes and moves it to its new place: one left where it was shows an item in
 *  another's cell, and one settled off an unlaid `#inventory` collapses to its border alone. */
export function cellsInOrder(): { cells: number; outOfOrder: number; collapsed: number } {
  const cells = [...document.querySelectorAll('#inventory > .sitem')];
  let outOfOrder = 0;
  let collapsed = 0;
  let last = { x: -Infinity, y: -Infinity };
  for (const cell of cells) {
    const box = boxOf(cell);
    if (box.width < CELL_LEAST_PX || box.height < CELL_LEAST_PX) collapsed++;
    const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const below = at.y > last.y + 1;
    const beside = Math.abs(at.y - last.y) <= 1 && at.x > last.x;
    if (!below && !beside) outOfOrder++;
    last = at;
  }
  return { cells: cells.length, outOfOrder, collapsed };
}

/** What a drop took, said in a few words. */
export function timedSaid(timed: DropTimed): string {
  return `its drop ${timed.drop.toFixed(1)} ms, the slowest frame after ${timed.slowest.toFixed(1)} ms `
    + `(${timed.parts}); `
    + `${timed.removed} panels taken away (${timed.taken}), ${timed.sent} sent to the engine; `
    + `${timed.outOfOrder} of the stash's ${timed.cells} cells out of their order, ${timed.collapsed} collapsed`;
}

/** Time `FRAMES_AFTER` frames after an action (or idle), returning the slowest frame and its named parts, plus the
 *  median frame time. */
export async function timeFrames(lab: Lab): Promise<{ median: number; slowest: number; parts: string }> {
  const times: number[] = [];
  let slowest = 0;
  let parts = '';
  for (let frame = 0; frame < FRAMES_AFTER; frame++) {
    const began = realNow();
    await lab.step(1);
    const took = realNow() - began;
    times.push(took);
    if (took > slowest) {
      const named = lastFrameParts().filter((part) => part.ms >= PART_NAMED_MS);
      slowest = took;
      parts = `frame ${frame + 1}: ${named.map((part) => `${part.name} ${part.ms.toFixed(1)}`).join(', ')}`;
    }
    // (the browser let go between frames, as a player's game lets it)
    await window.__labClock.realFrame();
  }
  times.sort((a, b) => a - b);
  return { median: times[Math.floor(times.length / 2)], slowest, parts };
}

/** The mouse pressed on `from`, pulled off its press and moved to `to`, and let go there, as a player drags; the
 *  drop and the frames after it timed by the browser's clock. */
export async function dragged(lab: Lab, from: PagePoint, to: PagePoint): Promise<DropTimed> {
  await lab.mouseDown(from);
  await lab.mouseTo({ x: from.x + PULL, y: from.y });
  await lab.mouseTo({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  await lab.mouseTo(to);
  const drawnBefore = panelsDrawn();
  const removedBefore = panelsRemoved();
  const sentBefore = kitSent();
  const released = realNow();
  await lab.mouseUp(to);
  const drop = realNow() - released;
  const frames = await timeFrames(lab);
  return {
    drop,
    slowest: frames.slowest,
    parts: frames.parts,
    removed: panelsRemoved() - removedBefore,
    taken: takenSaid(drawnBefore),
    sent: kitSent() - sentBefore,
    ...cellsInOrder(),
  };
}

/** A real right-click at `at` (steady-state equip/unequip), timed like `dragged`. */
export async function rightClicked(lab: Lab, at: PagePoint): Promise<DropTimed> {
  await lab.mouseTo(at);
  const drawnBefore = panelsDrawn();
  const removedBefore = panelsRemoved();
  const sentBefore = kitSent();
  const began = realNow();
  await lab.mouseDown(at, 'right');
  await lab.mouseUp(at, 'right');
  const drop = realNow() - began;
  const frames = await timeFrames(lab);
  return {
    drop,
    slowest: frames.slowest,
    parts: frames.parts,
    removed: panelsRemoved() - removedBefore,
    taken: takenSaid(drawnBefore),
    sent: kitSent() - sentBefore,
    ...cellsInOrder(),
  };
}

/** how many times more a swap past its frames' limit is made */
export const MADE_AGAIN = 2;

/** The least of the slowest frames of one drop's makings: what the game itself takes. */
export function leastSlowest(makings: readonly (DropTimed | null)[]): number {
  return Math.min(...makings.map((timed) => timed?.slowest ?? 0));
}

/** Whether one drop held a frame past the limit every time it was made. */
export const overEveryTime = (makings: readonly (DropTimed | null)[]): boolean => leastSlowest(makings) > FRAME_MOST_MS;
