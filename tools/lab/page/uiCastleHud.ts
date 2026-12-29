// tools/lab ui `castleHud` and `castleHudTouch`: Highwarden's minimap at the room of the keep whose name is the
// longest: the map and its title drawn, each within the window, the title's words inside its own box and none of
// the corner's controls over another. Its canary makes the title's box as wide as the window.
import { minimapColumnPanels } from '../../../src/ui/minimapColumn';
import { uiScales } from '../../../src/ui/scale';
import { boxOf as drawnBox, type Lab } from './lab';
import { castleStands, goToCastleStand, paintedWhole } from './minimapCastleStands';
import { outOfRooms } from './roomsEntered';
import { plantsCaught, type Found } from './uiKit';

/** the canary's problem, and what it plants */
const CANARY = { name: 'the title reaches past the window', what: 'the title as wide as the window' };
/** the room he's stood in, and its title: no room of the castle has a longer one (`names.ts`) */
const STAND = 'Highwarden, the upper rooms';
/** what must lie clear of each other, those a screen shows */
const PARTS = ['#minimap', '#touch-village', '#bottombar', '#btn-pause', '#btn-view'];
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of every control) */
const TAP_AT = { x: 0.4, y: 0.45 };
/** frames for the touch controls to show */
const SHOW_FRAMES = 15;
/** frames for the canary's title to be laid out */
const PLANT_FRAMES = 3;
/** how far a drawn box may pass another's edge (css px): the kit lays out in the frame's own pixels */
const SLACK = 1;

/** whether this screen shows a title (a short one has none, the village's neither): its canary is looked for there
 *  alone */
let titled = false;

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/** The hero in the castle's upper rooms, their map painted; with `touch` the page in touch mode. */
export async function openCastleHud(lab: Lab, touch: boolean): Promise<void> {
  if (touch && !document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
  }
  lab.player.walkTo = null;
  await goToCastleStand(lab, castleStands().find(({ name }) => name === STAND)!);
  await paintedWhole(lab);
  await lab.step(SHOW_FRAMES);
}

/** Out of the castle for the states after. */
export async function closeCastleHud(lab: Lab): Promise<void> {
  outOfRooms();
  await lab.step(SHOW_FRAMES);
}

/** `selector`'s boxes as drawn: its children's for the touch buttons', whose parent is wider than what it shows. */
function boxesOf(selector: string): Box[] {
  const shown = { visibilityProperty: true, opacityProperty: true };
  const element = document.querySelector<HTMLElement>(selector);
  if (!element?.checkVisibility(shown)) return [];
  const parts = selector === '#touch-village' ? [...element.children] : [element];
  return parts
    .filter((part) => part.checkVisibility(shown))
    .map((part) => drawnBox(part))
    .filter((box) => box.width >= 1 && box.height >= 1);
}

/** Whether `box` reaches past the window. */
const pastWindow = (box: Box): boolean =>
  box.left < -SLACK || box.top < -SLACK || box.right > innerWidth + SLACK || box.bottom > innerHeight + SLACK;

/** Whether two boxes overlap by more than the slack. */
const overlap = (a: Box, b: Box): boolean =>
  a.left < b.right - SLACK && b.left < a.right - SLACK && a.top < b.bottom - SLACK && b.top < a.bottom - SLACK;

/** The title as drawn: what it says, its box and its words' own width (css px, as the box's: the kit lays the
 *  column out in px of the HUD). */
function titleDrawn(): { words: string; box: Box; own: number; drawn: number } | null {
  const panel = minimapColumnPanels()?.title;
  const rect = panel?.rect();
  if (!panel || !rect || rect.w < 1 || !panel.seen) return null;
  const box = { left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h };
  const own = panel.wordsWide === null ? rect.w : panel.wordsWide * uiScales.hud;
  return { words: panel.words.map(({ text }) => text).join(''), box, own, drawn: rect.w };
}

/** The HUD checked as it stands, or with the canary's plant. */
export async function castleHudShown(canary: boolean, lab: Lab): Promise<Found> {
  const title = minimapColumnPanels()?.title;
  if (!canary || !title) return partsFound();
  title.style({ width: innerWidth * 1.1 });
  await lab.step(PLANT_FRAMES);
  try {
    return partsFound();
  } finally {
    title.style({ width: 'auto' });
    await lab.step(PLANT_FRAMES);
  }
}

/** The canary's plant looked for in what the check found. */
export const castleHudCanary = (found: Found, state: string): Found =>
  plantsCaught(found, state, titled ? [CANARY] : []);

/** The minimap and its title against the window and the corner's other controls. */
function partsFound(): Found {
  const found: Found = { lines: [], problems: [] };
  const say = (problem: string): number => found.problems.push(`castleHud: ${problem}`);
  const boxes = PARTS.map((selector) => ({ selector, boxes: boxesOf(selector) }));
  for (const { selector, boxes: drawn } of boxes) {
    if (drawn.some(pastWindow)) say(`${selector} reaches past the window`);
  }
  for (const [nth, first] of boxes.entries()) {
    for (const second of boxes.slice(nth + 1)) {
      const met = first.boxes.some((a) => second.boxes.some((b) => overlap(a, b)));
      if (met) say(`${first.selector} lies over ${second.selector}`);
    }
  }
  const [map] = boxes[0].boxes;
  if (!map) say('no minimap shown');
  else found.lines.push(`  the minimap ${(map.right - map.left).toFixed(0)} px across at ${map.left.toFixed(0)}`);
  const title = titleDrawn();
  titled = !!title;
  if (!title) {
    found.lines.push('  no title on this screen');
    return found;
  }
  const { words, box, own, drawn } = title;
  found.lines.push(`  "${words}" ${drawn.toFixed(0)} px at ${box.left.toFixed(0)}, ${box.top.toFixed(0)}`);
  if (pastWindow(box)) say('the title reaches past the window');
  if (own > drawn + SLACK) say(`the title's words squeezed, ${own.toFixed(0)} px in ${drawn.toFixed(0)}`);
  for (const { selector, boxes: others } of boxes) {
    if (others.some((other) => overlap(box, other))) say(`the title lies over ${selector}`);
  }
  return found;
}
