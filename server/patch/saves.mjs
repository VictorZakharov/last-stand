// What a save must bear, in one arena: fights of every kind played whole, then made again from their saves by a build
// that never played them and played on beside them. Everything said, and the whole state a second later, is the same.
// A test file an arena and a half of these, as they run side by side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bossOfWave, bossesOf } from '../../src/data/biomes.ts';
import { WAVES } from '../../src/data/waves.ts';
import { createFight } from './dist/server/fight.js';
import { command, Fight, play, playOn, PLAYERS, Script } from './played.mjs';
import { fightOf, makeRoom, restart } from './rooms.mjs';

/** the most a crowded fight's save may take of the 512 KB a room keeps, two groups' to fit with what goes with them */
const MOST = 200_000;
const heard = (played) => played.said.flat().map((text) => JSON.parse(text));

/** Every fight here says as much, or the check would pass on an empty arena. */
function busy(played, { boss, left }) {
  const said = heard(played), events = said.flatMap(([, data]) => data.x ?? []);
  const any = (test, what) => assert.ok(said.some(test) || events.some(test), 'the fight had no ' + what);
  any((m) => m[1]?.t === 'vsy', 'foe taken over');
  any((e) => e.k === 'die', 'foe killed');
  if (left) assert.equal(played.saves.at(-1).heroes.length, 3, 'a hero left');
  if (boss) any((e) => e.k === 'spawn' && e.ty === boss, boss);
}

/** Two of a fight's saves made again: the one with the most foes, and the last. */
async function madeAgain(t, options, on = 60) {
  const played = await play(createFight, options);
  busy(played, options);
  assert.deepEqual(played.saves.flatMap((save) => save.problems), []);
  const late = played.saves.filter((save) => save.tick + on <= options.ticks);
  const fullest = late.reduce((a, b) => (b.foes > a.foes ? b : a));
  for (const save of new Set([fullest, late.at(-1)])) await playOn(createFight, played, save, on);
  const most = Math.max(...played.saves.map((save) => save.text.length));
  t.diagnostic(`up to ${fullest.foes} foes, ${most} bytes at most, ${Math.max(...played.saves.map((s) => s.ms)).toFixed(0)} ms to write`);
  assert.ok(most <= MOST, most + ' bytes');
  return { played, fullest };
}

/** One tick's messages heard by a room, and the tick. */
async function playTick(game, said) {
  for (const [ch, data, from] of said) game.say(PLAYERS.indexOf(from), structuredClone(data), ch);
  await game.step(1);
}

/** A room's run of 90 s from the wave before its first boss, everyone at it: what it said, what it was sent, and what
 *  the platform might still have of it a second later. */
export async function longRun(biome) {
  const game = makeRoom('long-' + biome, PLAYERS), players = new Script(5, { sweeps: 270 });
  game.say(0, command({ biome, wave: WAVES.bossEvery - 1 }));
  await game.ready();
  game.sent.length = 0;
  const inputs = [], ticks = 2700, waves = new Set();
  let stale;
  while (inputs.length < ticks) {
    const snapshot = game.sent.findLast((m) => m.data.s)?.data.s;
    if (snapshot) waves.add(snapshot.r[0]);
    inputs.push(players.at(inputs.length, snapshot));
    await playTick(game, inputs.at(-1));
    assert.ok(!fightOf(game.room).lost, 'kept at tick ' + inputs.length);
    if (inputs.length !== ticks - 29) continue;
    const text = JSON.stringify(game.room.memory);
    stale = { memory: JSON.parse(text), bytes: text.length, tick: inputs.length, sent: game.sent.length };
  }
  assert.ok(waves.size > 2, 'waves ' + [...waves]);
  assert.ok(inputs.flat().length > 12000, inputs.flat().length + ' inputs');
  return { game, sent: game.sent, stale, inputs };
}

/** The waves of `biome` that bring its bosses, each with who comes, till every one has come. */
export function bossWaves(biome) {
  const left = new Set(bossesOf(biome)), waves = [];
  for (let wave = WAVES.bossEvery; left.size && wave < 100; wave += WAVES.bossEvery) {
    const { id, twin, guards } = bossOfWave(biome, wave);
    if (left.has(id)) waves.push([wave, id]);
    for (const come of [id, twin, guards?.id]) left.delete(come);
  }
  assert.equal(left.size, 0, 'no wave brings ' + [...left]);
  return waves;
}

/** The boss each wave brings, and a run going on into a boss wave. */
export function checkBosses(biome) {
  const bosses = bossWaves(biome);
  for (const [wave, boss] of bosses) test(`${biome}: ${boss}`, { timeout: 40000 }, async (t) => {
    await madeAgain(t, { biome, every: 60, wave, boss, ticks: 900 });
  });

  test(biome + ': a boss still loading is no save', async () => {
    // (loaded as its wave starts: the wave before it, cleared and voted on)
    const fight = await Fight.open(createFight, { biome, wave: bosses[0][0] - 1 });
    const all = ['a', 'b', 'c', 'd', 'm', 'n'], say = (t) => all.map((id) => ['ctl', { t }, id]);
    await fight.step(say('inrun'));
    fight.peer.clearWave();
    let refused = 0;
    for (let tick = 0; tick < 300 && !refused; tick++) {
      for (const [ch, data, from] of say('vote')) fight.peer.hear(ch, data, from);
      fight.peer.step(1 / 30);
      if (fight.peer.bossesLoading()) refused = fight.peer.save().problems.length;
      await fight.peer.waitForBosses();
    }
    assert.ok(refused, 'the promise of its code was written down');
    assert.deepEqual(fight.peer.save().problems, []);
  });
}

/** The required PR check covers both crowded arenas and their busiest checkpoints. */
export function checkCrowd(biome) {
  test(biome + ': a crowd', { timeout: 40000 }, async (t) => {
    const { fullest } = await madeAgain(t, { biome, every: 60, wave: 39, ticks: 660 });
    assert.ok(fullest.foes >= 45, fullest.foes + ' foes');
  });
}

/** Its waves, and a run past any bound a replay had. */
export function checkWaves(biome) {
  const base = { biome, every: 60 };

  test(biome + ': a wave with foes taken over and a hero who leaves', { timeout: 40000 }, async (t) => {
    const { played, fullest } = await madeAgain(t, { ...base, wave: 4, ticks: 900, leaves: 500, left: true });
    // (the canary: the same save sent one thing else)
    const sent = structuredClone(played.inputs[fullest.tick + 5]);
    sent.find(([ch, , from]) => ch === 'pl' && from === 'a')[1].x += 0.5;
    const other = { ...played, inputs: played.inputs.with(fullest.tick + 5, sent) };
    await assert.rejects(playOn(createFight, other, fullest, 60), /differs at tick/);
  });

  test(biome + ': past a minute and 12,000 inputs, from a save a second old', { timeout: 60000 }, async (t) => {
    const { game, sent, stale, inputs } = await longRun(biome);
    const fresh = await restart(game, stale.memory);
    let ticks = 0;
    while (fightOf(fresh.room) && !fresh.sent.some((m) => m.data.t === 'fight-resumed')) {
      await fresh.step(1);
      ticks++;
    }
    await fresh.resume();
    for (const said of inputs.slice(stale.tick)) await playTick(fresh, said);
    assert.deepEqual(fresh.sent, sent.slice(stale.sent));
    assert.deepEqual(fresh.room.memory, game.room.memory);
    t.diagnostic(`${inputs.length} ticks, ${inputs.flat().length} inputs, back in ${ticks} ticks from ${stale.bytes} bytes`);
    for (const run of [game, fresh]) run.close();
  });
}
