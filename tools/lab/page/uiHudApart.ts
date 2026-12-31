// tools/lab ui `hudApart` and `hudApartTouch`: the run's HUD at its choice after a wave, every part of it clear of
// every other where it's drawn (the engine's panels read where the kit draws them). The run is held at its choice as
// a wave's clearing leaves it (`lab.holdChoice`), so what shows between waves shows too (on touch the Bag button,
// which moves pause and full screen in from the minimap), with the performance overlay open and the skill bar.
// On the owner's phone held sideways (832x384@3.75, its scene at Very low 1560x720 @1.88) the choice lay over the Bag
// and full screen buttons: `decisionTouch` read the choice against the corners with the run in its countdown, where
// the Bag row never shows, and against no part it doesn't list.
// A canary: the choice made as wide as the window, which must be found over the parts beside it.
import { G } from '../../../src/state';
import { showDecision } from '../../../src/ui/hud';
import { setPerfHud } from '../../../src/ui/perfHud';
import { makeItem } from '../../../src/loot/items';
import type { Item, RarityId } from '../../../src/types';
import { boxOf, kitDrawsItself, seenOf, type Lab } from './lab';
import { closeDecision, unfolded } from './uiDecision';
import { mouseBack, touchMode } from './uiTouch';
import { boxText, type Found } from './uiKit';

/**
 * The HUD's parts that must lie clear of each other (each element a selector matches is a part of its own): the
 * choice, the bars and skills, the minimap's column, the corner buttons, the Bag row, the overlays down the left.
 * The minimap's zoom buttons stand on its bezel by design, and the wave's badge is what the choice unfolds from.
 */
const PARTS = [
  '#decision', '#bottombar', '#buffs', '#party', '#frenzy',
  '#minimap', '#spoils', '#training', '#quest',
  '#btn-view', '#btn-pause', '#btn-full', '#btn-scores', '#touch-village button', '#touch-skills > *',
  '#perf', '#net', '#blog',
];
/** how far two boxes may share an edge's rounding (css px) and still count as apart */
const TOUCHING_PX = 0.5;
/** the run's bag as the owner's phone showed it: an epic, a magic and a common */
const BAG: RarityId[] = ['epic', 'magic', 'common'];
/** frames run once it's all shown, for the panels that follow the page to stand */
const SETTLE_FRAMES = 4;
/** the choice's width the canary sets (px of the HUD's layout, which the drawn choice follows): past any window */
const CANARY_WIDTH = '4000px';
/** the problem the canary must raise: the widened choice over another part (said either way round) */
export const APART_CANARY = { name: 'the widened choice:', what: 'the choice as wide as the window' };

/** What the state set and must put back. */
let heldBag: Item[] | null = null;

/** The run at its choice after a wave, the performance overlay open; on touch, the page in touch mode first. */
async function open(lab: Lab, touch: boolean): Promise<void> {
  const run = G.run;
  if (!run) throw new Error('hudApart: no run');
  if (touch) await touchMode(lab);
  heldBag = run.bag;
  lab.holdChoice(true);
  run.bag = BAG.map((rarity) => makeItem({ slot: 'weapon', rarity }));
  setPerfHud(true, false);
  await lab.step(1);
  showDecision();
  await unfolded(lab);
  await lab.step(SETTLE_FRAMES);
}

/** The desktop's state opened. */
export const openHudApart = (lab: Lab): Promise<void> => open(lab, false);
/** The touch state opened. */
export const openHudApartTouch = (lab: Lab): Promise<void> => open(lab, true);

/** All put away again: the choice, the overlay, the run's countdown and bag as the set-up had them, the mouse back. */
export async function closeHudApart(lab: Lab): Promise<void> {
  closeDecision();
  setPerfHud(false, false);
  lab.holdChoice(false);
  if (heldBag && G.run) G.run.bag = heldBag;
  heldBag = null;
  await mouseBack(lab);
  await lab.step(SETTLE_FRAMES);
}

/** A part's shape on the screen: its box, and whether it's round (a circle in its box: the skill buttons). */
export interface Shape { box: DOMRect; round: boolean }

/** Whether two boxes share more of the screen than their edges' rounding. */
function boxesOverlap(one: DOMRect, other: DOMRect): boolean {
  const across = Math.min(one.right, other.right) - Math.max(one.left, other.left);
  const down = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
  return across > TOUCHING_PX && down > TOUCHING_PX;
}

/** How far a point lies from a box (0 inside it). */
function distanceToBox(x: number, y: number, box: DOMRect): number {
  const outX = Math.max(box.left - x, 0, x - box.right);
  const outY = Math.max(box.top - y, 0, y - box.bottom);
  return Math.hypot(outX, outY);
}

/** Whether two parts share more of the screen than their edges' rounding, a round one read as its circle (the
 *  skill buttons' arc: their boxes' corners meet where the buttons don't). */
export function overlapping(one: Shape, other: Shape): boolean {
  if (!boxesOverlap(one.box, other.box)) return false;
  if (!one.round && !other.round) return true;
  const [circle, rest] = one.round ? [one, other] : [other, one];
  const middleX = circle.box.x + circle.box.width / 2;
  const middleY = circle.box.y + circle.box.height / 2;
  const radius = circle.box.width / 2;
  if (!rest.round) return distanceToBox(middleX, middleY, rest.box) < radius - TOUCHING_PX;
  const restX = rest.box.x + rest.box.width / 2;
  const restY = rest.box.y + rest.box.height / 2;
  return Math.hypot(middleX - restX, middleY - restY) < radius + rest.box.width / 2 - TOUCHING_PX;
}

/** A part named for a report: its id, else what it's in and its class or its words. */
function named(part: Element): string {
  if (part.id) return `#${part.id}`;
  const within = part.parentElement?.closest('[id]');
  const words = (part.textContent ?? '').trim().slice(0, 16);
  const kind = part.classList[0] ? `.${part.classList[0]}` : part.tagName.toLowerCase();
  const own = words ? `${kind} "${words}"` : kind;
  return within ? `#${within.id} ${own}` : own;
}

/** A part shown and its shape where it's drawn. */
interface Shown extends Shape { part: Element }

/** Whether `part` is shown: where the kit draws it, only if it draws a panel in its own place (the training's and
 *  the quest's page cards, kept out of sight in a run, read as the minimap's whole column round them). */
function shownPart(part: Element): boolean {
  if (!seenOf(part)) return false;
  return !part.closest('.kit-mirror') || kitDrawsItself(part);
}

/** Whether `part` is drawn round: a circle as wide as its box. */
function roundPart(part: Element, box: DOMRect): boolean {
  const radius = parseFloat(getComputedStyle(part).borderTopLeftRadius);
  return Math.abs(box.width - box.height) < 1 && radius >= (part as HTMLElement).offsetWidth / 2 - 0.5;
}

/** Every part of `PARTS` shown, with its shape (none of no size). */
function partsShown(): Shown[] {
  const parts = [...document.querySelectorAll(PARTS.join(', '))].filter(shownPart);
  return parts
    .map((part) => ({ part, box: boxOf(part) }))
    .filter(({ box }) => box.width >= 1 && box.height >= 1)
    .map(({ part, box }) => ({ part, box, round: roundPart(part, box) }));
}

/** Each pair of shown parts that lie over each other (one inside the other aside), as problems. */
function overlapsOf(shown: Shown[]): string[] {
  const found: string[] = [];
  for (let first = 0; first < shown.length; first++) {
    for (let second = first + 1; second < shown.length; second++) {
      const one = shown[first];
      const other = shown[second];
      const nested = one.part.contains(other.part) || other.part.contains(one.part);
      if (nested || !overlapping(one, other)) continue;
      found.push(`hudApart: ${named(one.part)} over ${named(other.part)}`);
    }
  }
  return found;
}

/** The parts' boxes and their overlaps: lines and problems. */
function apartFound(): Found {
  const shown = partsShown();
  const lines = shown.map(({ part, box }) => {
    const at = { x: box.x, y: box.y, w: box.width, h: box.height };
    return `  ${named(part)}: ${boxText(at)}`;
  });
  const problems = overlapsOf(shown);
  if (!shown.some(({ part }) => part.id === 'decision'))
    problems.push("hudApart: the choice after a wave isn't shown");
  if (!shown.some(({ part }) => part.id === 'perf')) problems.push("hudApart: the performance overlay isn't shown");
  return { lines, problems };
}

/** The HUD checked; with the canary, again with the choice as wide as the window, which must be found. */
export async function hudApartShown(canary: boolean, lab: Lab): Promise<Found> {
  const found = apartFound();
  if (!canary) return found;
  const mirror = document.getElementById('decision')!;
  mirror.style.width = CANARY_WIDTH;
  // (the choice drawn by the engine follows its page's width the next frame)
  await lab.step(2);
  const planted = apartFound();
  mirror.style.width = '';
  await lab.step(2);
  const choice = planted.lines.filter((line) => line.includes('#decision')).map((line) => `  canary's${line}`);
  const widened = planted.problems
    .filter((problem) => problem.includes('#decision'))
    .map((problem) => problem.replace('hudApart:', 'hudApart: the widened choice:'));
  return { lines: [...found.lines, ...choice], problems: [...found.problems, ...widened] };
}
