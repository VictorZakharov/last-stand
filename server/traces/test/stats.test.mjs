// The player stats (stats.mjs): what a heartbeat may hold, how beats add up to players, minutes, sessions and who
// is online, live apart from test builds, what's kept across a start and for how long, and the limits on what one
// address can add. The sums on a clock of the test's own; the routes through the service on a port of its own.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOM_EVENTS, checkBeat, checkRoomEvent, dayOf, statsLimits, statsService } from '../stats.mjs';
import { storeFile } from '../store.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const DATA = join(ROOT, '.tmp', `stats-test-${process.pid}`);
const LIVE = 'https://last-stand.cc';
const PREVIEW = 'https://pr-1.ls.wellscoped.dev';
const TOKEN = 'test-token';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** noon UTC on a day, so a few hours either way stay on it */
const NOON = Date.parse('2026-11-20T12:00:00Z');
const quiet = () => {};
let server, base;

/** An id as the game makes one: 16 random bytes, base64url. */
const idOf = (n) => Buffer.from(String(n).padStart(16, '0')).toString('base64url');
const beatOf = (n, extra = {}) => ({ id: idOf(n), where: 'lobby', coop: false, start: false, first: false, ...extra });

/** the services the tests made, each closed at the end (an open database can't be deleted on Windows) */
const made = [];

/** A stats service in a folder of its own, on a clock the test moves. */
function service(folder, clock, overrides = {}) {
  const settings = { data: folder, trusted: new Set(['10.0.0.77']), stats: { ...statsLimits({}), ...overrides } };
  const stats = statsService(settings, { log: quiet, clock: () => clock.now });
  made.push(stats);
  return stats;
}

/** What `sql` reads from the database a folder's services keep, read as another process would. */
function kept(folder, sql, ...values) {
  const db = new DatabaseSync(storeFile(folder), { readOnly: true });
  try {
    return db.prepare(sql).all(...values);
  } finally {
    db.close();
  }
}

let folders = 0;
const freshFolder = () => {
  const folder = join(DATA, `unit-${folders++}`);
  mkdirSync(folder, { recursive: true });
  return folder;
};

before(async () => {
  mkdirSync(DATA, { recursive: true });
  const { start } = await import('../traces.mjs');
  server = await start(0, {
    DATA: join(DATA, 'service'), TRACES_TOKEN: TOKEN, ORIGINS: `${LIVE},https://pr-*.ls.wellscoped.dev`,
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  for (const stats of made) stats.close();
  await new Promise((resolve) => server ? server.close(resolve) : resolve());
  // (the folder this test made, and nothing else)
  rmSync(DATA, { recursive: true, force: true });
});

test('a heartbeat holds an id, a place and three flags, and nothing else', () => {
  assert.deepEqual(checkBeat(beatOf(1, { coop: true })).beat, beatOf(1, { coop: true }));
  assert.equal(checkBeat({ id: idOf(1), where: 'fight' }).beat.start, false, 'a flag left out is false');
  assert.match(checkBeat({ ...beatOf(1), name: 'Ann' }).error, /no field name/, 'nothing can ride along');
  assert.match(checkBeat({ ...beatOf(1), id: 'short' }).error, /no id/);
  assert.match(checkBeat({ ...beatOf(1), where: 'shop' }).error, /no such place/);
  assert.match(checkBeat({ ...beatOf(1), coop: 'yes' }).error, /coop/);
  assert.match(checkBeat([beatOf(1)]).error, /not an object/);
  // signed in: the account's play id, the browser's own beside it as `was`
  assert.deepEqual(checkBeat(beatOf(1, { was: idOf(2) })).beat, beatOf(1, { was: idOf(2) }));
  assert.equal('was' in checkBeat(beatOf(1)).beat, false, 'no `was` signed out');
  assert.match(checkBeat(beatOf(1, { was: 'short' })).error, /no browser id/);
  assert.match(checkBeat(beatOf(1, { was: idOf(1) })).error, /no browser id/, 'never the id itself');
});

/** An account's play id (as the saves service makes one, shaped as a browser's id) and its browsers' ids. */
const ACCOUNT = 100;
const PHONE = 101;
const PC = 102;
/** A signed-in beat: the account's id, the browser's own as `was`. */
const signedIn = (browser, extra = {}) => beatOf(ACCOUNT, { was: idOf(browser), ...extra });

test('a signed-in player counts once a day over all their devices, the browser played before signing in too', async () => {
  const clock = { now: NOON };
  const stats = service(freshFolder(), clock);
  await stats.load();
  // the phone, new, plays signed out, then signs in; the PC plays signed in all along
  stats.take(beatOf(PHONE, { start: true, first: true }), LIVE, '10.0.0.1');
  clock.now += 20_000;
  stats.take(signedIn(PHONE), LIVE, '10.0.0.1');
  clock.now += 40_000;
  stats.take(signedIn(PHONE), LIVE, '10.0.0.1');
  stats.take(signedIn(PC, { start: true }), LIVE, '10.0.0.2');
  const today = stats.read(1).days[0].live;
  assert.equal(today.players, 1, 'one account: one player, not the phone, the PC and the account');
  assert.equal(today.minutes, 2, "the minute the phone counted is not counted again as the account's");
  assert.equal(today.sessions, 2);
  assert.equal(today.newPlayers, 1, "a new account's first browser is a new player");
  assert.deepEqual(stats.read(1).online, { live: 1, test: 0 });
  const slot = Math.floor((clock.now % DAY) / (5 * MINUTE));
  assert.equal(today.online[slot], 1, 'one online in the slot');
  // a player signed out on a third browser is one more, as before
  stats.take(beatOf(103), LIVE, '10.0.0.3');
  assert.equal(stats.read(1).days[0].live.players, 2);
});

test('a browser signing in to an account seen before takes back its new player, and its past days fold in', async () => {
  const clock = { now: NOON - 3 * DAY };
  const stats = service(freshFolder(), clock);
  await stats.load();
  // the account played on the PC three days ago; the phone played signed out yesterday; today a new browser (the
  // phone's stats turned off and on: a new id) signs in
  stats.take(signedIn(PC, { first: true }), LIVE, '10.0.0.2');
  clock.now = NOON - DAY;
  stats.take(beatOf(PHONE, { first: true }), LIVE, '10.0.0.1');
  clock.now = NOON;
  stats.take(beatOf(104, { first: true }), LIVE, '10.0.0.1');
  assert.equal(stats.read(1).days[0].live.newPlayers, 1);
  stats.take(signedIn(104), LIVE, '10.0.0.1');
  assert.equal(stats.read(1).days[0].live.newPlayers, 0, 'a known account on a new browser is no new player');
  assert.deepEqual(stats.read(1).active.live, { day: 1, week: 2, month: 2 }, "yesterday's phone not yet signed in");
  stats.take(signedIn(PHONE), LIVE, '10.0.0.1');
  assert.deepEqual(stats.read(1).active.live, { day: 1, week: 1, month: 1 }, "its days are the account's now");
  const days = stats.read(4).days.map((day) => day.live.players);
  assert.deepEqual(days, [1, 0, 1, 1], 'each day that played still counts its one player');
  assert.equal(stats.read(4).days[2].live.newPlayers, 1, "a past day's new player stays: only today's is known new");
});

test("a fold adds no player and keeps nothing of the pair: no browser's hash left beside the account's", async () => {
  const folder = freshFolder();
  const clock = { now: NOON };
  const stats = service(folder, clock, { idsPerAddress: 3 });
  await stats.load();
  stats.take(beatOf(PHONE), LIVE, '10.0.0.1');
  stats.take(signedIn(PHONE), LIVE, '10.0.0.1');
  const ids = kept(folder, 'SELECT id FROM stat_ids WHERE day = ? AND kind = ?', dayOf(NOON), 'live');
  assert.equal(ids.length, 1, "the account's hash alone");
  // a browser id never seen folds nothing: the account's id is new, and held to the address's new ids
  assert.equal(stats.take(beatOf(200, { was: idOf(201) }), LIVE, '10.0.0.1'), true);
  assert.equal(stats.take(beatOf(202, { was: idOf(203) }), LIVE, '10.0.0.1'), true);
  assert.equal(stats.take(beatOf(204, { was: idOf(205) }), LIVE, '10.0.0.1'), false, 'one new id too many');
  assert.equal(stats.read(1).days[0].live.players, 3);
  // a test build's browser never folds into production's account
  stats.take(beatOf(PC), PREVIEW, '10.0.0.4');
  stats.take(signedIn(PC), LIVE, '10.0.0.4');
  assert.equal(stats.read(1).days[0].test.players, 1);
});

test('beats add up to players, minutes once a minute, sessions, new players and who is online', async () => {
  const clock = { now: NOON };
  const stats = service(freshFolder(), clock);
  await stats.load();
  // one player for three minutes, from the start of a page's session, in a fight for the last one, in co-op
  stats.take(beatOf(1, { start: true, first: true }), LIVE, '10.0.0.1');
  clock.now += 20_000;
  stats.take(beatOf(1), LIVE, '10.0.0.1');
  clock.now += 40_000;
  stats.take(beatOf(1), LIVE, '10.0.0.1');
  clock.now += MINUTE;
  stats.take(beatOf(1, { where: 'fight', coop: true }), LIVE, '10.0.0.1');
  // a second player once, and a test build's player
  stats.take(beatOf(2, { start: true }), LIVE, '10.0.0.2');
  stats.take(beatOf(3, { start: true }), PREVIEW, '10.0.0.3');
  const read = stats.read(1);
  const today = read.days[0];
  assert.equal(today.day, dayOf(NOON));
  assert.equal(today.live.players, 2);
  assert.equal(today.live.minutes, 4, 'a beat 20 s after the last adds no minute');
  assert.deepEqual([today.live.fight, today.live.coop], [1, 1]);
  assert.deepEqual([today.live.sessions, today.live.newPlayers], [2, 1]);
  assert.equal(today.test.players, 1, 'a test build counts apart');
  assert.equal(today.live.ids, undefined, 'no id is read back');
  assert.deepEqual(read.online, { live: 2, test: 1 });
  const slot = Math.floor((clock.now % DAY) / (5 * MINUTE));
  assert.equal(today.live.online[slot], 2, 'two online in the slot');
  assert.equal(read.slotMinutes, 5);
  clock.now += 3 * MINUTE;
  assert.deepEqual(stats.read(1).online, { live: 0, test: 0 }, 'no beat for 2 minutes: not online');
});

test('active players by day, week and month count each player once', async () => {
  const clock = { now: NOON - 40 * DAY };
  const stats = service(freshFolder(), clock);
  await stats.load();
  // player 1 every day for 40 days, player 2 ten days ago, player 3 forty days ago only
  stats.take(beatOf(3), LIVE, '10.0.0.3');
  for (let day = 40; day >= 0; day--) {
    clock.now = NOON - day * DAY;
    stats.take(beatOf(1), LIVE, '10.0.0.1');
    if (day === 10) stats.take(beatOf(2), LIVE, '10.0.0.2');
  }
  assert.deepEqual(stats.read(1).active.live, { day: 1, week: 1, month: 2 });
  const read = stats.read(41);
  assert.equal(read.days.length, 41);
  assert.equal(read.days[0].live.players, 2, 'forty days ago: players 1 and 3');
});

test('keeps the sums across a start, the ids only 35 days, the days 400', async () => {
  const folder = freshFolder();
  const clock = { now: NOON - 36 * DAY };
  let stats = service(folder, clock);
  await stats.load();
  stats.take(beatOf(1, { start: true }), LIVE, '10.0.0.1');
  clock.now = NOON;
  stats.take(beatOf(1), LIVE, '10.0.0.1');
  const saltOf = () => kept(folder, "SELECT value FROM kept WHERE key = 'salt'")[0].value;
  const salt = saltOf();
  const todays = kept(folder, 'SELECT id FROM stat_ids WHERE day = ?', dayOf(NOON)).map((row) => row.id);
  assert.equal(todays.length, 1);
  assert.ok(!todays.includes(idOf(1)), 'the id is kept hashed, never as sent');
  stats = service(folder, clock);
  await stats.load();
  assert.equal(saltOf(), salt, 'the salt is made once');
  const read = stats.read(37);
  assert.deepEqual([read.days[0].live.sessions, read.days[0].live.minutes], [1, 1], 'the old day\'s sums stay');
  assert.equal(read.days[0].live.players, 0, 'its ids are gone past 35 days');
  assert.equal(read.days[36].live.players, 1);
  clock.now = NOON + 365 * DAY;
  await stats.prune();
  const left = kept(folder, 'SELECT DISTINCT day FROM stat_days').map((row) => row.day);
  assert.deepEqual(left, [dayOf(NOON)], 'a day past 400 is deleted');
});

test('one address adds at most its new ids a day, and its beats a minute; a trusted one is held to neither', async () => {
  const clock = { now: NOON };
  const stats = service(freshFolder(), clock, { idsPerAddress: 3, beatsPerMinute: 5 });
  await stats.load();
  const counted = [1, 2, 3, 4].map((n) => stats.take(beatOf(n), LIVE, '10.0.0.9'));
  assert.deepEqual(counted, [true, true, true, false], 'a fourth new id from one address is one too many');
  assert.equal(stats.take(beatOf(1), LIVE, '10.0.0.9'), true, 'an id it already has still counts');
  const allowed = Array.from({ length: 6 }, () => stats.allowed('10.0.0.8').ok);
  assert.deepEqual(allowed, [true, true, true, true, true, false]);
  clock.now += MINUTE;
  assert.equal(stats.allowed('10.0.0.8').ok, true, 'a minute later, room again');
  assert.ok(Array.from({ length: 10 }, () => stats.allowed('10.0.0.77').ok).every(Boolean));
  assert.ok([5, 6, 7, 8].every((n) => stats.take(beatOf(n), LIVE, '10.0.0.77')));
});

test("the room events are the game's and the dashboard's, in the same order", () => {
  // (the image is built from this folder alone, so each side keeps its own copy of the list)
  const listIn = (file, start) => {
    const source = readFileSync(join(ROOT, file), 'utf8');
    const list = source.slice(source.indexOf(start), source.indexOf('] as const', source.indexOf(start)));
    return [...list.replace(/\/\*\*[\s\S]*?\*\//g, '').matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
  };
  assert.deepEqual(listIn('src/stats/roomEvents.ts', 'export const ROOM_EVENTS'), [...ROOM_EVENTS]);
  assert.deepEqual(listIn('server/traces/web/src/app/core/models.ts', 'export const ROOM_EVENTS'), [...ROOM_EVENTS]);
});

test('a room event is one of the list, alone: no id, room or name rides along', () => {
  for (const event of ROOM_EVENTS) assert.deepEqual(checkRoomEvent({ e: event }), { event });
  assert.equal(checkRoomEvent({ e: 'nonsense' }).error, 'no such event');
  assert.equal(checkRoomEvent({ e: 'taken', id: 'x' }).error, 'no field id');
  assert.equal(checkRoomEvent({}).error, 'no such event');
  assert.equal(checkRoomEvent([]).error, 'not an object');
  assert.equal(checkRoomEvent(null).error, 'not an object');
});

test('room events add up to a day\'s sums, live apart from test, each at 0 till it comes, pruned', async () => {
  const clock = { now: NOON };
  const folder = freshFolder();
  const stats = service(folder, clock);
  await stats.load();
  for (const event of ['asked', 'taken', 'run-server', 'run-server', 'took-over', 'self']) stats.takeRoom(event, LIVE);
  stats.takeRoom('busy', PREVIEW);
  const [today] = stats.read(1).days;
  assert.deepEqual(Object.keys(today.live.rooms), [...ROOM_EVENTS], 'every event, in the list\'s order');
  assert.deepEqual(
    [today.live.rooms.asked, today.live.rooms.taken, today.live.rooms['run-server'], today.live.rooms['took-over'],
      today.live.rooms.self, today.live.rooms.busy],
    [1, 1, 2, 1, 1, 0],
  );
  assert.equal(today.test.rooms.busy, 1, 'a test build counts apart');
  clock.now += DAY;
  stats.takeRoom('asked', LIVE);
  const [yesterday, now] = stats.read(2).days;
  assert.deepEqual([yesterday.live.rooms.asked, now.live.rooms.asked, now.live.rooms.taken], [1, 1, 0]);
  assert.equal(kept(folder, 'SELECT * FROM stat_rooms').length, 7, 'a line a day, kind and event');
  clock.now += 400 * DAY;
  await stats.prune();
  assert.equal(kept(folder, 'SELECT * FROM stat_rooms').length, 0, 'gone with the days past 400');
});

test('one address sends at most its room events a minute; a trusted one is not held to it', async () => {
  const clock = { now: NOON };
  const stats = service(freshFolder(), clock, { roomEventsPerMinute: 3 });
  await stats.load();
  assert.deepEqual(Array.from({ length: 4 }, () => stats.roomAllowed('10.0.0.5').ok), [true, true, true, false]);
  assert.equal(stats.roomAllowed('10.0.0.6').ok, true, 'another address has its own');
  clock.now += MINUTE;
  assert.equal(stats.roomAllowed('10.0.0.5').ok, true, 'a minute later, room again');
  assert.ok(Array.from({ length: 10 }, () => stats.roomAllowed('10.0.0.77').ok).every(Boolean));
});

test('two copies on one volume count on the same sums: a deploy runs the new beside the old', async () => {
  const folder = freshFolder();
  const clock = { now: NOON };
  const old = service(folder, clock);
  await old.load();
  const fresh = service(folder, clock);
  await fresh.load();
  // a player's beats reach either copy, as the proxy sends them; another player's the new one alone
  old.take(beatOf(1, { start: true, first: true }), LIVE, '10.0.0.1');
  clock.now += 20_000;
  fresh.take(beatOf(1), LIVE, '10.0.0.1');
  fresh.take(beatOf(2, { start: true }), LIVE, '10.0.0.2');
  clock.now += 40_000;
  old.take(beatOf(1), LIVE, '10.0.0.1');
  for (const [name, stats] of [['the old', old], ['the new', fresh]]) {
    const read = stats.read(1);
    const today = read.days[0].live;
    assert.equal(today.players, 2, `${name} copy counts both players`);
    assert.equal(today.minutes, 3, `${name} copy: the first player's beat 20 s on, at the other copy, adds no minute`);
    assert.deepEqual([today.sessions, today.newPlayers], [2, 1], name);
    assert.equal(read.online.live, 2, `${name} copy knows who is online at the other`);
  }
  // a sign-in folded at one copy is the other's too
  fresh.take(beatOf(ACCOUNT, { was: idOf(1) }), LIVE, '10.0.0.1');
  assert.equal(old.read(1).days[0].live.players, 2, 'the browser folded into the account at the other copy');
});

test("takes in the day files kept before the database once, and a day an older copy wrote again isn't counted twice", async () => {
  const folder = freshFolder();
  const files = join(folder, 'stats');
  mkdirSync(files, { recursive: true });
  const online = new Array(288).fill(0);
  online[144] = 3;
  const day = { live: { minutes: 7, fight: 4, coop: 1, sessions: 2, newPlayers: 1, online, ids: ['hashedOne', 'hashedTwo'] } };
  writeFileSync(join(files, 'salt'), 'the-old-salt');
  writeFileSync(join(files, `${dayOf(NOON)}.json`), JSON.stringify(day));
  const clock = { now: NOON };
  let stats = service(folder, clock);
  await stats.load();
  const today = () => stats.read(1).days[0].live;
  assert.deepEqual([today().minutes, today().fight, today().players, today().online[144]], [7, 4, 2, 3]);
  assert.equal(kept(folder, "SELECT value FROM kept WHERE key = 'salt'")[0].value, 'the-old-salt', 'its ids stay its');
  assert.deepEqual(readdirSync(files), [], 'its files are gone once taken in');
  // the old copy, still running beside the new, writes its day again: the next start doesn't count it twice
  writeFileSync(join(files, `${dayOf(NOON)}.json`), JSON.stringify(day));
  stats = service(folder, clock);
  await stats.load();
  assert.equal(today().minutes, 7);
  assert.deepEqual(readdirSync(files), []);
});

/** Posts a beat as the game does: a plain request (a string body), from `origin`. */
const send = (body, origin = LIVE) =>
  fetch(`${base}/traces/beat`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin } });

test('takes a beat from the game\'s pages alone, and reads the sums with the token', async () => {
  const r = await send(beatOf(42, { start: true, first: true }));
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), LIVE);
  assert.equal((await send(beatOf(43), 'https://elsewhere.example')).status, 403);
  assert.equal((await send('not json')).status, 400);
  assert.equal((await send({ ...beatOf(44), name: 'Ann' })).status, 400);
  assert.equal((await send('x'.repeat(600))).status, 413);
  assert.equal((await send(beatOf(45), PREVIEW)).status, 204);
  const count = await fetch(`${base}/traces/online`, { headers: { origin: PREVIEW } });
  assert.equal(count.headers.get('access-control-allow-origin'), PREVIEW);
  assert.deepEqual(await count.json(), { online: 1 }, 'only production players, no other stats or identifiers');
  const elsewhere = await fetch(`${base}/traces/online`, { headers: { origin: 'https://elsewhere.example' } });
  assert.equal(elsewhere.headers.has('access-control-allow-origin'), false);
  assert.equal((await fetch(`${base}/traces/stats`)).status, 401, 'reading needs the token');
  const read = await fetch(`${base}/traces/stats?days=7`, { headers: { authorization: `Bearer ${TOKEN}` } });
  const sums = await read.json();
  assert.equal(sums.days.length, 7);
  assert.deepEqual([sums.days[6].live.players, sums.days[6].live.newPlayers], [1, 1]);
  assert.equal(sums.online.live, 1);
  assert.equal(sums.online.test, 1);
  const tooMany = await fetch(`${base}/traces/stats?days=99999`, { headers: { authorization: `Bearer ${TOKEN}` } });
  assert.equal((await tooMany.json()).days.length, 400, 'at most the days kept');
});

test('takes a room event from the game\'s pages alone, and reads it back in the day\'s sums', async () => {
  const post = (body, origin = LIVE) => fetch(`${base}/traces/room`, {
    method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin },
  });
  const r = await post({ e: 'took-over' });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), LIVE);
  assert.equal((await post({ e: 'taken' }, 'https://elsewhere.example')).status, 403);
  assert.equal((await post('not json')).status, 400);
  assert.equal((await post({ e: 'mystery' })).status, 400);
  assert.equal((await post({ e: 'taken', room: 'ABCD' })).status, 400);
  assert.equal((await post('x'.repeat(100))).status, 413);
  const read = await fetch(`${base}/traces/stats?days=1`, { headers: { authorization: `Bearer ${TOKEN}` } });
  assert.equal((await read.json()).days[0].live.rooms['took-over'], 1);
});
