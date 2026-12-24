// tools/lab ui `sheetTouch` and `litTouch`: the stash and equipment panel as a finger uses it.
// - sheetTouch: a stash item tapped opens its sheet (src/ui/menus.ts `openItemSheet`): its card beside the one worn,
//   each a shield's long block description, and the sheet's buttons under them. On the owner's phone held sideways
//   (832x384) the buttons were below the screen's bottom, scrolled away with the cards, though there was room round
//   them. Every button must be within the window and within the sheet as it shows, a finger's height.
// - litTouch: a worn item pressed long lights the stash items that fit its slot. The light went out as the finger
//   lifted; it must stay until the next tap: on a lit item (its sheet opened and closed again, still lit), or
//   elsewhere (put out). A long press lights alone: on a stash item it opened the item's sheet too, on the owner's
//   phone, where a short tap opens it. Played too with the page slow to hear the lift (`pressHeard`): a quick tap heard
//   after the light's timer has fired opens the sheet and leaves nothing lit, a long press still lights alone.
// A canary each: the cards kept from scrolling (the buttons pushed out of the sheet), and the light put out and the
// sheet opened as the finger lifts, and the late tap's lift given the time it was heard.
import { G } from '../../../src/state';
import { makeItem } from '../../../src/loot/items';
import * as menus from '../../../src/ui/menus';
import { panelsBack, showPanels } from './lobbyPanels';
import { hideTooltip } from '../../../src/ui/tooltip';
import type { Item, Slot } from '../../../src/types';
import { boxOf, elementUnder, middleOf, realWait, seenOf } from './lab';
import type { Lab, PagePoint, Pictured } from './lab';

/** What a check found: lines for its report, and its problems. */
export interface SheetFound {
  lines: string[];
  problems: string[];
}

/** the lobby's panels a finger taps the corner of to put the page in touch mode, the first drawn of them */
const TAPPED_PANELS = ['#stash', '#equip', '#lobby-rail'];
/** how far into a panel's corner the finger taps (css px): on its padding, clear of its buttons */
const CORNER_IN = 3;
/** frames run after a tap, for the page to follow it */
const TAP_FRAMES = 2;
/** the least height of the sheet's buttons (css px): a finger's */
const BUTTON_PX = 28;
/** how long the finger rests on the worn item (ms of the browser's time): a long press, past the focus's delay */
const PRESS_MS = 700;
/** how long the light is watched after the finger lifts (ms of the browser's time) */
const HELD_MS = 1200;
/** a quick tap the page is slow to hear: how long the finger rested, and when its lift is heard after the press (ms) */
const LATE_TAP = { heldMs: 120, heardMs: 500 };
/** a long press heard as late (ms) */
const LATE_HOLD = { heldMs: 350, heardMs: 500 };
/** the stash given these items while the light is checked: some fit the pressed slot, the rest don't */
const STASH_SLOTS: Slot[] = ['weapon', 'chest', 'head', 'weapon', 'ring', 'hands', 'weapon', 'chest'];
/** the slot whose worn item is pressed */
const PRESSED: Slot = 'weapon';
/** what the canaries plant, and the problem each must raise */
export const SHEET_CANARIES = {
  sheetTouch: [{ name: 'lies out of', what: 'the cards kept from scrolling' }],
  litTouch: [
    { name: 'went out', what: 'the light put out as the finger lifts' },
    { name: 'opened its card', what: 'the sheet opened as the finger lifts' },
    { name: 'heard late opened no sheet', what: 'the late tap timed by when it was heard' },
  ],
};

/** the hero's own stash and worn item, kept while the state's are shown */
let keptStash: Item[] | null = null;
let keptWorn: { slot: Slot; item: Item | undefined } | null = null;
/** whether the lobby's rail was turned to the gear (a short screen shows one panel at a time) */
let railTurned = false;

/** A finger's tap at `at`, and the frames after it. */
async function tap(lab: Lab, at: { x: number; y: number }): Promise<void> {
  await lab.tap(at);
  await lab.step(TAP_FRAMES);
}

/**
 * The page put in touch mode by a tap on the world, then the chest's panels shown and the rail turned to the gear on a
 * short screen. The world is tapped first: after the skills' tooltips, an upright tablet's chest panel lay under the
 * spot, and the tap opened a stash item's sheet, which the item's own tap then closed on its backdrop.
 */
async function touchGear(lab: Lab): Promise<void> {
  await showPanels(lab, 'chest');
  if (!document.body.classList.contains('touch')) await tap(lab, panelCorner());
  if (!document.body.classList.contains('touch')) throw new Error('lab: ui: the tap left the page out of touch mode');
  // (seen as the kit draws it: the page's stash is out of sight and always "visible", so after the states before it
  // left the rail on the hero, the rail was never turned and the tap fell on the world: "the tap opened no sheet")
  const stash = document.getElementById('stash');
  railTurned = !stash || !seenOf(stash);
  const gearTab = document.querySelector<HTMLElement>('#lobby-rail [data-lt="gear"]');
  if (railTurned && gearTab) await tap(lab, middleOf(gearTab));
  if (!stash || !seenOf(stash)) throw new Error("lab: ui: the stash isn't shown");
  if (!document.getElementById('item-sheet')!.classList.contains('hidden')) {
    throw new Error('lab: ui: a sheet was open before the item was tapped');
  }
}

/** Where a finger taps to put the page in touch mode: a drawn panel's corner. A tap on the world walks the hero, and
 *  where the states before left him (the co-op ones by the campfire) it took him to the campfire, whose dialog opened
 *  over the stash: "the tap opened no sheet" in a run of every state. */
function panelCorner(): PagePoint {
  for (const selector of TAPPED_PANELS) {
    const panel = document.querySelector<HTMLElement>(selector);
    if (!panel || !seenOf(panel)) continue;
    const box = boxOf(panel);
    return { x: box.left + CORNER_IN, y: box.top + CORNER_IN };
  }
  throw new Error('lab: ui: none of the lobby\'s panels is drawn to tap');
}

/** The hero's own stash and worn item back, the rail turned back to the hero, the mouse moved (mouse mode again). */
async function restore(lab: Lab): Promise<void> {
  document.getElementById('item-sheet')?.classList.add('hidden');
  hideTooltip();
  if (keptStash) G.profile.inventory = keptStash;
  if (keptWorn) G.profile.equipped[keptWorn.slot] = keptWorn.item;
  keptStash = null;
  keptWorn = null;
  menus.renderMenu();
  if (railTurned) document.querySelector<HTMLElement>('#lobby-rail [data-lt="hero"]')?.click();
  railTurned = false;
  panelsBack();
  await lab.mouseTo({ x: innerWidth / 2, y: innerHeight / 2 });
  await lab.mouseTo({ x: innerWidth / 2 + 1, y: innerHeight / 2 });
  if (document.body.classList.contains('touch')) throw new Error('lab: ui: the mouse left the page in touch mode');
}

/** A shield of `rarity` as the owner's were: a block's chance and amount, so its card spells out its long note. */
function shield(slot: Slot, rarity: 'common' | 'magic', block: number, amount: number): Item {
  const item = makeItem({ slot, rarity, cls: G.player.cls });
  item.stats.block = block;
  item.stats.blockAmount = amount;
  return item;
}

/**
 * The sheet of a magic shield in the stash opened by a finger's tap, a common one worn in its slot (the off-hand, or
 * the weapon's for a class with none), so its card stands beside the worn one's, each with the block's long note.
 */
export async function openSheetTouch(lab: Lab): Promise<void> {
  const slot: Slot = G.player.cls.excludeSlots?.includes('offhand') ? 'weapon' : 'offhand';
  keptStash = G.profile.inventory;
  keptWorn = { slot, item: G.profile.equipped[slot] };
  const tapped = shield(slot, 'magic', 11, 46);
  G.profile.equipped[slot] = shield(slot, 'common', 10, 36);
  G.profile.inventory = [tapped];
  menus.renderMenu();
  await touchGear(lab);
  const item = document.querySelector<HTMLElement>(`#inventory .sitem[data-slot="${slot}"]`);
  if (!item) throw new Error('lab: ui: no stash item to tap');
  const at = middleOf(item);
  await tap(lab, at);
  if (document.getElementById('item-sheet')!.classList.contains('hidden')) {
    const under = named(elementUnder(at.x, at.y));
    const where = `${at.x.toFixed(0)},${at.y.toFixed(0)}`;
    const stash = document.getElementById('stash');
    const how = `the item at ${where}, the stash ${stash && seenOf(stash) ? 'seen' : 'unseen'}, `
      + `the rail ${railTurned ? 'turned' : 'not turned'}`;
    throw new Error(`lab: ui: the tap opened no sheet (under the finger: ${under}; ${how})`);
  }
}

/** `element` named for an error: its tag, its id or its classes, and the id of what it's in. */
function named(element: Element | null): string {
  if (!element) return 'nothing';
  const own = element.id ? `#${element.id}` : `.${[...element.classList].join('.')}`;
  const within = element.parentElement?.closest('[id]');
  return `${element.tagName.toLowerCase()}${own}${within ? ` in #${within.id}` : ''}`;
}

/** The sheet put away, and the hero's own gear back. */
export const closeSheetTouch = restore;

/** Whether `box` lies within `outer` (to a pixel's rounding). */
function within(box: DOMRect, outer: { left: number; top: number; right: number; bottom: number }): boolean {
  const slack = 1;
  return box.left >= outer.left - slack && box.right <= outer.right + slack
    && box.top >= outer.top - slack && box.bottom <= outer.bottom + slack;
}

/** `part` as a whole percentage of `whole`. */
const percent = (part: number, whole: number) => (part / whole * 100).toFixed(0);

/** The window's box. */
const windowBox = () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });

/** The sheet's buttons against the window and the sheet as it shows, and how much of its cards scroll. */
function buttonsFound(state: string): SheetFound {
  const box = document.querySelector<HTMLElement>('#item-sheet .modal-box')!;
  // (as drawn: the kit draws the sheet in its page element's place, `src/ui/itemSheetPanel.ts`)
  const sheet = boxOf(box);
  const card = document.querySelector<HTMLElement>('#item-sheet .is-card')!;
  const cards = card.firstElementChild;
  const size = `${sheet.width.toFixed(0)}x${sheet.height.toFixed(0)} px`;
  const shares = `${percent(sheet.width, innerWidth)}% x ${percent(sheet.height, innerHeight)}% of the window`;
  // (drawn by the kit, the box clips what's in it and scrolls nothing itself)
  const scroll = box.closest('.kit-mirror') ? 0 : box.scrollHeight - box.clientHeight;
  const shown = boxOf(card).height;
  const whole = cards ? Math.max(shown, boxOf(cards).height) : shown;
  const lines = [
    `  the sheet: ${size} (${shares})`,
    `  its cards: ${shown.toFixed(0)} px shown of ${whole.toFixed(0)}, the sheet's own scroll ${scroll} px`,
  ];
  const problems: string[] = [];
  for (const button of document.querySelectorAll<HTMLElement>('#item-sheet .dc-buttons .btn')) {
    const label = button.textContent?.trim() ?? '';
    const rect = boxOf(button);
    const place = `top ${rect.top.toFixed(0)}, bottom ${rect.bottom.toFixed(0)}`;
    lines.push(`  "${label}": ${rect.height.toFixed(1)} px tall, ${place}`);
    if (!within(rect, windowBox())) problems.push(`${state}: the button "${label}" lies out of the window`);
    else if (!within(rect, sheet)) problems.push(`${state}: the button "${label}" lies out of the sheet (scrolled)`);
    if (rect.height < BUTTON_PX) problems.push(`${state}: the button "${label}" ${rect.height.toFixed(1)} px tall`);
  }
  if (!within(sheet, windowBox())) problems.push(`${state}: the sheet reaches out of the window`);
  return { lines, problems };
}

/** frames for a plant to be drawn */
const PLANT_FRAMES = 3;

/** how many windows tall the block planted in the cards is (its px are the zoomed sheet's, `--ui` of the page's) */
const TALL_WINDOWS = 3;

/** A block taller than the window put at the end of the sheet's cards (a card longer than any screen); its removal. */
function plantTallCard(): () => void {
  const block = document.createElement('div');
  block.style.height = `${innerHeight * TALL_WINDOWS}px`;
  document.querySelector('#item-sheet .is-card')!.append(block);
  return () => block.remove();
}

/** The sheet's cards kept from scrolling, as main's were (the sheet scrolled them and its buttons); its undoing. */
function plantNoScroll(): () => void {
  const card = document.querySelector<HTMLElement>('#item-sheet .is-card')!;
  card.style.flex = 'none';
  card.style.overflow = 'visible';
  return () => {
    card.style.flex = '';
    card.style.overflow = '';
  };
}

/**
 * The sheet checked as it opened, and again with its cards made longer than the window (their text must scroll, the
 * buttons stay); with the canary, the long cards kept from scrolling too, which must be found.
 */
export async function sheetTouchShown(canary: boolean, lab: Lab): Promise<SheetFound> {
  const found = buttonsFound('sheetTouch');
  const removeTall = plantTallCard();
  // (drawn by the kit on its frames: each plant laid out before it's read)
  await lab.step(PLANT_FRAMES);
  const tall = buttonsFound('sheetTouch, its cards longer than the window');
  let planted: SheetFound | null = null;
  if (canary) {
    const undo = plantNoScroll();
    await lab.step(PLANT_FRAMES);
    planted = undoAfter(undo, () => buttonsFound('sheetTouch'));
  }
  removeTall();
  await lab.step(PLANT_FRAMES);
  const lines = [...found.lines, '  its cards longer than the window:', ...tall.lines];
  return { lines, problems: [...found.problems, ...tall.problems, ...(planted?.problems ?? [])] };
}

/** `check`'s result, with `undo` run after it. */
function undoAfter(undo: () => void, check: () => SheetFound): SheetFound {
  try {
    return check();
  } finally {
    undo();
  }
}

/** The stash items that fit `slot`, and how many of them are lit. */
function litCount(slot: Slot): { fit: number; lit: number } {
  const fitting = [...document.querySelectorAll<HTMLElement>(`#inventory .sitem[data-slot="${slot}"]`)];
  const focused = document.getElementById('menu')!.classList.contains('slot-focus');
  const lit = focused ? fitting.filter((item) => item.classList.contains('match')).length : 0;
  return { fit: fitting.length, lit };
}

/** The light as it shows: a line, and whether every item that fits is lit. */
function lightLine(when: string): { line: string; lit: boolean } {
  const { fit, lit } = litCount(PRESSED);
  return { line: `  ${when}: ${lit} of ${fit} stash items lit`, lit: fit > 0 && lit === fit };
}

/** whether the canary is planted as the finger lifts (set by `ui` before the state opens) */
let canary = false;

/** The canary planted in the next `litTouch`, or not. */
export function plantLitCanary(planted: boolean): void {
  canary = planted;
}

/** the light as it showed after the press, before the picture (what `litTouch`'s check reports) */
let afterPress: { line: string; lit: boolean } | null = null;

/** The worn item's light put out as main's did when the finger lifted: the canary's. */
function putOut(): void {
  document.getElementById('menu')!.classList.remove('slot-focus');
  for (const item of document.querySelectorAll('.sitem.match, .eslot.match')) item.classList.remove('match');
}

/**
 * The worn weapon pressed long by a finger (`PRESS_MS`) and let go, the stash holding items that fit its slot and
 * others, and the light watched for `HELD_MS` after (the canary puts it out as the finger lifts).
 */
export async function openLitTouch(lab: Lab): Promise<void> {
  keptStash = G.profile.inventory;
  G.profile.inventory = STASH_SLOTS.map((slot) => makeItem({ slot, rarity: 'magic', cls: G.player.cls }));
  if (!G.profile.equipped[PRESSED]) {
    keptWorn = { slot: PRESSED, item: undefined };
    G.profile.equipped[PRESSED] = makeItem({ slot: PRESSED, cls: G.player.cls });
  }
  menus.renderMenu();
  await touchGear(lab);
  const worn = document.querySelector<HTMLElement>(`#equip .eslot[data-slot="${PRESSED}"]`);
  if (!worn) throw new Error('lab: ui: no worn weapon to press');
  wornOpened = await pressLong(lab, worn, canary);
  afterPress = lightLine(`${HELD_MS} ms after the finger lifted`);
}

/** the moments after a long press pictured, as the finger left them (a card opened over the stash, or none) */
let pressPictures: Pictured[] = [];

/** The moments after a long press `litTouch` pictured, given once. */
export function litTouchPictures(): Pictured[] {
  const pictures = pressPictures;
  pressPictures = [];
  return pictures;
}

/** whether the long press on the worn weapon opened its card (its sheet or its tooltip) */
let wornOpened = false;

/**
 * `element` pressed long by a finger (`PRESS_MS`) and let go, and `HELD_MS` waited (with `canary`, the light put out
 * and the sheet opened as the finger lifts); whether its card opened (its sheet or its tooltip), put away again.
 */
async function pressLong(lab: Lab, element: HTMLElement, canary: boolean, pictured?: string): Promise<boolean> {
  const sheet = document.getElementById('item-sheet')!;
  sheet.classList.add('hidden');
  await lab.touchDown(middleOf(element));
  await realWait(PRESS_MS);
  await lab.touchUp();
  if (canary) {
    putOut();
    sheet.classList.remove('hidden');
  }
  await lab.step(TAP_FRAMES);
  await realWait(HELD_MS);
  // (its sheet, or the tap's tooltip pinned in its place: shown when the sheet, which hides it, isn't)
  const tooltip = document.getElementById('tooltip')!;
  const opened = !sheet.classList.contains('hidden') || !tooltip.classList.contains('hidden');
  if (pictured) pressPictures.push(await lab.screen(pictured));
  sheet.classList.add('hidden');
  hideTooltip();
  return opened;
}

/** How a press is played: how long the finger rests by the events' own times, and when after the press the page hears
 *  its lift (ms). */
interface Heard {
  heldMs: number;
  heardMs: number;
}

/** A finger's event `type` told to `element`, stamped `at` on the events' clock (ms). */
function tellFinger(element: HTMLElement, type: 'pointerdown' | 'pointerup', at: number): void {
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true });
  Object.defineProperty(event, 'timeStamp', { value: at });
  element.dispatchEvent(event);
}

/**
 * `element` pressed and let go by a finger as a slow page hears it, and the click that follows; whether its sheet
 * opened, pictured and put away again. Told to the element straight, as the kit tells it (`src/ui/kit/forward.ts`):
 * sent as real touches, the lift is heard before the light's timer in some runs and after it in others.
 */
async function pressHeard(
  lab: Lab, element: HTMLElement, { heldMs, heardMs }: Heard, pictured: string,
): Promise<boolean> {
  const sheet = document.getElementById('item-sheet')!;
  sheet.classList.add('hidden');
  const began = new Event('press').timeStamp;
  tellFinger(element, 'pointerdown', began);
  await realWait(heardMs);
  tellFinger(element, 'pointerup', began + heldMs);
  element.click();
  await lab.step(TAP_FRAMES);
  const opened = !sheet.classList.contains('hidden');
  pressPictures.push(await lab.screen(pictured));
  sheet.classList.add('hidden');
  hideTooltip();
  return opened;
}

/**
 * A stash weapon tapped, then pressed long, each lift heard late: the first opens its sheet and leaves nothing lit, the
 * second lights its slot's items alone (`planted`: the tap's lift stamped as it was heard, as if the timer alone told
 * the two apart).
 */
async function slowPagePresses(lab: Lab, planted: boolean): Promise<SheetFound> {
  const problems: string[] = [];
  const weapon = document.querySelector<HTMLElement>(`#inventory .sitem[data-slot="${PRESSED}"]`)!;
  const empty = document.querySelector<HTMLElement>('#inventory .sitem:not([data-slot])')!;
  await tap(lab, middleOf(empty));
  const tapped = planted ? { ...LATE_TAP, heldMs: LATE_TAP.heardMs } : LATE_TAP;
  const tapOpened = await pressHeard(lab, weapon, tapped, 'a stash weapon tapped, heard late');
  const tapLit = lightLine(`a ${LATE_TAP.heldMs} ms tap heard ${LATE_TAP.heardMs} ms after it began`);
  if (!tapOpened) problems.push('litTouch: a quick tap heard late opened no sheet');
  if (litCount(PRESSED).lit > 0) problems.push('litTouch: a quick tap heard late left its slot\'s items lit');
  await tap(lab, middleOf(empty));
  const holdOpened = await pressHeard(lab, weapon, LATE_HOLD, 'a stash weapon pressed long, heard late');
  const holdLit = lightLine(`a ${LATE_HOLD.heldMs} ms press heard ${LATE_HOLD.heardMs} ms after it began`);
  if (holdOpened) problems.push('litTouch: a long press heard late opened its sheet');
  if (!holdLit.lit) problems.push('litTouch: a long press heard late lit nothing');
  const lines = [
    `${tapLit.line}, its sheet ${tapOpened ? 'opened' : 'not opened'}`,
    `${holdLit.line}, its sheet ${holdOpened ? 'opened' : 'not opened'}`,
  ];
  return { lines, problems };
}

/**
 * The light after the press, then a lit item tapped (its sheet opened) and the sheet closed (still lit), then a tap
 * elsewhere (an empty stash cell: put out), then a stash weapon pressed long. Each is a problem where it isn't so.
 */
async function lightKept(lab: Lab): Promise<SheetFound> {
  const lines: string[] = [];
  const problems: string[] = [];
  const pressed = afterPress ?? lightLine('after the press');
  lines.push(pressed.line, `  its card: ${wornOpened ? 'opened' : 'not opened'}`);
  if (!pressed.lit) problems.push('litTouch: the light went out as the finger lifted');
  if (wornOpened) problems.push('litTouch: a long press on the worn weapon opened its card');
  if (!pressed.lit) return { lines, problems };
  const lit = document.querySelector<HTMLElement>(`#inventory .sitem.match[data-slot="${PRESSED}"]`)!;
  await tap(lab, middleOf(lit));
  const sheet = document.getElementById('item-sheet')!;
  const opened = !sheet.classList.contains('hidden');
  lines.push(`  a lit item tapped: ${opened ? 'its sheet opened' : 'no sheet'}`);
  if (!opened) problems.push('litTouch: a lit item tapped opened no sheet');
  const close = sheet.querySelector<HTMLElement>('.is-close');
  if (opened && close) await tap(lab, middleOf(close));
  const closed = lightLine('its sheet closed');
  lines.push(closed.line);
  if (!closed.lit) problems.push('litTouch: the light went out as a lit item\'s sheet was used');
  const empty = document.querySelector<HTMLElement>('#inventory .sitem:not([data-slot])');
  if (!empty) throw new Error('lab: ui: no empty stash cell to tap');
  await tap(lab, middleOf(empty));
  await realWait(HELD_MS);
  const after = lightLine('a tap elsewhere');
  lines.push(after.line);
  if (litCount(PRESSED).lit > 0) problems.push('litTouch: the light stayed after a tap elsewhere');
  const stashed = document.querySelector<HTMLElement>(`#inventory .sitem[data-slot="${PRESSED}"]`)!;
  const stashOpened = await pressLong(lab, stashed, false, 'a stash weapon pressed long');
  const stashLit = lightLine('a stash weapon pressed long');
  lines.push(stashLit.line, `  its card: ${stashOpened ? 'opened' : 'not opened'}`);
  if (!stashLit.lit) problems.push('litTouch: a long press on a stash weapon lit nothing');
  if (stashOpened) problems.push('litTouch: a long press on a stash weapon opened its card');
  return { lines, problems };
}

/** The light kept after a long press (`lightKept`), then the presses of a slow page (`slowPagePresses`). */
export async function litTouchShown(planted: boolean, lab: Lab): Promise<SheetFound> {
  const kept = await lightKept(lab);
  const slow = await slowPagePresses(lab, planted);
  return { lines: [...kept.lines, ...slow.lines], problems: [...kept.problems, ...slow.problems] };
}

/** The hero's own gear back, the rail turned back, mouse mode again. */
export async function closeLitTouch(lab: Lab): Promise<void> {
  afterPress = null;
  await restore(lab);
}
