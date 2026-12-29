// `lab ui`'s pause menu with every row it may have (`pauseVillage`, `pauseParty`). The other pause states open it in a
// run played alone, where it's at its emptiest: in the village its foot offers Install (Chrome's players', and every
// phone's) and its Performance tab the time of day, and in a party a note stands over its tabs. Each took its height
// from the pages' cell, so a tab that fitted alone scrolled there. Every tab that is laid out whole is read as
// `pauseShown` reads it, the Performance tab with a recording and a profile listed (What's new sweeps across).
import type { PauseTab } from '../../../src/ui/menus';
import { pauseTab } from '../../../src/ui/menus';
import type { Lab, Pictured } from './lab';
import { closePauseProfiled, openPauseProfiled, pauseShown, type PauseFound } from './uiPause';

/** the tabs laid out whole, the Performance tab's results put in as the menu opens */
const WHOLE_TABS: PauseTab[] = ['controls', 'settings', 'performance', 'guide'];
/** the tabs pictured: those with the most in them */
const PICTURED_TABS: PauseTab[] = ['controls', 'settings', 'performance'];
/** frames for the UI kit to lay a tab out once it's chosen */
const LAID_FRAMES = 4;

/** the row shown for the state, hidden again as it closes if the game had it so */
let shownRow: HTMLElement | null = null;

/** The menu opened with a recording and a profile listed, and the row `selector` shown whatever the game has it. */
export function openPauseWith(selector: string, canary: boolean): void {
  openPauseProfiled(canary);
  const row = document.querySelector<HTMLElement>(selector);
  if (!row) throw new Error(`lab: ui: the pause menu has no ${selector}`);
  if (!row.classList.contains('hidden')) return;
  row.classList.remove('hidden');
  shownRow = row;
}

/** The menu closed, its results and the row shown for the state put away. */
export function closePauseWith(): void {
  shownRow?.classList.add('hidden');
  shownRow = null;
  closePauseProfiled();
}

/** Every tab laid out whole, read in turn: none may scroll, nor run past the window. */
export async function everyTabShown(lab: Lab, where: string): Promise<PauseFound> {
  const found: PauseFound = { lines: [], problems: [] };
  for (const tab of WHOLE_TABS) {
    pauseTab(tab);
    await lab.step(LAID_FRAMES);
    const { lines, problems } = await pauseShown(lab, tab);
    found.lines.push(...lines);
    found.problems.push(...problems.map((problem) => `${problem}, ${where}`));
  }
  return found;
}

/** The fullest tabs as the player sees them, named for `where` they're opened, developer mode's help left out as
 *  `pauseShown` leaves it. */
export async function fullTabsPictured(lab: Lab, where: string): Promise<Pictured[]> {
  const pictures: Pictured[] = [];
  const help = document.querySelector<HTMLElement>('#pause .dv-help');
  help?.style.setProperty('display', 'none');
  for (const tab of PICTURED_TABS) {
    pauseTab(tab);
    await lab.step(LAID_FRAMES);
    pictures.push(await lab.screen(`${tab} ${where}`));
  }
  help?.style.removeProperty('display');
  return pictures;
}
