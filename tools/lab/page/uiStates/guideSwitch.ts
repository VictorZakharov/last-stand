// `lab ui`'s `guideSwitch` state (`../uiKit.ts` `Steps`): the guide's sections and entries switched as a player
// clicks them, each drawn whole from its first frame (`../uiFlicker.ts`; from play: "in guide ... when switching
// tabs there is noticeable flicker and/or layout shift").
import { closeGuide, openGuide } from '../../../../src/ui/guide/index';
import { pauseTheGame, resumeTheGame } from '../uiPause';
import { clickOn, FLICKER_CANARY, switchesShown, worstSwitchPictured, type Switches } from '../uiFlicker';
import { caught } from '../uiKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';
// (as a namespace: an A/B's other tree may not have the plant, and a named import would stop the module loading)
import * as guideSheet from '../../../../src/ui/guide/guideSheet';
import { guideUp, inGuide } from '../guideShown';

/** Another entry of the section shown: a click on another page of it. */
const nextEntry = (): void => inGuide('.gd-entry[data-ge]:not(.active)')!.click();

const SCREEN: Switches = {
  state: 'guideSwitch',
  cell: '#guide .gd-box',
  switches: [
    { name: 'Foes to Bosses', go: clickOn('#guide [data-gs="bosses"]') },
    { name: 'a boss to another', go: nextEntry },
    { name: 'Bosses to Heroes', go: clickOn('#guide [data-gs="heroes"]') },
    { name: 'a hero to another', go: nextEntry },
    { name: 'Heroes to Tips', go: clickOn('#guide [data-gs="tips"]') },
    { name: 'a tip to another', go: nextEntry },
    { name: 'Tips to Foes', go: clickOn('#guide [data-gs="foes"]') },
    { name: 'a foe to another', go: nextEntry },
  ],
  hide: () => {
    const plant = (guideSheet as { plantInGuide?: typeof guideSheet.plantInGuide }).plantInGuide;
    return plant?.([{ at: '#guide .gd-box', look: { opacity: 0 } }]) ?? (() => undefined);
  },
};

const STATE: Steps = {
  order: 48,
  open: async (lab: Lab) => {
    // (over the game held as its own pause holds it: the guide opens over the pause menu)
    pauseTheGame();
    openGuide({ section: 'foes' });
    await guideUp(lab, 3);
  },
  close: () => {
    closeGuide();
    resumeTheGame();
  },
  check: (canary, lab) => switchesShown(lab, SCREEN, canary),
  pictures: worstSwitchPictured,
  canary: caught(FLICKER_CANARY),
};
export default STATE;
