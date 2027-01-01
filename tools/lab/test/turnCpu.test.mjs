import assert from 'node:assert/strict';
import test from 'node:test';
import { phaseWork } from '../node/frameThreads.mjs';
import { splitCpu, cpuParts } from '../node/turnCpu.mjs';

function mark(part, ts, tts) {
  const name = part.includes('/') ? 'lab-cpu/0/' + part : 'lab-frame/0/' + part;
  return { name, pid: 2, tid: 3, ts, tts };
}

const trace = [mark('start', 0, 0), mark('bridge/start', 2000, 500), mark('engine/start', 8000, 1500),
  mark('engine/end', 15000, 3500), mark('bridge/end', 16000, 3750), mark('end', 30000, 4250)];

test('count nested render work once and exclude scheduling waits', () => {
  const row = splitCpu(trace.toReversed()).get('0');
  assert.deepEqual(Object.fromEntries(row.times), { engine: 2000, bridge: 1250, other: 500, 'after draw': 500 });
  const gc = { pid: 2, tid: 3, name: 'GC', ts: 11000, dur: 4000, tdur: 700 };
  const events = [{ ...gc, tid: 4, tdur: 2500 }, { ...gc, ts: 28000, tdur: 1600 }, gc];
  assert.equal(cpuParts(row, events), 'engine 2.00, bridge 1.25, other 0.50, after draw 0.50 (includes GC 0.70)');
});

test('crossed, unmatched, cross-thread and unclocked spans fail the trace', () => {
  for (const fault of [{ tid: 4 }, { pid: 1 }, { tts: undefined }, { tts: 3 }, { name: 'lab-cpu/0/bridge/end' }]) {
    assert.throws(() => splitCpu(trace.with(3, { ...trace[3], ...fault })), /invalid CPU/);
  }
  assert.throws(() => splitCpu(trace.filter((_, i) => i !== 4)), /invalid CPU/);
});

test('a turn reports the first movement and the peak angle of every repeat even when locally cheap', () => {
  const marks = [], sections = [], phases = [];
  for (const [i, cost] of [1, 2, 7, 6, 5, 8, 1, 2, 4, 3].entries()) {
    phases.push(i < 5 ? 'turn 1' : 'turn 2');
    for (const m of trace) {
      const label = m.name.replace('/0/', '/' + i + '/');
      const list = label.startsWith('lab-frame/') ? marks : sections;
      // At 8x cost even the innermost section must fit its wall interval.
      list.push({ ...m, name: label, ts: m.ts * 3 + i * 100000, tts: m.tts * cost + i * 40000 });
    }
  }
  const text = phaseWork(marks, phases, sections);
  for (const frame of [0, 1, 2]) assert.equal(text.split('CPU #' + frame + ' ').length, 3);
  assert.doesNotMatch(phaseWork(marks, phases), /CPU #/);
});
