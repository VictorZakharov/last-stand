// The welcome's word of who is away fighting (expeditions.ts): small enough for the relay however many are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awayHeard, awayTold, Departures, type Departure } from './expeditions.ts';

/** the most the relay takes in one message (`MSG_MAX`, server/relay/relay.mjs): more closes its sender's socket */
const RELAY_MOST = 64 * 1024;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = Array.from({ length: 63 }, (_, n) => id(n));

function versusAway(): Departures {
  const departures = new Departures();
  const run: Departure = { key: id(99), biome: 'crypt', wave: 1, seed: 7, party: ids.slice(0, 4), mobs: ids.slice(4) };
  assert.ok(departures.reserve(run, () => true));
  return departures;
}

test('a newcomer to a room of 64 is told who is away in one message the relay takes', () => {
  const { occupied } = versusAway();
  const size = (told: object) => Buffer.byteLength(JSON.stringify(told));
  assert.ok(size([...occupied]) > RELAY_MOST, 'told whole for each player, it is too large');
  assert.ok(size(awayTold(occupied)) < RELAY_MOST / 4);
});

test('what is told is heard: every player with his group, two groups apart', () => {
  const departures = versusAway();
  departures.release(ids[62], id(99));
  assert.ok(departures.reserve({ key: id(98), biome: 'forest', wave: 3, seed: 1, party: [ids[62]] }, () => true));
  const { groups, away } = JSON.parse(JSON.stringify(awayTold(departures.occupied)));
  assert.equal(groups.length, 2);
  assert.deepEqual(new Map(awayHeard(groups, away, 64)), departures.occupied);
});

test('a welcome that makes no sense names nobody it cannot', () => {
  const group = { key: 'a' };
  assert.deepEqual(awayHeard(undefined, [['x', 0]], 64), []);
  assert.deepEqual(awayHeard([group], undefined, 64), []);
  assert.deepEqual(awayHeard([group, {}, null], [['x', 0], ['y', 1], ['z', 2], ['w', 7], [3, 0], null], 64), [['x', group]]);
  assert.equal(awayHeard([group], [['x', 0], ['y', 0], ['z', 0]], 2).length, 2);
});
