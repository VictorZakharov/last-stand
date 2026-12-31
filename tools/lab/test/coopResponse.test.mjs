import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responses } from '../node/coopResponse.mjs';

test('input to draw counts the input frame, rejects wrong-way, missing and untriggered movement', () => {
  const side = (delay, sign = 1) => Array.from({ length: 16 }, (_, i) => ({
    self: [i >= 2 ? 1 : 0, 0],
    response: { pressed: i >= 2, root: [i >= 2 + delay ? sign : 0, 0] },
  }));
  assert.deepEqual(responses(side(0), side(4), 10), [50]);
  assert.deepEqual(responses(side(0), side(4, -1), 10), []);
  assert.deepEqual(responses(side(0), side(20), 10), []);
  assert.deepEqual(responses(side(0), side(-1), 10), []);
});

test('the combat position cannot stand in for the rendered root', () => {
  const local = [], remote = [];
  for (let i = 0; i < 16; i++) {
    local.push({ self: [i >= 2 ? 1 : 0, 0], response: { pressed: i >= 2 } });
    remote.push({ partner: [i >= 8 ? 1 : 0, 0], response: { root: [i >= 5 ? 1 : 0, 0] } });
  }
  assert.deepEqual(responses(local, remote, 10), [40]);
  assert.deepEqual(responses(local, remote, 10, s => s.partner), [70]);
});
