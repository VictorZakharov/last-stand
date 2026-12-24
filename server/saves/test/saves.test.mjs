// The saves service (saves.mjs) on a port of its own, its accounts in a folder of the test's: passkeys made and signed
// as a browser's are (authenticator.mjs), sessions bound to their site, each site's save apart, versions that refuse
// a stale write, the caps, the sign-in code, copying production into a preview, deleting, a restart, and the
// cleanup against a stand-in for GitHub's API.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { brotliCompressSync, brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { authenticator } from './authenticator.mjs';
import { rewardReceipt } from '../../fight/reward.mjs';
import { copiedBooks, openBook, order } from '../odo.mjs';
import { stockOf } from '../../../src/loot/curioLot.ts';
import { shortId } from '../../../src/loot/itemId.ts';
import { DECOR, RESTOCK_EVERY } from '../../../src/data/decor.ts';
import { furnitureLot } from '../../../src/furniture/data/furnitureLot.ts';
import { CATALOGUE } from '../../../src/furniture/data/joinery.ts';

const ROOT = resolve(import.meta.dirname, '../../..');
const DATA = join(ROOT, '.tmp', `saves-test-${process.pid}`);
const PRODUCTION = 'https://last-stand.cc';
const PREVIEW = 'https://pr-5.ls.wellscoped.dev';
const OTHER_PREVIEW = 'https://pr-6.ls.wellscoped.dev';
const COMMIT = 'https://c-0123456789ab.ls.wellscoped.dev';
const OLD_ADDRESS = 'https://victorzakharov.github.io';
const SETTINGS = {
  FIGHT_TOKEN: randomBytes(32).toString('hex'),
  DATA, ORIGINS: `${PRODUCTION},https://www.last-stand.cc,https://pr-*.ls.wellscoped.dev,https://c-*.ls.wellscoped.dev,`
    + OLD_ADDRESS,
  SAVE_MAX: '4096', ACCOUNTS_PER_DAY: '100', OTHER_SITES_MAX: '3', WRITES_PER_HOUR: '40', WRITES_PER_MINUTE: '30',
};
/** a run that earns credit anywhere: begun at the first wave */
const FIRST = { biome: 'crypt', start: 1, wave: 1 };
let saves, server, base, github;
/** PR number -> its state, as the stand-in for GitHub's API answers */
const prStates = { 5: 'closed', 6: 'open' };

async function boot(overrides = {}) {
  server = await saves.start(0, { ...SETTINGS, ...overrides });
  base = `http://127.0.0.1:${server.address().port}`;
}

before(async () => {
  mkdirSync(DATA, { recursive: true });
  github = createServer((req, res) => {
    const number = /\/pulls\/(\d+)$/.exec(req.url ?? '')?.[1];
    const state = prStates[number];
    res.writeHead(state ? 200 : 404, { 'content-type': 'application/json' });
    res.end(JSON.stringify(state ? { number: Number(number), state } : { message: 'Not Found' }));
  });
  await new Promise((done) => github.listen(0, done));
  SETTINGS.GITHUB_API = `http://127.0.0.1:${github.address().port}`;
  saves = await import('../saves.mjs');
  await boot();
});

after(() => {
  server?.close();
  github?.close();
  // (the folder this test made, and nothing else)
  rmSync(DATA, { recursive: true, force: true });
});

/** A request from the page at `origin`, signed in with `token` if given. */
async function call(method, path, { origin = PRODUCTION, token, json, body, headers = {} } = {}) {
  const sent = { ...headers };
  if (origin) sent.origin = origin;
  if (token) sent.authorization = `Bearer ${token}`;
  if (json !== undefined) sent['content-type'] = 'application/json';
  const answer = await fetch(`${base}${path}`, { method, headers: sent, body: json !== undefined ? JSON.stringify(json) : body });
  const type = answer.headers.get('content-type') ?? '';
  const read = type.includes('json') ? await answer.json() : type.includes('gzip')
    ? Buffer.from(await answer.arrayBuffer()) : await answer.text();
  return { status: answer.status, body: read, headers: answer.headers };
}

/** A new account from the page at `origin`, made by the device's passkey `device`: its session's token. */
async function signUp(device, origin = PRODUCTION) {
  const options = await call('POST', '/saves/passkey/options', { origin, json: { purpose: 'register' } });
  assert.equal(options.status, 200);
  const made = await call('POST', '/saves/passkey/verify', { origin,
    json: { purpose: 'register', response: device.create(options.body, origin) } });
  assert.equal(made.status, 201, made.body);
  return made.body.token;
}

/** Signs in on the page at `origin` with the device's passkey: the answer. */
async function signIn(device, origin = PRODUCTION) {
  const options = await call('POST', '/saves/passkey/options', { origin, json: { purpose: 'login' } });
  assert.equal(options.status, 200);
  return call('POST', '/saves/passkey/verify', { origin, json: { purpose: 'login', response: device.get(options.body, origin) } });
}

const part = (value) => gzipSync(JSON.stringify(value));

/** Writes a part of the signed-in site's save, building on version `base`. */
const put = (token, name, value, baseVersion, origin = PRODUCTION, device = 'PC') => call('PUT', `/saves/save/${name}`,
  { origin, token, body: Buffer.isBuffer(value) ? value : part(value),
    headers: { 'x-save-base': String(baseVersion), 'x-save-device': device } });

test('health says what is on, from anywhere; everything else only from the game\'s pages', async () => {
  const health = await call('GET', '/saves/health', { origin: null });
  assert.equal(health.status, 200);
  // (Google's sign-in and the backups are off: their settings are unset here, google.test.mjs sets them)
  const off = { state: 'off', last: 0 };
  assert.deepEqual(health.body, { ok: true, passkeys: true, friends: true, google: false, cleanup: true, backups: off });
  assert.equal((await call('GET', '/saves/save', { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('GET', '/saves/save', { origin: null })).status, 403);
  assert.equal((await call('GET', '/saves/save')).status, 401);
});

test('Odo accepts only attested loot, spends it once and ignores restored balances', async () => {
  const token = await signUp(authenticator());
  const hero = 'mage', name = 'hero.mage', key = 'last-stand.profile.mage.v1';
  const reward = { id: 'o' + 'a'.repeat(32), rarity: 'ultimate', ilvl: 14 };
  const other = { id: 'o' + 'b'.repeat(32), rarity: 'epic', ilvl: 12 };
  const old = { id: 'old', rarity: 'ultimate', ilvl: 40 };
  const stock = [{ id: 'ring', rarity: 'rare', ilvl: 2 }];
  const profile = { classId: hero, inventory: [reward, other, old], merchant: { stock }, storeCredit: 999999999 };
  const upload = (version, p = profile) => put(token, name, { [key]: JSON.stringify(p) }, version);
  const view = async () => (await call('GET', '/saves/save', { token })).body.odo.mage;
  const post = (json, as = token) => call('POST', '/saves/odo', { token: as, json: { hero, ...json } });
  assert.equal((await post({}, null)).status, 401);
  assert.equal((await post({ action: 'deposit', ids: ['old'] })).status, 409);
  assert.equal((await upload(0)).status, 200);
  const book = await view();
  assert.equal(book.balance, 0);
  const bank = { action: 'bank', receipt: rewardReceipt(SETTINGS.FIGHT_TOKEN, book.nonce, hero, [reward, other], FIRST) };
  assert.equal((await post({ ...bank, receipt: { ...bank.receipt, payload: bank.receipt.payload + ' ' } })).status, 409);
  const second = await signUp(authenticator());
  await put(second, name, { [key]: JSON.stringify(profile) }, 0);
  assert.equal((await post(bank, second)).status, 409);
  assert.equal((await post(bank)).status, 200);
  assert.equal((await post(bank)).status, 409);
  const deposit = { action: 'deposit', ids: [reward.id], version: 1, expected: 57500000 };
  for (const ids of [[], ['old'], ['missing'], [reward.id, reward.id], [reward.id, 'old']]) {
    assert.equal((await post({ ...deposit, ids })).status, 400);
  }
  assert.equal((await post({ ...deposit, expected: 999999999 })).status, 409);
  assert.equal((await view()).balance, 0);
  const race = await Promise.all([post(deposit), post(deposit)]);
  assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
  assert.equal((await view()).balance, deposit.expected);
  assert.deepEqual(JSON.parse(race.find(r => r.status === 200).body.profile).inventory, [other, old]);
  assert.equal((await upload(1)).status, 409);
  assert.equal((await upload(2, { ...profile, inventory: [reward, { ...other, ilvl: 500 }, old] })).status, 200);
  assert.equal((await post({ ...deposit, version: 3 })).status, 400);
  assert.equal((await post({ ...deposit, version: 3, ids: [other.id] })).status, 400);
  assert.equal((await view()).balance, deposit.expected);
  assert.equal((await upload(3)).status, 200);
  const day = Math.floor(Date.now() / RESTOCK_EVERY), curio = stockOf(day)[0], design = furnitureLot(day)[0];
  let version = 4, expected = deposit.expected;
  const buy = (action, target, cost, ids = []) => post({ action, target, ids, version: version++, expected: expected -= cost });
  assert.equal((await post({ action: 'gear', target: 'ring', ids: ['old'], version, expected: 999999999 })).status, 400);
  const gear = await buy('gear', 'ring', 61875 - 420000, [other.id]);
  assert.equal(gear.status, 200);
  assert.equal(JSON.parse(gear.body.profile).inventory[0].id, 'ring');
  const display = await buy('curio', curio, DECOR[curio].price * 10000);
  assert.equal(display.status, 200);
  assert.equal(Object.values(JSON.parse(display.body.profile).curioOrders)[0].id, curio);
  const home = await buy('furniture', design, CATALOGUE[design].price * 10000);
  assert.equal(home.status, 200);
  assert.ok(JSON.parse(home.body.profile).furnitureOrders[design] > Date.now());
  assert.equal((await view()).balance, expected);
  const stored = await call('GET', '/saves/save/' + name, { token });
  const saved = JSON.parse(JSON.parse(gunzipSync(stored.body))[key]);
  assert.equal(saved.storeCredit, undefined);
  assert.deepEqual(saved.inventory.map(it => it.id), ['ring', reward.id, 'old']);

  // A mixed offer spends its verified piece too, with no change from legacy gear.
  const fresh = { ...reward, id: 'o' + 'c'.repeat(32) };
  const receipt = rewardReceipt(SETTINGS.FIGHT_TOKEN, (await view()).nonce, hero, [fresh], FIRST);
  assert.equal((await post({ action: 'bank', receipt })).status, 200);
  const mixed = { ...profile, inventory: [old, fresh] };
  assert.equal((await upload(version++, mixed)).status, 200);
  assert.equal((await buy('gear', 'ring', 0, [old.id, fresh.id])).status, 200);
  assert.equal((await view()).balance, expected);
  assert.equal((await upload(version++, mixed)).status, 200);
  assert.equal((await post({ ...deposit, version, ids: [fresh.id] })).status, 400);

  // A bank whose upload hasn't landed yet keeps its rewards through the next bank.
  const late = { ...reward, id: 'o' + 'd'.repeat(32) }, later = { ...reward, id: 'o' + 'e'.repeat(32) };
  for (const it of [late, later]) {
    const signed = rewardReceipt(SETTINGS.FIGHT_TOKEN, (await view()).nonce, hero, [it], FIRST);
    assert.equal((await post({ action: 'bank', receipt: signed })).status, 200);
  }
  assert.equal((await upload(version++, { ...profile, inventory: [late, later] })).status, 200);
  const both = { action: 'deposit', ids: [late.id, later.id], version, expected: expected + 2 * deposit.expected };
  assert.equal((await post(both)).status, 200);
});

test('Odo knows a reward by its short id or its long one, and a book kept beside the save is packed with it', async () => {
  const token = await signUp(authenticator());
  const hero = 'mage', name = 'hero.mage', key = 'last-stand.profile.mage.v1';
  const piece = n => ({ id: 'o' + String(n).repeat(32), rarity: 'epic', ilvl: 12 });
  const cut = ({ id, ...it }) => ({ id: shortId(id), ...it });
  const upload = (version, inventory, more) =>
    put(token, name, { [key]: JSON.stringify({ classId: hero, inventory, ...more }) }, version);
  const view = async () => (await call('GET', '/saves/save', { token })).body.odo.mage;
  const post = json => call('POST', '/saves/odo', { token, json: { hero, ...json } });
  const bank = async gear => post({ action: 'bank', receipt: rewardReceipt(SETTINGS.FIGHT_TOKEN, (await view()).nonce, hero, gear, FIRST) });
  const ids = async () => Object.keys((await view()).rewards).sort();
  await upload(0, []);
  await bank([piece(1), piece(2), piece(3), piece(4)]);
  assert.deepEqual(await ids(), [1, 2, 3, 4].map(n => piece(n).id), 'not sent up yet, a page from before has them long');

  // The file as the service before this wrote it: the book in it as it is, beside the parts packed.
  const file = await siteFileOf(token);
  const { whole, ...about } = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(about.odo, undefined);
  const texts = brotliDecompressSync(Buffer.from(whole, 'base64'));
  const { size } = about.parts[name];
  const before = { ...about, odo: JSON.parse(texts.subarray(size)), packed: brotliCompressSync(texts.subarray(0, size)).toString('base64') };
  writeFileSync(file, JSON.stringify(before));
  assert.deepEqual((await view()), before.odo.mage);

  // One saved by a page from before (long ids), one after (short), each told by the id it has there and spent once.
  assert.equal((await upload(1, [piece(1), cut(piece(2)), piece(3), cut(piece(4))])).status, 200);
  assert.deepEqual(await ids(), [piece(1).id, shortId(piece(2).id), piece(3).id, shortId(piece(4).id)].sort());
  const worth = 420000;
  const sold = await post({ action: 'deposit', ids: [piece(1).id, shortId(piece(2).id)], version: 2, expected: 2 * worth });
  assert.equal(sold.status, 200);
  assert.deepEqual(Object.keys(sold.body.book.rewards).sort(), [piece(3).id, shortId(piece(4).id)].sort());
  // (a save that leaves its cells out has its items in their order: the two sold leave theirs empty)
  assert.deepEqual(JSON.parse(sold.body.profile).cells.inventory.slice(0, 5), [null, null, piece(3).id, shortId(piece(4).id), null]);
  // The same piece put back by an old copy of the save, by either id, is worth nothing twice.
  assert.equal((await upload(3, [piece(1), cut(piece(2))])).status, 200);
  for (const id of [piece(1).id, shortId(piece(2).id)]) {
    assert.equal((await post({ action: 'deposit', ids: [id], version: 4, expected: 3 * worth })).status, 400);
  }
});

test('Odo gives credit only for runs begun where the hero has banked before', async () => {
  const token = await signUp(authenticator());
  const hero = 'ranger', name = 'hero.ranger', key = 'last-stand.profile.ranger.v1';
  const piece = n => ({ id: 'o' + String(n).repeat(32), rarity: 'epic', ilvl: 12 });
  // (his own save says he banked wave 40: a hero first written with his book has no say in where it lets him start)
  const profile = { classId: hero, inventory: [], records: { bestBanked: { crypt: 40 } } };
  assert.equal((await put(token, name, { [key]: JSON.stringify(profile) }, 0)).status, 200);
  const view = async () => (await call('GET', '/saves/save', { token })).body.odo.ranger;
  const bank = async (gear, run) => call('POST', '/saves/odo', { token, json: { hero, action: 'bank',
    receipt: rewardReceipt(SETTINGS.FIGHT_TOKEN, (await view()).nonce, hero, gear, run) } });
  assert.deepEqual((await view()).reached, {});
  const skipped = await bank([piece(1)], { biome: 'crypt', start: 40, wave: 40 });
  assert.equal(skipped.status, 200);
  assert.equal(skipped.body.unproven, true);
  assert.deepEqual((await view()).rewards, {});
  assert.deepEqual((await view()).reached, {}, 'a run begun past his book moves it nowhere');
  // Climbed from the first wave, the waves banked open as starts, in that battleground alone.
  assert.equal((await bank([piece(2)], { biome: 'crypt', start: 1, wave: 6 })).body.unproven, undefined);
  assert.deepEqual((await view()).reached, { crypt: 6 });
  assert.equal((await bank([piece(3)], { biome: 'crypt', start: 6, wave: 7 })).body.unproven, undefined);
  assert.equal((await bank([piece(4)], { biome: 'crypt', start: 8, wave: 8 })).body.unproven, true);
  assert.equal((await bank([piece(5)], { biome: 'forest', start: 2, wave: 2 })).body.unproven, true);
  // (kept by its short id since the bank after it: no item of his save has it to be named by)
  assert.deepEqual(Object.keys((await view()).rewards).sort(), [shortId(piece(2).id), piece(3).id]);
  assert.deepEqual((await view()).reached, { crypt: 7 });
  for (const run of [undefined, { biome: 'crypt', start: 0, wave: 1 }, { biome: 'crypt', start: 2, wave: 1 },
    { biome: 'Crypt!', start: 1, wave: 1 }, { biome: 'crypt', start: 1, wave: 1001 }]) {
    const nonce = (await view()).nonce;
    const receipt = rewardReceipt(SETTINGS.FIGHT_TOKEN, nonce, hero, [piece(6)], FIRST);
    const payload = JSON.stringify({ ...JSON.parse(receipt.payload), run });
    const forged = rewardReceipt(SETTINGS.FIGHT_TOKEN, nonce, hero, [piece(6)], run ?? {});
    const sent = run ? forged : { payload, signature: receipt.signature };
    const answer = await call('POST', '/saves/odo', { token, json: { hero, action: 'bank', receipt: sent } });
    assert.equal(answer.status, run ? 400 : 409, JSON.stringify(run));
  }
});

test('a hero saved before his book opens it from his save as stored, once', () => {
  const hero = 'warrior', key = 'last-stand.profile.warrior.v1';
  const part = records => ({ version: 1, text: Buffer.from(JSON.stringify({ [key]: JSON.stringify({ classId: hero,
    inventory: [], records }) })) });
  const before = { parts: { 'hero.warrior': part({ bestBanked: { crypt: 30, forest: 'x', 'Bad!': 9 } }) } };
  openBook(before, 'hero.warrior', true);
  assert.deepEqual(before.odo.warrior.reached, { crypt: 30 });
  openBook(before, 'hero.warrior', true);
  before.parts['hero.warrior'] = part({ bestBanked: { crypt: 900 } });
  openBook(before, 'hero.warrior', true);
  assert.deepEqual(before.odo.warrior.reached, { crypt: 30 }, 'opened once, never again from a later save');
  const fresh = { parts: { 'hero.warrior': part({ bestBanked: { crypt: 30 } }) } };
  openBook(fresh, 'hero.warrior');
  assert.deepEqual(fresh.odo.warrior.reached, {});
  const copied = copiedBooks({ odo: { warrior: { ...before.odo.warrior, balance: 70000, rewards: { a: {} } } } });
  assert.deepEqual(copied.warrior.reached, { crypt: 30 });
  assert.equal(copied.warrior.balance, 0);
  assert.notEqual(copied.warrior.nonce, before.odo.warrior.nonce);
  // (seeded at 30, a run begun there earns)
  const receipt = rewardReceipt('k', before.odo.warrior.nonce, hero,
    [{ id: 'o' + '7'.repeat(32), rarity: 'rare', ilvl: 30 }], { biome: 'crypt', start: 30, wave: 31 });
  const banked = order(before, { hero, action: 'bank', receipt }, 'k', Date.now(), 512 << 10);
  assert.equal(banked.status, 200);
  assert.equal(banked.body.unproven, undefined);
  assert.deepEqual(before.odo.warrior.reached, { crypt: 31 });
});

test('only the signed-in owner can complete or revoke a chess profile proof', async (t) => {
  const device = authenticator(), token = await signUp(device);
  const other = await signUp(authenticator());
  const preview = await signUp(authenticator(), PREVIEW);
  const path = '/saves/chess';
  const start = (username) => call('POST', path, { token, json: { action: 'start', username } });
  const verify = (code, who = token) => call('POST', path, { token: who, json: { action: 'verify', code } });
  assert.equal((await call('GET', path)).status, 401);
  assert.equal((await call('GET', path, { token: preview, origin: PREVIEW })).status, 403);
  assert.equal((await start('../other')).status, 400);
  const { code } = (await start('Rook_42')).body.pending;
  assert.match(code, /^LS-[a-f0-9]{20}$/);
  assert.equal((await start('rook_42')).body.pending.code, code);
  assert.equal((await verify(code, other)).status, 409);
  let profile = { username: 'rook_42', player_id: 83, location: 'elsewhere' };
  const request = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (url, init) => {
    if (url.startsWith(base)) return request(url, init);
    assert.equal(url, 'https://api.chess.com/pub/player/rook_42');
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers.authorization, undefined);
    return Response.json(profile);
  });
  assert.equal((await verify(code)).status, 422);
  profile.location = code;
  profile.username = 'wrong';
  assert.equal((await verify(code)).status, 422);
  profile.username = 'Rook_42';
  const linked = await verify(code);
  assert.deepEqual(linked.body, { linked: { username: 'rook_42', playerId: 83 }, pending: null });
  assert.equal((await verify(code)).status, 409);
  const again = (await signIn(device)).body.token;
  assert.deepEqual((await call('GET', path, { token: again })).body, linked.body);
  assert.equal((await call('GET', path, { token: other })).body.linked, null);
  assert.equal((await call('DELETE', path, { token: again })).status, 200);
  assert.deepEqual((await call('GET', path, { token })).body, { linked: null, pending: null });
  assert.notEqual((await start('rook_42')).body.pending.code, code);
});

test('a passkey makes an account, signs in again, and only once per challenge', async () => {
  const device = authenticator();
  const token = await signUp(device);
  const account = await call('GET', '/saves/account', { token });
  assert.equal(account.status, 200);
  assert.equal(account.body.passkeys.length, 1);
  assert.equal(account.body.passkeys[0].rpId, 'last-stand.cc');
  assert.equal(account.body.passkeys[0].publicKey, undefined, 'no key handed back');
  // www is production too: the same relying party, the same site
  const again = await signIn(device, 'https://www.last-stand.cc');
  assert.equal(again.status, 200, again.body);
  assert.equal(again.body.account.id, account.body.id);
  // an answer sent twice signs in once
  const options = await call('POST', '/saves/passkey/options', { json: { purpose: 'login' } });
  const answer = device.get(options.body, PRODUCTION);
  assert.equal((await call('POST', '/saves/passkey/verify', { json: { purpose: 'login', response: answer } })).status, 200);
  assert.equal((await call('POST', '/saves/passkey/verify', { json: { purpose: 'login', response: answer } })).status, 401);
});

test('a forged or misdirected answer signs nobody in', async () => {
  const device = authenticator();
  await signUp(device);
  const stranger = authenticator();
  // another key claiming this passkey's id
  const options = await call('POST', '/saves/passkey/options', { json: { purpose: 'login' } });
  const forged = { ...stranger.get(options.body, PRODUCTION), id: device.id, rawId: device.id };
  assert.equal((await call('POST', '/saves/passkey/verify', { json: { purpose: 'login', response: forged } })).status, 401);
  // a challenge asked for by one page, answered on another
  const elsewhere = await call('POST', '/saves/passkey/options', { json: { purpose: 'login' } });
  const moved = device.get(elsewhere.body, PREVIEW);
  assert.equal((await call('POST', '/saves/passkey/verify', { origin: PREVIEW,
    json: { purpose: 'login', response: moved } })).status, 401);
  // production's passkey on a preview: another relying party
  const preview = await call('POST', '/saves/passkey/options', { origin: PREVIEW, json: { purpose: 'login' } });
  assert.equal(preview.body.rpId, 'ls.wellscoped.dev');
  const wrongParty = device.get(preview.body, PREVIEW, { rpId: 'last-stand.cc' });
  assert.equal((await call('POST', '/saves/passkey/verify', { origin: PREVIEW,
    json: { purpose: 'login', response: wrongParty } })).status, 401);
  // no passkeys where no relying party fits
  assert.equal((await call('POST', '/saves/passkey/options', { origin: OLD_ADDRESS, json: { purpose: 'login' } })).status, 400);
});

test('a session works only on the site it was made for', async () => {
  const token = await signUp(authenticator());
  assert.equal((await call('GET', '/saves/save', { token })).status, 200);
  assert.equal((await call('GET', '/saves/save', { token, origin: PREVIEW })).status, 401);
  assert.equal((await call('POST', '/saves/signout', { token })).status, 204);
  assert.equal((await call('GET', '/saves/save', { token })).status, 401);
});

test('parts keep their versions: a stale write is refused with the version kept', async () => {
  const token = await signUp(authenticator());
  const mage = { classId: 'mage', stash: [{ id: 'a1', name: 'Ashwood Staff' }] };
  const first = await put(token, 'hero.mage', mage, 0);
  assert.equal(first.status, 200, first.body);
  assert.equal(first.body.version, 1);
  const stale = await put(token, 'hero.mage', { classId: 'mage', stash: [] }, 0, PRODUCTION, 'Phone');
  assert.equal(stale.status, 409);
  assert.equal(stale.body.version, 1);
  assert.equal(stale.body.device, 'PC');
  const read = await call('GET', '/saves/save/hero.mage', { token });
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('x-save-version'), '1');
  assert.deepEqual(JSON.parse(gunzipSync(read.body)), mage);
  assert.equal((await put(token, 'hero.mage', { classId: 'mage', stash: [] }, 1)).body.version, 2);
  const listed = await call('GET', '/saves/save', { token });
  assert.deepEqual(Object.keys(listed.body.parts), ['hero.mage']);
  assert.equal(listed.body.parts['hero.mage'].version, 2);
});

/** The file `token`'s production save is kept in. */
async function siteFileOf(token) {
  const { body } = await call('GET', '/saves/account', { token });
  return join(DATA, 'saves', body.id, 'last-stand.cc.json');
}

test('a save from before saves were packed reads as it was, and is packed at its next write', async () => {
  const token = await signUp(authenticator());
  const mage = JSON.stringify({ classId: 'mage', name: 'Élan ✨', stash: Array(40).fill({ name: 'Ashwood Staff' }) });
  const shared = JSON.stringify({ colour: 'crimson' });
  await put(token, 'hero.mage', {}, 0);
  const file = await siteFileOf(token);
  const old = (text, version) => ({ version, device: 'PC', updated: 5, data: gzipSync(text).toString('base64') });
  writeFileSync(file, JSON.stringify({ site: 'last-stand.cc', odo: JSON.parse(readFileSync(file, 'utf8')).odo,
    parts: { 'hero.mage': old(mage, 7), shared: old(shared, 3) } }));
  const listed = (await call('GET', '/saves/save', { token })).body.parts;
  assert.deepEqual(listed['hero.mage'], { version: 7, device: 'PC', updated: 5, bytes: gzipSync(mage).length });
  const read = async (name) => gunzipSync((await call('GET', `/saves/save/${name}`, { token })).body).toString('utf8');
  assert.equal(await read('hero.mage'), mage);
  assert.equal((await put(token, 'shared', { colour: 'teal' }, 3)).body.version, 4);
  const kept = JSON.parse(readFileSync(file, 'utf8'));
  assert.ok(kept.whole);
  // (what makes a build from before this answer 500 and not "no save", should a deploy be rolled back)
  assert.deepEqual([kept.packed, ...Object.values(kept.parts).map(({ data }) => data)], [undefined, undefined, undefined]);
  assert.equal(await read('hero.mage'), mage, 'the hero not written is packed as he was');
  assert.deepEqual((await call('GET', '/saves/save', { token })).body.parts['hero.mage'], listed['hero.mage']);
  assert.deepEqual(JSON.parse(await read('shared')), { colour: 'teal' });
});

test('a save file that cannot be read is an error, never told as no save', async () => {
  const token = await signUp(authenticator());
  await put(token, 'hero.mage', { classId: 'mage' }, 0);
  const file = await siteFileOf(token);
  const whole = readFileSync(file, 'utf8');
  for (const broken of [whole.slice(0, -20), whole.replace(/"whole":"[^"]+"/, '"whole":"AAAA"')]) {
    writeFileSync(file, broken);
    assert.equal((await call('GET', '/saves/save', { token })).status, 500);
    assert.equal((await put(token, 'hero.mage', { classId: 'mage' }, 1)).status, 500);
    assert.equal(readFileSync(file, 'utf8'), broken, 'nothing written over it');
  }
});

test('the caps: size, shape, part names', async () => {
  const token = await signUp(authenticator());
  // random letters don't compress: over SAVE_MAX gzipped
  const big = part({ junk: randomBytes(6000).toString('base64') });
  assert.ok(big.length > 4096);
  assert.equal((await put(token, 'hero.mage', big, 0)).status, 413);
  // two parts under the cap each, over it together
  const half = part({ junk: randomBytes(2200).toString('base64') });
  assert.equal((await put(token, 'hero.mage', half, 0)).status, 200);
  assert.equal((await put(token, 'hero.ranger', half, 0)).status, 413);
  assert.equal((await put(token, 'shared', Buffer.from('not gzip'), 0)).status, 400);
  assert.equal((await put(token, 'shared', gzipSync('[1,2]'), 0)).status, 400);
  assert.equal((await put(token, 'shared', { a: 1 }, -1)).status, 400);
  assert.equal((await put(token, '..%2Fescape', { a: 1 }, 0)).status, 400);
});

test('a sign-in code takes the account to a preview, where a passkey of its own is added', async () => {
  const phone = authenticator();
  const token = await signUp(phone);
  const { body: { code } } = await call('POST', '/saves/link-code', { token });
  assert.match(code, /^[0-9A-HJKMNP-TV-Z]{8}$/);
  const linked = await call('POST', '/saves/link', { origin: PREVIEW, json: { code: `${code.slice(0, 4)}-${code.slice(4)}` } });
  assert.equal(linked.status, 200, linked.body);
  assert.equal((await call('POST', '/saves/link', { origin: PREVIEW, json: { code } })).status, 401, 'once only');
  const previewToken = linked.body.token;
  const previewKey = authenticator();
  const options = await call('POST', '/saves/passkey/options', { origin: PREVIEW, token: previewToken,
    json: { purpose: 'register' } });
  const added = await call('POST', '/saves/passkey/verify', { origin: PREVIEW, token: previewToken,
    json: { purpose: 'register', response: previewKey.create(options.body, PREVIEW) } });
  assert.equal(added.status, 200, added.body);
  assert.deepEqual(added.body.account.passkeys.map((p) => p.rpId).sort(), ['last-stand.cc', 'ls.wellscoped.dev']);
  // that passkey works on every preview and commit build: one relying party
  const onCommit = await signIn(previewKey, COMMIT);
  assert.equal(onCommit.status, 200, onCommit.body);
  assert.equal(onCommit.body.account.id, added.body.account.id);
});

test("the play id: the account's on every site and device, another account's apart, never the account", async () => {
  const phone = authenticator();
  const token = await signUp(phone);
  const account = (await call('GET', '/saves/account', { token })).body;
  const mine = await call('GET', '/saves/play-id', { token });
  assert.equal(mine.status, 200);
  assert.match(mine.body.id, /^[A-Za-z0-9_-]{22}$/, "shaped as a browser's own id: the stats take either");
  assert.ok(!account.id.includes(mine.body.id.slice(0, 6)), "nothing of the account's id");
  // signed in again with its own session, and a preview by a sign-in code: the same id
  const again = await signIn(phone);
  assert.equal((await call('GET', '/saves/play-id', { token: again.body.token })).body.id, mine.body.id);
  const { body: { code } } = await call('POST', '/saves/link-code', { token });
  const preview = await call('POST', '/saves/link', { origin: PREVIEW, json: { code } });
  const onPreview = await call('GET', '/saves/play-id', { origin: PREVIEW, token: preview.body.token });
  assert.equal(onPreview.body.id, mine.body.id);
  const other = await signUp(authenticator());
  assert.notEqual((await call('GET', '/saves/play-id', { token: other })).body.id, mine.body.id);
  assert.equal((await call('GET', '/saves/play-id')).status, 401, 'signed in alone');
  assert.equal((await call('GET', '/saves/play-id', { origin: PREVIEW, token })).status, 401, "a session's own site");
  // a restart makes the same ids: the key is kept, the ids are not
  server.close();
  await boot();
  assert.equal((await call('GET', '/saves/play-id', { token })).body.id, mine.body.id);
  const file = readFileSync(join(DATA, 'accounts', `${account.id}.json`), 'utf8');
  assert.ok(!file.includes(mine.body.id), 'no account keeps its play id');
});

test('a separately signed-in preview copies production with a one-time production code', async () => {
  const device = authenticator();
  const token = await signUp(device);
  await put(token, 'hero.mage', { classId: 'mage', level: 9 }, 0);
  await put(token, 'shared', { tag: 'Ash' }, 0);
  const preview = await signUp(authenticator(), PREVIEW);
  assert.notEqual((await call('GET', '/saves/account', { token })).body.id,
    (await call('GET', '/saves/account', { origin: PREVIEW, token: preview })).body.id);
  assert.deepEqual((await call('GET', '/saves/save', { origin: PREVIEW, token: preview })).body.parts, {});
  // the preview's own write first: the copy must move its version on
  await put(preview, 'hero.mage', { classId: 'mage', level: 1 }, 0, PREVIEW);
  await put(preview, 'hero.ranger', { classId: 'ranger' }, 0, PREVIEW);
  assert.equal((await call('POST', '/saves/copy-code', { origin: PREVIEW, token: preview })).status, 403);
  assert.equal((await call('POST', '/saves/copy-production', { origin: PREVIEW, token: preview })).status, 401);
  const { body: { code } } = await call('POST', '/saves/copy-code', { token });
  const copied = await call('POST', '/saves/copy-production', { origin: PREVIEW, token: preview, json: { code } });
  assert.equal(copied.status, 200, copied.body);
  assert.equal((await call('POST', '/saves/copy-production', { origin: PREVIEW, token: preview, json: { code } })).status, 401);
  const listing = () => call('GET', '/saves/save', { origin: PREVIEW, token: preview });
  const { parts, odo } = (await listing()).body;
  assert.equal(odo.mage.balance, 0);
  assert.equal(odo.mage.nonce, (await listing()).body.odo.mage.nonce);
  assert.notEqual(odo.mage.nonce, (await call('GET', '/saves/save', { token })).body.odo.mage.nonce);
  assert.deepEqual(Object.keys(parts).sort(), ['hero.mage', 'shared'], 'production\'s whole');
  assert.equal(parts['hero.mage'].version, 2, 'past the preview\'s own');
  const mage = await call('GET', '/saves/save/hero.mage', { origin: PREVIEW, token: preview });
  assert.equal(JSON.parse(gunzipSync(mage.body)).level, 9);
  // a write on the preview leaves production's as it was
  await put(preview, 'hero.mage', { classId: 'mage', level: 10 }, 2, PREVIEW);
  const kept = await call('GET', '/saves/save/hero.mage', { token });
  assert.equal(JSON.parse(gunzipSync(kept.body)).level, 9);
  assert.equal((await call('POST', '/saves/copy-production', { token, json: { code } })).status, 400);
  const sites = (await call('GET', '/saves/account', { token })).body.sites.map((s) => s.site).sort();
  assert.deepEqual(sites, ['last-stand.cc']);
});

test('preview saves are capped per account', async () => {
  const token = await signUp(authenticator());
  for (const [i, origin] of [PREVIEW, OTHER_PREVIEW, COMMIT, 'https://pr-7.ls.wellscoped.dev'].entries()) {
    const { body: { code } } = await call('POST', '/saves/link-code', { token });
    const there = (await call('POST', '/saves/link', { origin, json: { code } })).body.token;
    const wrote = await put(there, 'shared', { i }, 0, origin);
    assert.equal(wrote.status, i < 3 ? 200 : 507, `${origin}: ${JSON.stringify(wrote.body)}`);
  }
  assert.equal((await put(token, 'shared', { production: true }, 0)).status, 200, 'production is never counted');
});

test('deleting: never the last passkey; a site\'s save; the whole account', async () => {
  const device = authenticator();
  const token = await signUp(device);
  await put(token, 'shared', { a: 1 }, 0);
  const { body: account } = await call('GET', '/saves/account', { token });
  assert.equal((await call('DELETE', `/saves/passkey/${account.passkeys[0].id}`, { token })).status, 409);
  assert.deepEqual((await call('GET', '/saves/account', { token })).body.passkeys.map((key) => key.id),
    [account.passkeys[0].id], 'a refused deletion must keep the credential');
  assert.equal((await signIn(device)).status, 200, 'the refused deletion must leave a way back in');
  assert.equal((await call('DELETE', '/saves/save', { token })).status, 204);
  assert.deepEqual((await call('GET', '/saves/save', { token })).body.parts, {});
  assert.equal((await call('DELETE', '/saves/account', { token })).status, 204);
  assert.equal((await call('GET', '/saves/account', { token })).status, 401);
  assert.equal((await signIn(device)).status, 401);
  assert.equal(existsSync(join(DATA, 'accounts', `${account.id}.json`)), false);
  assert.equal(existsSync(join(DATA, 'saves', account.id)), false);
});

test('a restart keeps accounts, passkeys, sessions and saves', async () => {
  const device = authenticator();
  const token = await signUp(device);
  await put(token, 'shared', { kept: true }, 0);
  server.close();
  await boot();
  assert.equal((await call('GET', '/saves/save/shared', { token })).headers.get('x-save-version'), '1');
  assert.equal((await signIn(device)).status, 200);
});

test('the cleanup: closed PRs\' saves, stale commit builds\'; open PRs and production kept', async () => {
  const token = await signUp(authenticator());
  await put(token, 'shared', { where: 'production' }, 0);
  for (const origin of [PREVIEW, OTHER_PREVIEW, COMMIT]) {
    const { body: { code } } = await call('POST', '/saves/link-code', { token });
    const there = (await call('POST', '/saves/link', { origin, json: { code } })).body.token;
    await put(there, 'shared', { where: origin }, 0, origin);
  }
  const settings = saves.settingsFrom(SETTINGS);
  const sitesNow = async () => (await call('GET', '/saves/account', { token })).body.sites.map((s) => s.site).sort();
  await saves.cleanUp(settings);
  assert.deepEqual(await sitesNow(), ['c-0123456789ab.ls.wellscoped.dev', 'last-stand.cc', 'pr-6.ls.wellscoped.dev']);
  await saves.cleanUp(settings, Date.now() + 31 * 86_400_000);
  assert.deepEqual(await sitesNow(), ['last-stand.cc', 'pr-6.ls.wellscoped.dev']);
});

test('the closed PRs\' cleanup is off when no repository is set', async () => {
  const token = await signUp(authenticator());
  const { body: { code } } = await call('POST', '/saves/link-code', { token });
  const there = (await call('POST', '/saves/link', { origin: 'https://pr-8.ls.wellscoped.dev', json: { code } })).body.token;
  await put(there, 'shared', { a: 1 }, 0, 'https://pr-8.ls.wellscoped.dev');
  prStates[8] = 'closed';
  await saves.cleanUp(saves.settingsFrom({ ...SETTINGS, GITHUB_REPO: '' }));
  const sites = (await call('GET', '/saves/account', { token })).body.sites.map((s) => s.site);
  assert.deepEqual(sites, ['pr-8.ls.wellscoped.dev']);
});

test('a preview\'s token reaches nothing past its own save: codes for previews alone, no deleting, no passkeys', async () => {
  const device = authenticator();
  const token = await signUp(device);
  const { body: { code } } = await call('POST', '/saves/link-code', { token });
  const preview = (await call('POST', '/saves/link', { origin: PREVIEW, json: { code } })).body.token;
  // a preview's code sends its token out: replayed with any Origin, it is still a preview's session
  for (const origin of [PRODUCTION, OTHER_PREVIEW]) {
    assert.equal((await call('GET', '/saves/save', { origin, token: preview })).status, 401, origin);
  }
  // its code signs in on another preview (another device of the player's), never on production
  const made = await call('POST', '/saves/link-code', { origin: PREVIEW, token: preview });
  assert.equal(made.status, 200);
  assert.equal(made.body.previewsOnly, true);
  const onProduction = await call('POST', '/saves/link', { origin: PRODUCTION, json: { code: made.body.code } });
  assert.equal(onProduction.status, 403, 'a preview\'s code signed in on production');
  const onPreview = await call('POST', '/saves/link', { origin: OTHER_PREVIEW, json: { code: made.body.code } });
  assert.equal(onPreview.status, 200, 'a preview\'s code refused on another preview');
  assert.equal((await call('DELETE', '/saves/account', { origin: PREVIEW, token: preview })).status, 403);
  const passkeyId = (await call('GET', '/saves/account', { token })).body.passkeys[0].id;
  assert.equal((await call('DELETE', `/saves/passkey/${passkeyId}`, { origin: PREVIEW, token: preview })).status, 403);
  // its own save it may use, and delete
  assert.equal((await put(preview, 'shared', { a: 1 }, 0, PREVIEW)).status, 200);
  assert.equal((await call('DELETE', '/saves/save', { origin: PREVIEW, token: preview })).status, 204);
  // a preview session made by a passkey (not just now by a code) can't add one
  const previewKey = authenticator();
  const options = await call('POST', '/saves/passkey/options', { origin: PREVIEW, token: preview, json: { purpose: 'register' } });
  await call('POST', '/saves/passkey/verify', { origin: PREVIEW, token: preview,
    json: { purpose: 'register', response: previewKey.create(options.body, PREVIEW) } });
  const byPasskey = (await signIn(previewKey, OTHER_PREVIEW)).body.token;
  const asked = await call('POST', '/saves/passkey/options', { origin: OTHER_PREVIEW, token: byPasskey,
    json: { purpose: 'register' } });
  assert.equal(asked.status, 403);
  // production's account and passkey are as they were
  assert.equal((await signIn(device)).status, 200);
});

test('a new sign-in code replaces the last; a malformed path is a 400', async () => {
  const token = await signUp(authenticator());
  const first = (await call('POST', '/saves/link-code', { token })).body.code;
  const second = (await call('POST', '/saves/link-code', { token })).body.code;
  assert.equal((await call('POST', '/saves/link', { origin: PREVIEW, json: { code: first } })).status, 401);
  assert.equal((await call('POST', '/saves/link', { origin: PREVIEW, json: { code: second } })).status, 200);
  assert.equal((await call('GET', '/saves/save/%E0%A4%A', { token })).status, 400);
  assert.equal((await call('DELETE', '/saves/passkey/%E0%A4%A', { token })).status, 400);
});

test('writes are spread: a minute\'s most refuses the next, and a refused write spends none', async () => {
  server.close();
  await boot({ WRITES_PER_MINUTE: '3' });
  const token = await signUp(authenticator());
  assert.equal((await put(token, 'shared', { n: 1 }, 0)).status, 200);
  assert.equal((await put(token, 'shared', { n: 2 }, 0)).status, 409, 'stale: spends nothing');
  assert.equal((await put(token, 'shared', { n: 2 }, 1)).status, 200);
  assert.equal((await put(token, 'shared', { n: 3 }, 2)).status, 200);
  assert.equal((await put(token, 'shared', { n: 4 }, 3)).status, 429);
  // another site's save counts apart
  const { body: { code } } = await call('POST', '/saves/link-code', { token });
  const preview = (await call('POST', '/saves/link', { origin: PREVIEW, json: { code } })).body.token;
  assert.equal((await put(preview, 'shared', { n: 1 }, 0, PREVIEW)).status, 200);
  server.close();
  await boot();
});

test('a session unused past SESSION_DAYS is refused', async () => {
  server.close();
  await boot({ SESSION_DAYS: String(0.5 / 86_400) });
  const token = await signUp(authenticator());
  assert.equal((await call('GET', '/saves/save', { token })).status, 200);
  await new Promise((done) => setTimeout(done, 700));
  assert.equal((await call('GET', '/saves/save', { token })).status, 401);
  server.close();
  await boot();
});

test('new accounts from one address are capped a day', async () => {
  server.close();
  await boot({ ACCOUNTS_PER_DAY: '2' });
  for (let i = 0; i < 2; i++) await signUp(authenticator());
  const options = await call('POST', '/saves/passkey/options', { json: { purpose: 'register' } });
  const made = await call('POST', '/saves/passkey/verify', { json: { purpose: 'register',
    response: authenticator().create(options.body, PRODUCTION) } });
  assert.equal(made.status, 429);
});
