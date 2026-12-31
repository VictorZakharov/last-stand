// Brother Hollis opening, reading and shutting the books of his shelves (`lab scholar --grips`): the thickest and the
// thinnest, the tallest and the shortest, the widest and the narrowest, as his hands go round each otherwise. His
// rounds
// open a book or two of whatever size they come to: his left hand folded 63 degrees behind one of them on the shipped
// arms, at most 62, and passed on every other.
import { roundsPlant, type Rounds } from '../../../src/world/scholarRounds';
import { endsOfSizes } from './bookSizes';
import type { ShelfSlot } from '../../../src/world/shelfSlots';
import { pileProblems, type PileSeen } from './scholarPile';

/** how long he reads each (s): his hands behind it and still */
const READS = 1;

/** Each of them that's `mine` taken, opened, read a moment, shut and put back by `play`, and read as his rounds are. */
export async function booksOpened(
  rounds: Rounds,
  play: () => Promise<{ pile: PileSeen }>,
  mine: (book: unknown, k: number) => boolean = () => true,
): Promise<{ lines: string[]; problems: string[] }> {
  const problems: string[] = [];
  const all = booksInReach(rounds);
  const books = all.filter(mine);
  let bent = 0;
  let folded = 0;
  const wasQuick = roundsPlant.quick;
  roundsPlant.quick = true;
  roundsPlant.opens = READS;
  try {
    for (const { which, spot, book } of books) {
      roundsPlant.takeAt = { spot, high: false, book };
      const { pile } = await play();
      problems.push(...pileProblems(`opening the ${which} book, ${sizeOf(book)} cm`, pile));
      bent = Math.max(bent, pile.bent);
      folded = Math.max(folded, pile.folded);
    }
  } finally {
    roundsPlant.takeAt = null;
    roundsPlant.opens = 0;
    roundsPlant.quick = wasQuick;
  }
  if (!all.length) problems.push('rounds: no book of the library\'s for him to open');
  const line = `books opened: ${books.length}, at each end of their sizes; his right wrist bent ${bent.toFixed(
    0)}° to its `
    + `side at most, a hand folded ${folded.toFixed(0)}°`;
  return { lines: [line], problems };
}

/** Each of them that's `mine` taken and laid on his table's stack (`play` a keep), then taken up and shelved (a
 *  restock), and read as his rounds are: his own day lays a book or two of the shelves' hundreds, and a fingertip
  * was in
 *  one of them on one day in five. */
export async function booksLaid(
  rounds: Rounds,
  play: (round: 'keep' | 'restock') => Promise<Gripped & { pile: PileSeen }>,
  gripMost: number,
  mine: (book: unknown, k: number) => boolean = () => true,
): Promise<{ lines: string[]; problems: string[] }> {
  const problems: string[] = [];
  const grips: string[] = [];
  const gripRead = (what: string, book: ShelfSlot, { grabInto, grabIntoAt }: Gripped): void => {
    const said = `${what} (${sizeOf(book)} cm): his fingers ${(grabInto * 1000).toFixed(1)} mm into it, ${grabIntoAt}`;
    grips.push(said);
    if (grabInto > gripMost) problems.push(`rounds: ${said} (at most ${gripMost * 1000})`);
  };
  const books = booksInReach(rounds).filter(mine);
  const wasQuick = roundsPlant.quick;
  roundsPlant.quick = true;
  let laid = 0;
  try {
    for (const { which, spot, book } of books) {
      roundsPlant.takeAt = { spot, high: false, book };
      const kept = rounds.gaps;
      const keep = await play('keep');
      laid += rounds.gaps - kept;
      const restock = await play('restock');
      problems.push(...pileProblems(`laying the ${which} book, ${sizeOf(book)} cm`, keep.pile));
      problems.push(...pileProblems(`shelving the ${which} book, ${sizeOf(book)} cm`, restock.pile));
      gripRead(`the ${which} book laid`, book, keep);
      gripRead(`the ${which} book shelved`, book, restock);
    }
  } finally {
    roundsPlant.takeAt = null;
    roundsPlant.quick = wasQuick;
  }
  if (laid < books.length) problems.push(`rounds: ${books.length
    - laid} of the books he was to lay never left their shelf`);
  const line = `books laid on his stack and shelved again: ${laid}, at each end of their sizes`;
  return { lines: [line, ...grips], problems };
}

/** How far his fingers went into the shut book he held at most (m), and where. */
interface Gripped {
  grabInto: number;
  grabIntoAt: string;
}

/** The books at each end of the sizes of those he can walk to. */
function booksInReach(rounds: Rounds): ReturnType<typeof endsOfSizes> {
  const reachable = rounds.spots.map((spot, at) => ({ spot, at })).filter(({ spot }) => spot.reachable);
  return endsOfSizes(reachable.flatMap(({ spot, at }) => spot.slots.map((book) => ({ spot: at, book }))));
}

/** A book's sides in words (cm: thick, tall, deep). */
function sizeOf(book: ShelfSlot): string {
  return book.size.toArray().map((side) => (side * 100).toFixed(1)).join(' x ');
}
