// `lab ui`'s `skillEarnedHow` state (`../uiKit.ts` `Steps`): a Trial skill earned's card on its second step, how to
// change skills (by the mouse, or by touch where the input in hand is a finger), Got it, its box and button inside
// the window (`../uiScreens.ts` `screenShown`).
import { nextSkillEarned, skillEarnedStep } from '../../../../src/ui/screens/skillEarned/skillEarned';
import { closeEarned, openEarned } from './skillEarned';
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';

/** the card's second step */
const CARD: ScreenShown = {
  named: 'the skill earned\'s how-to', root: '#skill-earned', box: '#skill-earned .se-box',
  controls: '#skill-earned .se-ok', least: 1, also: ['#skill-earned .se-how', '#skill-earned .se-how2'],
};

/** The card opened and gone on to its second step by Next. */
async function open(lab: Lab): Promise<void> {
  await openEarned(lab);
  nextSkillEarned();
  await lab.until(() => skillEarnedStep() === 2, 10, `${CARD.named} never showed`);
  await lab.step(3);
}

const STATE: Steps = {
  order: 251,
  open,
  close: closeEarned,
  check: (canary, lab) => screenShown('skillEarnedHow', CARD, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
