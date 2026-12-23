// `lab samplecost`'s judgement of what it timed (node/sampleCost.mjs).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleCostProblems, sampleCostText } from '../node/sampleCost.mjs';
import { SWITCHED, VARIANTS } from '../node/sampleCostPage.mjs';

const named = (name, one, four) => ({ name, one, four });
/** what an M1 read, GitHub's */
const onMac = { gpu: 'apple', pixels: 1920 * 1080, found: [
  named('a flat colour, nothing else', 0.23, 0.25),
  named('one of 12 ways picked by an if each', 2.24, 2.26),
  named(SWITCHED, 2.08, 13.1),
] };

test('samplecost: a switch is said and never a fault: no shader of ours has one', () => {
  assert.deepEqual(sampleCostProblems(onMac), []);
  assert.match(sampleCostText(onMac), /a switch costs this GPU so/);
});

test('samplecost: anything else dear at 4 samples is a fault, and a pass too short to judge is not', () => {
  const found = [named('a long shader', 2, 13), named('a flat colour, nothing else', 0.1, 0.6), onMac.found[2]];
  assert.deepEqual(sampleCostProblems({ ...onMac, found }), ['a long shader: 13.00 ms at 4 samples, 6.5 times one\'s']);
});

test('samplecost: a GPU that takes a switch as it takes ifs is said so', () => {
  assert.match(sampleCostText({ ...onMac, found: [named(SWITCHED, 0.25, 0.35)] }), /takes a switch as it takes ifs/);
});

test('samplecost: its switch is one of the variants it draws', () => {
  assert.ok(VARIANTS.some(({ name }) => name === SWITCHED));
});
