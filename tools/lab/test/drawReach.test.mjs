import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DrawReach } from '../page/drawReach.ts';

test('a fast reach with the hand is different from the elbow flipping around it', () => {
  const reach = new DrawReach(false);
  reach.step('fetch', 5, 0.09, 0.22, 'fan', 1);
  assert.match(reach.problems()[0], /missing/);
  reach.step('reload', 1, 0.01, 0.08, 'shot', 2);
  assert.deepEqual(reach.problems(), []);
  reach.step('reload', 1, 0.03, 0.52, 'shot', 3);
  assert.match(reach.problems()[0], /jumped/);
  assert.match(reach.summary(), /52.0 cm .*reload, shot frame 3/);
});

test('a canary needs a quiet hand frame and only excuses its own jump', () => {
  const reach = new DrawReach(true);
  reach.step('fetch', 5, 0.1, 0.1, 'fan', 1);
  reach.step('reload', 5, 0.1, 0.1, 'fan', 2);
  assert.match(reach.problems()[0], /unseen/);
  reach.step('reload', 5, 0.01, 0.04, 'fan', 3);
  assert.deepEqual(reach.problems(), []);
  reach.step('fetch', 1, 0.01, 0.3, 'shot', 4);
  assert.match(reach.problems()[0], /jumped/);
});
