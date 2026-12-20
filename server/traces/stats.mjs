// Player stats (server/traces/AGENTS.md, Player stats): every game that plays sends a heartbeat here once a minute
// while its tab shows (src/stats), unless its player turned it off, and the dashboard's Players section reads the
// sums: players online over time, daily, weekly and monthly active players, playtime, sessions, new players. Beside
// the traces and the bug reports: the same host, route, process and volume, so no new deploy.
//   POST /traces/beat           a heartbeat as JSON, from the game's own pages               -> 204
//   POST /traces/room           a co-op room's event from its host's game ({ e }: ROOM_EVENTS)   -> 204
//   GET  /traces/stats?days=    the sums of the last `days` days (1 to STATS_KEEP_DAYS), live and test apart (read)
// What a heartbeat holds: a random id the game made for this browser (never an account, a name or an address), where
// the player is (the lobby or a fight), whether in co-op, and whether it starts a page's session or is the browser's
// first ever. A player signed in to cloud saves sends instead the play id the saves service derives from the account
// (server/saves, GET /saves/play-id: an HMAC of its own key, never the account) and the browser's id as `was`: the
// browser's days fold into the account's (`fold`), so one account on a phone and a PC is one player. The id is kept only as a salted hash (the salt made once, on the volume, never sent), and only for
// STATS_ID_DAYS (35: a month's active players need 30), then just the day's sums. No address is written down: the
// limits count in memory alone. Production (last-stand.cc) is counted as `live`, every PR preview, commit build and
// dev server as `test`, apart, so testing never reads as players.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Limiter } from './reports.mjs';
import { openStore, write } from './store.mjs';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** the online count's slots: one every 5 minutes, 288 a day */
const SLOT = 5 * MINUTE;
const SLOTS = DAY / SLOT;
/** a beat this soon after the same id's last adds no minute (the game beats once a minute) */
const SAME_MINUTE = 50_000;
/** an id beaten within this long counts as online now */
const ONLINE_NOW = 2 * MINUTE;
/** the most a heartbeat's JSON may be */
export const BEAT_MAX_BYTES = 512;
/** a heartbeat's id: 16 random bytes, base64url */
const ID = /^[A-Za-z0-9_-]{22}$/;
const WHERE = new Set(['lobby', 'fight']);
const FIELDS = new Set(['id', 'was', 'where', 'coop', 'start', 'first']);
/** What a co-op room's host's game says of its room (src/stats/roomEvents.ts holds the same list): how the room was
 *  opened, what our fight server answered, whose game fought each run, and each switch between the two. Only counted,
 *  a day's sum each: no id, room, name or address comes with one. */
export const ROOM_EVENTS = Object.freeze([
  'self', 'asked', 'taken', 'off', 'busy', 'unanswered', 'retaken', 'lost', 'second-taken', 'second-refused',
  'run-server', 'run-self', 'group-server', 'group-self', 'took-over', 'group-took-over', 'left', 'handed-on',
]);
const ROOM_EVENT = new Set(ROOM_EVENTS);
/** the most a room event's JSON may be */
export const ROOM_EVENT_MAX_BYTES = 64;

/** the sites counted as production's; every other allowed page is a test build */
const LIVE = new Set(['https://last-stand.cc', 'https://www.last-stand.cc']);

/** The stats' limits, from the service's settings (settingsFrom in traces.mjs). */
export function statsLimits(vars) {
  return {
    /** room events from one address in any minute (a host sends a few a run) */
    roomEventsPerMinute: Number(vars.STATS_ROOM_EVENTS_PER_MINUTE ?? 30),
    /** days the sums are kept, and the hashed ids */
    keepDays: Number(vars.STATS_KEEP_DAYS ?? 400),
    idDays: Number(vars.STATS_ID_DAYS ?? 35),
    /** beats from one address in any minute (a household or a LAN party plays from one) */
    beatsPerMinute: Number(vars.STATS_BEATS_PER_MINUTE ?? 60),
    /** new ids from one address in a day: a script making up ids can't inflate the players past it */
    idsPerAddress: Number(vars.STATS_IDS_PER_ADDRESS ?? 20),
    /** ids in a day over every address, which bounds the memory a day's sets take */
    idsPerDay: Number(vars.STATS_IDS_PER_DAY ?? 200_000),
  };
}

/** The UTC day of `ms`, as `2026-11-20`. */
export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

/** A heartbeat's JSON checked: the beat, or why it was refused. */
export function checkBeat(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return { error: 'not an object' };
  for (const key of Object.keys(json)) if (!FIELDS.has(key)) return { error: `no field ${key}` };
  if (typeof json.id !== 'string' || !ID.test(json.id)) return { error: 'no id' };
  if (json.was !== undefined && (typeof json.was !== 'string' || !ID.test(json.was) || json.was === json.id)) {
    return { error: 'no browser id' };
  }
  if (!WHERE.has(json.where)) return { error: 'no such place' };
  for (const flag of ['coop', 'start', 'first']) {
    if (json[flag] !== undefined && typeof json[flag] !== 'boolean') return { error: `${flag} is not true or false` };
  }
  const beat = { id: json.id, where: json.where, coop: !!json.coop, start: !!json.start, first: !!json.first };
  if (json.was) beat.was = json.was;
  return { beat };
}

/** A room event's JSON checked: `{ event }`, or why it was refused. */
export function checkRoomEvent(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return { error: 'not an object' };
  for (const key of Object.keys(json)) if (key !== 'e') return { error: `no field ${key}` };
  if (!ROOM_EVENT.has(json.e)) return { error: 'no such event' };
  return { event: json.e };
}

/**
 * The stats' part of the service: `load` at a start, `allowed` and `take` for each beat, `read` for the dashboard and
 * `prune` (hourly). What's counted is kept in the service's database as each beat comes (`db`, store.mjs; its own,
 * in `settings.data`, when none is given), so a copy started beside this one counts on the same sums. `clock` is the
 * time in ms (a test's own).
 */
export function statsService(settings, { log, clock = Date.now, db = null }) {
  const limits = settings.stats;
  /** the stats' files from before the database: taken in once at a load, then removed */
  const folder = join(settings.data, 'stats');
  /** the slot being filled, and the hashed ids online in it, live and test (this copy's beats: each slot's count is
   *  the most any copy saw) */
  let slot = { key: '', live: new Set(), test: new Set() };
  /** `address day` -> the new ids it sent that day */
  const idsFrom = new Map();
  /** hashed id -> the day it came as a new player (`first`), in memory alone: a browser new today folded into an
   *  account seen before takes its new player back */
  const newIds = new Map();
  const beats = new Limiter([[MINUTE, limits.beatsPerMinute]]);
  const roomEvents = new Limiter([[MINUTE, limits.roomEventsPerMinute]]);
  let salt = '';
  let q = null;
  /** whether this service opened its database itself (a test's), so closes it */
  let owned = false;

  const hash = (id) => createHash('sha256').update(salt).update(id).digest('base64url').slice(0, 16);

  /** The statements the beats and the reads run, prepared once. */
  function prepare() {
    const sql = (text) => db.prepare(text);
    return {
      seen: sql('SELECT 1 FROM stat_ids WHERE kind = ? AND id = ? LIMIT 1'),
      hasToday: sql('SELECT 1 FROM stat_ids WHERE day = ? AND kind = ? AND id = ?'),
      idsToday: sql('SELECT COUNT(*) AS n FROM stat_ids WHERE day = ?'),
      addId: sql('INSERT OR IGNORE INTO stat_ids (day, kind, id) VALUES (?, ?, ?)'),
      foldIds: sql('INSERT OR IGNORE INTO stat_ids (day, kind, id) SELECT day, kind, ? FROM stat_ids WHERE kind = ? AND id = ?'),
      dropIds: sql('DELETE FROM stat_ids WHERE kind = ? AND id = ?'),
      addDay: sql('INSERT OR IGNORE INTO stat_days (day, kind) VALUES (?, ?)'),
      addSums: sql(`UPDATE stat_days SET minutes = minutes + ?, fight = fight + ?, coop = coop + ?, sessions = sessions + ?,
        new_players = new_players + ? WHERE day = ? AND kind = ?`),
      takeBackNew: sql('UPDATE stat_days SET new_players = new_players - 1 WHERE day = ? AND kind = ? AND new_players > 0'),
      online: sql(`INSERT INTO stat_online (day, kind, slot, count) VALUES (?, ?, ?, ?)
        ON CONFLICT (day, kind, slot) DO UPDATE SET count = MAX(count, excluded.count)`),
      last: sql('SELECT at, counted, kind FROM stat_last WHERE id = ?'),
      onlineNow: sql('SELECT kind, COUNT(*) AS n FROM stat_last WHERE at > ? GROUP BY kind'),
      setLast: sql(`INSERT INTO stat_last (id, kind, at, counted) VALUES (?, ?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, at = excluded.at, counted = excluded.counted`),
      dropLast: sql('DELETE FROM stat_last WHERE id = ?'),
      addRoom: sql(`INSERT INTO stat_rooms (day, kind, event, count) VALUES (?, ?, ?, 1)
        ON CONFLICT (day, kind, event) DO UPDATE SET count = count + 1`),
    };
  }

  /** The salt: the one kept, else the one in the old stats folder, else a new one; whichever copy keeps it first. */
  async function loadSalt() {
    let before = '';
    try { before = (await readFile(join(folder, 'salt'), 'utf8')).trim(); } catch { /* none before */ }
    write(db, () => {
      const made = before || randomBytes(32).toString('base64url');
      db.prepare('INSERT OR IGNORE INTO kept (key, value) VALUES (?, ?)').run('salt', made);
    });
    salt = db.prepare('SELECT value FROM kept WHERE key = ?').get('salt').value;
  }

  /** The day files kept before the database (`<day>.json`), taken in once: a day the database has already (one an
   *  older copy wrote again while this one started beside it) is not counted twice. Each file is removed after. */
  async function takeInDayFiles() {
    let names = [];
    try { names = await readdir(folder); } catch { return; }
    for (const name of names) {
      if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(name)) continue;
      try {
        const kept = JSON.parse(await readFile(join(folder, name), 'utf8'));
        write(db, () => takeInDay(name.slice(0, 10), kept));
      } catch (error) {
        log('stats: unreadable', name, error.message);
      }
      await rm(join(folder, name), { force: true });
    }
    await rm(join(folder, 'salt'), { force: true });
  }

  /** One day of an old file into the database, unless the database has that day. */
  function takeInDay(day, kept) {
    if (db.prepare('SELECT 1 FROM stat_days WHERE day = ?').get(day)) return;
    for (const kind of ['live', 'test']) {
      const sums = kept[kind];
      if (!sums) continue;
      const count = (key) => Number(sums[key]) || 0;
      db.prepare(`INSERT INTO stat_days (day, kind, minutes, fight, coop, sessions, new_players)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(day, kind, count('minutes'), count('fight'), count('coop'), count('sessions'), count('newPlayers'));
      (sums.online ?? []).forEach((online, index) => {
        if (online > 0) q.online.run(day, kind, index, online);
      });
      for (const id of sums.ids ?? []) q.addId.run(day, kind, id);
    }
  }

  async function load() {
    await mkdir(settings.data, { recursive: true });
    if (!db) {
      db = openStore(settings.data);
      owned = true;
    }
    q = prepare();
    await loadSalt();
    await takeInDayFiles();
    await prune();
  }

  /** Whether `address` may send a beat now: `{ ok }` or `{ ok: false, why }`, counting it if so. */
  function allowed(address) {
    if (settings.trusted.has(address) || beats.take(address, clock()).ok) return { ok: true };
    return { ok: false, why: 'too many beats from here' };
  }

  /** Whether `address` may send a room event now, counting it if so. */
  function roomAllowed(address) {
    if (settings.trusted.has(address) || roomEvents.take(address, clock()).ok) return { ok: true };
    return { ok: false, why: 'too many room events from here' };
  }

  /** A checked room event from a page at `origin`, added to today's sum. */
  function takeRoom(event, origin) {
    write(db, () => q.addRoom.run(dayOf(clock()), LIVE.has(origin) ? 'live' : 'test', event));
  }

  /** Whether a new id from `address` today may still count (each address and every address have their most). */
  function newIdAllowed(address, today) {
    if (Number(q.idsToday.get(today).n) >= limits.idsPerDay) return false;
    if (settings.trusted.has(address)) return true;
    const key = `${address} ${today}`;
    const from = idsFrom.get(key) ?? 0;
    if (from >= limits.idsPerAddress) return false;
    idsFrom.set(key, from + 1);
    return true;
  }

  /**
   * A signed-in player's browser `was` folded into the account's `id`: every kept day the browser played counts the
   * account in its place (the same player once, never both), who is online and the minute counted move over, and a
   * browser new today takes its new player back when the account played before (today's alone: the days before
   * keep their sums as counted). Nothing is kept of the pair: the days hold the account's hash alone after. Only
   * replaces an id already counted, so it adds no player.
   */
  function fold(was, id, kind, known, today) {
    q.foldIds.run(id, kind, was);
    q.dropIds.run(kind, was);
    const before = q.last.get(was);
    if (before) {
      const mine = q.last.get(id);
      if (!mine || mine.counted < before.counted) {
        q.setLast.run(id, before.kind, Math.max(Number(before.at), Number(mine?.at ?? 0)), before.counted);
      }
      q.dropLast.run(was);
    }
    if (slot[kind].delete(was)) slot[kind].add(id);
    const newOn = newIds.get(was);
    newIds.delete(was);
    if (newOn === today && known) q.takeBackNew.run(newOn, kind);
  }

  /** A checked beat from a page at `origin` and `address`, counted; false if its id was one too many. */
  function take(beat, origin, address) {
    return write(db, () => {
      const now = clock();
      const today = dayOf(now);
      const kind = LIVE.has(origin) ? 'live' : 'test';
      const id = hash(beat.id);
      // (an account's id: whether it played before, asked before its browser's days fold into it)
      const known = beat.was ? !!q.seen.get(kind, id) : false;
      if (beat.was) fold(hash(beat.was), id, kind, known, today);
      if (!q.hasToday.get(today, kind, id)) {
        if (!newIdAllowed(address, today)) return false;
        q.addId.run(today, kind, id);
      }
      const before = q.last.get(id);
      const newMinute = !before || now - Number(before.counted) >= SAME_MINUTE;
      // (a browser made its id just now: a new player, unless it is signed in to an account that played before)
      const isNew = beat.first && !known;
      if (isNew && !beat.was) newIds.set(id, today);
      q.addDay.run(today, kind);
      const minute = newMinute ? 1 : 0;
      q.addSums.run(minute, minute && beat.where === 'fight' ? 1 : 0, minute && beat.coop ? 1 : 0,
        beat.start ? 1 : 0, isNew ? 1 : 0, today, kind);
      q.setLast.run(id, kind, now, newMinute ? now : Number(before.counted));
      const slotIndex = Math.floor((now % DAY) / SLOT);
      const key = `${today} ${slotIndex}`;
      if (slot.key !== key) slot = { key, live: new Set(), test: new Set() };
      slot[kind].add(id);
      q.online.run(today, kind, slotIndex, slot[kind].size);
      return true;
    });
  }

  /** The landing page needs only the live count, without reading any of the dashboard's history. */
  function onlineNow(now = clock()) {
    const online = { live: 0, test: 0 };
    for (const row of q.onlineNow.all(now - ONLINE_NOW)) {
      online[row.kind] = Number(row.n);
    }
    return online;
  }

  /** The dashboard's read: online now, active players by day, week and month, and each of the last `span` days. */
  function read(span) {
    const now = clock();
    const online = onlineNow(now);
    const activeOver = (kind, days) => Number(db.prepare(
      'SELECT COUNT(DISTINCT id) AS n FROM stat_ids WHERE kind = ? AND day > ? AND day <= ?',
    ).get(kind, dayOf(now - days * DAY), dayOf(now)).n);
    const active = {};
    for (const kind of ['live', 'test']) {
      active[kind] = { day: activeOver(kind, 1), week: activeOver(kind, 7), month: activeOver(kind, 30) };
    }
    const first = dayOf(now - (span - 1) * DAY);
    const sums = new Map();
    const sumsOf = (day, kind) => {
      const key = `${day} ${kind}`;
      if (!sums.has(key)) {
        const rooms = Object.fromEntries(ROOM_EVENTS.map((event) => [event, 0]));
        sums.set(key, {
          minutes: 0, fight: 0, coop: 0, sessions: 0, newPlayers: 0, online: new Array(SLOTS).fill(0), players: 0,
          rooms,
        });
      }
      return sums.get(key);
    };
    for (const row of db.prepare('SELECT * FROM stat_days WHERE day >= ?').all(first)) {
      Object.assign(sumsOf(row.day, row.kind), {
        minutes: Number(row.minutes), fight: Number(row.fight), coop: Number(row.coop), sessions: Number(row.sessions),
        newPlayers: Number(row.new_players),
      });
    }
    for (const row of db.prepare('SELECT day, kind, slot, count FROM stat_online WHERE day >= ?').all(first)) {
      sumsOf(row.day, row.kind).online[Number(row.slot)] = Number(row.count);
    }
    for (const row of db.prepare('SELECT day, kind, event, count FROM stat_rooms WHERE day >= ?').all(first)) {
      // (an event a later version dropped from the list isn't shown)
      if (ROOM_EVENT.has(row.event)) sumsOf(row.day, row.kind).rooms[row.event] = Number(row.count);
    }
    const players = 'SELECT day, kind, COUNT(*) AS n FROM stat_ids WHERE day >= ? GROUP BY day, kind';
    for (const row of db.prepare(players).all(first)) sumsOf(row.day, row.kind).players = Number(row.n);
    const list = [];
    for (let back = span - 1; back >= 0; back--) {
      const day = dayOf(now - back * DAY);
      list.push({ day, live: sumsOf(day, 'live'), test: sumsOf(day, 'test') });
    }
    return { now: new Date(now).toISOString(), slotMinutes: SLOT / MINUTE, online, active, days: list };
  }

  /** Drops the ids of days past `idDays` and the days past `keepDays`; forgets what the limits no longer need. */
  async function prune() {
    const now = clock();
    // (a day is past n days once its start is n days ago: every day up to the day n days back)
    const pastKeep = dayOf(now - limits.keepDays * DAY);
    const pastIds = dayOf(now - limits.idDays * DAY);
    write(db, () => {
      for (const table of ['stat_days', 'stat_online', 'stat_ids', 'stat_rooms']) {
        db.prepare(`DELETE FROM ${table} WHERE day <= ?`).run(pastKeep);
      }
      db.prepare('DELETE FROM stat_ids WHERE day <= ?').run(pastIds);
      db.prepare('DELETE FROM stat_last WHERE at < ?').run(now - DAY);
    });
    beats.prune(now);
    roomEvents.prune(now);
    const today = dayOf(now);
    for (const key of idsFrom.keys()) if (!key.endsWith(today)) idsFrom.delete(key);
    for (const [id, day] of newIds) if (day !== today) newIds.delete(id);
  }

  /** Closes the database if this service opened it. */
  const close = () => { if (owned) db.close(); };

  return { load, allowed, take, roomAllowed, takeRoom, onlineNow, read, prune, close };
}
