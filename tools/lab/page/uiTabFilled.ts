// `lab ui`'s Performance tab filled as it opens (the `pauseLobby` state): the pause menu writes a tab's options only
// as that tab opens (`syncPauseTab` in src/ui/menus.ts), so one filled with another tab's shows nothing, or an old
// value, till the player opens that one. The time of day and the network's box stood so from the day each tab was
// filled alone: the slider half way along with no hour after it. Each is given a wrong value with the Controls tab
// open, then the Performance tab is opened from there, Settings never, and each must show what the game has.
// `canary` gives the wrong values again once the tab is open, as a tab that filled neither would leave them.
import { heldHour } from '../../../src/game/clock';
import { pauseTab } from '../../../src/ui/menus';
import { netHudEnabled } from '../../../src/ui/netHud';
import type { Found, Planted } from './uiKit';

/** the canary's problem as the check names it, and what it plants */
export const FILLED_CANARY: Planted = { name: 'as the tab opened', what: 'options left with old values' };

/** An option of the Performance tab: what it shows, whether that is what the game has, and a wrong value for it. */
interface Option {
  name: string;
  shows(): string;
  right(shown: string): boolean;
  spoil(): void;
}

/** The pause menu's element `id`. */
function elementOf<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`lab: ui: the pause menu has no #${id}`);
  return element as T;
}

/** an hour the slider never rests on while the clock is followed (its first step, -0.5, is Auto) */
const WRONG_HOUR = '11.5';

const OPTIONS: Option[] = [
  {
    name: 'the time of day\'s value',
    shows: () => elementOf('opt-hour-value').textContent ?? '',
    right: (shown) => /^Auto \d{1,2}:\d{2}$/.test(shown),
    spoil: () => { elementOf('opt-hour-value').textContent = ''; },
  },
  {
    name: 'the time of day\'s slider',
    shows: () => elementOf<HTMLInputElement>('opt-hour').value,
    right: (shown) => shown === '-0.5',
    spoil: () => { elementOf<HTMLInputElement>('opt-hour').value = WRONG_HOUR; },
  },
  {
    name: 'Show network stats',
    shows: () => String(elementOf<HTMLInputElement>('opt-net').checked),
    right: (shown) => shown === String(netHudEnabled()),
    spoil: () => { elementOf<HTMLInputElement>('opt-net').checked = !netHudEnabled(); },
  },
];

/** The Performance tab opened from the Controls tab: each option on it shows what the game has. */
export function performanceFilled(canary: boolean): Found {
  if (heldHour() !== null) throw new Error('lab: ui: the hour is held: the tab is read with the clock followed');
  pauseTab('controls');
  for (const option of OPTIONS) option.spoil();
  pauseTab('performance');
  if (canary) for (const option of OPTIONS) option.spoil();
  const shown = OPTIONS.map((option) => ({ option, says: option.shows() }));
  pauseTab('performance');
  const wrong = shown.filter(({ option, says }) => !option.right(says));
  return {
    lines: [`  the Performance tab opened first: ${OPTIONS.length - wrong.length} of ${OPTIONS.length} options filled`],
    problems: wrong.map(({ option, says }) => `pauseLobby: ${option.name} read "${says}" ${FILLED_CANARY.name}`),
  };
}
