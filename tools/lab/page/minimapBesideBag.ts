// tools/lab ui `bagMinimap` and `gearBetween`: the minimap with the bag open on a desktop, read where the engine draws
// it against the bag's panel (from the owner: "when inventory opens, minimap should move to the left so it can be
// seen with inventory open... similar to how to bank/continue popup is moved in fights"). It stands beside the panel,
// whole and inside the window, and glides there as the bag opens (src/ui/minimapAside.ts): put away with the bag
// before, in the village it was gone, and between a run's waves it lay under the panel.
// Canaries: the column left at the window's corner (`MINIMAP_ASIDE.under`: in the village it's then put away, in a
// run it lies under the panel), and placed with no glide (`MINIMAP_ASIDE.still`). The lab's pages ask for reduced
// motion, under which the column rightly jumps: the glide is read with motion let run.
import type { Lab } from './lab';
import { boxOf } from './uiTouch';

/** The game's holds for the canaries, where the commit has them (an A/B's other side has no such module). */
interface Aside { MINIMAP_ASIDE: { still: boolean; under: boolean } }
const ASIDE = Object.values(import.meta.glob<Aside>('../../../src/ui/minimapAside.ts', { eager: true }))[0];
/** The minimap's column as the commit has it: where it's drawn, and whether it stands beside the bag (none on main
 *  before this, so read where it's there). */
interface Column {
  minimapDrawn(): { box: { x: number; y: number; w: number; h: number } } | null;
  minimapBesideBag?(): boolean;
}
const COLUMN = Object.values(import.meta.glob<Column>('../../../src/ui/minimapColumn.ts', { eager: true }))[0];
const minimapDrawn = (): ReturnType<Column['minimapDrawn']> => COLUMN.minimapDrawn();

/** Whether the minimap has room beside the bag's open panel now (false where the commit has no such place). */
export const roomForMinimap = (): boolean => !!ASIDE && !!COLUMN.minimapBesideBag?.();

/** Whether the minimap is drawn now. */
export const minimapShown = (): boolean => !!minimapDrawn();

/** Where the minimap is drawn now (css px), if it is. */
export const minimapBox = (): { x: number; y: number; w: number; h: number } | null => minimapDrawn()?.box ?? null;

/** the bag's panel, as the page has it */
const PANEL = '.menu-right';
/** frames for the column to come to rest (its glide is 0.3 s), and how many into its glide it's read */
const SETTLES = 40;
const EARLY = 6;
/** how far from either end of its glide the early read must be (css px) */
const UNDER_WAY = 1;
/** the canaries: a problem's words must hold its name */
export const MINIMAP_BESIDE_CANARY = { name: 'not beside the bag', what: 'the minimap left at the window\'s corner' };
/** Planted minimap movement while the inventory is open. */
export const MINIMAP_GLIDE_CANARY = { name: 'minimap jumped', what: 'the minimap placed with no glide' };

/** How the bag is shut and opened again for the glide's read: the village's panels, or the inventory between waves. */
export interface BagToggle {
  shut(lab: Lab): Promise<void>;
  open(lab: Lab): Promise<void>;
}

/** What says a problem. */
type Say = (problem: string) => void;

/** The minimap's middle across the window (css px), if it's drawn. */
function middle(): number | null {
  const box = minimapDrawn()?.box;
  return box ? box.x + box.w / 2 : null;
}

/** The minimap read against the bag's panel: each fault said with `tag` after it, and a line of where it stands. */
function placeRead(say: Say, tag: string): string | null {
  const panel = boxOf(PANEL);
  if (!panel) return null;
  const box = minimapDrawn()?.box;
  if (!box) {
    say(`the minimap isn't drawn with the bag open: ${MINIMAP_BESIDE_CANARY.name}${tag}`);
    return null;
  }
  const right = box.x + box.w;
  const into = right - panel.left;
  if (into > 0.5) say(`the minimap lies ${Math.round(into)} px under the bag, ${MINIMAP_BESIDE_CANARY.name}${tag}`);
  if (box.x < 0 || box.y < 0) say(`the minimap leaves the window${tag}`);
  return `  the minimap: ${Math.round(box.x)} to ${Math.round(right)} px, the bag's panel from ` +
    `${Math.round(panel.left)}`;
}

/** The bag shut and opened again: the minimap's middle before, `EARLY` frames into its glide and at rest. */
async function reopened(lab: Lab, bag: BagToggle): Promise<(number | null)[]> {
  await bag.shut(lab);
  await lab.step(SETTLES);
  const from = middle();
  await bag.open(lab);
  await lab.step(EARLY);
  const early = middle();
  await lab.step(SETTLES);
  return [from, early, middle()];
}

/** The glide read once: a line of its three reads, and a problem with `tag` where it never moved or jumped. */
async function glideRead(lab: Lab, bag: BagToggle, lines: string[] | null, say: Say, tag: string): Promise<void> {
  const [from, early, to] = await reopened(lab, bag);
  if (from === null || early === null || to === null) {
    say(`the minimap wasn't drawn through the bag's opening (${from}, ${early}, ${to})${tag}`);
    return;
  }
  lines?.push(`  the minimap's middle as the bag opens: ${from.toFixed(0)}, ${early.toFixed(0)} `
    + `${EARLY} frames on, ${to.toFixed(0)} px at rest`);
  const set = Math.abs(early - from) >= UNDER_WAY;
  const left = Math.abs(to - early) >= UNDER_WAY;
  if (Math.abs(to - from) < UNDER_WAY) say(`the minimap never moved as the bag opened${tag}`);
  else if (!set) say(`the minimap hadn't set off ${EARLY} frames on${tag}`);
  else if (!left) say(`the ${MINIMAP_GLIDE_CANARY.name} beside the bag, no glide${tag}`);
}

/** The minimap beside the bag's open panel and its glide there; with the canary, each again planted, which must be
 *  found. Problems are led by `state`. Nothing where the commit has no such place (an A/B's other side). */
export async function minimapBesideBag(lab: Lab, bag: BagToggle, canary: boolean, state: string,
  found: { lines: string[]; problems: string[] }): Promise<void> {
  if (!ASIDE) return;
  const say = (problem: string): void => { found.problems.push(`${state}: ${problem}`); };
  const line = placeRead(say, '');
  if (line) found.lines.push(line);
  if (canary) {
    ASIDE.MINIMAP_ASIDE.under = true;
    await lab.step(EARLY);
    placeRead(say, ' (planted)');
    ASIDE.MINIMAP_ASIDE.under = false;
    await lab.step(EARLY);
  }
  await lab.reduceMotion(false);
  await glideRead(lab, bag, found.lines, say, '');
  if (canary) {
    ASIDE.MINIMAP_ASIDE.still = true;
    await glideRead(lab, bag, null, say, ' (planted)');
    ASIDE.MINIMAP_ASIDE.still = false;
  }
  await lab.reduceMotion(true);
  await lab.step(SETTLES);
}
