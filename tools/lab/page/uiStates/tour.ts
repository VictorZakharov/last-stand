// `lab ui`'s `tour` state (`../uiKit.ts` `Steps`): the village tour's caption and Skip button over the flight
// (src/ui/screens/tour). `lab villagetour` reads the tour itself; this is the screen as every `lab ui` size shows it.
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';
import { CLIPS } from '../../../../src/data/tour';
import { boxOf } from '../lab';
import { checkPrompt } from '../sceneHold';
import { skipTour, startTour, tourOn, tourPrompt, tourSeek } from '../../../../src/game/tour';

const TOUR_SCREEN: ScreenShown = {
  named: 'the village tour', root: '#tour', box: '#tour .tour-caption', controls: '#tour .tour-play', least: 0,
};
/** frames the kit takes to lay the screen out */
const SETTLE = 8;

const STATE: Steps = {
  order: 259,
  async open(lab) {
    startTour({ silent: true, manual: true });
    for (let frame = 0; frame < 300 && !tourOn(); frame++) {
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    // (the villagers' clip, the longest: its long sentence, the caption at its widest)
    const clip = CLIPS.find((c) => c.id === 'villagers')!;
    tourSeek(clip.start + clip.length * 0.6);
    await lab.step(SETTLE);
  },
  async close(lab) {
    skipTour();
    await lab.step(SETTLE);
  },
  async check(canary, lab) {
    const result = await screenShown('tour', TOUR_SCREEN, canary, lab);
    checkPrompt(tourPrompt(), boxOf(document.querySelector(TOUR_SCREEN.box)!), result.problems);
    return result;
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
