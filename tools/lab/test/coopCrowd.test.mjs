import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdCost, hostBytes, hostCost, worldBytes } from '../node/coopCrowd.mjs';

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

test('charge builtins once to their game caller and separate the lab from the game it measures', () => {
  const frame = (url, functionName, selfSize, children = []) => ({
    callFrame: { functionName, url, lineNumber: 8 }, selfSize, children,
  });
  const site = '/src/engine/draws.ts';
  const root = frame('', '(root)', 0, [
    frame(site + '?t=1', 'draw', 20, [
      frame('', 'slice', 4),
      frame(site, 'write', 10),
      frame('/tools/lab/page/turnCpu.ts', 'mark', 50, [frame('', 'push', 7)]),
    ]),
    frame('/tools/lab/page/coop.ts', 'run', 12, [frame(site + '?t=2', 'draw', 6)]),
  ]);
  const { total, game, sites, paths } = hostBytes(root);
  assert.equal(total, 109);
  assert.equal(game, 40);
  assert.equal(sites.get('engine/draws.ts:9 draw'), 30);
  assert.equal(paths.get('engine/draws.ts:9 write from engine/draws.ts:9 draw'), 10);
  assert.equal([...paths.values()].reduce((sum, n) => sum + n, 0), game);
});

test('a stalled host frame reports its elapsed peak separately from the busiest frame and snapshot work', () => {
  const at = (name, ts, tts) => ({ pid: 1, tid: 2, name, ts, tts });
  const marks = [
    at('lab-frame/0/start', 0, 0), at('lab-frame/0/end', 11000, 4000),
    at('lab-frame/1/start', 12000, 5000), at('lab-frame/1/end', 19000, 11000),
  ];
  const sections = [
    at('lab-cpu/0/snapshot/start', 1000, 500), at('lab-cpu/0/snapshot/end', 1200, 600),
    at('lab-cpu/0/send/start', 1300, 700), at('lab-cpu/0/send/end', 1600, 900),
    at('lab-cpu/0/display pose/start', 1800, 1000), at('lab-cpu/0/display pose/end', 3000, 2000),
    at('lab-cpu/0/pose apply/start', 1900, 1100), at('lab-cpu/0/pose apply/end', 2900, 1900),
    at('lab-cpu/0/pose matrices/start', 2100, 1300), at('lab-cpu/0/pose matrices/end', 2500, 1500),
    at('lab-cpu/1/display pose/start', 12200, 5100), at('lab-cpu/1/display pose/end', 12800, 5600),
  ];
  const trace = { marks, sections, events: [] };
  const text = hostCost(trace, 2);
  assert.match(text, /host #0 elapsed 11.00, thread 4.00/);
  assert.match(text, /host #1 elapsed 7.00, thread 6.00/);
  const pause = { ...at('MajorGC', 4000, 1800), tdur: 800, dur: 1000 };
  const withGC = hostCost({ ...trace, events: [pause, { ...pause, name: 'V8.GCFinalizeMC' },
    { ...pause, tdur: 499 }, { ...pause, tdur: 1500 },
    { ...pause, pid: 5 }, { ...pause, tid: 3 }, { ...pause, ts: 11000 }, { ...pause, name: 'MinorGC', ts: 13000 },
  ] }, 2);
  assert.match(withGC, /major 1, minor 1, peak 0.80 ms/);
  assert.match(withGC, /host #0 elapsed 11.00, thread 4.00/);
  assert.match(text, /snapshot CPU 0.10.*send CPU 0.20/);
  assert.match(text, /partner CPU 0.50\/1.00\/1.00\/1.00, pose apply x1 0.60.*pose matrices x1 0.20/);
  assert.throws(() => hostCost({ ...trace, sections: sections.slice(0, -2) }, 2), /partner pose/);
  assert.throws(() => hostCost(trace, 3));
  assert.throws(() => hostCost({ ...trace, sections: [] }, 2));
  const over = hostCost({ ...trace, marks: [...marks.slice(0, 3), at('lab-frame/1/end', 19000, 13000)] }, 2);
  assert.match(over, /thread 4.00\/4.00\/4.00\/4.00, invalid CPU clocks 1/);
  assert.match(over, /host #1 elapsed 7.00, thread unavailable/);
  assert.match(over, /partner CPU 1.00\/1.00/);
  marks[1].tts = undefined;
  assert.throws(() => hostCost(trace, 2));
});
