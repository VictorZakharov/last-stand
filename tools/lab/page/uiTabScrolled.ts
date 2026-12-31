// `lab ui`'s `pauseTabScrolled`: the pause menu's pages share one cell, which scrolls in developer mode (its help
// lengthens the Controls page). From play, after clicking the tabs fast: Settings and Performance stood scrolled past
// their top rows, blank to the menu's foot, "not recoverable, it needs a game restart to be fixed". The kit kept the
// cell's scroll from the Controls page as another tab was shown, and counted every page's height in how far it
// scrolls, the faded ones too, so a short page scrolled on into blank room. Here the cell is planted short, so it
// scrolls at any screen; Controls is scrolled to its end, then each tab is chosen by its own button: each page must
// show from its top, and a short page scrolled to its end must end at its own last row. The canary shows Settings
// by `pauseTab` alone, which keeps the scroll, as the tabs did: its top row must be read as out of view.
import { boxOf, type Lab } from './lab';
import { pauseTab, showPause, type PauseTab } from '../../../src/ui/menus';
import { drawnFor } from '../../../src/ui/kit/press';
import { scrollRoom, scrollTo } from '../../../src/ui/kit/scroll';
import { uiScales } from '../../../src/ui/scale';
// (as a namespace: an A/B's other tree may not have the plant, and a named import would stop the module loading)
import * as pauseSheet from '../../../src/ui/pauseSheet';
import type { Panel } from '../../../src/ui/kit/panel';

/** the problem the canary must raise */
export const TAB_SCROLLED_CANARY = { name: 'scrolled past its top', what: 'a tab shown with the last one\'s scroll' };

/** the cell's height as planted (px of the reference layout): short of every page, so each scrolls */
const CELL_HEIGHT = 160;
/** the tabs chosen in turn after Controls is scrolled to its end */
const CHOSEN: PauseTab[] = ['settings', 'performance', 'guide', 'settings'];
/** frames given to a change to be laid out and drawn */
const SETTLE_FRAMES = 4;
/** how far a box may stand off where it should (css px): rounding and a border */
const SLACK_PX = 2;
/** a page's own room past its last row: its padding and its last row's margin (px of the reference layout) */
const FOOT_ROOM = 24;

/** The pages' cell and the panel the kit draws it as. */
function cellNow(): { cell: Element; panel: Panel } {
  const cell = document.querySelector('#pause .pb-pages');
  if (!cell) throw new Error('pauseTabScrolled: the pause menu has no pages\' cell');
  const panel = drawnFor(cell);
  if (!panel) throw new Error('pauseTabScrolled: the kit draws no panel for the pages\' cell');
  return { cell, panel };
}

/** The shown page's first and last rows that take room, as drawn. */
function rowsOf(tab: PauseTab): { first: DOMRect; last: DOMRect } {
  const page = document.querySelector(`#pause [data-pause-page="${tab}"]`);
  if (!page) throw new Error(`pauseTabScrolled: no page ${tab}`);
  const boxes = [...page.children].map(boxOf).filter((box) => box.height > 0);
  if (!boxes.length) throw new Error(`pauseTabScrolled: page ${tab} shows nothing`);
  const first = boxes.reduce((top, box) => (box.top < top.top ? box : top));
  const last = boxes.reduce((foot, box) => (box.bottom > foot.bottom ? box : foot));
  return { first, last };
}

/** `tab` chosen as the player chooses it: its button clicked (`choosePauseTab`). */
function choose(tab: PauseTab): void {
  const button = document.querySelector<HTMLButtonElement>(`#pause [data-pause-tab="${tab}"]`);
  if (!button) throw new Error(`pauseTabScrolled: no tab ${tab}`);
  button.click();
}

/** The cell scrolled to its end, then frames stepped till it's drawn there. */
async function scrollToItsEnd(lab: Lab, panel: Panel): Promise<number> {
  scrollTo(panel, scrollRoom(panel));
  await lab.step(SETTLE_FRAMES);
  return panel.scrolled;
}

let unplant: (() => void) | null = null;

/** The pause menu open on Controls, its cell planted short. */
export async function openTabScrolled(lab: Lab): Promise<void> {
  const plant = (pauseSheet as { plantInPause?: typeof pauseSheet.plantInPause }).plantInPause;
  showPause(true);
  pauseTab('controls');
  unplant = plant?.([{ at: '#pause .pb-pages', scrolls: true,
    box: { overflow: 'scroll', height: CELL_HEIGHT, maxHeight: CELL_HEIGHT, shrink: 0, minHeight: 0 } }]) ?? null;
  await lab.step(SETTLE_FRAMES);
}

/** Reset the pause menu after checking a scrolled tab. */
export function closeTabScrolled(): void {
  unplant?.();
  unplant = null;
  pauseTab('controls');
  showPause(false);
}

/** A line saying where the shown page's first row stands against the cell's top, and a problem if out of view. */
function shownFromTop(tab: PauseTab, from: string): { line: string; problem?: string } {
  const { cell, panel } = cellNow();
  const view = boxOf(cell);
  const { first } = rowsOf(tab);
  const off = view.top - first.top;
  const said = `${from} to ${tab}: scrolled ${panel.scrolled.toFixed(0)} px, its first row ${off.toFixed(0)} px over`
    + ' the cell\'s top';
  const hidden = off > SLACK_PX;
  return { line: `  ${said}`, problem: hidden ? `pauseTabScrolled: ${TAB_SCROLLED_CANARY.name}: ${said}` : undefined };
}

/** A line saying where `tab`'s last row stands against the cell's foot with the cell scrolled to its end, and a
 *  problem if blank room was scrolled into under it. */
async function endsAtItsLastRow(lab: Lab, tab: PauseTab): Promise<{ line: string; problem?: string }> {
  const { cell, panel } = cellNow();
  const scrolled = await scrollToItsEnd(lab, panel);
  const view = boxOf(cell);
  const { last } = rowsOf(tab);
  const blank = view.bottom - last.bottom;
  const most = FOOT_ROOM * uiScales[panel.scaled] + SLACK_PX;
  const said = `${tab} scrolled to its end (${scrolled.toFixed(0)} px): ${
    blank.toFixed(0)
  } px blank under its last row`;
  const over = blank > most;
  return {
    line: `  ${said}`,
    problem: over ? `pauseTabScrolled: blank room: ${said}, at most ${most.toFixed(0)}` : undefined,
  };
}

/** Each tab chosen after the one before was scrolled to its end: shown from its top, and ending at its last row. */
export async function tabsScrolled(lab: Lab, canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const said = (found: { line: string; problem?: string }): void => {
    lines.push(found.line);
    if (found.problem) problems.push(found.problem);
  };
  const { panel } = cellNow();
  const controls = await scrollToItsEnd(lab, panel);
  lines.push(`  controls scrolled to its end: ${controls.toFixed(0)} px`);
  if (controls <= 0) problems.push('pauseTabScrolled: the planted cell never scrolled Controls: nothing was measured');
  let from: PauseTab = 'controls';
  for (const tab of CHOSEN) {
    if (canary) pauseTab(tab);
    else choose(tab);
    await lab.step(SETTLE_FRAMES);
    said(shownFromTop(tab, from));
    said(await endsAtItsLastRow(lab, tab));
    from = tab;
  }
  return { lines, problems };
}
