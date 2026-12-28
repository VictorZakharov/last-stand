import assert from 'node:assert/strict';
import test from 'node:test';
import { callbacks } from '../page/callbacks.ts';
import { frameThreads, threadTimes } from '../node/frameThreads.mjs';

test('a trace error fails the command without erasing the full callback report', async () => {
  let detached = false;
  const session = {
    on() {}, once() {},
    async send(name) { if (name === 'Tracing.end') throw new Error('trace interrupted'); },
    async detach() { detached = true; },
  };
  const side = { page: { context: () => ({ newCDPSession: async () => session }) } };
  const report = { text: 'all callback times', problems: ['1/25 at least 20 ms'] };
  const result = await frameThreads(side, true, async () => report);
  assert.equal(result.text, report.text);
  assert.deepEqual(result.problems, ['1/25 at least 20 ms', 'Chrome frame trace failed: trace interrupted']);
  assert.equal(detached, true);
});

test('a long trace requests marks alone and keeps exact CPU time', async () => {
  const listeners = {};
  let config;
  const session = {
    on(event, fn) { listeners[event] = fn; },
    once(event, fn) { listeners[event] = fn; },
    async send(name, args) {
      if (name === 'Tracing.start') config = args.traceConfig;
      else {
        listeners['Tracing.dataCollected']({ value: [
          { name: 'lab-frame/#1/start', pid: 1, tid: 1, ts: 1000, tts: 2000 },
          { name: 'lab-frame/#1/end', pid: 1, tid: 1, ts: 32000, tts: 7000 },
        ] });
        listeners['Tracing.tracingComplete']();
      }
    },
    async detach() {},
  };
  const side = { page: { context: () => ({ newCDPSession: async () => session }) } };
  const result = await frameThreads(side, true, async () => ({ text: 'route' }), true);
  assert.deepEqual(config.includedCategories, ['blink.user_timing']);
  assert.deepEqual(config.excludedCategories, ['*']);
  assert.ok(result.text.includes('#1 31.0/5.0'));
});

test('Chrome step time excludes other threads and never uses wall time as a CPU estimate', () => {
  const marks = [
    { pid: 1, tid: 2, name: 'lab-frame/#1/start', ts: 2000, tts: 100 },
    { pid: 1, tid: 2, name: 'lab-frame/#1/end', ts: 28000, tts: 8100 },
    { pid: 1, tid: 2, name: 'lab-frame/#2/start', ts: 30000 },
    { pid: 1, tid: 2, name: 'lab-frame/#2/end', ts: 54000 },
  ];
  const task = { pid: 1, tid: 2, ts: 29000, dur: 26000, tdur: 9000 };
  const [exact, bounded] = threadTimes(marks, [task, { ...task, tid: 3, dur: 25000, tdur: 500 }]);
  assert.equal(exact.elapsed, 26000);
  assert.equal(exact.cpu, 8000);
  assert.equal(bounded.cpu, null);
  assert.equal(bounded.bound, 9000);
  assert.equal(threadTimes(marks, [])[1].bound, undefined);
  assert.throws(() => threadTimes(marks.slice(1), []), /incomplete/);
});

test('strict includes the limit and late frames without rounding or a retry', () => {
  const problems = [];
  callbacks('switch', [19.999], true, problems);
  callbacks('report', [22], false, problems);
  assert.deepEqual(problems, []);
  const report = callbacks('switch', [14, 19.999, 20, 21], true, problems);
  assert.deepEqual(problems, [report]);
  assert.match(report, /2\/4 at least 20 ms, peak 21\.00 ms at #4/);
});

test('missing or unclocked callbacks do not count as fast', () => {
  for (const samples of [[], [NaN], [0], [1, Infinity]]) {
    assert.throws(() => callbacks('switch', samples, true, []), /missing/);
  }
});
