import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdCost, worldBytes } from '../node/coopCrowd.mjs';

function steps() {
  return Array.from({ length: 384 }, (_, i) => {
    const pressed = i >= 30 && (i - 30) % 49 < 12;
    const self = [pressed ? 1 : 0, 0];
    return {
      self, roots: { partner: self }, response: { pressed, root: self },
      crowd: { size: 72, hits: 1, applied: 0.2, work: 0.3, pending: 3, elapsed: i >= 324 ? 99 : 5, count: i % 3 === 0 },
    };
  });
}

test('a missing copy, hit backlog, timestamp or movement fails the crowd check', () => {
  const host = steps(), guest = steps();
  const read = () => crowdCost('crowd72', host, guest, 1000 / 60);
  assert.deepEqual(read().problems, []);
  assert.match(read().line, /108 guest update frames/);
  assert.match(read().line, /guest frame 5.00 \/ 5.00 \/ 5.00/);
  guest[1].crowd.size++;
  for (const row of guest) row.crowd.pending = 0;
  guest[3].crowd.elapsed = 0;
  host[30].response.root = null;
  assert.equal(read().problems.length, 4);
});

test('allocation estimates include transitive work once and skip unrelated frames', () => {
  const frame = (functionName, selfSize, children = []) => ({
    callFrame: { functionName, url: '/src/net/sync.ts' }, selfSize, children,
  });
  const tree = frame('step', 10, [
    frame('onWorld', 4, [frame('record', 2)]),
    frame('playWorld', 7, [frame('applySnapshot', 6)]),
    frame('render', 100),
  ]);
  const sites = new Map();
  assert.equal(worldBytes(tree, sites), 19);
  assert.deepEqual(Object.fromEntries(sites), { onWorld: 4, record: 2, playWorld: 7, applySnapshot: 6 });
});
