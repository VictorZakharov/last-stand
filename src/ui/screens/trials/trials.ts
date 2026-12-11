// The Trials' card (`#trials`), opened by the Waking Stone in the stone chamber under the ruins (game/trialsQuest.ts,
// its `trialStone` village use): the trial of the class being played, its name, what wakes to meet it and what it
// earns, and a Begin button, which puts the card away and begins the trial's fight (game/trialFight.ts); while one is
// under way Begin says so and the card stays.
// Enter or Space begins, Escape or Leave puts it away; it's a dialog as the talk is (ui/dialogs.ts), so mouse look
// lets go while it's up.
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { CLASSES } from '../../../data/classes/index';
import { TRIAL_ANY, TRIALS } from '../../../data/trials';
import { screen } from '../../screenKit';
import { drawTrials } from './trialsSheet';
import { dialog } from '../../dialogs';
import { beginTrial, trialUnderway } from '../../../game/trialFight';

const box = (): HTMLElement | null => document.getElementById('trials');

/** Whether the card is up (a harness reads it). */
export const trialsOpen = (): boolean => !(box()?.classList.contains('hidden') ?? true);

/** The card shown with class `classId`'s trial. */
export function openTrials(classId: string): void {
  const card = box();
  if (!card) return;
  const trial = TRIALS[classId] ?? TRIAL_ANY;
  const cls = CLASSES[classId];
  card.querySelector('.tr-kicker')!.textContent = cls ? `The ${cls.name}’s trial` : 'Your trial';
  card.querySelector('.tr-name')!.textContent = trial.title;
  card.querySelector('.tr-says')!.textContent = trial.says;
  card.querySelector('.tr-who')!.textContent = `Waiting below: ${trial.guardian}.`;
  card.querySelector('.tr-earn')!.textContent = 'Earns: one power for this hero alone, stronger than any skill he has.';
  card.querySelector('.tr-shut')!.classList.add('hidden');
  card.classList.remove('hidden');
  sfx.click();
}

/** Begin pressed: the card put away and the trial begun, or, with one under way, the card saying so. */
function begin(): void {
  const card = box();
  if (!card) return;
  if (trialUnderway()) {
    card.querySelector('.tr-shut')!.classList.remove('hidden');
    sfx.click();
    return;
  }
  closeTrials();
  void beginTrial();
}

/** The card put away. */
export function closeTrials(): void {
  const card = box();
  if (!card || card.classList.contains('hidden')) return;
  card.classList.add('hidden');
  sfx.click();
}

screen({
  init() {
    const card = box();
    if (!card) return;
    drawTrials();
    card.querySelector<HTMLButtonElement>('.tr-begin')!.addEventListener('click', (e) => {
      e.stopPropagation();
      begin();
    });
    card.querySelector<HTMLButtonElement>('.tr-leave')!.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTrials();
    });
  },
});
// (its keys while it's up, and Escape putting it away with the other dialogs)
dialog({
  open: trialsOpen,
  close: closeTrials,
  keys: () => {
    if (wasPressed('enter') || wasPressed('numpadenter') || wasPressed('space')) begin();
  },
});
