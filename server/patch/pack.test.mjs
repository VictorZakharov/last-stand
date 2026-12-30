import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Fields, pack, unpack, unpackSteps } from './pack.ts';

test('row links, arena links and ordinary lists round-trip without sharing an array', () => {
  const cells = [[0], [1], [0], [-1], [-129], [2], [300], [301], [7], [302], [[303]], [304],
    [2 ** 39], [2 ** 39 + 1], [2 ** 40], [-(2 ** 40)], [1.5], ['x'], [], [3, 4], null, false, 45];
  const decoded = unpack(pack(cells));
  assert.deepEqual(decoded, cells);
  assert.notEqual(decoded[0], decoded[2]);
  assert.equal(pack(decoded), pack(cells));
});

test('one byte each for sequential links, and old single-item lists still decode', () => {
  const links = Array.from({ length: 700 }, (_, i) => [i]);
  assert.ok(pack(links).length < 950);
  assert.deepEqual(unpack(pack(links)), links);
  // Previous format for [[0],[1],[-1]].
  assert.deepEqual(unpack('7.ExE4ETkRNwAA'), [[0], [1], [-1]]);
});

test('changing a field updates only its nibble and rebases dictionary references on each write', () => {
  const literals = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, false, true, null, []];
  const fields = new Fields(literals.length + 6);
  const tags = fields.tags;
  function snapshot(shape, cells, before = []) {
    fields.begin(shape);
    cells.forEach((v, i) => fields.set(i, v));
    fields.finish();
    const text = pack([before, fields]);
    assert.deepEqual(unpack(text), [before, [shape, ...cells]]);
    assert.equal(fields.tags, tags);
    return text;
  }
  const values = [...literals, [0], [-9], 5.25, 'abc', ['-0'], [5, 2]];
  const first = snapshot(0, values), baseline = tags.slice();
  snapshot(5, values.with(3, 'abc'), [[0], [1], 5.25, 'abc']);
  assert.deepEqual(tags, baseline.with(1, (baseline[1] & 15) | 240));
  snapshot(1, values.map(() => false));
  assert.equal(fields.extra.length, 0);
  assert.equal(snapshot(0, values), first);
  assert.ok(pack(fields).length < pack([0, ...values]).length);
});

test('cold decoding yields inside long rows, keeps links in order and rejects broken payloads', () => {
  const row = Array.from({ length: 32000 }, (_, i) => [i]);
  const text = pack([row, [[0], [32000], [32001]]]);
  const steps = unpackSteps(text);
  let count = 0, step;
  do {
    step = steps.next();
    count++;
  } while (!step.done);
  assert.ok(count >= 8);
  assert.deepEqual(step.value, [row, [[0], [32000], [32001]]]);
  assert.throws(() => unpack(text.slice(0, -1)), /cut short/);
  assert.throws(() => unpack(text.slice(0, -2) + '$!'), /alphabet/);
  assert.throws(() => unpack('1.AwAA'), /cut short/);
  assert.throws(() => unpack('2.AAAA'), /Trailing/);
});
