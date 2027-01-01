import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deliveryLines, poseLines } from '../node/coopLink.mjs';
import { PoseFrames } from '../page/coopPose.ts';

test('worker delivery needs two moving partners, ordered clocks and real load', () => {
  const walk = () => [false, true].flatMap(busy =>
    Array.from({ length: 20 }, () => ({ busy, page: 2, draw: 5, task: busy ? 9 : 1 })));
  const first = walk(), second = walk();
  const lines = deliveryLines([first, second]);
  assert.match(lines[1], /8 ms page load, 40 reports, worker to page 2.00 \/ 2.00 ms/);
  assert.throws(() => deliveryLines([first, second.filter(row => !row.busy)]), /too few/);
  second[25].task = 1;
  assert.throws(() => deliveryLines([first, second]), /invalid/);
  first[0].draw = 1;
  assert.throws(() => deliveryLines([first, walk()]), /invalid/);
});

test('a skipped solve can still show the finished pose, matched by its own request number', t => {
  const log = new PoseFrames();
  let now = 0;
  const previous = globalThis.window;
  globalThis.window = { __labClock: { realNow: () => now } };
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  log.begin();
  log.watch(null, 'sent', 8);
  assert.throws(() => log.watch(null, 'sent', 9), /two poses/);
  log.begin();
  assert.equal(log.draw(12, 8, true).blocked, true);
  log.watch(null, 'ready', 7, undefined, 1);
  assert.throws(() => log.watch(null, 'laid', 8), /before receipt/);
  now = 13;
  log.watch(null, 'ready', 8, undefined, 4);
  log.begin();
  log.watch(null, 'laid', 8);
  assert.deepEqual(log.draw(20, 8, true), {
    busy: true, interval: 8, blocked: false, sent: false, applied: { total: 20, ready: 7, work: 4 },
  });
  log.begin();
  assert.equal(log.draw(28, 8, true).applied, undefined);
});

test('live pose counts include reused draws and reject missing results and inverted clocks', () => {
  const run = [false, true].flatMap(busy => Array.from({ length: 16 }, (_, i) => ({
    busy, interval: 16, sent: i % 2 === 0, blocked: i === 7,
    applied: i % 2 && i !== 7 ? { total: 17, ready: 12, work: 3 } : undefined,
  })));
  const [idle] = poseLines([run, run]);
  assert.match(idle, /16 sent, 14 applied \/ 32 draws, 18 reused, 2 blocked/);
  assert.match(idle, /send to draw 17.00 \/ 17.00 ms/);
  assert.throws(() => poseLines([run, run.slice(0, 16)]), /too few/);
  run[1].applied.ready = 20;
  assert.throws(() => poseLines([run]), /invalid/);
});
