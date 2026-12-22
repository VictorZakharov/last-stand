// Who in the village hears a hero's state report (villageReports.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAR_EVERY, NEAR_M, NEAREST, hearersOf, type Listener } from './villageReports.ts';

const at = (id: string, x: number, more: Partial<Listener> = {}): Listener =>
  ({ id, fighting: false, away: false, x, z: 0, ...more });
const ids = (heard: Listener[]) => heard.map((partner) => partner.id);

test('a partner near him in his place hears every report', () => {
  for (let turn = 1; turn <= FAR_EVERY; turn++) assert.deepEqual(ids(hearersOf(turn, 0, 0, [at('near', 10)])), ['near']);
});

test('a partner far away, or in another place, hears one report in FAR_EVERY', () => {
  const partners = [at('far', NEAR_M + 1), at('inside', 5, { away: true })];
  const heard = Array.from({ length: FAR_EVERY * 3 }, (_, turn) => hearersOf(turn + 1, 0, 0, partners).length);
  assert.equal(heard.reduce((sum, count) => sum + count, 0), 3 * partners.length);
});

test('a partner fighting in a portal group hears none, one with no copy yet every one', () => {
  const partners = [at('fighting', 1, { fighting: true }), at('new', 500, { away: null })];
  for (let turn = 0; turn < FAR_EVERY; turn++) assert.deepEqual(ids(hearersOf(turn, 0, 0, partners)), ['new']);
});

test('in a crowd, a partner hears every report of the heroes nearest him and one in FAR_EVERY of the rest', () => {
  // (a line of them a metre apart, this hero at its end)
  const crowd = Array.from({ length: 30 }, (_, n) => at(`p${n + 1}`, n + 1));
  const nearest = ids(hearersOf(1, 0, 0, crowd));
  assert.deepEqual(nearest, ['p1', 'p2', 'p3', 'p4']);
  assert.equal(hearersOf(FAR_EVERY, 0, 0, crowd).length, crowd.length);
});

test('a room of eight standing together hears every report, as a crowd of any size hears of its nearest', () => {
  const eight = Array.from({ length: NEAREST }, (_, n) => at(`p${n}`, n * 8));
  for (let turn = 1; turn <= FAR_EVERY; turn++) assert.equal(hearersOf(turn, 3, 0, eight).length, NEAREST);
  // (whoever listens in a crowd, NEAREST of the others tell him every report)
  const crowd = Array.from({ length: 40 }, (_, n) => at(`p${n}`, (n * 37) % 59 + n * n / 1000));
  const heard = new Map<string, number>();
  for (const hero of crowd) {
    const others = crowd.filter((partner) => partner !== hero);
    for (const id of ids(hearersOf(1, hero.x, hero.z, others))) heard.set(id, (heard.get(id) ?? 0) + 1);
  }
  assert.equal(heard.size, crowd.length);
  assert.ok([...heard.values()].every((count) => count === NEAREST), String([...heard.values()]));
});
