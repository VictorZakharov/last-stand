// `lab fight`'s rooms and their judge (node/fightRooms.mjs); the rooms themselves are fought by the command alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  judgePosed, judgeRoom, judgeTwin, judgeWhole, limitsFor, outcomeOf, partsLine, ROOM_LIMITS, roomsOf, stepLine, TICK,
  turnsCaught,
  workersOf,
} from '../node/fightRooms.mjs';

const asked = { biome: 'forest', foe: 'thornling', count: 38, rooms: 3, seconds: 10 };

test('the rooms asked for each have the hero, a seed of their own and the steps of their seconds at the tick', () => {
  const { fought, canary } = roomsOf(asked);
  assert.equal(fought.length, 3);
  assert.deepEqual(fought.map((room) => room.seed), [1000, 1001, 1002]);
  for (const room of fought) assert.deepEqual(room.heroes, [[0, 0]]);
  assert.equal(fought[0].steps, Math.round(10 / TICK));
  assert.deepEqual(canary.heroes, []);
});

test('a room whose foes came to the hero passes, one whose foes stood off fails', () => {
  assert.deepEqual(judgeRoom({ alive: 38, cameNear: 38 }, false), []);
  assert.deepEqual(judgeRoom({ alive: 38, cameNear: 35 }, false), []);
  assert.deepEqual(judgeRoom({ alive: 38, cameNear: 20 }, false), ['20 of 38 foes came to the hero']);
  assert.deepEqual(judgeRoom({ alive: 0, cameNear: 0 }, false), ['no foe alive at its end']);
});

test('the canary is caught when its foes came to no one, and missed when they came to a hero it has not', () => {
  assert.deepEqual(judgeRoom({ alive: 38, cameNear: 0 }, true), []);
  assert.equal(judgeRoom({ alive: 38, cameNear: 5 }, true).length, 1);
});

test('a spread of steps says its median, its 90th percentile and its most', () => {
  const steps = Array.from({ length: 10 }, (_, index) => index + 1);
  assert.equal(stepLine(steps), 'median 6.00 ms, 90% 10.00, most 10.00');
});

test('a run asked for is a run from its wave in every room, and its canary a run no one strikes in', () => {
  const { fought, canary } = roomsOf({ ...asked, wave: 5 });
  for (const room of fought) assert.deepEqual(room.mode, { run: { wave: 5, strikes: true } });
  assert.deepEqual(canary.mode, { run: { wave: 5, strikes: false } });
  assert.deepEqual(canary.heroes, [[0, 0]]);
});

test('a run passes once it cleared a wave, and its canary is caught while it cleared none', () => {
  const run = { from: 5, reached: 7, cleared: 2, kills: 30, bosses: [] };
  assert.deepEqual(judgeRoom(run, false), []);
  assert.deepEqual(judgeRoom({ ...run, cleared: 0 }, false), ['no wave cleared from wave 5']);
  assert.deepEqual(judgeRoom({ ...run, cleared: 0 }, true), []);
  assert.equal(judgeRoom(run, true).length, 1);
});

test('a run says its waves, its kills and each boss that came, fallen or standing', () => {
  const bosses = [{ name: 'The Elder Thornheart', fell: true }, { name: 'Twin', fell: false }];
  const run = { from: 4, reached: 7, cleared: 3, kills: 36, bosses };
  assert.equal(outcomeOf(run), 'waves 4 to 7, 3 cleared, 36 kills, bosses: The Elder Thornheart fell, Twin standing');
});

test("a room's memory says what each part kept over the part before it, the worker its own", () => {
  const parts = {
    start: { heap: 6, buffers: 3 },
    loaded: { heap: 14, buffers: 7 },
    built: { heap: 20, buffers: 15 },
    fought: { heap: 31.5, buffers: 16.5 },
  };
  assert.equal(partsLine(parts), "a room's memory (heap + buffers, MB): the worker 6.0 + 3.0, the code 8.0 + 4.0, "
    + 'the battleground 6.0 + 8.0, the fight 11.5 + 1.5');
});

test('rooms are dealt to workers in packs of the size asked, the last pack the rest', () => {
  const rooms = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(workersOf(rooms, 1), [['a'], ['b'], ['c'], ['d'], ['e']]);
  assert.deepEqual(workersOf(rooms, 2), [['a', 'b'], ['c', 'd'], ['e']]);
  assert.deepEqual(workersOf(rooms, 8), [rooms]);
});

test("a worker's heap is capped as one room's, and grows by a room's for each room more it holds", () => {
  assert.deepEqual(limitsFor(1), ROOM_LIMITS);
  const four = limitsFor(4);
  const grown = four.maxOldGenerationSizeMb - ROOM_LIMITS.maxOldGenerationSizeMb;
  assert.equal(grown % 3, 0);
  assert.ok(grown / 3 >= 32, 'each room more may keep a room of its own');
  assert.equal(four.maxYoungGenerationSizeMb, ROOM_LIMITS.maxYoungGenerationSizeMb);
});

test("a room packed with others is given its share of each part of its worker's memory", () => {
  const parts = {
    start: { heap: 8, buffers: 4 },
    loaded: { heap: 32, buffers: 8 },
    built: { heap: 100, buffers: 36 },
    fought: { heap: 100, buffers: 36 },
  };
  assert.equal(partsLine(parts, 4), "a room's share of its worker's memory (4 rooms to it) (heap + buffers, MB): "
    + 'the worker 2.0 + 1.0, the code 6.0 + 1.0, the battleground 17.0 + 7.0, the fight 0.0 + 0.0');
});

test("the first room's twin is fought from its seed, and a run's rooms after it pose their foes in turns once", () => {
  const crowd = roomsOf(asked);
  assert.equal(crowd.twin.seed, crowd.fought[0].seed);
  assert.equal(crowd.whole.seed, crowd.fought[0].seed);
  assert.equal(crowd.whole.whole, true);
  assert.equal(crowd.twin.whole, undefined);
  assert.equal(crowd.inTurns, null);
  const run = roomsOf({ ...asked, wave: 5 });
  assert.equal(run.inTurns.seed, run.fought[0].seed);
  assert.equal(run.inTurns.poseInTurns, true);
  assert.equal(run.fought[0].poseInTurns, undefined);
});

test('a twin that came to its first room\'s print passes, one that came elsewhere fails', () => {
  assert.deepEqual(judgeTwin({ print: 7 }, { print: 7 }, { print: 9 }), []);
  assert.equal(judgeTwin({ print: 7 }, { print: 8 }, { print: 9 }).length, 1);
});

test('rooms seeded apart that came to one print fail: the print sees no difference', () => {
  assert.equal(judgeTwin({ print: 7 }, { print: 7 }, { print: 7 }).length, 1);
  assert.deepEqual(judgeTwin({ print: 7 }, { print: 7 }, undefined), []);
});

test('a boss posed in nearly every step it lived passes, one posed in turns fails, one that never lived is passed', () => {
  const posed = { name: 'Stag', lived: 260, moved: 259 };
  const inTurns = { name: 'Stag', lived: 260, moved: 170 };
  const unseen = { name: 'Twins', lived: 0, moved: 0 };
  assert.deepEqual(judgePosed({ bosses: [posed, unseen] }), []);
  assert.deepEqual(judgePosed({ bosses: [inTurns] }), ['Stag posed in 170 of the 260 steps it lived']);
  // (the canary: one read as posed in none was never read, one posed in every step isn't posed in turns)
  assert.equal(turnsCaught({ bosses: [inTurns] }), true);
  assert.equal(turnsCaught({ bosses: [{ ...posed, moved: 0 }] }), false);
  assert.equal(turnsCaught({ bosses: [posed] }), false);
  assert.equal(turnsCaught({ bosses: [] }), false);
});

test("a whole twin that came to its first room's print passes, one that came elsewhere fails", () => {
  assert.deepEqual(judgeWhole({ print: 7 }, { print: 7 }), []);
  assert.equal(judgeWhole({ print: 7 }, { print: 8 }).length, 1);
});
