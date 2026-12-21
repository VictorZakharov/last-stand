// A run's bank given to its hero once, whatever is lost on the way: the browser refusing the write, the page opened
// again before or after it, Patch refusing its own. The page's modules are the game's, the browser's storage and the
// Patch account are in memory.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runnerImport } from 'vite';
import { CLASSES } from '../../src/data/classes/index.ts';
import { RUN } from '../../src/data/balance.ts';

const { inventory, stash } = RUN.stores;
globalThis.document = { cookie: '' };
const turn = () => new Promise(done => setImmediate(done));

/** A player's browser and Patch account, and pages opened on them one after another. */
function player(t, { guest = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const disk = new Map();
  const state = { full: false, refuse: null, account: null, calls: 0, player: guest ? null : { id: 'p' } };
  globalThis.localStorage = {
    getItem: key => disk.get(key) ?? null,
    removeItem: key => disk.delete(key),
    setItem(key, value) {
      if (state.full) throw Object.assign(Error('full'), { name: 'QuotaExceededError' });
      disk.set(key, String(value));
    },
  };
  const answer = async (call) => {
    state.calls++;
    await turn();
    if (state.refuse) throw state.refuse;
    return call();
  };
  const sdk = {
    get player() { return state.player; },
    saves: {
      get: () => answer(() => structuredClone(state.account)),
      update: (_key, change) => answer(() => {
        const next = change(structuredClone(state.account));
        if (next !== undefined) state.account = structuredClone(next);
        return state.account;
      }),
    },
  };
  return {
    state, disk,
    /** The page opened, or opened again: its modules anew, its hero read, what the account keeps asked for. */
    async open(hero = 'mage') {
      const { module: page } = await runnerImport('./server/patch/bankPage.ts', { configFile: false, logLevel: 'error' });
      const profile = page.loadProfile(hero);
      const given = [];
      void page.openKeptBanks(page.accountBanks(() => sdk), () => page.saveProfile(profile), () => given.push(page.creditOwed(profile)));
      await this.settle();
      return { page, profile, given };
    },
    /** Every answer under way in, and `seconds` on. */
    async settle(seconds = 0) {
      for (let i = 0; i < 8; i++) await turn();
      for (let s = 0; s < seconds; s++) {
        t.mock.timers.tick(1000);
        for (let i = 0; i < 8; i++) await turn();
      }
    },
  };
}

const spoils = (page, n, rarity = 'legendary', wave = 30) =>
  Array.from({ length: n }, () => page.makeItem({ slot: 'ring', rarity, ilvl: wave, cls: CLASSES.mage }));

/** As `finishLocal` in game/run.ts banks a run. */
function bank({ page, profile }, id, items, wave = 30) {
  const placed = page.bankItems(profile, items, id);
  const stored = page.saveProfile(profile);
  if (id && !stored) page.keepUnstored(profile, { id, biome: 'crypt', wave, items });
  return placed;
}
const names = items => items.map(item => item.name + JSON.stringify(item.stats)).sort();
const held = (profile, items) => {
  const want = new Set(items.map(item => item.id));
  return [...profile.inventory, ...profile.stash].filter(item => want.has(item.id)).length;
};

test('a stored bank is given once, however often it comes again, and stays through a reload', async t => {
  const me = player(t);
  const first = await me.open();
  const items = spoils(first.page, 5);
  assert.deepEqual(bank(first, 'run-0', items), { inventory: 5, stash: 0, discarded: 0 });
  assert.deepEqual(bank(first, 'run-0', items), { inventory: 0, stash: 0, discarded: 0 });
  assert.equal(held(first.profile, items), 5);
  assert.equal(first.profile.records.banked, 5);
  assert.equal(me.state.account, null, 'nothing leaves the browser while it stores');
  const again = await me.open();
  assert.equal(held(again.profile, items), 5);
  assert.deepEqual(again.given, [0]);
  bank(again, 'run-0', items);
  assert.equal(held(again.profile, items), 5);
  // The canary: with no name, the same bank is given again.
  bank(again, undefined, items);
  assert.equal(held(again.profile, items), 10);
});

test('a bank the browser refuses is given after a reload, and only once', async t => {
  const me = player(t);
  const first = await me.open();
  first.page.saveProfile(first.profile);
  const items = spoils(first.page, 6);
  me.state.full = true;
  bank(first, 'run-1', items);
  await me.settle();
  assert.equal(held(first.profile, items), 6, 'his in this page at once');
  assert.deepEqual(me.state.account.map(({ id, hero, slot }) => [id, hero, slot]), [['run-1', 'mage', 1]]);
  me.state.full = false;
  // The page is closed before the browser is tried again.
  const second = await me.open();
  assert.deepEqual(second.given, [6]);
  assert.deepEqual(names(second.profile.inventory).filter(name => names(items).includes(name)), names(items));
  assert.equal(second.profile.records.bestBanked.crypt, 30);
  await me.settle();
  assert.equal(me.state.account, null, 'the account keeps it no longer');
  const third = await me.open();
  assert.deepEqual(third.given, [0]);
  assert.equal(held(third.profile, items), 6);
});

test('stored, but the account never told: the kept copy is let go by its name', async t => {
  const me = player(t);
  const first = await me.open();
  const items = spoils(first.page, 4);
  me.state.full = true;
  bank(first, 'run-2', items);
  await me.settle();
  assert.equal(me.state.account.length, 1);
  me.state.full = false;
  me.state.refuse = Object.assign(Error('offline'), { code: 'unavailable' });
  first.page.saveProfile(first.profile);
  await me.settle();
  assert.equal(me.state.account.length, 1, 'the account still says it is owed');
  me.state.refuse = null;
  const second = await me.open();
  assert.deepEqual(second.given, [0]);
  assert.equal(held(second.profile, items), 4);
  await me.settle(3);
  assert.equal(me.state.account, null);
});

test('a full or hurried account is tried again as it asks, the bank never let go', async t => {
  const me = player(t);
  const first = await me.open();
  const items = spoils(first.page, 3);
  me.state.full = true;
  me.state.refuse = Object.assign(Error('quota'), { code: 'quota_exceeded' });
  bank(first, 'run-3', items);
  await me.settle();
  assert.equal(me.state.account, null);
  me.state.refuse = Object.assign(Error('slow down'), { code: 'rate_limited', details: { retry_after_s: 20 } });
  await me.settle(3);
  const { calls } = me.state;
  await me.settle(18);
  assert.equal(me.state.calls, calls, 'not asked again before it said');
  me.state.refuse = null;
  await me.settle(4);
  assert.deepEqual(me.state.account.map(({ id }) => id), ['run-3']);
  // The browser takes it at last, with nothing pressed.
  me.state.full = false;
  await me.settle(130);
  assert.equal(me.state.account, null);
  assert.equal(held((await me.open()).profile, items), 3);
});

test('a guest\'s bank waits in the page, and goes to his account once he signs in', async t => {
  const me = player(t, { guest: true });
  const first = await me.open();
  const items = spoils(first.page, 2);
  me.state.full = true;
  bank(first, 'run-4', items);
  await me.settle(10);
  assert.equal(me.state.calls, 0, 'a guest has no saves to ask');
  assert.equal(held(first.profile, items), 2);
  // Another hero and back: the browser still has the old save, the page still owes him the bank.
  first.page.loadProfile('ranger');
  assert.equal(held(first.page.loadProfile('mage'), first.page.owedTo('mage', 1)[0].items), 2);
  me.state.player = { id: 'p' };
  await me.settle(125);
  assert.deepEqual(me.state.account.map(({ id }) => id), ['run-4']);
});

test('a full inventory and stash keep the best of all, through a reload too', async t => {
  const me = player(t);
  const first = await me.open();
  const { page, profile } = first;
  profile.inventory = spoils(page, inventory, 'rare', 10);
  profile.stash = spoils(page, stash, 'rare', 10);
  const best = spoils(page, 7, 'legendary', 30), poor = spoils(page, 9, 'common', 1);
  const all = [...profile.inventory, ...profile.stash, ...best, ...poor].sort(page.byValue);
  me.state.full = true;
  const placed = bank(first, 'run-5', [...poor, ...best]);
  assert.equal(placed.inventory + placed.stash, 7);
  assert.equal(placed.discarded, 16);
  const kept = p => names([...p.inventory, ...p.stash]);
  assert.deepEqual(kept(profile), names(all.slice(0, inventory + stash)));
  await me.settle();
  assert.equal(me.state.account[0].items.length, 16);
  me.state.full = false;
  me.disk.clear();
  const second = await me.open();
  assert.equal(held(second.profile, best), 7);
});

test('the account keeps the newest banks it has room for, each a clean one', async t => {
  const me = player(t);
  const first = await me.open();
  me.state.full = true;
  for (let i = 0; i < 12; i++) bank(first, 'many-' + i, spoils(first.page, 100, 'legendary', 40), 40);
  await me.settle(5);
  assert.ok(me.state.account.length >= 5 && me.state.account.length <= 8);
  assert.equal(me.state.account.at(-1).id, 'many-11');
  assert.ok(me.state.account.every(({ items }) => items.length === inventory + stash));
  assert.ok(Buffer.byteLength(JSON.stringify(me.state.account)) < 256_000);
  me.state.full = false;
  const ring = spoils(first.page, 1)[0], [stat] = Object.keys(ring.stats);
  me.state.account = [
    null, { id: 7 }, { id: 'x', hero: 'nobody', slot: 1, biome: 'crypt', wave: 3, items: [] },
    { id: 'big', hero: 'mage', slot: 1, biome: 'crypt', wave: 3, items: [
      { ...ring, ilvl: 900, stats: { [stat]: 1e9 } }, { id: 'half' }, 5,
    ] },
  ];
  me.disk.clear();
  const second = await me.open();
  assert.deepEqual(second.given, [1]);
  const [item] = second.profile.inventory.filter(({ slot }) => slot === 'ring');
  assert.ok(item.ilvl < 20 && item.stats[stat] < 1000, 'cut down to what wave 3 gives');
});
