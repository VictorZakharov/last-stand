// Every prop that's a table of its parts, held sound by its rows alone (src/world/propFaults.ts): each part held up by
// what stands on the floor, no two faces in one plane in sight, a seat of a height to sit on. A new prop of
// src/data/joinery.ts goes in PROPS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as joinery from '../../../src/data/joinery.ts';
import { faultsOf } from '../../../src/world/propFaults.ts';
import { roundTopRows } from '../../../src/world/roundTop.ts';

const roundTable = (across, inlaid) =>
  ({ texel: 0.5, rows: [...joinery.pedestalRows(across, 0.748), ...roundTopRows(0.76, across / 2, inlaid)] });

/** Each prop, at the sizes the game builds it. */
const PROPS = {
  stool: joinery.stoolProp(0.5),
  'bar stool': joinery.stoolProp(0.66, 0.25),
  bench: joinery.benchProp(2),
  settle: joinery.SETTLE,
  desk: joinery.tableProp(0.7, 1.1, 0.76),
  'library desk': joinery.tableProp(1.4, 0.8, 0.78),
  'scholar\'s table': joinery.tableProp(1.2, 0.72, 0.76),
  'round table': joinery.roundTableProp(0.9, 0.76),
  'long table': joinery.supperTableProp(0.9, 2.2, 0.76, 0.012),
  'party table': roundTable(1.5, true),
  'chess table': roundTable(0.9, false),
};

for (const [name, prop] of Object.entries(PROPS)) {
  test(`the ${name} is sound`, () => assert.deepEqual(faultsOf(prop), []));
}

test('every kind of prop the data makes is held here', () => {
  const made = Object.keys(joinery).filter((name) => /Prop$/.test(name) || name === 'SETTLE');
  assert.deepEqual(made.sort(), ['SETTLE', 'benchProp', 'roundTableProp', 'stoolProp', 'supperTableProp', 'tableProp']);
});

/** `prop` with row `index` changed. */
const planted = (prop, index, change) =>
  ({ ...prop, rows: prop.rows.map((row, at) => at === index ? { ...row, ...change } : row) });

/** One line among a prop's faults says `what`. */
const says = (prop, what) => assert.ok(faultsOf(prop).some((line) => what.test(line)), `${what} in ${faultsOf(prop)}`);

test('a part that touches nothing is found: the settle\'s low rail as it was, 5 cm under the arms\'', () => {
  says(planted(joinery.SETTLE, 2, { at: [0, 0.175, 0] }), /floats/);
});

test('two faces in one plane in sight are found: the bench\'s aprons as they were, flush with its ends', () => {
  says(planted(joinery.benchProp(2), 3, { size: [1.76, 0.06, 0.022] }), /flickers/);
});

test('two faces in one plane under a seat are out of sight, and no fault', () => {
  const [seat, leg] = joinery.benchProp(2).rows;
  const cleat = { size: [0.1, 0.1, 0.1], at: [0.85, 0.32, 0], role: 'rail' };
  assert.deepEqual(faultsOf({ texel: 0.5, rows: [seat, leg, cleat] }), []);
});

test('a prop that would tip is found: a bench on one of its two ends', () => {
  const bench = joinery.benchProp(2);
  says({ ...bench, rows: [bench.rows[0], { ...bench.rows[1], mirror: undefined }] }, /tips over/);
});

test('a seat too high to sit on is found', () => says(joinery.stoolProp(1.1), /can't be sat on/));

test('legs splayed wider take their stretchers with them', () => {
  assert.deepEqual(faultsOf(joinery.stoolProp(0.8, 0.3)), []);
});
