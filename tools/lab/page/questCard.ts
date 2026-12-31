// tools/lab `quest`: the hunt's card as the player sees it (issue #929), read off the engine's frame. The card was
// read off the page (`#quest`'s words and classes) while the page's card stood out of sight in the minimap's column
// (`.kit-mirror`, #973): the check passed at every step and no player ever saw the card (from play). The kit draws
// it now (`ui/questPanel.ts`), and it's read where it's drawn: its box as laid out, inside the window, and the frame
// there with the card shown against the frame a step after with it hidden, the pixels it changes counted (its dark
// fill over a lit wall, its words over a dark room). Counted as its gold words alone, a phone's card over the
// library's lit gold wall read fewer gold pixels than the wall without it. Its canary hides the drawn card for the
// shown read: what it reads then is no card at all. The world moves between the frames (the grass, the lamps'
// flicker, particles), so a third frame without the card says how much of the box changes with no card at all, and
// the card must change more than that.
import type { Lab } from './lab';
import { readOpaque } from './pixels';
import { changedPixels } from './changedPixels';
import { labelsWaiting } from '../../../src/ui/kit/kitCounts';
import { QUEST_CARD, questCardDrawn } from '../../../src/ui/questPanel';

/** the fewest pixels the card must change on the frame where it's drawn (its words alone are a thousand and more) */
export const LEAST_CHANGED = 300;
/** the most frames given to paint the card's words after it shows */
const PAINT_MOST = 20;

/** The card as read off the frame: whether it's seen, the pixels it changes against the frame without it, its box. */
export interface CardSeen {
  seen: boolean;
  changed: number;
  /** the pixels the world changes there with no card, between two frames */
  moving: number;
  box: { x: number; y: number; w: number; h: number } | null;
}

/** Frames stepped until the kit has painted every word waiting, at most `PAINT_MOST`. */
export async function painted(lab: Lab): Promise<void> {
  let frames = 0;
  do {
    await lab.step(1);
    frames++;
  } while (labelsWaiting() && frames < PAINT_MOST);
}

/** Whether `box` lies whole inside the window. */
export const inWindow = (box: { x: number; y: number; w: number; h: number }): boolean =>
  box.x >= 0 && box.y >= 0 && box.x + box.w <= innerWidth + 0.5 && box.y + box.h <= innerHeight + 0.5;

/** The card as the frame shows it now. `hideForCanary`: the drawn card hidden for the shown read, which must then
 *  read as no card. */
export async function cardOnScreen(lab: Lab, hideForCanary = false): Promise<CardSeen> {
  await painted(lab);
  const box = questCardDrawn();
  if (!box || box.w < 1 || box.h < 1) return { seen: false, changed: 0, moving: 0, box: null };
  const area = { left: box.x, top: box.y, width: box.w, height: box.h };
  const held = QUEST_CARD.hidden;
  QUEST_CARD.hidden = hideForCanary;
  await painted(lab);
  const shown = readOpaque(area);
  QUEST_CARD.hidden = true;
  await lab.step(1);
  const without = readOpaque(area);
  await lab.step(1);
  const again = readOpaque(area);
  QUEST_CARD.hidden = held;
  await painted(lab);
  const changed = changedPixels(shown, without);
  const moving = changedPixels(without, again);
  return { seen: changed - moving >= LEAST_CHANGED && inWindow(box), changed, moving, box };
}

/** The card's reading in a line. */
export function cardLine(where: string, card: CardSeen): string {
  const box = card.box;
  const at = box ? ` at ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.w)}x${Math.round(box.h)}` : '';
  return `card ${where}: ${card.seen ? 'drawn' : 'NOT DRAWN'} (${card.changed} pixels of the frame changed, ` +
    `${card.moving} by the world alone${at})`;
}

/** What's wrong with the card's reading where it must show: none when it's seen, the canary's own when it's planted
 *  (and its miss when it's seen through the plant). */
export function cardProblems(where: string, card: CardSeen, canary: boolean): string[] {
  if (canary) {
    return card.seen
      ? [`quest: the card hidden ${where} went unseen (canary missed)`]
      : [`quest: the card not drawn ${where} (canary)`];
  }
  return card.seen ? [] : [`quest: the card not drawn on the screen ${where}`];
}
