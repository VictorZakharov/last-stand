import assert from 'node:assert/strict';
import test from 'node:test';
import { callbacks, plantedMessage } from '../page/callbacks.ts';
import { gpuWork } from '../page/workerFrames.ts';
import { deliveredPhases, frameThreads, imageWork, phaseWork, threadTimes } from '../node/frameThreads.mjs';

test('GPU counters use the current picture and queries match only stamped measured frames', () => {
  const picture = (id, ...times) => ({
    stats: Float32Array.of(97, 3, 0, 0, 800, 999, 0, 0, 200, 0, 0, 0, 0, 0, id),
    clock: Float64Array.from(times),
  });
  const got = gpuWork([picture(6, 4, 999, 0), picture(0), picture(7, 6, 11, 100), picture(8, 6, 11, 100)]);
  assert.equal(got.draws, 100);
  assert.equal(got.triangles, 1000);
  assert.deepEqual([...got.gpu], [[6, 11]]);
  assert.equal(gpuWork([picture(0)]).gpu.size, 0);
});

function phase(prefix, label, thread, from, to, us) {
  const part = { pid: 1, tid: thread };
  const stem = prefix + '/' + label + '/';
  return [{ ...part, name: stem + 'start', ts: from, tts: 1000 },
    { ...part, name: stem + 'end', ts: to, tts: 1000 + us }];
}

test('a single clock overrun invalidates CPU even when an enclosing task is available', () => {
  const marks = phase('lab-frame', '0', 1, 0, 5180, 6260);
  const [row] = threadTimes(marks, [{ pid: 1, tid: 1, ts: 0, dur: 6500, tdur: 6270 }]);
  assert.equal(row.elapsed, 5180);
  assert.equal(row.overrun, true);
  assert.equal(row.cpu, null);
  assert.equal(row.bound, undefined);
  assert.throws(() => imageWork(marks, 1, false), /exceeds elapsed/);
});

test('overlapping threads can cost more than wall time with valid individual clocks', () => {
  const marks = [...phase('lab-frame', '0', 1, 0, 5000, 5000),
    ...phase('bulwark-render', '0', 2, 500, 5500, 4500),
    ...phase('bulwark-present', '0', 1, 5500, 5700, 150)];
  assert.equal(imageWork(marks, 1, true)[0].cpu, 9650);
  marks[3].tts += 501;
  assert.throws(() => imageWork(marks, 1, true), /exceeds elapsed/);
});

test('delivery accounts for the same steps even when CPU order differs from play order', () => {
  const marks = [0, 1, 2].flatMap(i => {
    const start = 500000 * i;
    return [...phase('lab-frame', i, 1, start, start + 9000, 4000),
      ...phase('bulwark-render', i, 2, start + 5000, start + 80000, 1000 * (i + 1)),
      ...phase('bulwark-present', i, 1, start + 91000, start + 93000, 100)];
  });
  const text = deliveredPhases(marks, ['turn', 'held', 'turn']);
  assert.match(text, /turn CPU p50\/p95 ms, worker 1\.00\/3\.00, acceptance 0\.10\/0\.10, all threads 5\.10\/7\.10/);
  assert.match(text, /held CPU .*all threads 6\.10\/6\.10/);
  assert.throws(() => deliveredPhases(marks.slice(2), ['turn', 'held', 'turn']), /incomplete/);
});

test('CPU work ignores long scheduling gaps and checks the whole trace, including a short wall-time frame', () => {
  const marks = [];
  for (let i = 0; i < 13; i++) {
    const label = '#' + (i + 1), start = i * 1000000;
    marks.push(...phase('lab-frame', label, 1, start, start + (i === 12 ? 18000 : 200000), i === 12 ? 15000 : 5000),
      ...phase('bulwark-render', label, 2, start + 16000, start + 210000, 4900),
      ...phase('bulwark-present', label, 1, start + 500000, start + 505000, 100));
  }
  const rows = imageWork(marks.reverse(), 13, true);
  assert.equal(rows[0].label, '#13');
  assert.equal(rows[0].cpu, 20000);
  assert.equal(rows[1].cpu, 10000);
  assert.equal(imageWork(marks, 13, false)[0].cpu, 15000);
  assert.throws(() => imageWork(marks, 14, true), /incomplete/);
  assert.throws(() => imageWork(marks.slice(2), 13, true), /incomplete/);
  assert.throws(() => imageWork(marks.map(m => ({ ...m, tid: 1 })), 13, true), /unmatched/);
  const early = marks.map(m => m.name.startsWith('bulwark-present/#1/') ? { ...m, ts: m.ts - 400000 } : m);
  assert.throws(() => imageWork(early, 13, true), /overlapping/);
  assert.throws(() => imageWork(marks.map(m => ({ ...m, tts: undefined })), 13, true), /thread clock/);
});

test('a full CPU budget fails even without a strict elapsed-time gate', async () => {
  const listeners = {};
  const session = {
    on(event, fn) { listeners[event] = fn; },
    once(event, fn) { listeners[event] = fn; },
    async send(name) {
      if (name !== 'Tracing.end') return;
      listeners['Tracing.dataCollected']({ value: [
        ...phase('lab-frame', '#1', 1, 0, 120000, 16000),
        ...phase('bulwark-render', '#1', 2, 100000, 115000, 3900),
        ...phase('bulwark-present', '#1', 1, 121000, 122000, 100),
      ] });
      listeners['Tracing.tracingComplete']();
    },
    async detach() {},
  };
  const side = { page: { context: () => ({ newCDPSession: async () => session }) } };
  const run = async () => ({ text: 'latency', counts: { measured: 1 } });
  const result = await frameThreads(side, true, run, true, { work: true, worker: true });
  assert.match(result.problems[0], /1\/1 at least 20 ms/);
  assert.match(result.text, /120.0\/16.0/);
});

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

test('the long-frame report identifies the message by its own time under load', () => {
  const frame = '  172 ms at -0.0s: before its render 167 | scripts 167, the longest 120: MessagePort.onmessage';
  assert.equal(plantedMessage(frame + ' perfReport.ts', 120), true);
  assert.equal(plantedMessage(frame, 30), false);
  assert.equal(plantedMessage(frame.replace('120:', '30:'), 120), false);
  assert.equal(plantedMessage(frame.replace('MessagePort.onmessage', 'setTimeout'), 120), false);
});

test('village phases exclude waits and keep the original frame numbers under the peaks', () => {
  const marks = [10, 20, 8, 7].flatMap((ms, i) =>
    phase('lab-frame', String(i), 1, i * 100000, i * 100000 + 90000, ms * 1000));
  const names = ['idle', 'walk', 'walk', 'walk'];
  const text = phaseWork(marks, names);
  assert.match(text, /idle \(1\): p50 10.00/);
  assert.match(text, /walk \(3\): p50 8.00, p95 20.00, p99 20.00, peaks #0 20.0/);
  assert.throws(() => phaseWork(marks.slice(2), names), /incomplete/);
  assert.throws(() => phaseWork(marks.map(m => ({ ...m, tts: undefined })), names), /thread clock/);
});
