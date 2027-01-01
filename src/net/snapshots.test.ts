import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EnemyIndex } from '../entities/enemyIndex.ts';
import { PendingDamage } from './pendingDamage.ts';
import { Playout, Smoother, Track, type Pose } from './timeline.ts';

test('indexed ids survive burst spawns, delayed disposal and replacement without advancing time', () => {
  const list = Array.from({ length: 1000 }, (_, id) => ({ id, removed: false }));
  const index = new EnemyIndex<typeof list[number]>();
  for (const e of list) index.enter(e);
  for (const e of list) assert.equal(index.get(e.id, list), e);
  const old = list[12];
  index.leave(old);
  old.id = -12;
  const next = { id: 12, removed: false };
  list.push(next);
  index.enter(next);
  index.leave(old);
  assert.equal(index.get(12, list), next);
  next.removed = true;
  const restored = { id: 12, removed: false };
  list[list.length - 1] = restored;
  assert.equal(index.get(12, list), restored);
  index.leave(next);
  assert.equal(index.get(12, list), restored);
  restored.removed = true;
  list[list.length - 1] = { id: 1100, removed: false };
  assert.equal(index.get(1100, list), list.at(-1));
  assert.equal(index.get(12, list), undefined);
  const loaded = [{ id: 14, removed: false }];
  index.rebuild(loaded);
  const added = { id: 18, removed: false };
  loaded.push(added);
  index.enter(added);
  assert.equal(index.get(14, loaded), loaded[0]);
  assert.equal(index.get(1100, loaded), undefined);
});

test('incremental balances agree with replaying unacknowledged hits through bursts and handoffs', () => {
  const damage = new PendingDamage();
  let hits: { seq: number; id: number; amount: number }[] = [];
  for (let seq = 1; seq < 2000; seq++) {
    const id = seq % 13, amount = seq % 7 === 0 ? 0 : seq * 0.003;
    damage.add(seq, id, amount);
    hits.push({ seq, id, amount });
    if (seq % 17) continue;
    const ack = seq - seq % 91;
    for (const stamp of [ack, ack, ack - 2]) damage.acknowledge(stamp);
    hits = hits.filter(hit => hit.seq > ack);
    assert.equal(damage.length, hits.length);
    for (let foe = 0; foe < 13; foe++) {
      const sum = hits.reduce((n, hit) => hit.id === foe ? n + hit.amount : n, 0);
      assert.ok(Math.abs(sum - damage.on(foe)) < 1e-10);
    }
    if (seq % 187 === 0) {
      damage.clear();
      hits = [];
      assert.equal(damage.length, 0);
      assert.equal(damage.on(id), 0);
    }
  }
  damage.acknowledge(2000);
  assert.equal(damage.length, 0);
  for (let id = 0; id < 13; id++) assert.equal(damage.on(id), 0);
});

const pose = (): Pose => ({ x: 0, z: 0, vx: 0, vz: 0, f: 0 });

test('a wrapped track keeps exactly 24 reports, neighbours and extrapolated motion', () => {
  const track = new Track<number>();
  const out = pose();
  const neighbours: { previous?: number; next?: number } = {};
  for (let i = 1; i <= 123; i++) {
    track.position(i * 50, i, 0, 0, i);
    track.position(i * 50, -1, 0, 0, -1);
    track.position(i * 50 - 1, -1, 0, 0, -1);
    if (i < 24) continue;
    assert.equal(track.dataAt(0, neighbours), i - 23);
    assert.equal(neighbours.previous, undefined);
    assert.equal(neighbours.next, i - 22);
    assert.equal(track.dataAt(i * 50 - 25, neighbours), i - 1);
    assert.equal(neighbours.previous, i - 2);
    assert.equal(neighbours.next, i);
    assert.equal(track.dataAt(Infinity, neighbours), i);
    assert.equal(neighbours.next, undefined);
    assert.ok(track.at(i * 50 - 25, out));
    assert.equal(out.x, i - 0.5);
    assert.ok(Math.abs(out.vx - 20) < 1e-8);
    assert.equal(track.between(i * 50 + 25, (a, b, k) => a + (b - a) * k), i + 0.5);
    assert.ok(track.at(i * 50 + 300, out));
    assert.equal(out.x, i + 3);
    assert.equal(out.vx, 0);
  }
});

test('reused smoothing state does not alias input or output and world batches do not leak across frames', () => {
  const world = new Playout<number>(), ready: number[] = [];
  world.push(10, 1);
  world.push(10, 2);
  world.push(20, 3);
  assert.deepEqual(world.due(10, ready), [1, 2]);
  assert.deepEqual(world.due(19, ready), []);
  assert.deepEqual(world.due(20, ready), [3]);
  const smoother = new Smoother(), track = new Track();
  const p = pose();
  track.carriedFrom = 1;
  smoother.follow(p, track, 0, p);
  p.x = 0.5;
  track.carriedFrom = NaN;
  smoother.follow(p, track, 0, p);
  assert.equal(p.x, 0);
});
