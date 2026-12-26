// Brother Hollis opening, reading and shutting the books of his shelves (`lab scholar --grips`): the thickest and the
// thinnest, the tallest and the shortest, the widest and the narrowest, as his hands go round each otherwise. His rounds
// open a book or two of whatever size they come to: his left hand folded 63 degrees behind one of them on the shipped
// arms, at most 62, and passed on every other.
import { roundsPlant, type Rounds } from '../../../src/world/scholarRounds';
import { endsOfSizes } from './bookSizes';
import { pileProblems, type PileSeen } from './scholarPile';

/** how long he reads each (s): his hands behind it and still */
const READS = 1;

/** Each of them taken, opened, read a moment, shut and put back by `play`, and read as his rounds are. */
export async function booksOpened(
  rounds: Rounds,
  play: () => Promise<{ pile: PileSeen }>,
): Promise<{ lines: string[]; problems: string[] }> {
  const problems: string[] = [];
  const reachable = rounds.spots.map((spot, at) => ({ spot, at })).filter(({ spot }) => spot.reachable);
  const books = endsOfSizes(reachable.flatMap(({ spot, at }) => spot.slots.map((book) => ({ spot: at, book }))));
  let bent = 0;
  let folded = 0;
  const wasQuick = roundsPlant.quick;
  roundsPlant.quick = true;
  roundsPlant.opens = READS;
  try {
    for (const { which, spot, book } of books) {
      roundsPlant.takeAt = { spot, high: false, book };
      const { pile } = await play();
      const size = book.size.toArray().map((side) => (side * 100).toFixed(1)).join(' x ');
      problems.push(...pileProblems(`opening the ${which} book, ${size} cm`, pile));
      bent = Math.max(bent, pile.bent);
      folded = Math.max(folded, pile.folded);
    }
  } finally {
    roundsPlant.takeAt = null;
    roundsPlant.opens = 0;
    roundsPlant.quick = wasQuick;
  }
  if (!books.length) problems.push('rounds: no book of the library\'s for him to open');
  const line = `books opened: ${books.length}, at each end of their sizes; his right wrist bent ${bent.toFixed(0)}° to its `
    + `side at most, a hand folded ${folded.toFixed(0)}°`;
  return { lines: [line], problems };
}
