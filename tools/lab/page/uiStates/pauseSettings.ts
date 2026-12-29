// `lab ui`'s `pauseSettings` state (`../uiKit.ts` `Steps`): the pause menu's Settings tab: its colours picked, no hour
// in a run (`../uiPause.ts`), and its beta features (`src/ui/betaOptions.ts`): each clicked on and off over and over,
// in effect at once and kept, and in a party its host's choice shown, said to be and not to be changed.
import {
  BETA_FEATURES, betaEntry, betaOn, holdBetas, readBetasAgain, type BetaFeature,
} from '../../../../src/core/betaFeatures';
import { boxOf, revealOf } from '../lab';
import type { Lab, Pictured } from '../lab';
import { hourHiddenInRun } from '../uiHour';
import { closePause, openPause, PAUSE_CANARY, pauseColourChecked, pauseShown } from '../uiPause';
import { asked, caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';

/** Two checks' lines and problems as one. */
const joinFound = (a: Found, b: Found): Found => ({
  lines: [...a.lines, ...b.lines],
  problems: [...a.problems, ...b.problems],
});

/** how many times each is switched there and back */
const TIMES = 3;

const betaButton = (feature: BetaFeature, side: 'on' | 'off'): HTMLButtonElement =>
  document.querySelector<HTMLButtonElement>(`#opt-beta-${feature} [data-g="${side}"]`)!;

/** What's wrong with `feature` as the menu, the game and the storage have it, where it should be `side`; or none. */
function wrongWith(feature: BetaFeature, side: 'on' | 'off', kept: string | null): string | null {
  if (betaOn(feature) !== (side === 'on')) return 'not in effect';
  if (!betaButton(feature, side).classList.contains('active')) return 'not shown in the menu';
  return localStorage.getItem(betaEntry(feature)) === kept ? null : 'not kept';
}

/** Whether `part` of the page can be come to: scrolled to, it's drawn whole inside the cell the pages show in. */
async function reached(lab: Lab, part: Element): Promise<boolean> {
  revealOf(part);
  await lab.step(3);
  const box = boxOf(part);
  const cell = boxOf(document.querySelector('#pause .pb-pages')!);
  return box.width > 0 && box.height > 0 && box.top >= cell.top - 1 && box.bottom <= cell.bottom + 1;
}

/** Each beta feature switched as a player does, over and over, then as a party holds it; put back after. */
async function betasChecked(lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const said = document.querySelector('#beta-held')!;
  // (what's said of one at its way in sends him to this heading: short windows left it out, and an upright phone cut
  // it off past the page's foot with no scroll to it)
  const headed = await reached(lab, document.querySelector('#beta-heading')!);
  found.lines.push(`  beta features: their heading ${headed ? 'shown' : 'not to be come to'}`);
  if (!headed) found.problems.push('settings: no heading says which are the beta features');
  for (const feature of BETA_FEATURES) {
    const before = localStorage.getItem(betaEntry(feature));
    for (let k = 0; k < TIMES * 2; k++) {
      const side = k % 2 ? 'on' : 'off';
      await lab.clickOn(betaButton(feature, side));
      await lab.step(1);
      const wrong = wrongWith(feature, side, side);
      if (wrong) found.problems.push(`settings: ${feature} switched ${side}: ${wrong}`);
    }
    found.lines.push(`  beta feature ${feature}: switched ${TIMES * 2} times, each in effect at once`);
    const stood = boxOf(betaButton(feature, 'on')).left;
    holdBetas([]);
    await lab.step(3);
    const moved = boxOf(betaButton(feature, 'on')).left - stood;
    if (Math.abs(moved) > 1) {
      found.problems.push(`settings: ${feature}'s switch moves ${moved.toFixed(0)} px as a party holds it`);
    }
    await lab.clickOn(betaButton(feature, 'on'));
    await lab.step(1);
    const wrong = wrongWith(feature, 'off', 'on');
    if (wrong) found.problems.push(`settings: ${feature}, off in his party, pressed on: ${wrong}`);
    const dimmed = (): boolean => document.querySelector(`#opt-beta-${feature}`)!.classList.contains('held');
    if (!dimmed()) found.problems.push(`settings: ${feature}, held by his party, its switch looks free`);
    const row = boxOf(said);
    if (row.width <= 0 || row.right > innerWidth) found.problems.push('settings: nothing says his party holds them');
    found.lines.push(`  beta feature ${feature} in a party: "${said.textContent}"`);
    holdBetas(null);
    if (dimmed()) found.problems.push(`settings: ${feature}, his own again, its switch looks held`);
    if (before === null) localStorage.removeItem(betaEntry(feature));
    else localStorage.setItem(betaEntry(feature), before);
  }
  readBetasAgain();
  await lab.step(3);
  if (!said.classList.contains('hidden')) found.problems.push('settings: a party said to hold them after he left it');
  return found;
}

/** The tab within the window (with the canary, the tab alone); else its colours picked and no hour in a run. */
async function settingsChecked(canary: boolean, lab: Lab): Promise<Found> {
  if (canary) return pauseShown(lab, 'settings');
  return joinFound(joinFound(await pauseColourChecked(lab), hourHiddenInRun()), await betasChecked(lab));
}

/** The tab as a party's member has it, its host's choice in the beta features' rows. */
async function heldPictured(lab: Lab): Promise<Pictured[]> {
  holdBetas([]);
  await lab.step(3);
  revealOf(document.querySelector('#beta-held')!);
  await lab.step(3);
  const held = await lab.screen('its beta features in a party');
  holdBetas(null);
  await lab.step(3);
  return [held];
}

const STATE: Steps = {
  order: 410,
  inRun: true,
  open: () => openPause('settings', asked.canary),
  close: closePause,
  check: settingsChecked,
  pictures: heldPictured,
  canary: caught(PAUSE_CANARY),
};
export default STATE;
