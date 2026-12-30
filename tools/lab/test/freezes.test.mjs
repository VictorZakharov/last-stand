// What a freeze of the page is laid to (node/freezes.mjs), on a trace made by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FROZE, freezesSaid } from '../node/freezes.mjs';

const PAGE = { pid: 1, tid: 1 };
const GPU = { pid: 2, tid: 2 };

/** A thread's name as a trace says it. */
function named({ pid, tid }, name) {
  return { ph: 'M', name: 'thread_name', pid, tid, args: { name } };
}

/** A piece of work of `ms`, from `at` (ms). */
function work(thread, name, at, ms) {
  return { ph: 'X', name, ts: at * 1000, dur: ms * 1000, args: {}, ...thread };
}

/** The page's mark of a freeze of `ms`, as it ends at `at` (ms). */
function froze(at, ms) {
  return { ph: 'I', name: 'TimeStamp', ts: at * 1000, args: { data: { message: FROZE + ms } }, ...PAGE };
}

const THREADS = [named(PAGE, 'CrRendererMain'), named(GPU, 'CrGpuMain')];

test('a freeze is laid over the work of every thread during it, and no other', () => {
  const said = freezesSaid([
    ...THREADS,
    work(PAGE, 'WaitForGetOffset', 110, 380),
    work(GPU, 'Present', 100, 400),
    work(GPU, 'Compile', 900, 50),
    froze(500, 400),
  ]);
  assert.match(said[0], /^frozen 400 ms/);
  assert.ok(said.some((line) => /380 ms .*WaitForGetOffset/.test(line)), said.join('\n'));
  assert.ok(said.some((line) => /400 ms .*Present/.test(line)), said.join('\n'));
  assert.ok(!said.some((line) => line.includes('Compile')), said.join('\n'));
});

test('only the share of a piece of work that fell in the freeze is said', () => {
  const said = freezesSaid([...THREADS, work(GPU, 'Present', 0, 200), froze(200, 50)]);
  assert.ok(said.some((line) => /^ {2}50 ms .*Present/.test(line)), said.join('\n'));
});

test('with no freeze it says so, and still what held the GPU process', () => {
  const said = freezesSaid([...THREADS, work(GPU, 'Present', 0, 200), work(GPU, 'Present', 300, 120)]);
  assert.equal(said[0], 'no freeze to say why of');
  assert.match(said[1], /held 2 times by .*Present.*, 200 ms at most/);
});
