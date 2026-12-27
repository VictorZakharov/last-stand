// What the ghost was last told by his own press on the warband (ui/screens/warband), said for a moment in the Versus
// line (ui/screens/versus): a card with nobody of its kind up yet, a wish made or let go.
import { G } from '../../../state';

/** how long a note stays (s) */
const NOTE_FOR = 3;
const note = { words: '', at: -Infinity };

/** The kind whose card is pointed at (or tapped open), for the Versus line to speak of: its name ('' none), whether
 *  one of it can be taken now, whether this player waits for its next, and whether he may. `told`: a card has been opened
 *  since the cards came up, so a finger needs no telling to tap one. */
export const cardPointed = { kind: '', on: false, wished: false, canWish: false, told: false };

export function sayNote(words: string): void {
  note.words = words;
  note.at = G.time;
}
export const noteNow = (): string => (G.time >= note.at && G.time - note.at < NOTE_FOR ? note.words : '');
