// The developer panel's parts taken out all at once and the note under them (src/dev/partsTogether.ts, #922): what
// two parts hold is counted once in the rest of the frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allAtOnce, partsNote, partsSum, TOGETHER } from '../../../src/dev/partsTogether.ts';

/** a scene of 7 ms: 4 of trees, 3 of them their leaves (in both parts), and 1 of the hero */
const FRAME = 7;
const scene = () => {
  const things = { bark: 1, treeLeaves: 3, hero: 1, floor: 2 };
  const out = new Map();
  const part = (name, held) => ({
    name,
    change: (on) => { for (const thing of held) out.set(thing, (out.get(thing) ?? 0) + (on ? -1 : 1)); },
  });
  const frame = () => Object.entries(things).reduce((sum, [thing, ms]) => sum + (out.get(thing) > 0 ? 0 : ms), 0);
  const parts = [part('trees', ['bark', 'treeLeaves']), part('leaves', ['treeLeaves']), part('hero', ['hero'])];
  return { parts, frame };
};

/** what `part` takes: the frame with it less the frame without, then put back */
const takesOf = (part, frame) => {
  const on = frame();
  part.change(false);
  const off = frame();
  (part.restore ?? (() => part.change(true)))();
  return on - off;
};

test('the rest of the frame is what is left without any part, a part in two counted once', () => {
  const { parts, frame } = scene();
  assert.equal(frame(), FRAME);
  const takes = parts.map((part) => takesOf(part, frame));
  assert.deepEqual(takes, [4, 3, 1]);
  const together = takesOf(allAtOnce(TOGETHER, parts), frame);
  assert.equal(frame(), FRAME, 'every part put back');
  // (added up one by one they were 8 ms of a 7 ms frame, and the rest 0)
  assert.deepEqual(partsSum(FRAME, takes, { ms: together, error: 0.1 }),
    { together: { ms: 5, error: 0.1 }, rest: 2, added: 8 });
});

test('a part put back as it found it, not as put in', () => {
  const said = [];
  const part = { name: 'its own way back', change: (on) => said.push(on), restore: () => said.push('found') };
  const plain = { name: 'plain', change: (on) => said.push(on) };
  const all = allAtOnce(TOGETHER, [part, plain]);
  all.change(false);
  all.restore();
  assert.deepEqual(said, [false, false, 'found', true]);
});

test('the note gives the time together, the rest and the sum one by one', () => {
  const note = partsNote(FRAME, partsSum(FRAME, [4, 3, 1], { ms: 5, error: 0.3 }));
  assert.match(note, /^The frame here: 7\.0 ms/);
  assert.match(note, /at once: 5\.0 ±0\.3 ms; the rest, 2\.0 ms/);
  assert.match(note, /One by one they add up to 8\.0 ms/);
});

test('the rest is never under 0, and is not made up where the parts at once were not timed', () => {
  assert.equal(partsSum(1, [0.5], { ms: 1.2, error: 0.4 }).rest, 0);
  // (nor what they take, read under 0 by the GPU's wander: the rest would be more than the frame)
  assert.equal(partsSum(1, [], { ms: -0.2, error: 0.4 }).rest, 1);
  const sum = partsSum(FRAME, [4, 3, 1], undefined);
  assert.deepEqual(sum, { added: 8 });
  assert.match(partsNote(FRAME, sum), /weren't timed, so the rest of the frame isn't known/);
});
