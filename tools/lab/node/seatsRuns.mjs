// The fights of `lab seats`, each played through as a room plays one: a wave held and measured, Continue, the boss's
// wave, Bank, everyone told it's over. What is measured is read off every seat's own counts (seat.mjs).
import { setTimeout as sleep } from 'node:timers/promises';
import { FAR_EVERY, NEAREST } from '../../../src/net/villageReports.ts';
import { UNSEEN_MS } from '../../../src/net/unseenReports.ts';
import { phaseOf, REPORTS } from './seatPlay.mjs';
import { COMBAT_HZ } from '../../../src/net/timeline.ts';
import { SeatsRoom, seatId } from './seatsRoom.mjs';

/** the wave measured: the one before a boss's */
const WAVE = 4;
/** a wave is fought this long before the measure begins, and the boss's this long before it's ended (s) */
const SETTLE_S = 3;
const BOSS_S = 4;
/** the harness itself this late (ms, 99% of its turns) measured nothing */
const MOST_LATE = 40;
const CLASSES = ['mage', 'warrior', 'ranger', 'mage'];

const range = (from, to) => Array.from({ length: to - from }, (_, i) => seatId(from + i));

/**
 * The groups of a mode in a room of `size`: each its heroes and mob players, all others walking the village.
 * `led`: no server, the fight run by its leader's own game.
 */
export const MODES = {
  coop: {
    title: 'co-op, two groups of four, the rest in the village',
    groups: () => [
      { biome: 'crypt', heroes: range(0, 4), mobs: [] },
      { biome: 'forest', heroes: range(4, 8), mobs: [] },
    ],
  },
  // (the game holds a village's duel to four people, whatever the room's size: main.ts's "Four heroes per duel")
  duel: {
    title: 'a rack duel, two against two',
    duel: true,
    seats: () => 4,
    groups: () => [{ biome: 'crypt', heroes: range(0, 4), mobs: [] }],
  },
  one: {
    title: 'Versus, one hero against the rest',
    groups: (size) => [{ biome: 'crypt', heroes: range(0, 1), mobs: range(1, size) }],
  },
  four: {
    title: 'Versus, four heroes against the rest',
    groups: (size) => [{ biome: 'forest', heroes: range(0, 4), mobs: range(4, size) }],
  },
  led: {
    title: 'Versus, four heroes against the rest, no server: the leader\'s game runs it',
    led: true,
    groups: (size) => [{ biome: 'forest', heroes: range(0, 4), mobs: range(4, size) }],
  },
};

/** The start of a group's fight, as the room's host says it. */
export function startOf({ biome, heroes, mobs }, key, { wave = WAVE, duel = false } = {}) {
  const parts = [[0, 0], [1, 1], [2, 0], [3, 1]];
  return {
    t: 'fight', biome, wave, seed: 117, training: false,
    party: heroes.map((id, slot) => [id, slot, CLASSES[slot]]),
    ...(mobs.length ? { versus: { key, mobs: mobs.map((id) => [id, `Mob ${id.slice(-2)}`]) } } : {}),
    ...(duel ? { duel: { ground: biome, aSide: 2, wins: 3, gear: false, parts } } : {}),
  };
}

/** Each player's plan in a group's fight on server `fs` (or led by its first hero's game). */
export function plansOf({ heroes, mobs, fs = '', key, shown }, { hold, last, duel }) {
  const party = [...heroes, ...mobs];
  return Object.fromEntries(party.map((id) => {
    const place = heroes.indexOf(id);
    const plan = {
      kind: place < 0 ? 'mob' : 'hero', key, fs, party, leader: heroes[0], hold, last,
      shown: shown.includes(id), drawn: heroes,
    };
    if (!duel) return [id, plan];
    const rivals = heroes.filter((_, slot) => slot % 2 !== place % 2);
    return [id, { ...plan, kind: 'fighter', side: place % 2, rivals }];
  }));
}

/** The village's own: everyone in no group, hearing each other and not those away. */
export function villagers(ids, away) {
  const home = ids.filter((id) => !away.has(id));
  const partners = ids.map((id) => ({ id, fighting: away.has(id), away: false, phase: phaseOf(id) }));
  return Object.fromEntries(home.map((id) => [id, {
    kind: 'villager', shown: id === home[0], drawn: home, partners: partners.filter((partner) => partner.id !== id),
  }]));
}

/** A group's fight begun: its server told, and every game in once it's heard the world (the duel's: at once). */
export async function begin(room, host, group, { duel = false, led = false, wave } = {}) {
  const party = [...group.heroes, ...group.mobs];
  const start = startOf(group, group.key, { duel, wave });
  const scout = group.heroes[0];
  const since = room.words.length;
  if (led) await room.to(scout, 'lead', { start, party });
  else await room.to(host, 'send', { ch: 'ctl', d: start, to: group.fs });
  if (duel) await sleep(1500);
  return { since, party, scout };
}

/** Every game of the group in the fight. */
export async function allIn(room, group, { since, party, scout }, { duel = false, led = false } = {}) {
  const isWorld = (word) => word.heard === scout && word.t === 'world';
  if (!duel && !led) await room.word('the first world', isWorld, { since });
  const inrun = { t: 'inrun' };
  const others = led ? party.filter((id) => id !== scout) : party;
  await Promise.all(others.map((id) => room.to(id, 'send', led
    ? { ch: 'ctl', d: { expedition: group.key, packet: inrun }, to: [scout] }
    : { ch: 'ctl', d: inrun, to: group.fs })));
}

/** Who should hear whose reports: a player's group, or the village's others. */
function hearersOf(id, groups, ids, duel) {
  if (duel) return ids.filter((other) => other !== id);
  const mine = groups.find(({ heroes, mobs }) => heroes.includes(id) || mobs.includes(id));
  const away = new Set(groups.flatMap(({ heroes, mobs }) => [...heroes, ...mobs]));
  const near = mine ? [...mine.heroes, ...mine.mobs] : ids.filter((other) => !away.has(other));
  return near.filter((other) => other !== id);
}

const sum = (values) => values.reduce((total, value) => total + value, 0);
const middle = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** The time `share` of the reports came within (ms). */
function within(buckets, share) {
  const total = sum(buckets);
  let seen = 0;
  const at = buckets.findIndex((count) => {
    seen += count;
    return seen >= total * share;
  });
  return Math.max(0, at);
}

/** How many of the reports each player should have heard he did. */
function delivery(seats, groups, ids, duel) {
  let heard = 0;
  let expected = 0;
  const missing = [];
  const toSome = new Map(seats.map((seat) => [seat.id, seat.toSome]));
  for (const { id, reports } of seats) {
    const from = new Map(reports);
    for (const other of hearersOf(id, groups, ids, duel)) {
      const { first, last, count } = from.get(other) ?? { first: 0, last: -1, count: 0 };
      const notHis = toSome.get(other).filter(([number, to]) => number >= first && number <= last && !to.includes(id));
      heard += count;
      expected += last - first + 1 - notHis.length;
      if (!count) missing.push(`${other} to ${id}`);
    }
  }
  return { heard, expected, lost: expected - heard, missing };
}

/** The corrections every shown seat's copies took: how many a minute of a copy shown, and how large (cm). */
function correctionsOf(seats, kind) {
  const shown = seats.filter((seat) => seat.shown).map((seat) => seat.shown);
  const sizes = shown.flatMap(({ corrections }) => corrections[kind]);
  const minutes = sum(shown.map(({ seconds }) => seconds[kind])) / 60;
  return { rate: minutes ? sizes.length / minutes : 0, middle: middle(sizes) * 100, most: Math.max(0, ...sizes) * 100 };
}

/** What a stretch of the fight came to, from every seat's counts and the two servers' own. */
export function measure({ seats, late }, before, after, { groups, ids, duel, host }) {
  const seconds = middle(seats.map((seat) => seat.seconds));
  const fighting = new Set(groups.flatMap(({ heroes, mobs }) => [...heroes, ...mobs]));
  const told = seats.filter(({ id }) => fighting.has(id));
  const hostSeat = seats.find(({ id }) => id === host);
  const buckets = seats[0].transit.map((_, ms) => sum(seats.map(({ transit }) => transit[ms])));
  const between = (after.at - before.at) / 1000;
  const cpu = (server) => (after[server].ms - before[server].ms) / between;
  // (a sample a second a room: those of this stretch alone, not of the battleground's build)
  const steps = after.service.rooms.flatMap((kept) => kept.slice(-Math.floor(between)));
  return {
    seconds, late, ...delivery(seats, groups, ids, duel),
    transit: [0.5, 0.95, 0.99].map((share) => within(buckets, share)),
    worlds: Math.min(...told.map((seat) => seat.worlds / seat.seconds)),
    gap: Math.max(...told.map(({ worldGap }) => worldGap)),
    partners: correctionsOf(seats, 'partners'), foes: correctionsOf(seats, 'foes'),
    up: hostSeat.up.bytes / hostSeat.seconds / 1000, upMessages: hostSeat.up.messages / hostSeat.seconds,
    othersUp: middle(seats.filter((seat) => seat !== hostSeat).map(({ up }) => up.bytes)) / seconds / 1000,
    down: Math.max(...seats.map(({ down }) => down.bytes)) / seconds / 1000,
    fanOut: sum(seats.map(({ down }) => down.messages)) / seconds,
    fightUp: (after.relay.fightBytes - before.relay.fightBytes) / between / 1000,
    relay: cpu('relay'), service: cpu('service'),
    leader: Math.max(...seats.map((seat) => seat.fightMs / seat.seconds)),
    step: Math.max(0, ...steps.map(([, , p90]) => p90)),
    memory: [after.relay.rss, after.service.rss].map((bytes) => bytes / 1e6),
  };
}

/** What is wrong with a run's figures (none: nothing). */
function problemsOf(result, seats, groups, duel) {
  const problems = [];
  const late = Math.round(result.late);
  if (late > MOST_LATE) problems.push(`the harness ran ${late} ms late: this PC is too busy to measure`);
  if (result.lost) problems.push(`${result.lost} of ${result.expected} reports never came`);
  const [first] = result.missing;
  if (first) problems.push(`${result.missing.length} players never heard another, first ${first}`);
  if (duel) return problems;
  const dedicated = groups.some(group => group.fs);
  if (dedicated && !(result.fightUp > 0)) problems.push('no fight server traffic measured');
  const minimum = dedicated ? COMBAT_HZ - 2 : 19;
  if (result.worlds < minimum) problems.push(`a player heard ${result.worlds.toFixed(1)} snapshots a second`);
  for (const { id, turns } of seats) {
    const mine = groups.some(({ heroes, mobs }) => heroes.includes(id) || mobs.includes(id));
    const { clear = 0, next = 0, over = 0 } = turns;
    if (mine && (clear !== 2 || next !== 1 || over !== 1)) {
      problems.push(`${id} heard ${clear} waves cleared, ${next} begun and ${over} ends: 2, 1 and 1 were told`);
    }
    if (!mine && clear + next + over) problems.push(`${id}, in the village, heard a group's fight`);
  }
  return problems;
}

/** The messages a second the relay has to send for every report to reach whom it's for. */
function askedOf(ids, groups, duel) {
  const mobs = new Set(groups.flatMap((group) => group.mobs));
  const heroes = new Set(groups.flatMap((group) => group.heroes));
  return sum(ids.map((id) => {
    const hears = hearersOf(id, groups, ids, duel).length;
    if (mobs.has(id)) return hears * 1000 / UNSEEN_MS;
    if (duel || heroes.has(id)) return hears * COMBAT_HZ;
    const near = Math.min(NEAREST, hears);
    return near * REPORTS + (hears - near) * REPORTS / FAR_EVERY;
  }));
}

/** One room's fight of `mode` with `size` seats, measured for `seconds`: its figures and what was wrong. A relay that
 *  can't carry the room never gets to its end: it has no figures, and says so. */
export async function playRun({ mode, size, seconds, link, canary }) {
  const { groups: groupsOf, duel = false, led = false, seats: seatsOf, title } = MODES[mode];
  const seated = seatsOf?.(size) ?? size;
  const groups = groupsOf(size).map((group, n) => ({
    ...group, key: `group${n}`, shown: [group.heroes.at(-1), group.mobs.at(-1)].filter(Boolean),
  }));
  const scouts = groups.map(({ heroes }) => heroes[0]);
  const host = seatId(0);
  const dropping = canary ? seatId(seated - 1) : null;
  const room = await SeatsRoom.open({ size: seated, max: size, link, scouts, dropping });
  const run = { mode, title, size, seated, asked: askedOf(room.ids, groups, duel), result: null };
  try {
    if (!led) for (const [n, group] of groups.entries()) group.fs = await room.askServer(host, n);
    const fought = new Set(groups.flatMap(({ heroes, mobs }) => [...heroes, ...mobs]));
    const plans = { hold: SETTLE_S + seconds + 2, last: WAVE + 1, duel };
    await room.play(villagers(room.ids, fought));
    const since = room.words.length;
    for (const group of groups) {
      const begun = await begin(room, host, group, { duel, led });
      await room.play(plansOf(group, plans));
      await allIn(room, group, begun, { duel, led });
    }
    await sleep(3500 + SETTLE_S * 1000);
    await room.all('begin');
    const before = await room.servers.read();
    await sleep(seconds * 1000);
    const [read, after] = await Promise.all([room.read(), room.servers.read()]);
    const result = measure(read, before, after, { groups, ids: room.ids, duel, host });
    if (!duel) {
      await Promise.all(groups.map(({ key, heroes }) => {
        const isOver = (word) => word.heard === heroes[0] && word.t === 'over';
        return room.word(`${key}'s end`, isOver, { since, within: 60_000 });
      }));
      await sleep(500);
    }
    const end = await room.read();
    const problems = problemsOf(result, end.seats, groups, duel);
    if (after.service.failed.length) problems.push(...after.service.failed);
    return { ...run, result, problems };
  } catch (error) {
    return { ...run, problems: [`not carried: ${error.message}`] };
  } finally {
    room.close();
  }
}
