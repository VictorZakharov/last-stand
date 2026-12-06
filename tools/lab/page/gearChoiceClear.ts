// tools/lab ui `gearBetween`: the choice after a wave with the inventory open between waves, read where the engine
// draws it against the bag's panel. In the window's middle a narrow window's bag lay over its Continue button; it
// stands whole in the middle of the room the panel leaves, as the bottom bar does, and glides there as the
// inventory opens (src/ui/decisionAside.ts; from the owner: "why not move the popup too", "maybe even animate it").
// Canaries: the bar's own plant leaves the choice in the window's middle too (`gearBarClear.ts`), read off the
// room's middle at every size; and the choice placed with no glide (`CHOICE_ASIDE.still`). The lab's pages ask
// for reduced motion, under which the choice rightly jumps: the glide is read with motion let run.
import { decisionShown } from '../../../src/ui/decisionPanel';
import { setGearBetweenWaves } from '../../../src/game/gearBetweenWaves';
import type { Lab } from './lab';
import { boxOf } from './uiTouch';

/** The game's hold for the glide's canary, where the commit has it (an A/B's other side has no such module). */
interface Aside { CHOICE_ASIDE: { still: boolean } }
const ASIDE = Object.values(import.meta.glob<Aside>('../../../src/ui/decisionAside.ts', { eager: true }))[0];

/** the bag's panel, as the page has it */
const PANEL = '.menu-right';
/** how far the choice's middle may stand off the room's (css px) */
const OFF_MOST = 2;
/** frames for the choice to come to rest (its glide is 0.3 s), and how many into its glide it's read */
const SETTLES = 40;
const EARLY = 6;
/** how far from either end of its glide the early read must be (css px) */
const UNDER_WAY = 1;
/** the glide's canary: a problem's words must hold its name */
export const CHOICE_GLIDE_CANARY = { name: 'jumped to its place', what: 'the choice placed with no glide' };

/** The choice's middle across the window (css px), if it's drawn. */
function middle(): number | null {
  const box = decisionShown()?.box;
  return box ? box.x + box.w / 2 : null;
}

/** The choice read against the bag's panel: each fault said with `tag` after it, and a line of where it stands. */
export function choiceRead(say: (problem: string) => void, tag: string): string | null {
  const panel = boxOf(PANEL);
  const box = decisionShown()?.box;
  if (!panel) return null;
  if (!box) {
    say(`the choice after a wave isn't drawn with the inventory open${tag}`);
    return null;
  }
  const right = box.x + box.w;
  const off = Math.round(box.x + box.w / 2 - panel.left / 2);
  if (right > panel.left + 0.5) say(`the choice lies ${Math.round(right - panel.left)} px under the bag${tag}`);
  else if (box.x < 0) say(`the choice leaves the window${tag}`);
  else if (Math.abs(off) > OFF_MOST) say(`the choice stands ${off} px off the middle of the bag's room${tag}`);
  return `  the choice: ${Math.round(box.x)} to ${Math.round(right)} px, ${off} px off the room's middle`;
}

/** The inventory put away and opened again: the choice's middle before, `EARLY` frames into its glide and at rest. */
async function reopened(lab: Lab): Promise<(number | null)[]> {
  setGearBetweenWaves(false);
  await lab.step(SETTLES);
  const from = middle();
  setGearBetweenWaves(true);
  await lab.step(EARLY);
  const early = middle();
  await lab.step(SETTLES);
  return [from, early, middle()];
}

/** Whether the choice was on its way at the early read: clear of where it began and of where it came to rest. */
function underWay(from: number, early: number, to: number): boolean {
  return Math.abs(early - from) >= UNDER_WAY && Math.abs(to - early) >= UNDER_WAY;
}

/** What says a problem. */
type Say = (problem: string) => void;

/** The glide read once: a line of its three reads, and a problem with `tag` where it never moved or jumped. */
async function glideRead(lab: Lab, lines: string[] | null, say: Say, tag: string): Promise<void> {
  const [from, early, to] = await reopened(lab);
  if (from === null || early === null || to === null) {
    say(`the choice wasn't drawn through the inventory's opening${tag}`);
    return;
  }
  lines?.push(`  the choice's middle as the inventory opens: ${from.toFixed(0)}, ${early.toFixed(0)} `
    + `${EARLY} frames on, ${to.toFixed(0)} px at rest`);
  if (Math.abs(to - from) < UNDER_WAY) say(`the choice never moved as the inventory opened${tag}`);
  else if (Math.abs(early - from) < UNDER_WAY) say(`the choice hadn't set off ${EARLY} frames on${tag}`);
  else if (!underWay(from, early, to)) say(`the choice ${CHOICE_GLIDE_CANARY.name} beside the bag, no glide${tag}`);
}

/** The choice's glide to the room's middle as the inventory opens; with the canary, again with it held still,
 *  which must be found. Nothing where the commit has no such glide (an A/B's other side). */
export async function choiceGlides(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  if (!ASIDE) return;
  const say = (problem: string): void => { problems.push(`gearBetween: ${problem}`); };
  await lab.reduceMotion(false);
  await glideRead(lab, lines, say, '');
  if (canary) {
    ASIDE.CHOICE_ASIDE.still = true;
    await glideRead(lab, null, say, ' (planted)');
    ASIDE.CHOICE_ASIDE.still = false;
  }
  await lab.reduceMotion(true);
  await lab.step(SETTLES);
}
