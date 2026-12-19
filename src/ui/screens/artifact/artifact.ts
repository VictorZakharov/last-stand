// An artifact found (`#artifact`): Hollis's circlet, taken from his hand at the hunt's hand-in (issue #929, his talk's
// `reward` act: game/hollisQuest.ts `claimReward`, which says `questCompleted`). A card over the room: the circlet
// drawn, its name, where it's kept (on its cushion in the house of records, never worn: from play, "you don't wear
// the circlet, you keep it in the house of records"), its blessing (+2% movement speed for every hero, forever), and
// the quest complete. From play: the hunt ended unnoticed as its tenth page was taken, a
// "Quest complete" card before anything was handed in; now this card is its end. Enter, Space, Escape or its button
// (Take it to the records) put it away; it's a dialog as the talk is (ui/dialogs.ts), so mouse look lets go while it's up.
// The Marshal's Medallion, the war table's challenges' reward, ends its hand-over on the same card
// (ui/screens/artifact/handOver.ts): its own picture (ui/medallionArt.ts), name, blessing and line.
import { drawArtifact } from './artifactSheet';
import { on } from '../../../events';
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { parchmentSounds } from '../../../core/sounds/parchment';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { cachedId, idOpen } from '../../domCache';
import { medallionSvg } from '../../medallionArt';
import { CHALLENGE_REWARD } from '../../../data/quests/challenges';
import { challengesCleared, challengesNeed } from '../../../game/challengeReward';
import { HOLLIS_QUEST } from '../../../data/quests/hollis';

const box = (): HTMLElement | null => cachedId('artifact');

/** Which artifact the card shows. */
export type ArtifactKind = 'circlet' | 'medallion';

/** each artifact's words on the card */
const WORDS: Record<ArtifactKind, { name: string; does: string; where: string; quest: string }> = {
  circlet: {
    name: HOLLIS_QUEST.rewardItem,
    does: 'Kept on its cushion among the trophies in your homestead, its blessing on every hero who lives here: +2% movement speed, forever.',
    where: 'Not for wearing: it rests with the trophies, or set it out on any display spot in your house as a curio. It works wherever it stands.',
    quest: 'Quest complete: Hollis’s Lost Parchments',
  },
  medallion: {
    name: CHALLENGE_REWARD.rewardItem,
    does: `Each lit stone grants every hero +${CHALLENGE_REWARD.energyPerClear}% max energy.`,
    where: 'Display it at home or keep it in the trophy cabinet.',
    quest: 'War table challenges',
  },
};

/** Whether the card is up (a harness reads it). */
export const artifactOpen = (): boolean => idOpen('artifact');

/** The card shown: the artifact found (the circlet, unless said), what it does and where it stands. */
export function openArtifact(kind: ArtifactKind = 'circlet'): void {
  const card = box();
  if (!card) return;
  const words = WORDS[kind];
  card.querySelector('.af-name')!.textContent = words.name;
  card.querySelector('.af-does')!.textContent = words.does;
  card.querySelector('.af-where')!.textContent = words.where;
  const count = challengesCleared().length;
  card.querySelector('.af-quest')!.textContent = kind === 'medallion'
    ? `${count} / ${challengesNeed()} stones lit · +${count * CHALLENGE_REWARD.energyPerClear}% max energy` : words.quest;
  if (kind === 'medallion') card.querySelector('.af-medallion')?.replaceWith(
    document.createRange().createContextualFragment(medallionSvg('af-med', 'af-art af-medallion', count)));
  card.querySelector('.af-circlet')?.classList.toggle('hidden', kind !== 'circlet');
  card.querySelector('.af-medallion')?.classList.toggle('hidden', kind !== 'medallion');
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
    drawArtifact();
    card.querySelector<HTMLButtonElement>('.af-ok')!.addEventListener('click', (e) => {
      e.stopPropagation();
      closeArtifact();
    });
    on('questCompleted', () => openArtifact('circlet'));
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
