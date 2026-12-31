// `lab draglift`: an item dragged as a hand takes it (src/ui/dragLift.ts; from the owner: "when I grab an item, I
// should actually grab an item leaving that cell empty... as I hover over other items, they will animate to that
// would be empty slot... and if I drop/commit... then it actually happens", "if I dont commit, the item should go back
// to where it came from... and another item should replace it (the one being hovered)", "check if I hover across
// multiple items in a row"), and a pick-up with the inventory full worn in an empty slot it fits ("when picking up but
// inventory is full... but wear slot is empty, it should use that instead"). It reads what the engine draws while a
// drag is held: the grabbed cell drawn empty, the item hovered drawn in that cell, the one hovered before back in its
// own, each back as the drag is let go where nothing takes it, and after a drop the two in their new cells at once.
// `--canary`: the lift off (`DRAG_LIFT`) and the drag's comparison (`DRAG_COMPARE`), which every drag step must catch.
import { G } from '../../../src/state';
import { RUN } from '../../../src/data/balance';
import { makeItem } from '../../../src/loot/items';
import { saveProfile } from '../../../src/loot/profile';
import { clearGround, floorTagsShown, throwItem } from '../../../src/game/groundItems';
import { drawnAt } from '../../../src/ui/kit/press';
import * as floaters from '../../../src/ui/floaters';
import { toLobby } from './hallMoves';
import { boxOf, middleOf, type Clip, type Fixture, type Lab, type PagePoint, type Pictured, type Report } from './lab';
import { cellShown, closeChest, DRAG_STEPS, FOLLOW_FRAMES, gridsNow, openChest, panelsClip } from './storeDrag';
import type { Item, Slot } from '../../../src/types';

/** Input settings for lifting a dragged item. */
export interface DragLiftOptions {
  fixture: Fixture;
  /** The lift switched off, which every drag step must catch. */
  canary?: boolean;
}

/** frames a move is let run for its ease to end (0.08 s a step's pace, slowing as it nears: some 14 frames at 60) */
const EASED_FRAMES = 30;
/** the fewest frames a slide stands midway in */
const MIDWAY_LEAST = 3;
/** the frame of a glide pictured on its way */
const GLIDE_PICTURED = 4;
/** how far a drawn box may stand off where it's asked to (css px) */
const NEAR = 1.5;
/** the cells the drag steps lay out: the item grabbed, the two hovered in a row, an empty cell */
const GRABBED = 0;
const FIRST = 2;
const SECOND = 3;
const EMPTY = 10;

/** The lift's switch where this commit has it (main hasn't the module: a static import would stop the page). */
const LIFT = Object.values(import.meta.glob('../../../src/ui/dragLift.ts', { eager: true }))[0] as
  { DRAG_LIFT?: { on: boolean } } | undefined;
/** Where the pictures gliding across panels are drawn, where this commit has them. */
const GLIDE = Object.values(import.meta.glob('../../../src/ui/dragGlide.ts', { eager: true }))[0] as
  { glidesShown?: () => { x: number; y: number; w: number; h: number }[] } | undefined;

/** The comparison shown while worn gear is dragged, where this commit has it. */
const COMPARE = Object.values(import.meta.glob('../../../src/ui/dragCompare.ts', { eager: true }))[0] as
  { DRAG_COMPARE?: { on: boolean }; comparedNow?: () => string | null } | undefined;

/** The middles of the pictures gliding across panels now (none where this commit has none). */
const glidesNow = (): Box[] =>
  (GLIDE?.glidesShown?.() ?? []).map((box) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 }));
/** `element`'s middle as drawn. */
const middleAt = (element: Element): Box => {
  const box = boxOf(element);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** A piece named by its id (`lab-lift-<name>`), rare, of `slot`. */
function piece(name: string, slot: Slot): Item {
  return { ...makeItem({ slot, rarity: 'rare', cls: G.player.cls, ilvl: 5 }), id: `lab-lift-${name}` };
}

/** The inventory laid out cell by cell (`null` empty), the stash empty, `worn` on him. */
function lay(cells: (Item | null)[], worn: Partial<Record<Slot, Item>> = {}): void {
  const profile = G.profile;
  profile.equipped = { ...worn };
  profile.inventory = cells.filter((it): it is Item => it !== null);
  profile.stash = [];
  profile.cells = { inventory: cells.map((it) => it?.id ?? null), stash: [] };
  saveProfile(profile);
  floaters.clearFloaters();
}

/** The inventory full of rings but for the pieces given at their cells. */
function fullWith(pieces: Record<number, Item>): (Item | null)[] {
  return Array.from({ length: RUN.stores.inventory }, (_, at) => pieces[at] ?? piece(`ring-${at}`, 'ring'));
}

type Box = { x: number; y: number };
const off = (a: Box, b: Box): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const at = (element: Element): Box => {
  const box = boxOf(element);
  return { x: box.x, y: box.y };
};
const shown = (box: Box): string => `${Math.round(box.x)},${Math.round(box.y)}`;

/** Whether `element`'s item is drawn (its icon's panel): none in a lifted cell. */
function iconDrawn(element: Element): boolean {
  const icon = element.querySelector('.item-icon:not(.hidden)');
  return !!icon && !!drawnAt(icon);
}

/** The mouse moved in steps from `from` to `to`, a frame each. */
async function moveIn(lab: Lab, from: PagePoint, to: PagePoint): Promise<void> {
  for (let step = 1; step <= DRAG_STEPS; step++) {
    const share = step / DRAG_STEPS;
    await lab.mouseTo({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    await lab.step(1);
  }
}

/** A drag over a row of items, judged as it's held: lifted, each hovered item in the grabbed cell, the one before
 *  back in its own; then let go where nothing takes it, everything back. */
async function hoverRow(lab: Lab, problems: string[], moments: Pictured[]): Promise<string> {
  const items = [piece('grabbed', 'head'), null, piece('first', 'chest'), piece('second', 'hands')];
  lay([...items, ...Array.from({ length: RUN.stores.inventory - items.length }, () => null)]);
  const before = (await gridsNow(lab)).inventory;
  const grabbed = await cellShown(lab, 'inventory', GRABBED);
  const first = await cellShown(lab, 'inventory', FIRST);
  const second = await cellShown(lab, 'inventory', SECOND);
  const empty = await cellShown(lab, 'inventory', EMPTY);
  const home = { grabbed: at(grabbed), first: at(first), second: at(second) };
  const fail = (what: string) => problems.push(`hover a row: ${what}`);
  await lab.mouseDown(middleOf(grabbed));
  await lab.step(1);
  await moveIn(lab, middleOf(grabbed), middleOf(first));
  await lab.step(EASED_FRAMES);
  if (iconDrawn(grabbed)) fail('the grabbed cell still draws its item');
  const heldAt = at(first);
  if (off(heldAt, home.grabbed) > NEAR) fail(`the first hovered stands at ${shown(heldAt)}, not the cell`);
  if (off(at(grabbed), home.first) > NEAR) fail(`the emptied cell stands at ${shown(at(grabbed))}, not the first's`);
  moments.push(await lab.screen('hover-first', ['the first item hovered: drawn in the grabbed cell'], panelsClip()));
  await moveIn(lab, middleOf(first), { x: home.second.x + 6, y: home.second.y + 6 });
  await lab.step(EASED_FRAMES);
  if (off(at(first), home.first) > NEAR) fail(`the first stands at ${shown(at(first))} once left, not its own cell`);
  if (off(at(second), home.grabbed) > NEAR) fail(`the second hovered stands at ${shown(at(second))}`);
  moments.push(await lab.screen('hover-second', ['on to the next: it moves in, the first goes back'], panelsClip()));
  await moveIn(lab, middleOf(second), middleOf(empty));
  await lab.step(EASED_FRAMES);
  if (off(at(second), home.second) > NEAR) fail(`the second stands at ${shown(at(second))} over an empty cell`);
  // (let go on the inventory's title, which takes no drop: nothing moves)
  const title = document.querySelector('.stash-head > span')!;
  await moveIn(lab, middleOf(empty), middleOf(title));
  await lab.mouseUp(middleOf(title));
  await lab.step(EASED_FRAMES);
  const after = (await gridsNow(lab)).inventory;
  if (after.some((id, cell) => id !== before[cell])) fail('a drag let go on no drop moved items');
  if (!iconDrawn(grabbed)) fail('the grabbed item isn\'t drawn back in its cell');
  const back = [at(grabbed), at(first), at(second)].map((box, n) => off(box, Object.values(home)[n]));
  if (back.some((by) => by > NEAR)) fail(`not every item back in its cell (off by ${back.map(Math.round)})`);
  return `hover a row: the first hovered drawn at ${shown(heldAt)}, the grabbed cell ${shown(home.grabbed)}, `
    + `all back after a drop on the title: ${back.every((by) => by <= NEAR)}`;
}

/** An earlier item hovered from a later cell (from play: "animation didn't work": moved alone, the hovered
 *  item slid under the emptied cell, drawn after it, and its own place was left a hole): the two trade places,
 *  each where the other stood, and a drop there swaps them. */
async function hoverBack(lab: Lab, problems: string[], moments: Pictured[]): Promise<string> {
  const items = [piece('first', 'chest'), null, null, piece('grabbed', 'head')];
  lay([...items, ...Array.from({ length: RUN.stores.inventory - items.length }, () => null)]);
  await gridsNow(lab);
  const first = await cellShown(lab, 'inventory', 0);
  const grabbed = await cellShown(lab, 'inventory', SECOND);
  const home = { first: at(first), grabbed: at(grabbed) };
  const dropAt = middleOf(first);
  const fail = (what: string) => problems.push(`hover back: ${what}`);
  const gap = await cellShown(lab, 'inventory', 1);
  await lab.mouseDown(middleOf(grabbed));
  await lab.step(1);
  await moveIn(lab, middleOf(grabbed), middleOf(gap));
  await lab.mouseTo(dropAt);
  const midway = await framesMidway(lab, first, home.first, home.grabbed);
  if (midway < MIDWAY_LEAST) fail(`the hovered item stood midway ${midway} frames: it jumped`);
  const firstAt = at(first);
  const emptiedAt = at(grabbed);
  if (off(firstAt, home.grabbed) > NEAR) fail(`the hovered item stands at ${shown(firstAt)}, not the cell`);
  if (off(emptiedAt, home.first) > NEAR) fail(`the emptied cell stands at ${shown(emptiedAt)}`);
  moments.push(await lab.screen('hover-back', ['an earlier item hovered: the two trade places'], panelsClip()));
  await lab.mouseUp(dropAt);
  await lab.step(2);
  const after = (await gridsNow(lab)).inventory;
  if (after[0] !== 'lab-lift-grabbed' || after[SECOND] !== 'lab-lift-first') {
    fail(`the cells hold ${after[0]}, ${after[SECOND]}`);
  }
  return `hover back: the hovered item slid over ${midway} frames, drawn at ${shown(firstAt)}, `
    + `the emptied cell at ${shown(emptiedAt)}, `
    + `then ${after[0]} in cell 0, ${after[SECOND]} in cell ${SECOND}`;
}

/** How many of the next `EASED_FRAMES` frames draw `element` between `from` and `to`, off both: a slide's, where a
 *  jump has none. */
async function framesMidway(lab: Lab, element: Element, from: PagePoint, to: PagePoint): Promise<number> {
  let midway = 0;
  for (let frame = 0; frame < EASED_FRAMES; frame++) {
    await lab.step(1);
    const now = at(element);
    if (off(now, from) > NEAR && off(now, to) > NEAR) midway++;
  }
  return midway;
}

/** A drop onto a hovered item: the two swapped, the hovered one in the grabbed cell at once (no glide back). */
async function dropSwaps(lab: Lab, problems: string[]): Promise<string> {
  const items = [piece('grabbed', 'head'), null, piece('first', 'chest')];
  lay([...items, ...Array.from({ length: RUN.stores.inventory - items.length }, () => null)]);
  await gridsNow(lab);
  const grabbed = await cellShown(lab, 'inventory', GRABBED);
  const first = await cellShown(lab, 'inventory', FIRST);
  const home = { grabbed: at(grabbed), first: at(first) };
  const dropAt = middleOf(first);
  const fail = (what: string) => problems.push(`drop swaps: ${what}`);
  await lab.mouseDown(middleOf(grabbed));
  await lab.step(1);
  await moveIn(lab, middleOf(grabbed), dropAt);
  await lab.step(EASED_FRAMES);
  await lab.mouseUp(dropAt);
  await lab.step(2);
  const after = (await gridsNow(lab)).inventory;
  if (after[GRABBED] !== 'lab-lift-first' || after[FIRST] !== 'lab-lift-grabbed') {
    fail(`the cells hold ${after[GRABBED]}, ${after[FIRST]}`);
  }
  const moved = document.querySelector(`#inventory .sitem[data-item="lab-lift-first"]`)!;
  const landed = document.querySelector(`#inventory .sitem[data-item="lab-lift-grabbed"]`)!;
  if (off(at(moved), home.grabbed) > NEAR) fail(`the swapped item glides from ${shown(at(moved))}`);
  if (off(at(landed), home.first) > NEAR) fail(`the dropped item stands at ${shown(at(landed))}`);
  return `drop swaps: ${after[GRABBED]} in cell ${GRABBED}, ${after[FIRST]} in cell ${FIRST}, `
    + `drawn there 2 frames after`;
}

/** Worn gear held over a full inventory's piece of its kind: the stored one drawn in the slot, the slot empty;
 *  let go, the two swap. */
async function wornOver(lab: Lab, problems: string[], moments: Pictured[]): Promise<string> {
  const stored = piece('stored-helm', 'head');
  lay(fullWith({ 1: stored }), { head: piece('worn-helm', 'head') });
  await gridsNow(lab);
  const slot = document.querySelector<HTMLElement>('.eslot[data-slot="head"]')!;
  const cell = await cellShown(lab, 'inventory', 1);
  const home = at(slot);
  const cellHome = at(cell);
  // (where the stored helm stands as the drag begins: held over it, it moves away from under the pointer)
  const dropAt = middleOf(cell);
  const fail = (what: string) => problems.push(`worn over a full inventory: ${what}`);
  await lab.mouseDown(middleOf(slot));
  await lab.step(1);
  await moveIn(lab, middleOf(slot), dropAt);
  const slotMiddle = middleAt(slot);
  let midway = 0;
  for (let frame = 0; frame < EASED_FRAMES; frame++) {
    await lab.step(1);
    const [glide] = glidesNow();
    if (glide && off(glide, slotMiddle) > NEAR && off(glide, middleAt(cell)) > NEAR) midway++;
    if (frame === GLIDE_PICTURED) {
      moments.push(await lab.screen('worn-gliding', ['the stored helm on its way up into the slot'], wornClip(slot)));
    }
  }
  const glides = glidesNow();
  if (iconDrawn(slot)) fail('the helm slot still draws the worn helm');
  if (iconDrawn(cell)) fail('the stored helm still draws in its cell');
  if (glides.length !== 1 || off(glides[0], slotMiddle) > NEAR) {
    fail(`the stored helm's picture stands at ${glides.map(shown).join(', ') || 'nowhere'}, not in the slot`);
  }
  if (midway < MIDWAY_LEAST) fail(`the stored helm's picture stood midway ${midway} frames: it never glided`);
  // (the two stand in their own places: shifted, the helm went past the inventory's edge, cut off)
  if (off(at(cell), cellHome) > NEAR || off(at(slot), home) > NEAR) fail('the cell or the slot was shifted');
  moments.push(await lab.screen('worn-over', ['the worn helm held over the stored one: in its slot'], wornClip(slot)));
  await lab.mouseUp(dropAt);
  await lab.step(FOLLOW_FRAMES);
  const wears = G.profile.equipped.head?.id;
  const after = (await gridsNow(lab)).inventory;
  if (wears !== stored.id || after[1] !== 'lab-lift-worn-helm') fail(`he wears ${wears}, cell 1 holds ${after[1]}`);
  const left = glidesNow().length;
  if (left) fail(`${left} gliding pictures left after the drop`);
  return `worn over a full inventory: the stored helm glided over ${midway} frames into the slot, then wears ${wears}, `
    + `cell 1 ${after[1]}`;
}

/** A worn helm held over a full inventory's helm and let go where nothing takes it: the stored helm's picture glides
 *  back into its cell and goes, every item drawn again, nothing moved. */
async function wornBack(lab: Lab, problems: string[]): Promise<string> {
  const stored = piece('stored-helm', 'head');
  lay(fullWith({ 1: stored }), { head: piece('worn-helm', 'head') });
  await gridsNow(lab);
  const slot = document.querySelector<HTMLElement>('.eslot[data-slot="head"]')!;
  const cell = await cellShown(lab, 'inventory', 1);
  const title = document.querySelector('.stash-head > span')!;
  const fail = (what: string) => problems.push(`worn let go on nothing: ${what}`);
  await lab.mouseDown(middleOf(slot));
  await lab.step(1);
  await moveIn(lab, middleOf(slot), middleOf(cell));
  await lab.step(EASED_FRAMES);
  const gliding = glidesNow().length;
  await moveIn(lab, middleOf(cell), middleOf(title));
  await lab.mouseUp(middleOf(title));
  await lab.step(EASED_FRAMES);
  const left = glidesNow().length;
  if (gliding !== 1) fail(`${gliding} pictures glided while held over the stored helm`);
  if (left) fail(`${left} gliding pictures left`);
  if (!iconDrawn(cell) || !iconDrawn(slot)) fail('the stored helm or the worn one not drawn again');
  const wears = G.profile.equipped.head?.id;
  if (wears !== 'lab-lift-worn-helm') fail(`he wears ${wears}`);
  return `worn let go on nothing: ${gliding} glided, ${left} left after, both drawn again: `
    + `${iconDrawn(cell) && iconDrawn(slot)}, wears ${wears}`;
}

/** A worn helm grabbed over an inventory with free cells: its grid lit, and the stored helm it swaps with lit among
 *  the dimmed rest as a hover lights it (from play: "where is staff highlight?", "you highlight only when I hover"). */
async function wornLights(lab: Lab, problems: string[], moments: Pictured[]): Promise<string> {
  const cells: (Item | null)[] = Array.from({ length: RUN.stores.inventory }, () => null);
  cells[0] = piece('ring-a', 'ring');
  cells[1] = piece('stored-helm', 'head');
  cells[2] = piece('ring-b', 'ring');
  lay(cells, { head: piece('worn-helm', 'head') });
  await gridsNow(lab);
  const slot = document.querySelector<HTMLElement>('.eslot[data-slot="head"]')!;
  const helm = await cellShown(lab, 'inventory', 1);
  const ring = await cellShown(lab, 'inventory', 0);
  const empty = await cellShown(lab, 'inventory', EMPTY);
  await lab.mouseDown(middleOf(slot));
  await lab.step(1);
  await moveIn(lab, middleOf(slot), middleOf(empty));
  await lab.step(EASED_FRAMES);
  const helmLit = helm.classList.contains('droppable');
  const ringLit = ring.classList.contains('droppable');
  const gridLit = document.getElementById('inventory')!.classList.contains('droppable');
  const dimmed = document.getElementById('inventory')!.classList.contains('picks');
  moments.push(await lab.screen('worn-lights', ['a worn helm grabbed: the helm it swaps with lit'], wornClip(slot)));
  await moveIn(lab, middleOf(empty), middleOf(document.querySelector('.stash-head > span')!));
  await lab.mouseUp(middleOf(document.querySelector('.stash-head > span')!));
  await lab.step(FOLLOW_FRAMES);
  const fail = (what: string) => problems.push(`worn over free cells: ${what}`);
  if (!helmLit || ringLit || !dimmed) {
    fail(`the stored helm lit ${helmLit}, a ring lit ${ringLit}, the rest dimmed ${dimmed}`);
  }
  if (!gridLit) fail('the grid of the inventory not lit');
  return `worn over free cells: the grid lit ${gridLit}, the stored helm lit ${helmLit}, a ring lit ${ringLit}, `
    + `the rest dimmed ${dimmed}`;
}

/** A worn helm dragged over an empty cell, then over a stored helm it would swap with: over the helm the stored one's
 *  card shows against the worn one's (from the owner: "needs to display comparison when I'm dragging over an item
 *  using an item I just took off myself"), over the empty cell and after the drag none. */
async function wornCompared(lab: Lab, problems: string[], moments: Pictured[]): Promise<string> {
  const cells: (Item | null)[] = Array.from({ length: RUN.stores.inventory }, () => null);
  cells[0] = piece('ring-a', 'ring');
  cells[1] = piece('stored-helm', 'head');
  lay(cells, { head: piece('worn-helm', 'head') });
  await gridsNow(lab);
  const slot = document.querySelector<HTMLElement>('.eslot[data-slot="head"]')!;
  const helm = await cellShown(lab, 'inventory', 1);
  const ring = await cellShown(lab, 'inventory', 0);
  const title = document.querySelector('.stash-head > span')!;
  const fail = (what: string) => problems.push(`worn compared: ${what}`);
  await lab.mouseDown(middleOf(slot));
  await lab.step(1);
  await moveIn(lab, middleOf(slot), middleOf(ring));
  await lab.step(FOLLOW_FRAMES);
  const overRing = shownCard();
  await moveIn(lab, middleOf(ring), middleOf(helm));
  await lab.step(FOLLOW_FRAMES);
  const overHelm = shownCard();
  moments.push(await lab.screen('worn-compared', ['a worn helm held over the stored one: the two compared']));
  await moveIn(lab, middleOf(helm), middleOf(title));
  await lab.mouseUp(middleOf(title));
  await lab.step(FOLLOW_FRAMES);
  const after = shownCard();
  const stored = G.profile.inventory.find((one) => one.id === 'lab-lift-stored-helm');
  const worn = G.profile.equipped.head;
  const names = !!overHelm && !!stored && !!worn && overHelm.includes(stored.name) && overHelm.includes(worn.name);
  if (!overHelm || !overHelm.includes('Currently equipped') || !names) {
    fail(`over the stored helm the card read "${(overHelm ?? 'nothing').slice(0, 120)}"`);
  }
  if (overRing) fail('a card shown over a ring it swaps with nothing');
  if (after) fail('a card left shown after the drag');
  return `worn compared: over a ring ${overRing ? 'a card' : 'none'}, over the stored helm `
    + `${names ? 'both helms compared' : 'no comparison'}, after the drag ${after ? 'a card' : 'none'}`;
}

/** The tooltip's words where it shows with a size, the comparison's own tooltip noted shown (null: none). */
function shownCard(): string | null {
  const tip = document.getElementById('tooltip');
  if (!tip || tip.classList.contains('hidden') || !COMPARE?.comparedNow?.()) return null;
  return boxOf(tip).width > 0 ? tip.textContent ?? '' : null;
}

/** A left click on a stored helm and on the worn one does nothing, a right click on the stored one wears it (from
 *  the owner: "left click should not equip, right click should equip"). */
async function clicks(lab: Lab, problems: string[]): Promise<string> {
  const cells: (Item | null)[] = Array.from({ length: RUN.stores.inventory }, () => null);
  cells[1] = piece('stored-helm', 'head');
  lay(cells, { head: piece('worn-helm', 'head') });
  await gridsNow(lab);
  const slot = document.querySelector<HTMLElement>('.eslot[data-slot="head"]')!;
  const fail = (what: string) => problems.push(`clicks: ${what}`);
  await lab.click(middleOf(await cellShown(lab, 'inventory', 1)));
  await lab.step(FOLLOW_FRAMES);
  const afterStored = G.profile.equipped.head?.id;
  await lab.click(middleOf(slot));
  await lab.step(FOLLOW_FRAMES);
  const afterWorn = G.profile.equipped.head?.id;
  await lab.clickWith(middleOf(await cellShown(lab, 'inventory', 1)), 'right');
  await lab.step(FOLLOW_FRAMES);
  const afterRight = G.profile.equipped.head?.id;
  if (afterStored !== 'lab-lift-worn-helm') fail(`a left click on the stored helm left him wearing ${afterStored}`);
  if (afterWorn !== 'lab-lift-worn-helm') fail(`a left click on the worn helm left him wearing ${afterWorn}`);
  if (afterRight !== 'lab-lift-stored-helm') fail(`a right click on the stored helm left him wearing ${afterRight}`);
  return `clicks: wears ${afterStored} after a left click on the stored helm, ${afterWorn} after one on the worn, `
    + `${afterRight} after a right click on the stored`;
}

/** The equipment's slot `slot` down to the inventory's grid, as the kit draws them, close up. */
function wornClip(slot: Element): Clip {
  const panels = panelsClip();
  const top = Math.max(0, boxOf(slot).y - 12);
  return { ...panels, y: top, height: panels.y + panels.height - top };
}

/** A pick-up off the floor with the inventory full: into the empty slot it
 * fits; with that slot filled, into the stash. */
async function pickUps(lab: Lab, problems: string[]): Promise<string> {
  const lines: string[] = [];
  for (const slotFree of [true, false]) {
    const worn: Partial<Record<Slot, Item>> = slotFree ? {} : { head: piece('worn-helm', 'head') };
    lay(fullWith({}), worn);
    clearGround();
    const helm = piece('floor-helm', 'head');
    throwItem(helm, { x: G.player.pos.x + 1.6, z: G.player.pos.z });
    await lab.step(60);
    const tag = floorTagsShown()[0];
    if (!tag) throw new Error('draglift: the thrown helm\'s name never showed');
    await lab.click({ x: tag.box.x + tag.box.w / 2, y: tag.box.y + tag.box.h / 2 });
    await lab.step(30);
    const wears = G.profile.equipped.head?.id ?? 'nothing';
    const said = ((floaters as Record<string, unknown>).floatersSaying as (() => string[]) | undefined)?.() ?? [];
    const name = slotFree ? 'a pick-up, the helm slot empty' : 'a pick-up, the helm slot filled';
    // (a pick-up is given a new id: the floor's helm is whatever he wears that isn't the lab's own)
    const fine = slotFree ? wears !== 'nothing' && !wears.startsWith('lab-lift-') : wears === 'lab-lift-worn-helm';
    if (!fine) problems.push(`${name}: he wears ${wears}`);
    if (slotFree ? G.profile.stash.length !== 0
      : G.profile.stash.length !== 1 || !said.some((line) => line.includes('went to the stash'))) {
      problems.push(`${name}: stash holds ${G.profile.stash.length}, said ${said.join(', ')}`);
    }
    lines.push(`${name}: wears ${wears}, ${G.profile.inventory.length} held, said ${said.join(', ') || 'nothing'}`);
  }
  clearGround();
  return lines.join('\n');
}

/** the steps the lift alone passes, each of which the canary must fail (a drop's swap passes without it) */
const DRAG_STEPS_NAMED = ['hover a row', 'hover back', 'worn over a full inventory', 'worn compared'];

/** Follow the dragged item from pickup through release. */
export async function dragLifts(lab: Lab, options: DragLiftOptions): Promise<Report> {
  await lab.setup(options.fixture);
  // (the set-up starts a run: the chest is the village's)
  if (G.mode !== 'menu') await toLobby(lab);
  const flag = LIFT?.DRAG_LIFT;
  if (options.canary && !flag) throw new Error('draglift: this tree can\'t plant the canary');
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const turned = await openChest(lab);
  if (options.canary) flag!.on = false;
  if (options.canary && COMPARE?.DRAG_COMPARE) COMPARE.DRAG_COMPARE.on = false;
  // (the slides run as a player sees them: the lab opens its pages with reduced motion, where every ease is at once,
  // and a slide that jumped on every drag after the first read as eased)
  await lab.reduceMotion(false);
  try {
    lines.push(await hoverRow(lab, problems, moments));
    lines.push(await hoverBack(lab, problems, moments));
    lines.push(await dropSwaps(lab, problems));
    lines.push(await wornOver(lab, problems, moments));
    lines.push(await wornBack(lab, problems));
    lines.push(await wornLights(lab, problems, moments));
    lines.push(await clicks(lab, problems));
    lines.push(await wornCompared(lab, problems, moments));
  } finally {
    if (options.canary) flag!.on = true;
    if (options.canary && COMPARE?.DRAG_COMPARE) COMPARE.DRAG_COMPARE.on = true;
    await lab.reduceMotion(true);
    closeChest(turned);
  }
  await lab.step(FOLLOW_FRAMES);
  if (!options.canary) lines.push(await pickUps(lab, problems));
  const text = lines.join('\n');
  const caught = (step: string) => problems.some((problem) => problem.startsWith(step));
  if (!options.canary) return { text, problems, moments };
  return {
    text: `${text}\ncanary (the lift off): ${problems.length} problems`,
    problems: DRAG_STEPS_NAMED.every(caught) ? [] : ['the canary (the lift off) went unseen by a step'],
  };
}
