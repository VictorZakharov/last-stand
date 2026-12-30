// A save with everything in it (src/loot/fullSavePage.ts), sent up by the game's own sync to the service as it's
// deployed: its cap has to take it (#505). Past the cap a hero's part is refused (413): his cloud copy stays as it was,
// on every device.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { runnerImport } from 'vite';
import { shortId } from '../../../src/loot/itemId.ts';
import { rewardReceipt } from '../../fight/reward.mjs';
import { authenticator } from './authenticator.mjs';
import * as saves from '../saves.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const DATA = join(ROOT, '.tmp', `full-save-test-${process.pid}`);
const ORIGIN = 'https://last-stand.cc';
/** the cap as it was (16 KB), which a full save outgrew unseen */
const OLD_CAP = 16 << 10;
/** the most a browser sends of the writes that go up as a page closes, all of them together (Fetch's `keepalive`) */
const LEAVING_MOST = 64 << 10;
/** the secret the service shares with the fight server, for Odo's books */
const FIGHT_TOKEN = 'full-save-test';
/** the most a bank keeps: a full inventory and stash */
const BANK_MOST = 80;

const realFetch = globalThis.fetch;
let server;

/** The page's globals the game's modules read, its storage and its cookies in memory. */
function browser() {
  const disk = new Map();
  const jar = new Map();
  const document = {
    get cookie() { return [...jar].map(([name, value]) => `${name}=${value}`).join('; '); },
    set cookie(text) {
      const [name, value] = text.split(';')[0].split('=');
      jar.set(name, value);
    },
    addEventListener() { /* nothing is hidden or shown here */ },
    visibilityState: 'visible',
  };
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key) => disk.get(key) ?? null,
      setItem: (key, value) => { disk.set(key, String(value)); },
      removeItem: (key) => { disk.delete(key); },
    },
    document, matchMedia: () => ({ matches: false }),
    location: new URL(`${ORIGIN}/play`), history: { replaceState() { /* no address to keep */ } },
    addEventListener() { /* no events */ }, dispatchEvent: () => true,
    StorageEvent: class { constructor(_type, told) { Object.assign(this, told); } },
    // (the page's own timeouts never fire: the sync 2 s after a boot, come in the next test, found its account gone and
    // signed that test's game out)
    window: Object.assign(Object.create(globalThis), { setTimeout: () => 0 }),
  });
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, userAgent: 'test' }, configurable: true });
}

/** The same numbers every run (mulberry32), so the size is the same too. */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The service on a port of its own, with its own settings but for `overrides`, and every call the game makes sent to
 *  it from the game's page. */
async function serve(overrides = {}) {
  server = await saves.start(0, { DATA, GITHUB_REPO: '', ...overrides });
  const base = `http://127.0.0.1:${server.address().port}`;
  mock.method(globalThis, 'fetch', (url, init = {}) => {
    const { pathname } = new URL(url, ORIGIN);
    // (the page gives a call up after 15 s: on a machine loaded past that, one of the later calls given up failed the
    // test, with nothing wrong in the save)
    const told = { ...init, signal: undefined, headers: { ...init.headers, origin: ORIGIN } };
    return realFetch(base + pathname, told);
  });
}

/** A new account's session token, by a passkey. */
async function signUp() {
  const device = authenticator();
  const ask = async (path, json) => (await fetch(`/saves/passkey/${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(json),
  })).json();
  const options = await ask('options', { purpose: 'register' });
  return ask('verify', { purpose: 'register', response: device.create(options, ORIGIN) });
}

/** Every hero's book as full as it gets (240 rewards): a bank that he kept nothing of, then what he holds, banked. */
async function fillBooks(headers) {
  const ask = async (path, init) => (await fetch(path, { headers, ...init })).json();
  let serial = 0;
  for (const hero of ['mage', 'ranger', 'warrior']) {
    const p = JSON.parse(localStorage.getItem(`last-stand.profile.${hero}.v1`));
    // (as the fight server gave them: his save has the start of each id, itemId.ts)
    const held = [...Object.values(p.equipped), ...p.inventory, ...p.stash].map((it) => ({ ...it, id: it.id.padEnd(33, '0') }));
    const sold = Array.from({ length: 2 * BANK_MOST }, (_, i) => ({ ...held[i % held.length],
      id: `o${createHash('md5').update(`sold ${serial++}`).digest('hex')}` }));
    for (const gear of [sold.slice(0, BANK_MOST), sold.slice(BANK_MOST), held.slice(0, BANK_MOST), held.slice(BANK_MOST)]) {
      const { nonce } = (await ask('/saves/save')).odo[hero];
      const receipt = rewardReceipt(FIGHT_TOKEN, nonce, hero, gear, { biome: 'crypt', start: 1, wave: 60 });
      const { book } = await ask('/saves/odo', { method: 'POST', body: JSON.stringify({ hero, action: 'bank', receipt }) });
      assert.ok(gear.every(({ id }) => book.rewards[sold.some((it) => it.id === id) ? id : shortId(id)]),
        `${hero}'s rewards are told by the ids his gear has`);
    }
  }
  return (await ask('/saves/save')).odo;
}

/** The slot, `house` or none, synced up by the game: how the sync ended, as the save slots screen says it, each part's size as the
 *  service counts it, the size of the file it keeps, and a part's content as it comes down. */
async function syncFullSave(house = true) {
  const { token, account } = await signUp();
  localStorage.setItem('last-stand.cloud.v1',
    JSON.stringify({ token, accountId: account.id, linked: true, base: {}, lastSync: 0 }));
  const { module: game } = await runnerImport('./src/loot/fullSavePage.ts', { root: ROOT, configFile: false, logLevel: 'error' });
  game.fillSlot(house);
  game.initCloud({ reloaded() {}, canApply: () => true, changed() {}, conflicted() {}, loaded: Promise.resolve() });
  await game.syncNow();
  const headers = { authorization: `Bearer ${token}` };
  const listed = await (await fetch('/saves/save', { headers })).json();
  const sizes = Object.fromEntries(Object.entries(listed.parts).map(([name, { bytes }]) => [name, bytes]));
  const down = async (name) =>
    JSON.parse(gunzipSync(Buffer.from(await (await fetch(`/saves/save/${name}`, { headers })).arrayBuffer())));
  return { ...game.cloudStatus(), game, sizes, down, books: () => fillBooks(headers), file: () => readFileSync(join(DATA, 'saves', account.id, 'last-stand.cc.json')) };
}

beforeEach(() => {
  mkdirSync(DATA, { recursive: true });
  // (the sync's own timers never fire here: each test asks for its sync)
  mock.timers.enable({ apis: ['setInterval'] });
  mock.method(Math, 'random', seeded(505));
  mock.method(console, 'log', () => { /* the service's own */ });
  browser();
});

afterEach(() => {
  server?.close();
  mock.timers.reset();
  mock.restoreAll();
  // (the folder this test made, and nothing else)
  rmSync(DATA, { recursive: true, force: true });
});

test('a completely full save goes up whole, under the cap the service is deployed with', async (t) => {
  await serve();
  const { status, message, sizes } = await syncFullSave();
  const total = Object.values(sizes).reduce((sum, bytes) => sum + bytes, 0);
  t.diagnostic(`${total} bytes gzipped of ${saves.settingsFrom({}).saveMax}: ${JSON.stringify(sizes)}`);
  assert.equal(status, 'synced', `${message} (a full save has outgrown SAVE_MAX: raise it, server/saves/AGENTS.md, Limits)`);
  assert.deepEqual(Object.keys(sizes).sort(), ['hero.mage', 'hero.ranger', 'hero.warrior', 'shared']);
  assert.ok(total < LEAVING_MOST, `${total} bytes: past what a closing page may send, its last changes would be lost`);
});

test('a full save is kept packed, smaller than it goes up, and comes down as it went', async (t) => {
  await serve();
  const { sizes, down, file } = await syncFullSave();
  const total = Object.values(sizes).reduce((sum, bytes) => sum + bytes, 0);
  const packed = Buffer.from(JSON.parse(file()).whole, 'base64').length;
  t.diagnostic(`${total} bytes gzipped, ${packed} packed, its file ${file().length}`);
  assert.ok(packed < total * 0.8, `${packed} bytes packed of ${total} gzipped`);
  // (what the game last synced, as it holds it)
  const { base } = JSON.parse(localStorage.getItem('last-stand.cloud.v1'));
  for (const name of Object.keys(sizes)) assert.deepEqual(await down(name), base[name].value, name);
});

for (const [what, house] of [['a full save', true], ['a late save with no house', false]]) {
  test(`${what}'s file holds Odo's books packed, and tells them as they were`, async (t) => {
    await serve({ FIGHT_TOKEN, WRITES_PER_MINUTE: '100' });
    const { sizes, books, file } = await syncFullSave(house);
    const without = file().length;
    const told = await books();
    const plain = JSON.stringify(told).length;
    const total = Object.values(sizes).reduce((sum, bytes) => sum + bytes, 0);
    t.diagnostic(`${total} bytes gzipped; its file ${without}, ${file().length} with ${plain} of books`);
    for (const book of Object.values(told)) assert.equal(Object.keys(book.rewards).length, 240);
    assert.ok(file().length - without < plain / 2, `the books add ${file().length - without} of their ${plain}`);
  });
}

test('a hero saved with long ids has them cut as he is loaded, and what he holds is good for credit still', async () => {
  await serve({ FIGHT_TOKEN });
  const { game, down } = await syncFullSave(false);
  const key = 'last-stand.profile.mage.v1';
  // His save as a page from before wrote it: each id whole, unsigned (what a build older still leaves).
  const long = (_whole, id) => `"${id.padEnd(33, '0')}"`;
  const before = JSON.parse(localStorage.getItem(key).replace(/"(o[0-9a-f]{10})"/g, long));
  delete before.sum;
  localStorage.setItem(key, JSON.stringify(before));
  await game.syncNow();
  assert.match((await down('hero.mage'))[key], /o[0-9a-f]{32}/);
  const found = before.inventory.slice(0, BANK_MOST);
  await game.bankReceipt('mage', rewardReceipt(FIGHT_TOKEN, game.cloudCredit('mage').nonce, 'mage', found,
    { biome: 'crypt', start: 1, wave: 60 }));

  const mage = game.loadProfile('mage');
  assert.doesNotMatch(localStorage.getItem(key), /o[0-9a-f]{32}/, 'his save has them short at once, as he does');
  assert.ok(mage.inventory.every((it) => game.eligible(mage, it)));
  const grids = ['inventory', 'stash'].map((store) => game.cellsOf(mage, store));
  const sold = mage.inventory[3];
  const price = game.quote(mage, 0, game.worth(sold), [sold.id]);
  assert.equal(await game.checkout(mage, 'deposit', undefined, [sold.id], price, () => true), true);
  // (credit is kept in whole ticks and a worth isn't: 3740 against 3740.0000000000005, by the piece rolled)
  assert.ok(Math.abs(game.creditOf(mage) - game.worth(sold)) < 1e-6, `${game.creditOf(mage)} for ${game.worth(sold)}`);
  assert.deepEqual(['inventory', 'stash'].map((store) => game.cellsOf(mage, store)),
    grids.map((grid) => grid.map((id) => (id === sold.id ? null : id))), 'the piece sold leaves its cell empty, the rest stand');
  await game.syncNow();
  assert.doesNotMatch((await down('hero.mage'))[key], /o[0-9a-f]{32}/, 'nor the cloud any long one');
});

test('the check sees a cap too small: the 16 KB it was refuses the full save', async () => {
  await serve({ SAVE_MAX: String(OLD_CAP) });
  const { status, message, sizes } = await syncFullSave();
  assert.equal(status, 'error');
  assert.match(message, /16384 bytes at most/);
  assert.ok(Object.keys(sizes).length < 4);
});
