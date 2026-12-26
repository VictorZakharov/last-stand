// A shelf's books as Brother Hollis's hands meet them (src/world/shelfSlots.ts): how far the row beside a book goes, and
// how much room there is over it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mat4, Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { roomOver, rowOf, shelfSlots } from '../../../src/world/shelfSlots.ts';

const ACROSS = new Vec3(1, 0, 0);

/** Books 4 cm thick and 24 tall standing at each of `places` along a shelf whose top is at `foot`. */
const booksAt = (places, foot = 1.2) => places.map((x) =>
  new Mat4().compose(new Vec3(x, foot + 0.12, 0), new Quat(), new Vec3(0.04, 0.24, 0.18)));

/** The slot of the first of `matrices`, on a shelf of them all. */
const shelfOf = (matrices) => {
  const shelves = [{ matrices }];
  return { shelves, slot: shelfSlots(shelves, 1, 2, 0.5)[0] };
};

const near = (read, wanted) => assert.ok(Math.abs(read - wanted) < 1e-6, `${read}, not ${wanted}`);

test('a row goes book by book to its last on each side', () => {
  const { shelves, slot } = shelfOf(booksAt([0, 0.05, 0.1, -0.05]));
  const [from, to] = rowOf(shelves, slot, ACROSS);
  near(from, -0.07);
  near(to, 0.12);
});

test('a case\'s side ends a row, and the shelf over it isn\'t in it', () => {
  const { shelves, slot } = shelfOf([...booksAt([0, 0.05, 0.3]), ...booksAt([-0.05], 1.56)]);
  const [from, to] = rowOf(shelves, slot, ACROSS);
  near(from, -0.02);
  near(to, 0.07);
});

test('the room over a book is to the next shelf\'s board, and the least a shelf leaves where there is none', () => {
  const under = shelfOf([...booksAt([0]), ...booksAt([0.05], 1.56)]);
  near(roomOver(under.shelves, under.slot), 0.36 - 0.24 - 0.032);
  const top = shelfOf(booksAt([0]));
  near(roomOver(top.shelves, top.slot), 0.028);
});
