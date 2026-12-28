// `lab ui`'s `pauseSettings` state (`../uiKit.ts` `Steps`): the pause menu's Settings tab: its colours picked, no hour
// in a run (`../uiPause.ts`), and its beta features: a choice clicked, kept, and said to wait for the next visit, as
// a reload in a run would lose what isn't banked (`src/ui/betaOptions.ts`; `lab pwa --part castle` plays the lobby's).
import { BETA_FEATURES, betaEntry, betaWanted } from '../../../../src/core/betaFeatures';
import { boxOf } from '../lab';
import type { Lab } from '../lab';
import { renderBetaOptions } from '../../../../src/ui/betaOptions';
import { hourHiddenInRun } from '../uiHour';
import { closePause, openPause, PAUSE_CANARY, pauseColourChecked, pauseShown } from '../uiPause';
import { asked, caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';

/** Two checks' lines and problems as one. */
const joinFound = (a: Found, b: Found): Found => ({
  lines: [...a.lines, ...b.lines],
  problems: [...a.problems, ...b.problems],
});

/** Each beta feature switched the other way as a player does, then put back: kept, and said to wait. */
async function betasChecked(lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const reload = document.querySelector<HTMLButtonElement>('#btn-beta-reload')!;
  const waits = (): boolean => !reload.classList.contains('hidden') && reload.disabled && boxOf(reload).width > 0;
  for (const feature of BETA_FEATURES) {
    const before = localStorage.getItem(betaEntry(feature));
    const other = betaWanted(feature) ? 'off' : 'on';
    await lab.clickOn(document.querySelector(`#opt-beta-${feature} [data-g="${other}"]`)!);
    await lab.step(1);
    const kept = localStorage.getItem(betaEntry(feature)) === other;
    if (!kept) found.problems.push(`settings: ${feature} ${other}: not kept`);
    if (!waits()) found.problems.push(`settings: ${feature} ${other}: not said to wait for the next visit`);
    found.lines.push(`  beta feature ${feature}: switched ${other}, "${reload.textContent}" shown beside it`);
    if (before === null) localStorage.removeItem(betaEntry(feature));
    else localStorage.setItem(betaEntry(feature), before);
  }
  renderBetaOptions();
  return found;
}

/** The tab within the window (with the canary, the tab alone); else its colours picked and no hour in a run. */
async function settingsChecked(canary: boolean, lab: Lab): Promise<Found> {
  if (canary) return pauseShown(lab, 'settings');
  return joinFound(joinFound(await pauseColourChecked(lab), hourHiddenInRun()), await betasChecked(lab));
}

const STATE: Steps = {
  order: 410,
  inRun: true,
  open: () => openPause('settings', asked.canary),
  close: closePause,
  check: settingsChecked,
  canary: caught(PAUSE_CANARY),
};
export default STATE;
