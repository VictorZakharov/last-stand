// The Trials' card (`#trials`), opened by the Waking Stone in the stone chamber under the ruins (game/trialsQuest.ts,
// its `trialStone` village use): the trial of the class being played, its name, what wakes to meet it and what it
// earns, and a Begin button, which puts the card away and begins the trial's fight (game/trialFight.ts); while one is
// under way Begin says so and the card stays.
// Enter or Space begins, Escape or Leave puts it away; it's a dialog as the talk is (ui/dialogs.ts), so mouse look
// lets go while it's up.
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { CLASSES } from '../../../data/classes/index';
import { TRIAL_ANY, TRIALS } from '../../../data/sunkenTrials';
import { TRIAL_REWARDS } from '../../../data/trialRewards';
import { G } from '../../../state';
import { peekProfile } from '../../../loot/profile';
import { saveSlot } from '../../../loot/saveSlots';
import { skillArt } from '../../skillArt';
import { screen } from '../../screenKit';
import { drawTrials } from './trialsSheet';
import { dialog } from '../../dialogs';
import { cachedId, idOpen } from '../../domCache';
import { beginTrial, trialUnderway } from '../../../game/trialFight';

const box = (): HTMLElement | null => cachedId('trials');

/** Whether the card is up (a harness reads it). */
export const trialsOpen = (): boolean => idOpen('trials');

/** Read the current save without loading another hero or granting anything. A preview or
 * an older save can have the skill and the win recorded independently. */
function progress(card: HTMLElement, current: string): void {
  const roster = card.querySelector<HTMLElement>('.tr-roster')!;
  roster.replaceChildren();
  const slot = saveSlot();
  let completed = 0;
  for (const [id, impl] of Object.entries(TRIAL_REWARDS)) {
    const cls = CLASSES[id], skill = cls.skills.find((s) => s.impl === impl);
    if (!skill) continue;
    const profile = (id === G.profile.classId ? G.profile : peekProfile(id, slot)) as
      { questTrials?: { done?: boolean }; trialSkills?: string[] } | null;
    const done = !!profile?.questTrials?.done, earned = !!profile?.trialSkills?.includes(impl);
    if (done) completed++;
    const seat = document.createElement('div');
    seat.className = 'tr-slot' + (id === current ? ' current' : '');
    const add = (name: string, text: string): HTMLElement => {
      const el = document.createElement('div');
      el.className = name;
      el.textContent = text;
      seat.append(el);
      return el;
    };
    const crest = add('tr-crest', '');
    const icon = document.createElement('div');
    icon.className = 'tr-icon';
    crest.append(icon);
    const art = skillArt(skill) ?? '';
    for (const face of id === current ? [icon, card.querySelector<HTMLElement>('.tr-art')!] : [icon]) {
      Object.assign(face.dataset, { art, glyph: skill.icon.glyph, color: skill.icon.color });
      face.style.backgroundImage = art ? `url("${art}")` : '';
    }
    add('tr-class', cls.name);
    add('tr-skill' + (earned ? ' won' : ''), skill.name);
    add('tr-result' + (done ? ' won' : ''), (done ? 'Complete' : 'Incomplete') + (earned ? ' · Earned' : ' · Locked'));
    roster.append(seat);
    if (id === current) {
      card.querySelector('.tr-earn')!.textContent = earned ? `${skill.name} already earned` : `Win to unlock ${skill.name}`;
      card.querySelector('.tr-begin')!.textContent = done ? 'Replay trial' : 'Begin the trial';
    }
  }
  card.querySelector('.tr-save')!.textContent = `Save ${slot}`;
  card.querySelector('.tr-progress')!.textContent = `${completed} of ${roster.childElementCount} trials complete`;
}

/** The card shown with class `classId`'s trial. */
export function openTrials(classId: string): void {
  const card = box();
  if (!card) return;
  const trial = TRIALS[classId] ?? TRIAL_ANY;
  const cls = CLASSES[classId];
  card.querySelector('.tr-kicker')!.textContent = cls ? `${cls.name}  ·  Waking Stone` : 'Your trial';
  card.querySelector('.tr-name')!.textContent = trial.title;
  card.querySelector('.tr-says')!.textContent = trial.says;
  card.querySelector('.tr-who')!.textContent = `Defeat ${trial.guardian}.`;
  progress(card, classId);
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
