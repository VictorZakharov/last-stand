// A Trial skill earned (`#skill-earned`; Kenneth's round 19: the popup that says what was earned and how to change
// skills): told by `skillEarned` (game/trialReward.ts) at the win, shown once he's back before the stone in the
// chamber, the way back done and the screen lit (`SHOW_AFTER` s on, so the fight's banner has gone). Two steps: the
// skill (its icon, name and words, the key it's on now and what it took the place of, which stays his, in his book),
// Next; then how to change skills (the inventory, its skill bar and book, by the mouse or by touch as the input in
// hand is), Got it. Enter, Space or the button go on; Escape goes on from the first step too, so the second is
// always seen. A dialog (ui/dialogs.ts), so mouse look lets go while it's up. Drawn by the engine
// (`skillEarnedSheet.ts`).
import { drawSkillEarned } from './skillEarnedSheet';
import { G } from '../../../state';
import { on } from '../../../events';
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { parchmentSounds } from '../../../core/sounds/parchment';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { cachedId, idOpen } from '../../domCache';
import { isTouch } from '../../touch';
import { skillArt } from '../../skillArt';
import { wayStep } from '../../../game/trialRise';
import { TRIAL } from '../../../game/trialState';
import type { Earned } from '../../../game/trialReward';
import type { SkillKey } from '../../../types';

/** seconds after he's back and the screen lit before it shows */
const SHOW_AFTER = 1.2;
/** each key as the card names it, by the mouse and the keyboard, and by touch */
const KEY_WORDS: Record<SkillKey, [string, string]> = {
  mouse0: ['the left mouse button', 'the attack button'],
  mouse2: ['the right mouse button', 'its skill button'],
  1: ['key 1', 'its skill button'],
  2: ['key 2', 'its skill button'],
  3: ['key 3', 'its skill button'],
  4: ['key 4', 'its skill button'],
  q: ['Q', 'the draught button'],
};

const box = (): HTMLElement | null => cachedId('skill-earned');
/** a skill earned waiting to be shown, and since when he's stood ready for it (game time) */
let waiting: Earned | null = null;
let readySince = -1;

/** Whether the card is up (a harness reads it). */
export const skillEarnedOpen = (): boolean => idOpen('skill-earned');

/** Which step shows: 1 the skill, 2 how to change skills (0: none). */
export function skillEarnedStep(): number {
  const card = box();
  if (!card || card.classList.contains('hidden')) return 0;
  return card.querySelector('.se-two')!.classList.contains('hidden') ? 1 : 2;
}

/** `text` into the card's `selector`. */
function write(card: HTMLElement, selector: string, text: string): void {
  card.querySelector(selector)!.textContent = text;
}

/** The card shown on its first step, for `got`. */
export function openSkillEarned(got: Earned): void {
  const card = box();
  if (!card) return;
  const touch = isTouch();
  const icon = card.querySelector<HTMLElement>('.se-icon')!;
  const art = skillArt(got.def);
  icon.dataset.art = art ?? '';
  icon.dataset.glyph = got.def.icon.glyph;
  icon.dataset.color = got.def.icon.color;
  icon.querySelector<HTMLElement>('i')!.style.backgroundImage = art ? `url('${art}')` : '';
  write(card, '.se-name', got.def.name);
  write(card, '.se-stats', `${got.def.cost} Energy   ·   ${got.def.cooldown}s cooldown`);
  write(card, '.se-desc', got.def.desc);
  const key = KEY_WORDS[got.key][touch ? 1 : 0];
  const was = got.displaced && got.displaced.impl !== got.def.impl ? got.displaced.name : null;
  write(card, '.se-bar', `Equipped on ${key}${was ? `  ·  Replaces ${was}` : ''}`);
  write(card, '.se-kept', was ? `${was} is still in your skill book.` : 'This hero keeps the skill permanently.');
  write(card, '.se-how', touch ? 'Tap Bag to open your inventory.' : 'Press I to open your inventory.');
  write(card, '.se-slot', touch ? 'Tap the skill bar slot you want to change.' : 'Click the skill bar slot you want to change.');
  write(card, '.se-pick', touch ? 'Tap a skill in the book to equip it.' : 'Choose a skill from the book to equip it.');
  write(card, '.se-how2', (touch ? '' : 'Right-click a slot to clear it. ') + 'Change skills in the village or between waves.');
  card.querySelector('.se-box')!.setAttribute('aria-labelledby', 'se-name');
  card.querySelector('.se-one')!.classList.remove('hidden');
  card.querySelector('.se-two')!.classList.add('hidden');
  card.classList.remove('hidden');
  parchmentSounds.taken();
}

/** On to the next step, or the card put away after the last. */
export function nextSkillEarned(): void {
  const card = box();
  if (!card || card.classList.contains('hidden')) return;
  sfx.click();
  if (skillEarnedStep() === 1) {
    card.querySelector('.se-one')!.classList.add('hidden');
    card.querySelector('.se-two')!.classList.remove('hidden');
    card.querySelector('.se-box')!.setAttribute('aria-labelledby', 'se-title');
    return;
  }
  card.classList.add('hidden');
}

/** Whether he stands where the card may show: back in the village or its chamber, no way under way, no fight. */
const readyForIt = (): boolean => G.mode === 'menu' && !wayStep() && !TRIAL.on && G.arena.room !== 'trialsDeep';

screen({
  init() {
    const card = box();
    if (!card) return;
    drawSkillEarned();
    for (const button of card.querySelectorAll<HTMLButtonElement>('.se-next, .se-ok')) {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        nextSkillEarned();
      });
    }
    on('skillEarned', (got) => {
      waiting = got;
      readySince = -1;
    });
  },
  frame() {
    if (!waiting) return;
    if (!readyForIt()) {
      readySince = -1;
      return;
    }
    if (readySince < 0) readySince = G.time;
    if (G.time - readySince < SHOW_AFTER) return;
    const got = waiting;
    waiting = null;
    openSkillEarned(got);
  },
});
// (its keys while it's up; Escape goes on from the first step, so how to change skills is always seen)
dialog({
  open: skillEarnedOpen,
  close: nextSkillEarned,
  keys: () => {
    if (wasPressed('enter') || wasPressed('numpadenter') || wasPressed('space')) nextSkillEarned();
  },
});
