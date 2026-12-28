// AI heroes in a Patch room, played through its own handlers: whom each player's word reaches, who may be raised and
// rewarded, what a departure leaves standing, and a server lost with the fight under way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiSpecs } from './aiSpecs.ts';
import { FIGHTS } from './frames.ts';
import { fightOf, makeRoom, restart } from './rooms.mjs';

const VILLAGE = ['ann', 'bo', 'cy', 'di'];
const KEY = 'key';

/** Ann's start of a run for `heroes` of the village and AI heroes in what's left of a party of four, the others mobs. */
const command = ({ heroes = [], ai = 4 - heroes.length, wave = 6, seed = 5, level = 'expert', ...rest } = {}) => ({
  t: 'fight', biome: 'crypt', seed, wave, party: heroes.map((id, slot) => [id, slot, 'mage']),
  versus: { key: KEY, mobs: VILLAGE.filter((id) => !heroes.includes(id)).map((id) => [id, id]) },
  ai: aiSpecs(ai, wave, level, seed), aiLevel: level, ...rest,
});

/** One room with Ann's run begun. */
async function begin(code, options, ids = VILLAGE) {
  const game = makeRoom(code, ids);
  const say = (id, data, ch) => game.say(game.room.players.findIndex((player) => player.id === id), data, ch, FIGHTS[0]);
  say('ann', command(options));
  await game.ready();
  game.sent.length = 0;
  for (const id of ids) say(id, { t: 'inrun' });
  return { ...game, say };
}

/** Bo takes over the first foe there is and steers it, for `ticks`; `also` says what else is sent each tick. */
async function play(game, ticks, also = () => {}) {
  for (let i = 0; i < ticks; i++) {
    const { ticks: at } = fightOf(game.room);
    const foe = snapshot(game)?.e[0];
    if (foe && at % 90 === 0) game.say('bo', { t: 'vs?', k: KEY, id: foe[0] });
    const mine = heard(game, 'vsy').at(-1);
    if (mine && at % 3 === 0) {
      game.say('bo', { t: 'vsc', k: KEY, id: mine.id, mx: Math.sin(at / 20), mz: Math.cos(at / 20), ax: 0, az: 0, m: -1 });
    }
    also(at);
    await game.step(1);
  }
}

const heard = (game, t) => game.sent.filter(({ data }) => data.t === t).map(({ data }) => data);
const events = (game, k) => game.sent.flatMap(({ data }) => data.x ?? []).filter((event) => event.k === k);
const snapshot = (game) => game.sent.findLast(({ data }) => data.s)?.data.s;
const still = (t) => t.mock.method(Date, 'now', () => 1_700_000_000_000);

test('mob players hold no hero: what only a hero may say changes nothing', { timeout: 60_000 }, async (t) => {
  still(t);
  const plain = await begin('plain', {}), forged = await begin('forged', {});
  await play(plain, 900);
  await play(forged, 900, (at) => {
    const foe = snapshot(forged)?.e[0];
    if (foe) forged.say('cy', [[at + 1, foe[0], 50_000, 0, 0]], 'dmg');
    forged.say('cy', { x: 1, z: 1, run: 1, rs: 0 }, 'pl');
    forged.say('cy', { a: [{ t: 'died' }] }, 'ev');
    forged.say('cy', { t: 'aie', k: KEY, i: 0, at: 0, a: [{ t: 'died' }] });
    for (const word of ['vote', 'bank', 'abandon']) forged.say('cy', { t: word });
  });
  assert.deepEqual(forged.sent, plain.sent);
  // (and all of it was a fight: heroes who strike and are struck, a foe a player drives, drops for none of them)
  const acts = heard(plain, 'aie');
  assert.deepEqual([...new Set(acts.map(({ i }) => i))].sort(), [0, 1, 2, 3]);
  assert.ok(acts.some(({ a }) => a.some((act) => act.t === 'hurt')));
  assert.ok(heard(plain, 'vsy').every(({ by }) => by === 'bo') && heard(plain, 'vsy').length);
  assert.deepEqual(snapshot(plain).p.map(([slot]) => slot), [0, 1, 2, 3]);
  assert.ok(plain.sent.every(({ to }) => !to || to.every((id) => VILLAGE.includes(id))));
  // (the canary: a word a mob player may say does change it)
  const other = await begin('other', {});
  await play(other, 900, (at) => at % 90 === 45 && other.say('bo', { t: 'vsx', k: KEY, id: heard(other, 'vsy').at(-1)?.id }));
  assert.notDeepEqual(other.sent, plain.sent);
  for (const game of [plain, forged, other]) game.close();
});

test('an AI hero raises a fallen player, and drops go to the slot they fell to', { timeout: 60_000 }, async (t) => {
  still(t);
  const game = await begin('mixed', { heroes: ['ann'], wave: 4 });
  // (Ann stands among them, and falls once the fight is on)
  await play(game, 1200, (at) => {
    const near = heard(game, 'aip').at(-1)?.s ?? { x: 0, z: 0 };
    if (at < 300) game.say('ann', { x: near.x, z: near.z, run: 1 }, 'pl');
    if (at === 300) game.say('ann', { a: [{ t: 'died' }] }, 'ev');
  });
  assert.deepEqual(events(game, 'down').map(({ s }) => s)[0], 0);
  assert.ok(events(game, 'raise').some(({ s, end }) => s === 0 && !end), 'nobody raised her');
  assert.deepEqual([...new Set(heard(game, 'aip').map(({ i }) => i))].sort(), [0, 1, 2]);
  const loot = events(game, 'loot');
  assert.ok(loot.length && loot.every(({ s }) => s >= 0 && s < 4));
  // (each hero's drops are numbered by his own slot, so an AI hero's never count as hers)
  for (const { s, w, receipt } of loot) assert.equal(receipt[0], (w ? 'reward' : 'drop') + s);
  game.close();
});

test('the host and every player hero gone, the AI heroes fight on for the mobs that stay', { timeout: 60_000 }, async (t) => {
  still(t);
  const game = await begin('left', { heroes: ['ann'], wave: 4 });
  await play(game, 300);
  game.handlers.leave(game.room, game.room.players.shift());
  game.room.host = 'bo';
  game.sent.length = 0;
  await play(game, 300);
  assert.deepEqual(snapshot(game).p.map(([slot]) => slot), [1, 2, 3]);
  assert.ok(heard(game, 'aie').length && heard(game, 'vsy').length);
  // (Bo's foe is let go as he leaves, and the last one out ends it: one of his that still stands, as the heroes may
  // have felled his last just before)
  const his = () => {
    const { id } = heard(game, 'vsy').at(-1);
    return heard(game, 'vsx').some((gone) => gone.id === id) ? undefined : id;
  };
  for (let i = 0; i < 600 && his() === undefined; i++) await play(game, 1);
  const mine = his();
  assert.ok(mine !== undefined, 'he drives a foe');
  game.sent.length = 0;
  game.handlers.leave(game.room, game.room.players.shift());
  await game.step(2);
  assert.ok(heard(game, 'vsx').some(({ id }) => id === mine), 'his foe is its own again');
  assert.ok(fightOf(game.room));
  while (game.room.players.length) game.handlers.leave(game.room, game.room.players.pop());
  await game.step(3);
  assert.equal(fightOf(game.room), undefined);
});

test('a lost server takes an all-AI fight up where it stood', { timeout: 60_000 }, async (t) => {
  still(t);
  const game = await begin('lost', { wave: 9 });
  await play(game, 700);
  const memory = structuredClone(game.room.memory);
  const fresh = await restart(game, memory);
  const { down } = await fresh.resume();
  assert.ok(Array.isArray(down));
  game.sent.length = 0;
  const say = (id, data, ch) => fresh.say(VILLAGE.indexOf(id), data, ch, FIGHTS[0]);
  for (const room of [game, { ...fresh, say }]) await play(room, 300, () => {});
  assert.deepEqual(fresh.sent, game.sent);
  assert.deepEqual(fresh.room.memory, game.room.memory);
  t.diagnostic(`${JSON.stringify(memory).length} bytes kept, ${JSON.stringify(memory.fights[FIGHTS[0]].start).length} of them its start`);
  for (const room of [game, fresh]) room.close();
});

test('a start with heroes the server has no way to play is refused', async () => {
  const [spec, ...others] = aiSpecs(4, 6, 'medium', 5);
  const refused = {
    'more than a party': { heroes: ['ann'], ai: 4 },
    'no foes to play': { versus: undefined },
    'a class unknown': { ai: [{ ...spec, cls: 'constructor' }, ...others] },
    'no gear': { ai: [{ ...spec, eq: null }] },
    'none of them': { ai: [] },
  };
  for (const [why, options] of Object.entries(refused)) {
    const game = makeRoom('refused', VILLAGE);
    const start = command(options.ai?.length !== undefined ? {} : options);
    game.say(0, { ...start, ...(options.ai?.length !== undefined && { ai: options.ai }), ...('versus' in options && { versus: undefined }) }, 'ctl', FIGHTS[0]);
    await game.step(1);
    assert.equal(fightOf(game.room), undefined, why);
    game.close();
  }
});
