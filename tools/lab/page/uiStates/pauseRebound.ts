// `lab ui`'s `pauseRebound` state (`../uiKit.ts` `Steps`): the hero's keys given other skills while the pause menu is
// closed, as gear put on or taken off gives them, then the menu opened on Controls. Its keyboard and mouse are written
// in place then, a key at a time (`morphInto`, src/ui/morph.ts), so each opening is held to the same page written from
// nothing: the same markup, and the same pixels off the engine's canvas. It says how many panels each change had made
// again (written whole, all 299 of them). The canary leaves one key saying a skill it no longer has.
import { tileOf } from '../decorShots';
import type { Lab, Pictured } from '../lab';
import { changedShare } from '../rustPixels';
import { caught, type Found, type Steps } from '../uiKit';
import { closePause, openPause } from '../uiPause';
import { pagesNow, settle } from '../uiTabSwitch';
import { renderControlsHelp } from '../../../../src/ui/menus';
import { SKILL_KEYS, type Loadout } from '../../../../src/loot/loadout';
import { panelsRemoved } from '../../../../src/ui/kit/kitCounts';

const STALE = { name: 'not as written afresh', what: 'a key left saying a skill it no longer has' };

/** frames run with the menu closed after the skills change: written in the first, its panels followed in the rest */
const CLOSED_FRAMES = 12;
/** the most of the page's pixels that may differ from the page written from nothing */
const CHANGED_MOST = 0.0005;

/** One change of the keys: what it is, and the skill each key has after it. */
interface Rebound { said: string; keys(before: Loadout): Loadout }

/** Every key given the skill of the key after it. */
function turnedRound(before: Loadout): Loadout {
  const turned = { ...before };
  SKILL_KEYS.forEach((key, at) => { turned[key] = before[SKILL_KEYS[(at + 1) % SKILL_KEYS.length]]; });
  return turned;
}

const REBOUNDS: Rebound[] = [
  { said: 'every key another skill', keys: turnedRound },
  { said: 'no skill on the right button and 1', keys: (before) => ({ ...before, mouse2: null, 1: null }) },
  { said: 'the skills as they were', keys: (before) => before },
];

/** each change's page, as it opened and as written from nothing */
const pictured: Pictured[] = [];

/** The Controls page's diagrams. */
function diagrams(): HTMLElement {
  const found = document.querySelector<HTMLElement>('#pause .controls-help');
  if (!found) throw new Error('pauseRebound: the pause menu has no controls');
  return found;
}

/** The diagrams written from nothing into an element of their own, in the place of those shown. */
function writeAfresh(): void {
  const shown = diagrams();
  const empty = document.createElement('div');
  empty.className = 'controls-help';
  shown.replaceWith(empty);
  renderControlsHelp(document.querySelector('#pause')!);
}

/** One change made with the menu closed, and the page it opens on held to the page written from nothing. */
async function reboundChecked(lab: Lab, { said, keys }: Rebound, before: Loadout, canary: boolean): Promise<Found> {
  const removed = panelsRemoved();
  lab.player.loadout = keys(before);
  await lab.step(CLOSED_FRAMES);
  const again = panelsRemoved() - removed;
  openPause('controls', false);
  if (canary) diagrams().querySelector('.kb-key.on.art small')!.textContent = 'Left as it was';
  await settle(lab);
  const inPlace = pagesNow();
  const markup = diagrams().outerHTML;
  writeAfresh();
  await settle(lab);
  const afresh = pagesNow();
  const sameMarkup = diagrams().outerHTML === markup;
  closePause();
  await lab.step(1);
  pictured.push({ label: said, tiles: [tileOf(inPlace, 'as it opened'), tileOf(afresh, 'written afresh')], notes: [] });
  const apart = changedShare(inPlace.data, afresh.data);
  const line = `${said}: ${again} panels made again, ${(apart * 100).toFixed(2)}% of the page apart from it written`
    + ` afresh, its markup ${sameMarkup ? 'the same' : 'another'}`;
  const right = apart <= CHANGED_MOST && sameMarkup;
  return { lines: [`  ${line}`], problems: right ? [] : [`pauseRebound: ${STALE.name}: ${line}`] };
}

/** Each change in turn, the hero's own skills back at the end. */
async function reboundsChecked(canary: boolean, lab: Lab): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const before = lab.player.loadout;
  pictured.length = 0;
  closePause();
  await lab.step(1);
  try {
    for (const rebound of REBOUNDS) {
      const found = await reboundChecked(lab, rebound, before, canary);
      lines.push(...found.lines);
      problems.push(...found.problems);
    }
  } finally {
    lab.player.loadout = before;
  }
  return { lines, problems };
}

const STATE: Steps = {
  order: 149,
  open: () => openPause('controls', false),
  close: closePause,
  check: reboundsChecked,
  pictures: async () => pictured,
  canary: caught(STALE),
};
export default STATE;
