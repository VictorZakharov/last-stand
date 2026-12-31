import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorldReader, WorldStreams, WorldWriter } from './worldDelta.ts';

const foe = (id: number, x: number, action = '') => [id, x, -2.31, 0, 87000, action, 0.22, 1.5, 640];
const state = (...e: ReturnType<typeof foe>[]) => ({
  t: 1.2, hz: 60, s: { r: [4, 1], p: [[1, 2]], v: [], a: [[3, 8]], e },
});

test('a delta is exact through reordering, removals, additions, large flags and every column changing', () => {
  const writer = new WorldWriter(), reader = new WorldReader();
  const frames = [
    state(foe(1000, -4), foe(1, 2.11, 'run')),
    state(foe(1, 2.13, '盾'), foe(1000, -4)),
    state([1, -1.22, 9.04, 1, 2, 'slash', 0, 0, 2]),
    state(), state(foe(1, 3)),
  ];
  for (const m of frames) {
    const bytes = writer.pack(317, m)!;
    assert.equal(new DataView(bytes.buffer).getUint32(0, true), 317);
    assert.deepEqual(reader.unpack(bytes.subarray(4)), m);
  }
  assert.equal(writer.pack(317, state(foe(1, 0.123))), null);
  assert.equal(writer.pack(317, state(foe(2, 1)))![4], 0);
});

test('deltas preserve events across a gap, resume on a full table and never mutate a queued snapshot', () => {
  const writer = new WorldWriter(), reader = new WorldReader();
  const next = (n: number) => writer.pack(1, {
    ...state(foe(42, n)), x: [{ k: 'die', id: n }],
  })!.slice(4);
  const first = reader.unpack(next(0));
  next(1);
  for (let i = 2; i < 60; i++) {
    const m = reader.unpack(next(i));
    assert.equal(m?.s, undefined);
    assert.deepEqual(m?.x, [{ k: 'die', id: i }]);
  }
  assert.deepEqual(reader.unpack(next(60))?.s, state(foe(42, 60)).s);
  assert.deepEqual(first?.s, state(foe(42, 0)).s);
  assert.equal(reader.unpack(next(61).subarray(0, 5)), null);
  writer.reset();
  assert.deepEqual(reader.unpack(next(62))?.s, state(foe(42, 62)).s);
});

test('two referees never share state, reconnect requires a new full frame, and unchanged rows shrink', () => {
  const streams = new WorldStreams(), writer = new WorldWriter();
  const m = state(...Array.from({ length: 100 }, (_, id) => foe(id, -99.42, 'run')));
  const full = writer.pack(1, m)!.slice(4);
  const diff = writer.pack(1, m)!.slice(4);
  assert.ok(diff.length < full.length / 3);
  const read = (id: number, body: Uint8Array) => streams.read(Uint8Array.of(1, id, ...body));
  assert.deepEqual(read(65, full)?.d, m);
  assert.equal(read(66, diff)?.d.s, undefined);
  assert.deepEqual(read(65, diff)?.d, m);
  streams.left('A');
  assert.equal(read(65, diff)?.d.s, undefined);
  assert.equal(read(65, full.subarray(0, full.length - 1)), null);
});
