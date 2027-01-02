// tools/lab ui `villageMap`: the village's map laid flat, each name on it against the others and the sheet (from play,
// "need to fix the map, there is overlap": the Chronicle's name over the Stash's). None lies over another, each within
// the sheet, and each pointer's tip still at its place on the map, as a name moved aside must point where it did. Its
// canary lays one name on another.
//
// And walked with it open, it's seen through, and opaque again once he stops (from play: "make map semi-transparent if
// user opens a map and attempts to walk... if not attempt to walk, then keep opaque as current"): its opacity read
// standing, walking and stopped, and the hero checked to have walked. Its canary walks again with the map held opaque.
import { setVillageMap } from '../../../src/ui/villageMap';
import { boxOf } from './lab';
import type { Lab } from './lab';
import type { TouchFound } from './uiTouch';
import { VILLAGE_FACING, VILLAGE_SPOT } from './draws';
import { mapPainted } from './mapPainted';
import { placeAt } from './roomsEntered';
import { villageMapSheet, villageMapSheetCanary } from './uiVillageMapSheet';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_CANARY = { name: 'lies over', what: 'one name laid on another' };
/** the walk's canary's problem, and what it plants */
export const VILLAGE_MAP_WALK_CANARY = { name: 'not seen through walking', what: 'the map held opaque as he walks' };
/** frames for the map to unfold or fold (`FOLD_TIME` in `ui/villageMap.ts`, and some) */
const FOLD_FRAMES = 60;
/** the browser's time its painting is given (ms) */
const PAINTED_MS = 40_000;
/** how far a pointer's tip may stand from its place on the map (css px) */
const TIP_MOST_PX = 2;
/** frames walked with it open, and stood after; the most it may show of itself walking, the least standing; and the
 *  least he must have walked (m) */
const WALK_FRAMES = 40;
const SEEN_THROUGH_MOST = 0.5;
const OPAQUE_LEAST = 0.99;
const WALKED_LEAST = 1;

/** The map's opacity standing, walked with and stood again, and how far he walked. */
interface WalkedWith {
  standing: number;
  walking: number;
  stopped: number;
  walked: number;
}

/** What `openVillageMap` read as he walked with the map open. */
let walkedWith: WalkedWith | undefined;

/** the UI kit's presses (src/ui/kit/press.ts), where the tree has them: a drawn panel's opacity */
interface KitPress {
  drawnOpacity?(element: Element): number;
}
const KIT_PRESS = Object.values(import.meta.glob<KitPress>('../../../src/ui/kit/press.ts', { eager: true }))[0];

/** The map's whole opacity as drawn: the sheet's panel's where the kit draws it, else the page's. */
function mapOpacity(): number {
  const sheet = document.querySelector('#vmap .vm-sheet')!;
  if (KIT_PRESS?.drawnOpacity && sheet.closest('.kit-mirror')) return KIT_PRESS.drawnOpacity(sheet);
  return Number(getComputedStyle(document.querySelector('#vmap')!).opacity);
}

/** Walked with the map open and stood again, its opacity read each way: from the square, wherever the state before left
 *  him (come out of the castle, he stood with his face to its arch and walked nowhere). */
async function walkWithMap(lab: Lab): Promise<WalkedWith> {
  placeAt(VILLAGE_SPOT, VILLAGE_FACING);
  const standing = mapOpacity();
  const from = lab.player.pos.clone();
  await lab.step(WALK_FRAMES, () => ({ keys: ['w'] }));
  const walking = mapOpacity();
  const walked = lab.player.pos.distanceTo(from);
  await lab.step(WALK_FRAMES);
  return { standing, walking, stopped: mapOpacity(), walked };
}

/** Whether boxes `a` and `b` overlap. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** Each name on the map. */
const names = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('#vmap .vm-names:not([hidden]) .vm-name')];

/** The map laid flat, painted. */
export async function openVillageMap(lab: Lab): Promise<void> {
  setVillageMap(true);
  if (!await mapPainted(lab, PAINTED_MS)) throw new Error(`villageMap: never painted in ${PAINTED_MS / 1000} s`);
  await lab.step(FOLD_FRAMES);
  walkedWith = await walkWithMap(lab);
}

/** What walking with it open showed, and what of it is wrong. */
function walkFound(walk: WalkedWith | undefined): TouchFound {
  if (!walk) return { lines: [], problems: ['villageMap: never walked with the map open'] };
  const { standing, walking, stopped, walked } = walk;
  const lines = [`  walked ${walked.toFixed(1)} m with it open: opaque ${standing.toFixed(2)} standing, `
    + `${walking.toFixed(2)} walking, ${stopped.toFixed(2)} stopped`];
  const problems: string[] = [];
  if (walked < WALKED_LEAST) problems.push(`villageMap: he walked ${walked.toFixed(2)} m with the map open`);
  if (standing < OPAQUE_LEAST) problems.push(`villageMap: seen through standing (${standing.toFixed(2)})`);
  if (walking > SEEN_THROUGH_MOST) problems.push(`villageMap: not seen through walking (${walking.toFixed(2)})`);
  if (stopped < OPAQUE_LEAST) problems.push(`villageMap: seen through once he stopped (${stopped.toFixed(2)})`);
  return { lines, problems };
}

/** The map put away. */
export async function closeVillageMap(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
}

/** Where `name`'s pointer's tip stands across the page (css px): its `left` as laid out, which it's centred on. */
function tipOf(name: HTMLElement): number {
  const box = boxOf(name);
  return box.left + parseFloat(getComputedStyle(name, '::after').left);
}

/** The names' boxes against each other and the sheet, and their tips against their places. */
export function namesFound(): TouchFound {
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const shown = names().map((name) => ({ name, box: boxOf(name) }));
  const problems: string[] = [];
  if (shown.length < 2) problems.push('villageMap: no names on the map');
  let worstTip = 0;
  for (const [i, { name, box }] of shown.entries()) {
    const said = name.textContent;
    if (box.left < sheet.left || box.right > sheet.right || box.top < sheet.top || box.bottom > sheet.bottom) {
      problems.push(`villageMap: "${said}" reaches past the sheet`);
    }
    const place = sheet.left + (parseFloat(name.style.left) / 100) * sheet.width;
    const off = Math.abs(tipOf(name) - place);
    worstTip = Math.max(worstTip, off);
    if (off > TIP_MOST_PX) problems.push(`villageMap: "${said}" points ${off.toFixed(1)} px off its place`);
    for (const other of shown.slice(i + 1)) {
      if (overlap(box, other.box)) problems.push(`villageMap: "${said}" lies over "${other.name.textContent}"`);
    }
  }
  const lines = [`  ${shown.length} names on a sheet ${sheet.width.toFixed(0)} px across, `
    + `their pointers at most ${worstTip.toFixed(1)} px off their places`];
  return { lines, problems };
}

/** A walk with the map open, held opaque by a style over the game's own: the walk's canary. */
async function walkHeldOpaque(lab: Lab): Promise<WalkedWith> {
  // (its opacity taken away as the game writes it: a stylesheet's moves nothing the kit draws, which reads the style
  // the game writes)
  // (a write of its opacity refused, as a lab step runs the game's frame and the kit's in one task: an observer of the
  // page's style never ran between them)
  const map = document.querySelector<HTMLElement>('#vmap')!;
  map.style.removeProperty('opacity');
  Object.defineProperty(map.style, 'opacity', { configurable: true, get: () => '', set: () => undefined });
  try {
    return await walkWithMap(lab);
  } finally {
    delete (map.style as { opacity?: string }).opacity;
  }
}

/** The names and the walk checked; with the canary, again with one name laid on another and walked with the map held
 *  opaque, which must be found. */
export async function villageMapShown(canary: boolean, lab: Lab): Promise<TouchFound> {
  const named = namesFound();
  const walk = walkFound(walkedWith);
  // (read standing, the map opaque: walked with, it's seen through)
  const sheet = villageMapSheet();
  const found = {
    lines: [...sheet.lines, ...named.lines, ...walk.lines],
    problems: [...sheet.problems, ...named.problems, ...walk.problems],
  };
  if (!canary) return found;
  const bare = await villageMapSheetCanary(lab);
  const heldWalk = walkFound(await walkHeldOpaque(lab));
  const [first, second] = names();
  const heldLeft = second.style.left;
  const heldTop = second.style.top;
  second.style.left = first.style.left;
  second.style.top = first.style.top;
  // (the kit's frames to draw it there)
  await lab.step(3);
  const planted = namesFound();
  second.style.left = heldLeft;
  second.style.top = heldTop;
  await lab.step(3);
  const problems = [...found.problems, ...bare.problems, ...planted.problems, ...heldWalk.problems];
  return { lines: found.lines, problems };
}
