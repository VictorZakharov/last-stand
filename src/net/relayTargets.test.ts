import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RelayTargets } from './relayTargets.ts';

const group = Array.from({ length: 63 }, (_, index) => 'peer' + index);

test('a dropped registration is retried without a timer or another upload', () => {
  const targets = new RelayTargets();
  targets.version = 6;
  const first = targets.packet('pl', 0, group);
  for (let i = 1; i < 20; i++) assert.deepEqual(targets.packet('pl', i, group), { ch: 'pl', d: i, to: group });
  assert.deepEqual(targets.packet('pl', 0, group), first);
  targets.saved(1);
  assert.deepEqual(targets.packet('pl', 21, group), { ch: 'pl', d: 21, to: [], useTo: 1 });
});

test('a new socket and old relays always send the full address', () => {
  const targets = new RelayTargets();
  for (const version of [0, 4, 5]) {
    targets.version = version;
    targets.saved(1);
    assert.deepEqual(targets.packet('pl', 1, group), { ch: 'pl', d: 1, to: group });
  }
});

test('only the acknowledged ordered list can be reused, even around private messages', () => {
  const targets = new RelayTargets();
  targets.version = 6;
  const ids = group.slice();
  assert.deepEqual(targets.packet('pl', 1, ids), { ch: 'pl', d: 1, to: group, saveTo: 1 });
  // Without an acknowledgement (for instance after rate limiting), stay explicit.
  assert.deepEqual(targets.packet('pl', 2, ids), { ch: 'pl', d: 2, to: group });
  ids.reverse();
  assert.deepEqual(targets.packet('w', 3, ids), { ch: 'w', d: 3, to: ids, saveTo: 2 });
  targets.saved(1);
  assert.deepEqual(targets.packet('w', 4, ids), { ch: 'w', d: 4, to: ids });
  targets.saved(2);
  for (const to of ['peer1', [], ids.slice(0, 7)]) {
    assert.deepEqual(targets.packet('ctl', 5, to), { ch: 'ctl', d: 5, to });
  }
  assert.deepEqual(targets.packet('st', 6), { ch: 'st', d: 6 });
  assert.deepEqual(targets.packet('w', 7, ids.slice()), { ch: 'w', d: 7, to: [], useTo: 2 });
  ids[0] = 'replacement';
  assert.deepEqual(targets.packet('w', 8, ids), { ch: 'w', d: 8, to: ids, saveTo: 3 });
});
