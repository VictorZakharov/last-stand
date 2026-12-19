// The pose workers' builds of the partners' mirrors said worker by worker (page/mirrorBuilds.ts): each worker's
// builds summed in the order they came back, its first apart from the median of the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mirrorBuildsLine } from '../page/mirrorBuilds.ts';

test('no builds say nothing', () => {
  assert.equal(mirrorBuildsLine([]), '');
});

test('each worker is summed apart, its first build first', () => {
  const line = mirrorBuildsLine([
    { model: 'ranger', ms: 3000, engineMs: 40, worker: 1 },
    { model: 'mage', ms: 500, engineMs: 0, worker: 0 },
    { model: 'mage', ms: 1000, engineMs: 0, worker: 1 },
    { model: 'warrior', ms: 2000, engineMs: 0, worker: 1 },
  ]);
  assert.match(line, /worker 0: 1 built in 0\.5 s \(the first 0\.5 s, the rest 0 ms/);
  assert.match(line, /worker 1: 3 built in 6\.0 s \(the first 3\.0 s, the rest 2000 ms each in the median; the engine's load 40 ms/);
  assert.ok(line.indexOf('worker 0') < line.indexOf('worker 1'));
});
