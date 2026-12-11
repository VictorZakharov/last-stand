// `lab ui`'s `skillEarned` state (`../uiKit.ts` `Steps`): a Trial skill earned's card on its first step (the skill's
// icon, name and words, the key it went onto and the skill it took the place of, Next), its box and button inside the
// window (`../uiScreens.ts` `screenShown`). The skill is a stand-in, the hero's own on key 3 (none of the classes'
// Trial skills is in this tree yet), the skill it displaced the one on key 1.
import { G } from '../../../../src/state';
import { openSkillEarned, skillEarnedStep, nextSkillEarned } from '../../../../src/ui/screens/skillEarned/skillEarned';
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';

/** the frames the card has to show in, and then for the kit to lay it out */
const FRAMES = { shown: 30, laid: 3 };

/** the card's first step */
const CARD: ScreenShown = {
  named: 'the skill earned\'s card', root: '#skill-earned', box: '#skill-earned .se-box',
  controls: '#skill-earned .se-next', least: 1,
  also: ['#skill-earned .se-name', '#skill-earned .se-bar', '#skill-earned .se-kept'],
};

/** The card opened for a stand-in skill earned, as the win's popup opens it, and laid out. */
export async function openEarned(lab: Lab): Promise<void> {
  const skills = G.player.cls.skills;
  const def = skills.filter((s) => s.key === '3').pop() ?? skills[0];
  const displaced = skills.find((s) => s.key === '1') ?? null;
  openSkillEarned({ def, key: def.key, displaced });
  await lab.until(() => skillEarnedStep() === 1, FRAMES.shown, `${CARD.named} never showed`);
  await lab.step(FRAMES.laid);
}

/** The card put away, whichever step shows. */
export function closeEarned(): void {
  while (skillEarnedStep() !== 0) nextSkillEarned();
}

const STATE: Steps = {
  order: 231,
  open: openEarned,
  close: closeEarned,
  check: (canary, lab) => screenShown('skillEarned', CARD, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
