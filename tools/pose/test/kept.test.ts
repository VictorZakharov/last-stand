// When his fist is on a piece (kept.ts): by Node, no page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { flippedAt, heldAt, nearOf, stretchesHeld, wayAt, withHaft } from '../kept.ts';
import type { PieceKey, Place } from '../motion.ts';

const place = (more: Partial<Place> = {}): Place => ({ grip: [0, 0, 0], points: [0, 1, 0], ...more });
const places = {
  planted: place({ kept: true, takes: 0.5 }),
  leans: place({ takes: 1 }),
  over: place({ kept: 'here', takes: 0.5 }),
  back: place({ takes: 0.4 }),
};
const rounded = (keys: PieceKey[], seconds: number) =>
  stretchesHeld(keys, places, seconds).map((ends) => ends.map((t) => Math.round(t * 10) / 10));

test('a piece laid down is let go at once, and taken again as it comes to his hand', () => {
  assert.deepEqual(rounded([[0, 'hand'], [2, 'leans'], [5, 'hand']], 6), [[0, 2], [5, 6]]);
});

test('planted, then tipped back, his hand is on it till it leans, and from the start of the way up', () => {
  const keys: PieceKey[] = [[0, 'hand'], [1, 'planted'], [2, 'leans'], [5, 'planted', 1], [7, 'hand']];
  assert.deepEqual(rounded(keys, 8), [[0, 3], [5, 8]]);
});

test('let go over his shoulder, it goes onto his back without his hand', () => {
  const keys: PieceKey[] = [[0, 'hand'], [1, 'over'], [2, 'back'], [5, 'over', 0.4], [6, 'hand']];
  assert.equal(heldAt(keys, places, 2.1), false);
  assert.deepEqual(rounded(keys, 7), [[0, 2], [5.4, 7]]);
});

test('near a stretch: all of it inside, less with the seconds from it', () => {
  assert.equal(nearOf([[1, 2]], 1.5, 0.5), 1);
  assert.equal(nearOf([[1, 2]], 2.25, 0.5), 0.5);
  assert.equal(nearOf([[1, 2]], 3, 0.5), 0);
});

test('his fist opens as it turns the other way up, and is closed again once it has', () => {
  const places = {
    ahead: { grip: [0, 1, 0], points: [0, 1, 0], kept: true },
    stands: { grip: [0, 0, 0], points: [0, -1, 0], kept: true, flipped: true },
  } as const;
  const keys = [[0, 'hand'], [1, 'ahead', 0.5], [2, 'stands', 0.5]] as const;
  assert.deepEqual(flippedAt(keys, places as never, 1.6), { by: 0, opens: 0 });
  assert.equal(flippedAt(keys, places as never, 2.25).opens, 1);
  const after = flippedAt(keys, places as never, 3);
  const again = { ...places, stands: { ...places.stands, flipped: false, regrips: true } };
  assert.deepEqual(flippedAt(keys, again as never, 2.25), { by: 0, opens: 1 });
  assert.equal(after.by, 1);
  assert.ok(after.opens < 1e-9);
});

test('his left hand is told along the haft as often as asked, in place of what was told there', () => {
  const keys = withHaft([[0, 'stood'], [1.1, 'rest'], [2, 'rest']], [[1, 1.4]], 0.2);
  assert.deepEqual(keys.map(([at, to]) => [Number(at.toFixed(2)), to]),
    [[0, 'stood'], [1, 'haft'], [1.2, 'haft'], [1.4, 'haft'], [2, 'rest']]);
});

test('a way goes on through the places it does not stop at, and ends where it does', () => {
  const on = { ...places, by: place({ kept: true, through: true }) };
  const keys: PieceKey[] = [[0, 'hand'], [1, 'by', 0.5], [1.5, 'planted', 0.5]];
  const way = { stops: ['hand', 'by', 'planted'], times: [1, 1.5, 2] };
  assert.deepEqual(wayAt(keys, on, 1.2), way);
  assert.deepEqual(wayAt(keys, on, 1.8), way);
  assert.equal(wayAt(keys, on, 2.1), null);
});
