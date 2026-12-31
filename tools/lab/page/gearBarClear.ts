// tools/lab ui `gearBetween`: the run's bottom bar with the inventory open between waves, read where the engine
// draws it against the bag's panel. In the window's middle the bar lay under the panel, its energy's orb and half
// its bar hidden (from play, of a desktop); it stands whole in the room the panel leaves it, as the lobby's bag has
// it (src/ui/barRoom.ts `besideBag`), its orbs at the keys' ends at every size the lab plays (from the owner, of a
// 628 px window's bar drawn as its keys alone: "we cannot just hide them, they are important game elements").
// The canaries leave it in the window's middle (`BAR_ASIDE.asideOff`) and leave its orbs out (`orbsOff`).
import * as barRoom from '../../../src/ui/barRoom';
import { uiScales } from '../../../src/ui/scale';
import type { Lab } from './lab';
import { boxOf } from './uiTouch';
import { choiceRead } from './gearChoiceClear';

/** the game's hold for the canary, where the commit has it (an A/B's other side may not: read off the module, a
 *  named import of an export it hasn't got stops the page loading there) */
const HOLD = (barRoom as { BAR_ASIDE?: { asideOff: boolean; orbsOff?: boolean } }).BAR_ASIDE;

/** the bar's parts that must stand clear of the bag's panel, by what a problem calls each: the bars and the keys
 *  where the engine draws them, and the bar's whole row, which the orbs stand at the ends of (they have no element
 *  of the page's to read them by) */
const PARTS: Record<string, string> = {
  '.bar.life': 'the health bar',
  '.bar.energy': 'the energy bar',
  '#hotbar': 'the skill keys',
  '#bottombar': 'the bar\'s row, its orbs at its ends',
};
/** the parts drawn at any size: a room too narrow for the bars keeps the keys alone (`NARROW.bare`) */
const ALWAYS = ['#hotbar', '#bottombar'];
/** the bag's panel, as the page has it */
const PANEL = '.menu-right';
/** how long the bar takes to stand at a new width (frames: its width eases) */
const BAR_SETTLES = 40;
/** the least the row reaches past the keys at each end with an orb there (px of the bar: half an orb's 90) */
const ORB_LEAST = 45;
/** the canaries' plants: a problem's words must hold each one's name */
export const GEAR_BAR_CANARY = { name: 'bar left under the bag', what: 'the bar left in the window\'s middle' };
/** Planted fault in the orbs shown beside the open inventory. */
export const GEAR_ORBS_CANARY = { name: 'orbs aren\'t drawn', what: 'the bar\'s orbs left out' };

/** Whether the bar's row reaches an orb's room past its keys at each end: the orbs have no element of the page's,
 *  and a row left bare is its keys alone. Null where either isn't drawn. */
export function orbsDrawn(): boolean | null {
  const row = boxOf('#bottombar');
  const keys = boxOf('#hotbar');
  if (!row || !keys) return null;
  // (the bar's own scale where the commit has one: an A/B's other side may not)
  const least = ORB_LEAST * ((uiScales as { bar?: number }).bar || uiScales.hud || 1);
  return keys.left - row.left >= least && row.right - keys.right >= least;
}

/** How far `box` reaches under the bag's panel `panel` (css px). */
const underBag = (box: DOMRect, panel: DOMRect): number => Math.round(box.right - panel.left);

/** Each part of the bar that isn't drawn, or lies over the bag's panel or out of the window, said with `tag` after
 *  it; and a line of where the bar's row and the panel stand. Null where the page shows no panel. */
function barRead(say: (problem: string) => void, tag: string): string | null {
  const panel = boxOf(PANEL);
  if (!panel) {
    say(`the bag's panel isn't shown${tag}`);
    return null;
  }
  for (const [selector, name] of Object.entries(PARTS)) {
    const box = boxOf(selector);
    if (!box && ALWAYS.includes(selector)) say(`${name} isn't drawn with the inventory open${tag}`);
    if (!box) continue;
    if (box.right > panel.left + 0.5) say(`${name} lies ${underBag(box, panel)} px under the bag${tag}`);
    else if (box.left < 0) say(`${name} leaves the window${tag}`);
  }
  const orbs = orbsDrawn();
  if (orbs === false) say(`the health's and the energy's ${GEAR_ORBS_CANARY.name} beside the bag${tag}`);
  const row = boxOf('#bottombar');
  const ends = row ? `${Math.round(row.left)} to ${Math.round(row.right)}` : 'not drawn';
  const drawn = boxOf('.bar.life') && boxOf('.bar.energy');
  const bars = drawn ? 'its bars drawn' : orbs ? 'its orbs alone' : 'its keys alone';
  return `  the bar's row: ${ends} px, ${bars}, the bag's panel from ${Math.round(panel.left)}`;
}

/** The bar and the choice read against the bag's panel, each fault a problem with `tag` after it; their lines. */
function bothRead(problems: string[], tag: string): string[] {
  const say = (problem: string): void => { problems.push(`gearBetween: ${problem}`); };
  return [barRead(say, tag), choiceRead(say, tag)].filter((line): line is string => line !== null);
}

/** The bar and the choice read against the bag's panel, each fault a problem; with the canary, again with both
 *  left in the window's middle, and with the bar's orbs left out, each of which must be found. */
export async function barClearOfBag(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  await lab.step(BAR_SETTLES);
  lines.push(...bothRead(problems, ''));
  if (!canary || !HOLD) return;
  HOLD.asideOff = true;
  await lab.step(BAR_SETTLES);
  bothRead(problems, ` (${GEAR_BAR_CANARY.name} planted)`);
  HOLD.asideOff = false;
  HOLD.orbsOff = true;
  await lab.step(BAR_SETTLES);
  bothRead(problems, ' (planted)');
  HOLD.orbsOff = false;
  await lab.step(BAR_SETTLES);
}
