// A shelf's books as Brother Hollis's and a hero's hands meet them (src/world/shelfSlots.ts): how far a book is
// from its
// case's sides, how much room there is over it, and the books left standing out of line.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color, InstancedMesh, Mat4, Quat, Vec3 } from '../../../src/engine/api/index.ts';
import {
  leaveUneven, rowBeside, setOut, shelfSlots, showSlot, standsOut,
} from '../../../src/world/shelfSlots.ts';

const ACROSS = new Vec3(1, 0, 0);

/** Books 4 cm thick and 24 tall standing at each of `places` along a shelf whose top is at `foot`. */
const booksAt = (places, foot = 1.2) => places.map((x) =>
  new Mat4().compose(new Vec3(x, foot + 0.12, 0), new Quat(), new Vec3(0.04, 0.24, 0.18)));

/** A case's row from `from` to `to` along a shelf whose top is at `foot`. */
const rowFrom = (from, to, foot = 1.2) => ({ from: new Vec3(from, foot, 0.1), to: new Vec3(to, foot, 0.1) });

/** The slot of the first of `matrices`, on a shelf of them all, in `rows`. */
const slotOf = (matrices, rows = []) => shelfSlots([{ matrices, rows }], 1, 2, 0.5)[0];

/** A shelf of `matrices` as it's drawn: its covers' mesh and its pages', and its slots. */
const drawnShelf = (matrices) => {
  const [mesh, pages] = [0, 1].map(() => new InstancedMesh(undefined, undefined, matrices.length));
  const shelves = [{ mesh, pages, offset: 0, matrices, colours: matrices.map(() => new Color()), rows: [] }];
  return { shelves, slots: shelfSlots(shelves, 1, 2, 0.5) };
};

/** Where `shelves`' book `index` is drawn (m along its way out of the case). */
const drawnOut = (shelves, index) => {
  const drawn = new Mat4();
  shelves[0].mesh.getMatrixAt(index, drawn);
  return new Vec3().setFromMatrixPosition(drawn).z;
};

const near = (read, wanted) => assert.ok(Math.abs(read - wanted) < 1e-6, `${read}, not ${wanted}`);

test('a book is as far from its case\'s sides as its row\'s ends are, a gap in the row or none', () => {
  const [left, right] = slotOf(booksAt([0, 0.05, 0.3]), [rowFrom(-0.1, 0.5)]).beside;
  near(left, 0.1);
  near(right, 0.5);
});

test('the case beside it and the shelf over it aren\'t its row', () => {
  const rows = [rowFrom(0.3, 0.9), rowFrom(-0.4, 0.2, 1.56), rowFrom(0.2, -0.05)];
  const [left, right] = slotOf(booksAt([0]), rows).beside;
  near(left, 0.05);
  near(right, 0.2);
});

test('the books of a row are given in order along it, as far as asked', () => {
  const slots = shelfSlots([{ matrices: booksAt([0, 0.1, -0.05, 0.4]), rows: [] }], 1, 2, 0.5);
  const row = rowBeside(slots, slots[0], ACROSS, 0.2);
  assert.deepEqual(row.map(({ far }) => Math.round(far * 100)), [-5, 0, 10]);
});

test('the room over a book is to the next shelf\'s board, and the least a shelf leaves where there is none', () => {
  near(slotOf([...booksAt([0]), ...booksAt([0.05], 1.56)]).over, 0.36 - 0.24 - 0.032);
  near(slotOf(booksAt([0])).over, 0.028);
});

test('a book set out of line is drawn there till it\'s pushed home, and its own place is kept', () => {
  const { shelves, slots } = drawnShelf(booksAt([0, 0.05]));
  setOut(shelves, slots[1], 0.04);
  near(standsOut(shelves, slots[1]), 0.04);
  assert.ok(Math.abs(drawnOut(shelves, 1) - 0.04) < 1e-6);
  near(slots[1].at.z, 0);
  showSlot(shelves, slots[1], false);
  showSlot(shelves, slots[1], true);
  assert.ok(Math.abs(drawnOut(shelves, 1) - 0.04) < 1e-6, 'shown again where it stood');
  setOut(shelves, slots[1], 0);
  near(standsOut(shelves, slots[1]), 0);
  near(drawnOut(shelves, 1), 0);
});

test('the same books are left out of line each time, and not all of them', () => {
  const places = Array.from({ length: 40 }, (_, k) => k * 0.05);
  const outOf = () => {
    const { shelves, slots } = drawnShelf(booksAt(places));
    leaveUneven(shelves, slots);
    return slots.map((slot) => standsOut(shelves, slot));
  };
  const first = outOf();
  assert.deepEqual(outOf(), first);
  const out = first.filter((by) => by > 0);
  assert.ok(out.length > 8 && out.length < 28, `${out.length} of ${places.length} out of line`);
});
