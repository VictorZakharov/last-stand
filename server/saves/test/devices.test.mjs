// Cloud saves as players use them (#382, #505): the game's own side on each device (device.mjs) against the real
// service. Every slot chosen to go up and the account's save coming down with one, two and three slots taken, play
// with no link and links that drop part way through a call, devices out of step, an older build that knows nothing of
// the cloud writing slot 1, production copied into a preview, the save and the account deleted, and Google's sign-in
// end to end against a stand-in for Google (fakeGoogle.mjs). `lab cloud` plays what the screen shows of it.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import * as saves from '../saves.mjs';
import { carried, device, link, profileKey } from './device.mjs';
import { CLIENT_ID, CLIENT_SECRET, fakeGoogle } from './fakeGoogle.mjs';

const DATA = join(resolve(import.meta.dirname, '../../..'), '.tmp', `devices-test-${process.pid}`);
const PRODUCTION = 'https://last-stand.cc';
const PREVIEW = 'https://pr-5.ls.wellscoped.dev';
const MAGE = profileKey('mage');
const realFetch = globalThis.fetch;
let server, base, links, google;

/** The service as it's deployed, but for `overrides`. */
async function serve(overrides = {}) {
  server = await saves.start(0, { DATA, GITHUB_REPO: '', ...overrides });
  base = `http://127.0.0.1:${server.address().port}`;
}

/** A device on a link of its own. */
async function newDevice(origin = PRODUCTION) {
  const its = await link(server.address().port);
  links.push(its);
  const made = await device(origin, () => its.url);
  made.link = its;
  await made.open();
  return made;
}

/** What the service holds for `one`'s account at its site: its heroes as `slots()` says them, and the last writer. */
async function inCloud(one) {
  const { token } = JSON.parse(one.disk.get('last-stand.cloud.v1'));
  const ask = (path) => realFetch(`${base}/saves/save${path}`, { headers: { authorization: `Bearer ${token}`, origin: one.origin } });
  const { parts } = await (await ask('')).json();
  const heroes = [];
  for (const hero of ['mage', 'ranger', 'warrior']) {
    if (!parts[`hero.${hero}`]) continue;
    const value = JSON.parse(gunzipSync(Buffer.from(await (await ask(`/hero.${hero}`)).arrayBuffer())));
    if (value[profileKey(hero)]) heroes.push(`${hero} ${carried(value[profileKey(hero)])}`);
  }
  return heroes.join(', ') || '-';
}

/** A device with a new account whose slot 1, a mage with 3 pieces, is the cloud save. */
async function withCloudSave() {
  const a = await newDevice();
  a.bank('mage', 3);
  await a.as().signUpWithPasskey();
  await a.as().linkByUpload(1);
  assert.equal(await inCloud(a), 'mage 3');
  return a;
}

/** Another device of `a`'s account, signed in by a code, its save come down. */
async function another(a) {
  const { code } = await a.as().makeLinkCode();
  const b = await newDevice();
  await b.as().signInWithCode(code);
  await b.as().linkByDownload();
  assert.equal(b.as().cloudStatus().status, 'synced');
  return b;
}

beforeEach(() => {
  mkdirSync(DATA, { recursive: true });
  links = [];
  google = null;
  mock.method(console, 'log', () => { /* the service's own */ });
});

afterEach(() => {
  for (const one of links) one.close();
  server?.closeAllConnections?.();
  server?.close();
  google?.close();
  globalThis.fetch = realFetch;
  mock.restoreAll();
  // (the folder this test made, and nothing else)
  rmSync(DATA, { recursive: true, force: true });
});

// --- the first sign-in -----------------------------------------------------------------------------------------
const TAKEN = [['mage', 1], ['ranger', 2], ['warrior', 3]];
for (const taken of [1, 2, 3]) {
  test(`with ${taken} of 3 slots taken, each of them goes up as the cloud save, and none is lost`, async () => {
    await serve();
    for (let chosen = 1; chosen <= taken; chosen++) {
      const one = await newDevice();
      TAKEN.slice(0, taken).forEach(([hero, slot]) => one.bank(hero, slot, slot));
      await one.as().signUpWithPasskey();
      assert.deepEqual(await one.as().linkPlan(), { cloudHeroes: [], filled: [1, 2, 3].slice(0, taken) });
      await one.as().linkByUpload(chosen);
      const held = (slot) => (slot <= taken ? TAKEN[slot - 1].join(' ') : '-');
      const others = [1, 2, 3].filter((slot) => slot !== chosen).map(held);
      assert.equal(one.slots(), [held(chosen), ...others].join(' | '), `slot ${chosen} chosen`);
      assert.equal(await inCloud(one), held(chosen));
      assert.equal(one.as().saveSlot(), 1);
    }
  });

  test(`with ${taken} of 3 slots taken, the account's save comes down and only a third one is pushed out`, async () => {
    await serve();
    const a = await withCloudSave();
    const { code } = await a.as().makeLinkCode();
    const b = await newDevice();
    TAKEN.slice(0, taken).forEach(([, slot]) => b.bank('ranger', slot + 4, slot));
    await b.as().signInWithCode(code);
    assert.deepEqual((await b.as().linkPlan()).cloudHeroes, ['mage']);
    assert.equal(b.as().downloadOrder().lost, taken === 3 ? 3 : 0);
    await b.as().linkByDownload();
    assert.equal(b.slots(), ['mage 3', 'ranger 5', taken > 1 ? 'ranger 6' : '-'].join(' | '));
    assert.equal(await inCloud(a), 'mage 3');
  });
}

// --- no link, and links that drop ------------------------------------------------------------------------------
test('played with no link, a hero is kept here, said to be offline, and goes up when the link is back', async () => {
  await serve();
  const a = await withCloudSave();
  a.link.fail('down');
  a.bank('mage', 2);
  assert.equal((await a.sync()).status, 'offline');
  await a.open();
  a.bank('mage', 1);
  assert.equal((await a.sync()).status, 'offline');
  assert.equal(a.slots(), 'mage 6 | - | -');
  a.link.fail(null);
  assert.equal((await a.sync()).status, 'synced');
  assert.equal(await inCloud(a), 'mage 6');
  assert.deepEqual(a.seen.asked, []);
});

for (const how of ['asking', 'unheard']) {
  test(`a link dropped as a hero goes up (${how}), then more play: all of it goes up, nothing is asked`, async () => {
    await serve();
    const a = await withCloudSave();
    a.bank('mage', 2);
    a.link.fail(how, /^PUT /);
    assert.equal((await a.sync()).status, 'offline');
    assert.equal(await inCloud(a), how === 'unheard' ? 'mage 5' : 'mage 3');
    a.link.fail(null);
    a.bank('mage', 1);
    assert.equal((await a.sync()).status, 'synced');
    assert.deepEqual(a.seen.asked, []);
    assert.equal(await inCloud(a), 'mage 6');
    assert.equal(a.slots(), 'mage 6 | - | -');
  });
}

test('a write that went up unheard is known after the game is opened again', async () => {
  await serve();
  const a = await withCloudSave();
  a.bank('mage', 2);
  a.link.fail('unheard', /^PUT /);
  await a.sync();
  a.link.fail(null);
  await a.open();
  a.bank('mage', 1);
  assert.equal((await a.sync()).status, 'synced');
  assert.deepEqual(a.seen.asked, []);
  assert.equal(await inCloud(a), 'mage 6');
});

test('another device\'s change over a write that went up unheard is still asked about', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  a.bank('mage', 2);
  a.link.fail('unheard', /^PUT /);
  await a.sync();
  a.link.fail(null);
  await b.sync();
  b.bank('mage', 4);
  await b.sync();
  a.bank('mage', 1);
  await a.sync();
  assert.deepEqual(a.seen.asked, ['mage']);
  assert.equal(await inCloud(a), 'mage 9');
  assert.equal(a.slots(), 'mage 6 | - | -');
});

test('a link dropped as a hero comes down leaves the one here whole, says it is offline, and he comes down next', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  a.bank('mage', 4);
  await a.sync();
  b.link.fail('answering', /^GET \/saves\/save\/hero/);
  assert.equal((await b.sync()).status, 'offline');
  assert.equal(b.slots(), 'mage 3 | - | -');
  b.link.fail(null);
  assert.equal((await b.sync()).status, 'synced');
  assert.equal(b.slots(), 'mage 7 | - | -');
  assert.equal(await inCloud(a), 'mage 7');
});

// --- devices out of step ---------------------------------------------------------------------------------------
test('different heroes changed on two devices sync with no question', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  a.bank('mage', 1);
  b.bank('ranger', 2);
  for (const one of [a, b, a]) assert.equal((await one.sync()).status, 'synced');
  assert.equal(a.slots(), 'mage 4, ranger 2 | - | -');
  assert.equal(b.slots(), a.slots());
  assert.deepEqual([...a.seen.asked, ...b.seen.asked], []);
});

/** Every hero changed on both `a` and `b` since they last agreed, `b` asked about all three. */
async function allOutOfStep() {
  const a = await withCloudSave();
  a.bank('ranger', 1);
  a.bank('warrior', 1);
  await a.sync();
  const b = await another(a);
  for (const hero of ['mage', 'ranger', 'warrior']) {
    a.bank(hero, 1);
    b.bank(hero, 5);
  }
  await a.sync();
  await b.sync();
  assert.deepEqual(b.seen.asked, ['mage', 'warrior', 'ranger']);
  return { a, b };
}

test('three heroes changed on both devices: each copy not kept is kept in a slot, none is lost', async () => {
  await serve();
  const { a, b } = await allOutOfStep();
  const went = [];
  for (const keep of ['cloud', 'here', 'cloud']) {
    const [conflict] = b.as().pendingConflicts();
    const told = b.as().slotForCopy(conflict);
    went.push(await b.as().resolve(conflict, keep));
    assert.equal(went.at(-1), told);
  }
  assert.deepEqual(went, [2, 2, 2]);
  assert.equal(b.slots(), 'mage 4, ranger 2, warrior 6 | mage 8, ranger 6, warrior 2 | -');
  assert.equal(await inCloud(a), 'mage 4, ranger 2, warrior 6');
});

test('a slot of the player\'s own takes no copy, nor does one he has played since a copy went there', async () => {
  await serve();
  const { b } = await allOutOfStep();
  b.bank('ranger', 9, 3);
  assert.equal(await b.as().resolve(b.as().pendingConflicts()[0], 'here'), 2);
  b.bank('mage', 1, 2);
  // (both slots his own now: the dialog says the copy will be lost, before anything is)
  assert.equal(b.as().slotForCopy(b.as().pendingConflicts()[0]), 0);
});

// --- an older build, cached, on the same origin ------------------------------------------------------------------
/** Slot 1's mage saved by a build from before cloud saves: his key alone, unsigned, nothing else told. */
function olderBuildSaves(one, wave) {
  const mage = JSON.parse(one.disk.get(MAGE));
  mage.records.bestWave = wave;
  mage.records.runs += 1;
  mage.saved += 60_000;
  delete mage.sum;
  one.disk.set(MAGE, JSON.stringify(mage));
}
const bestWave = (one) => JSON.parse(one.disk.get(MAGE)).records.bestWave;

test('slot 1 written by an older build goes up as a change made here', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  olderBuildSaves(a, 17);
  await a.open();
  assert.equal((await a.sync()).status, 'synced');
  await b.sync();
  assert.equal(bestWave(b), 17);
  assert.deepEqual(a.seen.asked, []);
});

test('slot 1 written by an older build while another device played on is asked about, never overwritten', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  b.bank('mage', 2);
  await b.sync();
  olderBuildSaves(a, 17);
  await a.open();
  await a.sync();
  assert.deepEqual(a.seen.asked, ['mage']);
  assert.equal(bestWave(a), 17);
  assert.equal(await inCloud(a), 'mage 5');
});

// --- what's been seen --------------------------------------------------------------------------------------------
test('a scene seen on one device is seen on the other', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  assert.equal(b.as().introSeen('forest'), false);
  a.as().seeIntro('forest');
  a.as().discover('ruins');
  await a.sync();
  await b.sync();
  assert.equal(b.as().introSeen('forest'), true);
  assert.match(b.disk.get('last-stand.discovered'), /ruins/);
});

test('scenes seen on both devices since they last synced are joined, and the join goes up at once', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  b.as().seeIntro('crypt');
  await b.sync();
  a.as().seeIntro('forest');
  a.seen.wait = null;
  await a.sync();
  // (the sync that sends the join is set for now, not left to the minute's check)
  assert.ok(a.seen.wait !== null && a.seen.wait <= 0, `the next sync waits ${a.seen.wait} ms`);
  await a.sync();
  await b.sync();
  for (const one of [a, b]) assert.deepEqual(['crypt', 'forest'].map((id) => one.as().introSeen(id)), [true, true]);
  // (joined and sent, there is nothing more to go up)
  for (const one of [a, b]) {
    one.seen.wait = null;
    assert.equal((await one.sync()).status, 'synced');
    assert.equal(one.seen.wait, null);
  }
});

// --- previews, and deleting ----------------------------------------------------------------------------------------
test('production copied into a preview replaces the preview\'s save, and production stays as it was', async () => {
  await serve();
  const a = await withCloudSave();
  a.bank('warrior', 2);
  await a.sync();
  const p = await newDevice(PREVIEW);
  p.bank('ranger', 7);
  await p.as().signUpWithPasskey();
  await p.as().linkByUpload(1);
  const { code } = await a.as().makeCopyCode();
  await p.as().copyProduction(code);
  assert.equal(p.slots(), 'mage 3, warrior 2 | - | -');
  assert.equal(await inCloud(p), 'mage 3, warrior 2');
  p.bank('mage', 5);
  assert.equal((await p.sync()).status, 'synced');
  assert.equal(await inCloud(p), 'mage 8, warrior 2');
  assert.equal(await inCloud(a), 'mage 3, warrior 2');
  await assert.rejects(p.as().copyProduction(code), /copy code/);
});

test('the cloud save deleted: this site\'s alone, the heroes stay here and on the other device, both local', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  await a.as().deleteCloudSave();
  assert.equal(await inCloud(a), '-');
  assert.equal(a.slots(), 'mage 3 | - | -');
  assert.equal(a.as().linked(), false);
  assert.equal(a.as().signedIn(), true);
  assert.equal((await b.sync()).status, 'unlinked');
  assert.equal(b.slots(), 'mage 3 | - | -');
  b.bank('mage', 1);
  await b.sync();
  assert.equal(await inCloud(a), '-');
});

test('the account deleted: signed out everywhere, its passkey opens nothing, the heroes stay on each device', async () => {
  await serve();
  const a = await withCloudSave();
  const b = await another(a);
  await a.as().deleteAccount();
  assert.equal(a.as().signedIn(), false);
  assert.equal((await b.sync()).status, 'signedOut');
  for (const one of [a, b]) assert.equal(one.slots(), 'mage 3 | - | -');
  await assert.rejects(a.as().signInWithPasskey(), { status: 401 });
});

// --- Google, end to end ----------------------------------------------------------------------------------------------
async function withGoogle() {
  google = await fakeGoogle();
  await serve({ GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: CLIENT_SECRET, GOOGLE_AUTH_URL: `${google.url}/auth`,
    GOOGLE_TOKEN_URL: `${google.url}/token` });
}

/** `one` sent to Google (its window blocked: this page goes), `sub` consenting there: the address it comes home to. */
async function throughGoogle(one, purpose, sub) {
  assert.deepEqual(await one.as().goToGoogle(purpose, new AbortController().signal), { kind: 'redirect' });
  const asked = new URL(one.seen.went);
  const query = new URLSearchParams({ state: asked.searchParams.get('state'), code: google.consent(asked.href, sub) });
  const answer = await realFetch(`${base}/saves/auth/google/callback?${query}`, { redirect: 'manual' });
  return answer.headers.get('location');
}

test('signed in with Google on two devices: one account, one save; another tab\'s code signs nobody in', async () => {
  await withGoogle();
  const a = await newDevice();
  a.bank('mage', 3);
  assert.equal(await a.as().googleOn(), true);
  const home = await throughGoogle(a, 'signin', 'player');
  // (the address passed on, or opened in another tab: no nonce there)
  const other = await newDevice();
  await other.open(home);
  assert.deepEqual(await other.as().googleLanding(), { kind: 'error', reason: 'expired' });
  assert.equal(other.as().signedIn(), false);
  const again = await throughGoogle(a, 'signin', 'player');
  await a.open(again);
  assert.deepEqual(await a.as().googleLanding(), { kind: 'signedIn' });
  assert.doesNotMatch(a.address, /cloud-google/);
  await a.as().linkByUpload(1);
  const b = await newDevice();
  await b.open(await throughGoogle(b, 'signin', 'player'));
  assert.deepEqual(await b.as().googleLanding(), { kind: 'signedIn' });
  await b.as().linkByDownload();
  assert.equal(b.slots(), 'mage 3 | - | -');
});

test('a passkey alone is told it is the only way in, once; Google linked opens the account when it is lost', async () => {
  await withGoogle();
  const a = await withCloudSave();
  assert.equal(await a.as().backupDue(), true);
  a.as().backupTold();
  assert.equal(await a.as().backupDue(), false);
  await a.open();
  assert.equal(await a.as().backupDue(), false);
  await a.open(await throughGoogle(a, 'link', 'player'));
  assert.deepEqual(await a.as().googleLanding(), { kind: 'linked' });
  // (a new device, with no passkey of the account's)
  const b = await newDevice();
  await b.open(await throughGoogle(b, 'signin', 'player'));
  await b.as().googleLanding();
  assert.deepEqual((await b.as().linkPlan()).cloudHeroes, ['mage']);
  await b.as().linkByDownload();
  assert.equal(await b.as().backupDue(), false);
  await a.as().unlinkGoogle();
  assert.equal(a.as().hasGoogle(), false);
});

test('with Google\'s sign-in off, its buttons stay hidden and no second way in is offered', async () => {
  await serve();
  const a = await withCloudSave();
  assert.equal(await a.as().googleOn(), false);
  assert.equal(await a.as().backupDue(), false);
});
