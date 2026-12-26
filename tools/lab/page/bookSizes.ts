// The books at each end of a library's sizes, for a sweep of how a hand goes round them (`scholarOpens.ts`).
import type { ShelfSlot } from '../../../src/world/shelfSlots';

/** what the least and the most of each side of a book make it (`ShelfSlot.size`: thick, tall, deep) */
const SIDES = { x: ['thinnest', 'thickest'], y: ['shortest', 'tallest'], z: ['narrowest', 'widest'] } as const;

/** A book to open: which it is, and the spot it's taken from. */
interface Opened { which: string; spot: number; book: ShelfSlot }

/** The books at each end of each size, of those he can walk to, none of them twice. */
export function endsOfSizes(books: readonly Omit<Opened, 'which'>[]): Opened[] {
  const ends = new Map<ShelfSlot, Opened>();
  for (const side of ['x', 'y', 'z'] as const) {
    const sorted = [...books].sort((a, b) => a.book.size[side] - b.book.size[side]);
    [sorted[0], sorted[sorted.length - 1]].forEach((end, k) => {
      const which = SIDES[side][k];
      const before = ends.get(end.book);
      ends.set(end.book, { ...end, which: before ? `${before.which}, ${which}` : which });
    });
  }
  return [...ends.values()];
}
