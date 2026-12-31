// `lab ui`'s `skillEarnedTouch` state (`../uiKit.ts` `Steps`): a Trial skill earned's card by a finger, each step in
// turn: inside the window (`../uiScreens.ts` `screenShown`), its button a finger's height as drawn, and its words
// the touch ones (the skill button, the Bag button, a tap), never the mouse's keys.
import { nextSkillEarned, skillEarnedStep } from '../../../../src/ui/screens/skillEarned/skillEarned';
import { closeEarned, openEarned } from './skillEarned';
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { mouseBack, touchMode } from '../uiTouch';
import { boxOf } from '../lab';
import { caught, type Found } from '../uiKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';

/** a finger's height (css px), as `_skillEarned.scss` sizes the buttons on touch */
const FINGER_PX = 44;
/** words only the mouse's card says */
const MOUSE_WORDS = /\bclick|key [0-9]|press i\b|mouse/i;

/** each step: its words read and its button */
const STEPS: { card: ScreenShown; words: string[]; button: string }[] = [
  { card: { named: 'the skill earned\'s card by touch', root: '#skill-earned', box: '#skill-earned .se-box',
    controls: '#skill-earned .se-next', least: 1 }, words: ['.se-bar'], button: '.se-next' },
  { card: { named: 'the skill earned\'s how-to by touch', root: '#skill-earned', box: '#skill-earned .se-box',
    controls: '#skill-earned .se-ok', least: 1 }, words: ['.se-how', '.se-how2'], button: '.se-ok' },
];

/** The page in touch mode, the card on its first step. */
async function open(lab: Lab): Promise<void> {
  await touchMode(lab);
  await openEarned(lab);
}

/** Each step laid out, its button's height and its words. */
async function check(canary: boolean, lab: Lab): Promise<Found> {
  const lines: string[] = [], problems: string[] = [];
  for (const [at, step] of STEPS.entries()) {
    if (at > 0) {
      nextSkillEarned();
      await lab.until(() => skillEarnedStep() === at + 1, 10, `${step.card.named} never showed`);
      await lab.step(3);
    }
    const found = await screenShown('skillEarnedTouch', step.card, canary, lab);
    lines.push(...found.lines);
    problems.push(...found.problems);
    const button = document.querySelector(`#skill-earned ${step.button}`);
    const tall = button ? boxOf(button).height : 0;
    lines.push(`${step.card.named}: its button ${tall.toFixed(0)} css px tall`);
    if (tall < FINGER_PX)
      problems.push(
        `skillEarnedTouch: ${step.card.named}'s button is ${tall.toFixed(0)} css px tall (${FINGER_PX})`
      );
    for (const selector of step.words) {
      const words = document.querySelector(`#skill-earned ${selector}`)?.textContent ?? '';
      if (MOUSE_WORDS.test(words)) problems.push(`skillEarnedTouch: "${words}" says the mouse's keys`);
    }
  }
  return { lines, problems };
}

const STATE: Steps = {
  order: 301,
  open,
  close: async (lab) => {
    closeEarned();
    await mouseBack(lab);
  },
  check,
  canary: caught(SCREEN_CANARY),
};
export default STATE;
