// `lab ui`'s time of day: the pause menu's slider for the hour the village is lit for (`src/game/clock.ts`), shown in
// the village alone, on the menu's Performance tab. In the lobby's pause menu it must show within the window on its
// tab, hold the hour it's moved to and say it, and its first step must give the clock back (Auto); in a run's it
// mustn't show (a biome keeps its own light). Opened on the Settings tab, as it once was, the row stood on a page
// hidden by its `visibility` (`.pb-page.off`), laid out at no width above the window: it read as shown and out of
// the window, and the state failed on main. Its box is read where the engine draws it (`boxOf`): the page's own copy
// of the menu is out of sight (`.kit-mirror`), and read there the row was out of the window on its own tab too.
// `canary` leaves the hour held as the slider goes back to Auto, and reads the row with another tab open than its
// own, each of which must be caught.
import { G } from '../../../src/state';
import { heldHour, holdHour } from '../../../src/game/clock';
import { pauseTab, showPause } from '../../../src/ui/menus';
import type { PauseTab } from '../../../src/ui/menus';
import { boxOf } from './lab';

/** What a state's check found: its lines and its problems. */
export interface HourFound { lines: string[]; problems: string[] }

/** the canary's problem as the check names it, and what it plants */
export const HOUR_CANARY = { name: 'Auto left the hour held', what: 'the hour left held at Auto' };
/** the second canary's: the row read with another tab of the menu open */
export const HOUR_TAB_CANARY = { name: 'the time of day\'s tab is shut', what: 'another tab open than its own' };

/** the hour the slider is moved to, and its first step, Auto */
const TRIED = 21.5;
const AUTO = -0.5;

/** The slider moved to `value` as a player's drag leaves it: its value set and its input heard. */
function slideTo(value: number): void {
  const slider = document.querySelector<HTMLInputElement>('#opt-hour');
  if (!slider) throw new Error('lab: ui: the pause menu has no time of day slider');
  slider.value = String(value);
  slider.dispatchEvent(new Event('input', { bubbles: true }));
}

/** What the slider's value says now. */
const shownValue = (): string => document.querySelector('#opt-hour-value')?.textContent ?? '';

/** What the time of day's row is: shown by the game, on a tab that's open, and its box within the window. */
interface RowSeen { shown: boolean; onOpenTab: boolean; within: boolean }

/** The time of day's row, as the game shows it. */
function hourRow(): HTMLElement {
  const row = document.querySelector<HTMLElement>('.hour-row');
  if (!row) throw new Error('lab: ui: the pause menu has no time of day row');
  return row;
}

/** Whether the time of day's row is shown, on an open tab, and its box within the window. */
function rowShown(): RowSeen {
  const row = hourRow();
  if (row.classList.contains('hidden')) return { shown: false, onOpenTab: false, within: true };
  // (a shut tab's page is laid out nowhere: read as the row not shown, the canary's other tab went unseen)
  const onOpenTab = !!row.offsetParent && getComputedStyle(row).visibility === 'visible';
  const box = boxOf(row);
  const inside = box.left >= -0.5 && box.top >= -0.5 && box.width > 0;
  const within = inside && box.right <= innerWidth + 0.5 && box.bottom <= innerHeight + 0.5;
  return { shown: true, onOpenTab, within };
}

/** A tab of the pause menu other than `tab`. */
const otherTab = (tab: PauseTab): PauseTab => (tab === 'settings' ? 'controls' : 'settings');

/** The pause menu's tab that holds the time of day's row. */
function hourTab(): PauseTab {
  const page = hourRow().closest<HTMLElement>('[data-pause-page]');
  if (!page) throw new Error('lab: ui: the time of day row is on no tab of the pause menu');
  return page.dataset.pausePage as PauseTab;
}

/** The lobby's pause menu opened in the village, on the tab that holds the time of day. */
export function openPauseLobby(): void {
  if (G.arena.place !== 'village') throw new Error('lab: ui: the lobby is not in the village');
  showPause(true);
  pauseTab(hourTab());
}

/** The lobby's pause menu put away, the clock followed again. */
export function closePauseLobby(): void {
  holdHour(null);
  showPause(false);
}

/** The slider in the lobby's pause menu: shown, holding the hour it's moved to, and Auto giving the clock back. */
export function hourShown(canary: boolean): HourFound {
  const problems: string[] = [];
  if (canary) pauseTab(otherTab(hourTab()));
  const row = rowShown();
  if (canary) pauseTab(hourTab());
  if (!row.shown) problems.push('pauseLobby: the time of day is not shown in the village');
  if (row.shown && !row.onOpenTab) problems.push(`pauseLobby: ${HOUR_TAB_CANARY.name} (${hourTab()})`);
  if (row.onOpenTab && !row.within) problems.push('pauseLobby: the time of day reaches out of the window');
  if (row.onOpenTab) {
    const page = boxOf(hourRow().closest<HTMLElement>('.pb-pages')!);
    for (const output of hourRow().querySelectorAll('output')) {
      const value = boxOf(output);
      if (!value.width || value.left < page.left - 0.5 || value.right > page.right + 0.5) {
        problems.push('pauseLobby: ' + output.id + ' outside the visible page');
      }
    }
  }
  slideTo(TRIED);
  const held = heldHour();
  const heldSays = shownValue();
  if (held !== TRIED) problems.push(`pauseLobby: the slider at ${TRIED} held the hour at ${held}`);
  if (heldSays !== '21:30') problems.push(`pauseLobby: the slider at ${TRIED} says "${heldSays}"`);
  slideTo(AUTO);
  if (canary) holdHour(TRIED);
  const after = heldHour();
  const autoSays = shownValue();
  if (after !== null) problems.push(`pauseLobby: ${HOUR_CANARY.name} at ${after}`);
  if (!autoSays.startsWith('Auto')) problems.push(`pauseLobby: the slider at Auto says "${autoSays}"`);
  holdHour(null);
  const shownOn = `shown ${row.shown} on ${hourTab()}, within the window ${row.within}`;
  const lines = [`  time of day: ${shownOn}, at ${TRIED} held ${held} ("${heldSays}"), at Auto held ${after}`];
  return { lines, problems };
}

/** The run's pause menu: no time of day in it. */
export function hourHiddenInRun(): HourFound {
  const { shown } = rowShown();
  const problems = shown ? ['pause: the time of day is shown in a run'] : [];
  return { lines: [`  time of day: shown ${shown} in a run`], problems };
}
