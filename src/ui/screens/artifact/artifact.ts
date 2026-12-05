// An artifact found (`#artifact`): Hollis's circlet, taken from his hand at the hunt's hand-in (issue #929, his talk's
// `reward` act: game/hollisQuest.ts `claimReward`, which says `questCompleted`). A card over the room: the circlet
// drawn, its name, where it's kept (on its cushion in the house of records, never worn: from play, "you don't wear
// the circlet, you keep it in the house of records"), its blessing (+2% movement speed for every hero, forever), and
// the quest complete. From play: the hunt ended unnoticed as its tenth page was taken, a
// "Quest complete" card before anything was handed in; now this card is its end. Enter, Space, Escape or its button
// (Take it to the records) put it away; it's a dialog as the talk is (ui/dialogs.ts), so mouse look lets go while it's up.
import { on } from '../../../events';
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { parchmentSounds } from '../../../core/sounds/parchment';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';

const box = (): HTMLElement | null => document.getElementById('artifact');

/** Whether the card is up (a harness reads it). */
export const artifactOpen = (): boolean => !(box()?.classList.contains('hidden') ?? true);

/** The card shown: the circlet found, what it does and where it stands. */
export function openArtifact(): void {
  const card = box();
  if (!card) return;
  card.querySelector('.af-does')!.textContent = 'Kept on its cushion among the trophies in your homestead, its blessing on every hero who lives here: +2% movement speed, forever.';
  card.querySelector('.af-where')!.textContent = 'Not for wearing: it rests with the trophies, or set it out on any display spot in your house as a curio. It works wherever it stands.';
  card.classList.remove('hidden');
  parchmentSounds.taken();
}

/** The card put away. */
export function closeArtifact(): void {
  const card = box();
  if (!card || card.classList.contains('hidden')) return;
  card.classList.add('hidden');
  sfx.click();
}

screen({
  init() {
    const card = box();
    if (!card) return;
    card.querySelector<HTMLButtonElement>('.af-ok')!.addEventListener('click', (e) => {
      e.stopPropagation();
      closeArtifact();
    });
    on('questCompleted', openArtifact);
  },
});
// (its keys while it's up, and Escape putting it away with the other dialogs)
dialog({
  open: artifactOpen,
  close: closeArtifact,
  keys: () => {
    if (wasPressed('enter') || wasPressed('numpadenter') || wasPressed('space')) closeArtifact();
  },
});
