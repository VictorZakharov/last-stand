// A check's progress (node/checkProgress.mjs): when a task is late or hung against its usual time, its line, and a
// hung task's watch resolved once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProgress, PROGRESS, clock, expectedOf, stateOf } from '../node/checkProgress.mjs';

test('a timed task is late past a share and some seconds over its usual time, hung past more', () => {
  assert.equal(stateOf(100, 100), 'on time');
  // (a short task: the slack decides, not the share)
  assert.equal(stateOf(100 + PROGRESS.late.slack - 1, 100), 'on time');
  assert.equal(stateOf(100 + PROGRESS.late.slack, 100), 'late');
  assert.equal(stateOf(100 + PROGRESS.hung.slack, 100), 'hung');
  // (a long task: the share decides)
  assert.equal(stateOf(1000 * PROGRESS.late.share, 1000), 'late');
  assert.equal(stateOf(1000 * PROGRESS.hung.share - 1, 1000), 'late');
  assert.equal(stateOf(1000 * PROGRESS.hung.share, 1000), 'hung');
});

test('a task never timed is late and hung by fixed times', () => {
  assert.equal(stateOf(PROGRESS.untimed.late - 1, null), 'on time');
  assert.equal(stateOf(PROGRESS.untimed.late, null), 'late');
  assert.equal(stateOf(PROGRESS.untimed.hung, null), 'hung');
});

test('the usual time is a task\'s work and boot, a bare number as it is, none when never timed', () => {
  assert.equal(expectedOf({ step: 90, boot: 15 }), 105);
  assert.equal(expectedOf({ step: 90 }), 90);
  assert.equal(expectedOf(42), 42);
  assert.equal(expectedOf(undefined), null);
});

test('seconds read as m:ss', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(65.4), '1:05');
  assert.equal(clock(600), '10:00');
});

test('each busy session said with its task, its time against its usual, what it does and its state', () => {
  const progress = new CheckProgress(4);
  progress.begin(2, 'village-ranger-2of8', 100, () => 'running village on this tree', 'hung');
  progress.begin(1, 'village-ranger-1of8', null, () => 'booting this tree (done: the page loaded)', 'hung');
  const started = progress.running.get(2).started;
  const lines = progress.lines(started + 200 * 1000);
  assert.equal(lines[0], 'progress: 0 of 4 tasks done, 2 running');
  assert.match(
    lines[1],
    /session 1: village-ranger-1of8 3:20 \(never timed\), booting this tree \(done: the page loaded\)$/
  );
  assert.match(lines[2], /session 2: village-ranger-2of8 3:20 \(usual 1:40\), running village on this tree, LATE$/);
  progress.end(1);
  assert.equal(progress.lines(started)[0], 'progress: 1 of 4 tasks done, 1 running');
});

test('a hung task is declared once, its watch resolved with the value it was given', async () => {
  const progress = new CheckProgress(1);
  const watch = progress.begin(1, 'village-ranger-1of8', 60, () => 'running village on this tree', 'gone');
  const started = progress.running.get(1).started;
  assert.deepEqual(progress.declareHung(started + 61 * 1000), []);
  const hung = progress.declareHung(started + (60 + PROGRESS.hung.slack) * 1000);
  assert.equal(hung.length, 1);
  assert.equal(hung[0].worker, 1);
  assert.match(hung[0].line, /HUNG$/);
  assert.equal(await watch, 'gone');
  assert.deepEqual(progress.declareHung(started + 10000 * 1000), []);
});

test('--hung-after makes any task hung at that time, whatever its usual time', () => {
  assert.equal(stateOf(59, 1000, 60), 'on time');
  assert.equal(stateOf(60, 1000, 60), 'hung');
  assert.equal(stateOf(60, null, 60), 'hung');
  // (past the usual limits but short of it: late, never hung)
  assert.equal(stateOf(PROGRESS.untimed.hung, null, 10000), 'late');
});
