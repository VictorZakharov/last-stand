// A save with everything in it (src/loot/fullSavePage.ts), sent up by the game's own sync to the service as it's
// deployed: its cap has to take it (#505). Past the cap a hero's part is refused (413), and the parts after it never
// go up either: the player's cloud save stays as it was, on every device.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runnerImport } from 'vite';
import { authenticator } from './authenticator.mjs';
import * as saves from '../saves.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const DATA = join(ROOT, '.tmp', `full-save-test-${process.pid}`);
const ORIGIN = 'https://last-stand.cc';
/** the cap as it was (16 KB), which a full save outgrew unseen */
const OLD_CAP = 16 << 10;
/** the most a browser sends of the writes that go up as a page closes, all of them together (Fetch's `keepalive`) */
const LEAVING_MOST = 64 << 10;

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
    document, window: globalThis, matchMedia: () => ({ matches: false }),
    location: new URL(`${ORIGIN}/play`), history: { replaceState() { /* no address to keep */ } },
    addEventListener() { /* no events */ }, dispatchEvent: () => true,
    StorageEvent: class { constructor(_type, told) { Object.assign(this, told); } },
  });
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
    return realFetch(base + pathname, { ...init, headers: { ...init.headers, origin: ORIGIN } });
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

/** The full slot synced up by the game: how the sync ended, as the save slots screen says it, and each part's size as
 *  the service has it. */
async function syncFullSave() {
  const { token, account } = await signUp();
  localStorage.setItem('last-stand.cloud.v1',
    JSON.stringify({ token, accountId: account.id, linked: true, base: {}, lastSync: 0 }));
  const { module: game } = await runnerImport('./src/loot/fullSavePage.ts', { root: ROOT, configFile: false, logLevel: 'error' });
  game.fillSlot();
  game.initCloud({ reloaded() {}, canApply: () => true, changed() {}, conflicted() {}, loaded: Promise.resolve() });
  await game.syncNow();
  const listed = await (await fetch('/saves/save', { headers: { authorization: `Bearer ${token}` } })).json();
  const sizes = Object.fromEntries(Object.entries(listed.parts).map(([name, { bytes }]) => [name, bytes]));
  return { ...game.cloudStatus(), sizes };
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

test('the check sees a cap too small: the 16 KB it was refuses the full save', async () => {
  await serve({ SAVE_MAX: String(OLD_CAP) });
  const { status, message, sizes } = await syncFullSave();
  assert.equal(status, 'error');
  assert.match(message, /16384 bytes at most/);
  assert.ok(Object.keys(sizes).length < 4);
});
