// Two portal groups of one village on the room's two fight servers: each fights as it would alone in the room, hears
// only its own server, and is lost, refused or left by its players without the other noticing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTS } from './frames.ts';
import { fightOf, makeRoom, restart } from './rooms.mjs';

/** The village: its host, who stays home, the two groups, and a third with nowhere to fight. */
const VILLAGE = ['host', 'ann', 'bo', 'cy', 'di', 'eve'];

/** A group on fight server `fs`, playing by the script below. */
class Group {
  constructor(fs, biome, seed, heroes, mobs = []) {
    Object.assign(this, { fs, biome, seed, heroes, mobs, all: [...heroes, ...mobs] });
  }

  start(game, by = 'host') {
    const versus = this.mobs.length ? { key: this.fs, mobs: this.mobs.map(id => [id, id]) } : undefined;
    const party = this.heroes.map((id, slot) => [id, slot, slot % 2 ? 'ranger' : 'mage']);
    this.say(game, by, { t: 'fight', biome: this.biome, seed: this.seed, wave: 1, party, versus });
    for (const id of this.all) this.say(game, id, { t: 'inrun' });
  }

  say(game, id, data, ch) {
    const i = game.room.players.findIndex(p => p.id === id);
    if (i >= 0) game.say(i, data, ch, this.fs);
  }

  /** What its server said, to whom. */
  told(game) { return game.sent.filter(m => (m.by ?? 0) === FIGHTS.indexOf(this.fs)); }

  /** Its players' part of the tick to come: a walk, and a blow at the nearest thing to hit now and then. */
  play(game) {
    const save = fightOf(game.room, this.fs);
    if (!save?.loaded) return;
    const { ticks } = save;
    if (ticks % 2) for (const [n, id] of this.heroes.entries()) {
      this.say(game, id, { x: Math.sin(ticks / 40 + n) * 5, z: Math.cos(ticks / 40 + n) * 5, run: 1 }, 'pl');
    }
    if (ticks % 12 || !ticks) return;
    const foe = this.told(game).findLast(m => m.data.s)?.data.s.e[0];
    if (foe) this.say(game, this.heroes[0], [[ticks, foe[0], 25, 0, 0]], 'dmg');
  }
}

const crypt = () => new Group(FIGHTS[0], 'crypt', 12, ['ann', 'bo']);
const forest = () => new Group(FIGHTS[1], 'forest', 23, ['cy']);

/** `game` played by its `groups` until each has fought `ticks` steps. */
async function fight(game, groups, ticks) {
  for (let i = 0; i < 1500 && groups.some(g => !(fightOf(game.room, g.fs)?.ticks >= ticks)); i++) {
    for (const g of groups) g.play(game);
    await game.step(1);
  }
  assert.ok(groups.every(g => fightOf(game.room, g.fs)?.ticks >= ticks), 'each group fought its ' + ticks + ' ticks');
}

/** What `group` is told in its first `ticks` steps with the room to itself. */
async function alone(group, ticks) {
  const game = makeRoom('alone-' + group.fs, VILLAGE);
  group.start(game);
  await fight(game, [group], ticks);
  game.close();
  return group.told(game);
}

const still = t => t.mock.method(Date, 'now', () => 1_700_000_000_000);

test('two groups leave in either order and each fights as it would alone', { timeout: 60_000 }, async t => {
  still(t);
  const expected = [await alone(crypt(), 270), await alone(forest(), 270)];
  assert.ok(expected.every(told => told.some(m => m.data.s?.e.length)), 'both met foes');
  // (the second asked for while the first still builds its arena, then while it fights)
  for (const [first, second, wait] of [[crypt(), forest(), 20], [forest(), crypt(), 190]]) {
    const game = makeRoom('order-' + first.fs, VILLAGE);
    first.start(game);
    for (let i = 0; i < wait; i++) { first.play(game); await game.step(1); }
    second.start(game);
    await fight(game, [first, second], 270);
    for (const group of [first, second]) {
      const told = group.told(game), like = expected[FIGHTS.indexOf(group.fs)];
      assert.deepEqual(told.slice(0, like.length), like, group.biome + ' as it is alone');
      assert.ok(told.every(m => group.all.includes(m.to)), 'only its own players hear it');
    }
    game.close();
  }
  // Canary: one blow more in the same fight must show.
  const other = makeRoom('canary', VILLAGE), group = crypt();
  group.start(other);
  await fight(other, [group], 180);
  group.say(other, 'bo', [[1, group.told(other).findLast(m => m.data.s).data.s.e[0][0], 5, 0, 0]], 'dmg');
  await fight(other, [group], 270);
  assert.notDeepEqual(group.told(other).slice(0, expected[0].length), expected[0]);
  other.close();
});

test('a server lost with one group fighting and the other setting out brings both back as they were', { timeout: 60_000 }, async t => {
  still(t);
  const game = makeRoom('both', VILLAGE), groups = [crypt(), forest()];
  groups[0].start(game);
  await fight(game, [groups[0]], 200);
  groups[1].start(game);
  await game.step(9);
  const memory = structuredClone(game.room.memory), { ticks } = fightOf(game.room);
  assert.equal(fightOf({ memory }, FIGHTS[1]).loaded, false);
  const fresh = await restart(game, memory);
  for (const room of [game, fresh]) {
    room.sent.length = 0;
    await fight(room, groups, 150);
    await fight(room, groups, ticks + 200);
  }
  const news = fresh.sent.filter(m => m.ch === 'ctl').map(m => [m.by ?? 0, m.data.t, m.to]);
  assert.deepEqual(news, [
    [0, 'fight-recovering', 'ann'], [0, 'fight-recovering', 'bo'], [1, 'fight-recovering', 'cy'],
    [0, 'fight-resumed', 'ann'], [0, 'fight-resumed', 'bo'], [1, 'fight-ready', 'cy'],
  ]);
  for (const group of groups) {
    const [a, b] = [fresh, game].map(room => group.told(room).filter(m => m.ch === 'w'));
    const both = Math.min(a.length, b.length);
    assert.ok(both > 90, group.biome + ' was told of ' + both + ' steps');
    assert.deepEqual(a.slice(0, both), b.slice(0, both), group.biome + ' as the uninterrupted room');
  }
  for (const room of [game, fresh]) room.close();
});

test('a third group is turned away and a group back in the village goes out again', async () => {
  const game = makeRoom('third', VILLAGE), groups = [crypt(), forest()];
  for (const group of groups) group.start(game);
  await fight(game, groups, 30);
  game.sent.length = 0;
  const third = new Group(FIGHTS[1], 'crypt', 5, ['di', 'eve']);
  third.start(game);
  assert.deepEqual(game.sent, ['di', 'eve'].map(to => ({ ch: 'ctl', data: { t: 'restart-required', busy: 1 }, by: 1, to })));
  third.start(game, 'di');
  assert.equal(game.sent.length, 2, 'only the host sends a group out');
  assert.equal(fightOf(game.room, FIGHTS[1]).start.seed, 23);
  // Cy is home again by the host's word: his old fight is nobody's, and his server takes the next group.
  const next = new Group(FIGHTS[1], 'crypt', 5, ['cy', 'di']);
  next.start(game);
  assert.equal(fightOf(game.room, FIGHTS[1]).start.seed, 5);
  await fight(game, [groups[0], next], 60);
  game.close();
});

test('the host, a leader and a mob player leave while two groups fight', async () => {
  const game = makeRoom('leaving', VILLAGE);
  const groups = [new Group(FIGHTS[0], 'crypt', 12, ['ann', 'bo'], ['di']), forest()];
  for (const group of groups) group.start(game);
  await fight(game, groups, 40);
  const gone = id => {
    const i = game.room.players.findIndex(p => p.id === id), [player] = game.room.players.splice(i, 1);
    game.room.host = game.room.players[0].id;
    game.handlers.leave(game.room, player);
  };
  gone('host');
  gone('ann');
  // (told to the whole village, his fight's server among them, as a page tells it)
  const di = game.room.players.findIndex(p => p.id === 'di');
  game.handlers.message(game.room, game.room.players[di], [{ ch: 'ctl', data: { t: 'returned', key: FIGHTS[0] } }]);
  game.sent.length = 0;
  await fight(game, groups, 100);
  const heard = [...new Set(groups[0].told(game).map(m => m.to))];
  assert.deepEqual(heard, ['bo'], 'the leader and the mob player are out of it');
  assert.deepEqual(groups[0].told(game).findLast(m => m.data.s).data.s.p.map(row => row[0]), [1]);
  assert.deepEqual([...new Set(groups[1].told(game).map(m => m.to))], ['cy']);
  // The leader back in the village, and a newcomer, are greeted by both servers and hear neither fight.
  const late = ['ann', 'newcomer'];
  for (const id of late) {
    const player = { id };
    game.room.players.push(player);
    game.handlers.join(game.room, player);
  }
  await fight(game, groups, 130);
  assert.deepEqual(late.map(id => game.sent.filter(m => m.to === id).map(m => [m.ch, m.by ?? 0])),
    late.map(() => FIGHTS.map((_, by) => ['hello', by])));
  gone('bo');
  await game.step(3);
  assert.equal(fightOf(game.room), undefined, 'over with its last hero');
  assert.ok(fightOf(game.room, FIGHTS[1]));
  game.close();
});

test('one group\'s ruined save ends its own fight alone', async () => {
  const game = makeRoom('ruined', VILLAGE), groups = [crypt(), forest()];
  for (const group of groups) group.start(game);
  await fight(game, groups, 70);
  const memory = structuredClone(game.room.memory);
  memory.fights[FIGHTS[0]].point.fight = memory.fights[FIGHTS[0]].point.fight.slice(0, -40);
  const warned = console.warn;
  console.warn = () => {};
  const fresh = await restart(game, memory);
  for (let i = 0; i < 700 && !fresh.sent.some(m => m.data.t === 'fight-resumed'); i++) await fresh.step(1);
  console.warn = warned;
  const news = fresh.sent.filter(m => m.ch === 'ctl' && m.data.t !== 'fight-recovering').map(m => [m.by ?? 0, m.data.t, m.to]);
  assert.deepEqual(news, [[0, 'restart-required', 'ann'], [0, 'restart-required', 'bo'], [1, 'fight-resumed', 'cy']]);
  await fight(fresh, [groups[1]], fightOf(fresh.room, FIGHTS[1]).ticks + 60);
  for (const g of [game, fresh]) g.close();
});

test('a restart on either side of checkpoint publication keeps intervening input exactly once', async () => {
  const live = makeRoom('handoff');
  live.start(42);
  await live.ready();
  await live.step(56);
  live.sent.length = 0;
  await live.step(1);
  assert.ok(!live.sent.some(m => m.ch === 'w' && m.data.s), 'capture leaves the world send its own step');
  const old = fightOf(live.room);
  assert.equal(old.point.tick, 27, 'the second capture is still private');
  live.say(0, { x: 2, z: 1, run: 1 }, 'pl');
  const between = await restart(live);
  await between.resume();
  for (const game of [live, between]) {
    game.sent.length = 0;
    game.say(1, { x: 0, z: -3, run: 1 }, 'pl');
    await game.step(1);
    const save = fightOf(game.room);
    assert.equal(save.point.tick, 57);
    assert.equal(save.ticks, 58);
    assert.deepEqual(save.inputs.map(([tick, seat]) => [tick, seat]), [[57, 0], [57, 1]]);
  }
  assert.deepEqual(between.sent, live.sent);
  assert.deepEqual(between.room.memory, live.room.memory);
  const after = await restart(live);
  await after.resume();
  for (const game of [live, after]) {
    game.sent.length = 0;
    await game.step(30);
  }
  assert.deepEqual(after.sent, live.sent);
  assert.deepEqual(after.room.memory, live.room.memory);
  for (const game of [live, between, after]) game.close();
});
