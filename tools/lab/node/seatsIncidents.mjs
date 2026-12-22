// `lab seats --incidents`: what goes wrong in a full room, one after another in one Versus fight of four heroes: a foe
// handed from one mob player to the next, a player who stops reading, one cut off and back, one cut off for good, the
// host leaving, the fight service lost, and the room's places and the group's reserved seats free again after each.
import { setTimeout as sleep } from 'node:timers/promises';
import { allIn, begin, plansOf } from './seatsRuns.mjs';
import { SeatsRoom, seatId } from './seatsRoom.mjs';

/** how long a slow player reads nothing, and one cut off stays away (ms): within the relay's grace of 8 s */
const SLOW_MS = 4000;
const AWAY_MS = 3000;
/** the relay's grace for a dropped player, and what more it may take to be told (ms) */
const GRACE_MS = 8000;
const TOLD_MS = 3000;
/** how long the fight's server goes without a possessed foe's controls before it lets it go (ms, `CONTROL.lost`) */
const CONTROL_LOST_MS = 3000;
/** the snapshots a second the others must go on hearing */
const LEAST_WORLDS = 18;
/** a fight that is never ended, in this command's time */
const FOREVER_S = 9999;
/** how long a wave's first foes take to be up */
const FOES_RISE_MS = 2500;

/** A full room and its fight, as each incident finds and leaves it. */
class Trouble {
  problems = [];
  /** those out of the room for good, and those who left the fight now on */
  gone = [];
  left = [];

  constructor(room, { size, mobReports }) {
    Object.assign(this, { room, size, mobReports });
    this.host = seatId(0);
    this.fights = 0;
  }

  say(line) { console.log(`  ${line}`); }

  expect(holds, what) {
    if (holds) return;
    this.problems.push(what);
    console.log(`  FAILED: ${what}`);
  }

  /** The four heroes and everyone else against them, on `fs`. */
  async fight(fs) {
    const { room } = this;
    const heroes = room.ids.slice(1, 5);
    const mobs = room.ids.filter((id) => !heroes.includes(id) && !this.gone.includes(id));
    this.left = [];
    this.fights++;
    const group = { biome: 'crypt', key: `run${this.fights}`, heroes, mobs, fs, shown: [] };
    this.group = group;
    const begun = await begin(room, this.host, group, { wave: 3 });
    await room.play(plansOf(group, { hold: FOREVER_S, last: 99, mobReports: this.mobReports }));
    await allIn(room, group, begun);
  }

  /** What the room heard over `ms`: every seat's counts. */
  async over(ms) {
    await this.room.all('begin');
    await sleep(ms);
    return (await this.room.read()).seats;
  }

  /** That the fight's players but `out` heard it all along, and each other whole. */
  steady(seats, out, what) {
    const { heroes, mobs } = this.group;
    const missing = [...out, ...this.left, ...this.gone];
    const others = seats.filter(({ id }) => [...heroes, ...mobs].includes(id) && !missing.includes(id));
    const least = Math.min(...others.map((seat) => seat.worlds / seat.seconds));
    this.expect(least >= LEAST_WORLDS, `${what}: a player heard ${least.toFixed(1)} snapshots a second`);
    const lost = others.flatMap(({ reports }) => reports.filter(([from]) => !out.includes(from)))
      .reduce((sum, [, { first, last, count }]) => sum + last - first + 1 - count, 0);
    this.expect(lost === 0, `${what}: the others lost ${lost} reports`);
    return least;
  }

  /** Mob players still in the fight, the room's host left out. */
  others() {
    return this.group.mobs.filter((id) => id !== this.host && !this.left.includes(id) && !this.gone.includes(id));
  }

  /** That the fight is heard by its heroes (once its first foes are up: making them holds the server a step or two,
   *  and the first second of any run reads 18 snapshots). */
  async fought(what) {
    await sleep(FOES_RISE_MS);
    const seats = await this.over(2000);
    const heroes = seats.filter(({ id }) => this.group.heroes.includes(id));
    const least = Math.min(...heroes.map((seat) => seat.worlds / seat.seconds));
    this.expect(least >= LEAST_WORLDS, `${what}: a hero heard ${least.toFixed(1)} snapshots a second`);
  }

  /** Who possesses which foe now. */
  async heldNow() {
    const held = await this.room.all('held');
    return Object.entries(Object.assign({}, ...held)).filter(([, foe]) => foe !== null);
  }
}

/** A foe let go as its player leaves the fight, taken by another; and one whose controls stop. */
async function handOff(trouble) {
  const { room, group } = trouble;
  // (the first foes have to rise)
  let held = [];
  for (let wait = 0; wait < 30 && held.length < 2; wait++) {
    await sleep(500);
    held = (await trouble.heldNow()).filter(([id]) => id !== trouble.host);
  }
  trouble.expect(held.length >= 2, `only ${held.length} foes were ever possessed`);
  if (held.length < 2) return;
  const letGo = (id, since) => room.word(`foe ${id} let go`, ({ t, d }) => t === 'vsx' && d.id === id, { since });
  const [[leaver, foe], [quiet, second]] = held;
  let since = room.words.length;
  const taker = group.mobs.find((id) => !held.some(([holder]) => holder === id)) ?? held.at(-1)[0];
  await room.to(leaver, 'send', { ch: 'ctl', d: { t: 'returned', key: group.key }, to: group.fs });
  await room.all('stop', () => ({ ids: [leaver] }));
  trouble.left.push(leaver);
  await letGo(foe, since);
  since = room.words.length;
  await room.to(taker, 'send', { ch: 'ctl', d: { t: 'vs?', k: group.key, id: foe }, to: group.fs });
  const taken = await room.word(`foe ${foe} taken again`, (word) => word.t === 'vsy' && word.d.id === foe, { since });
  const began = performance.now();
  await room.all('stop', () => ({ ids: [quiet] }));
  await letGo(second, since);
  const seconds = (performance.now() - began) / 1000;
  const waited = seconds * 1000 > CONTROL_LOST_MS - 500;
  trouble.expect(waited, `a foe was let go ${seconds.toFixed(1)} s after its last controls`);
  const whose = taken.d.by === taker ? 'the asker\'s' : 'another mob player\'s';
  trouble.say(`Possession: a foe let go as its player left was ${whose} next; one whose player went quiet was let go `
    + `after ${seconds.toFixed(1)} s.`);
}

/** A player who stops reading holds up nobody, and hears all he missed once he reads again. */
async function slowPlayer(trouble) {
  const { room } = trouble;
  const [slow] = trouble.others();
  await room.to(slow, 'pause', { on: true });
  const during = await trouble.over(SLOW_MS);
  const least = trouble.steady(during, [slow], 'a slow player');
  await room.to(slow, 'pause', { on: false });
  await sleep(1500);
  const after = (await room.read()).seats.find(({ id }) => id === slow);
  const lost = after.reports.reduce((sum, [, { first, last, count }]) => sum + last - first + 1 - count, 0);
  trouble.expect(lost === 0, `the slow player lost ${lost} reports`);
  trouble.say(`Slow player: read nothing for ${SLOW_MS / 1000} s; the others heard at least ${least.toFixed(1)} `
    + `snapshots a second, and ${lost ? `he lost ${lost} reports` : 'he then heard all he had missed'}.`);
}

/** A player cut off and back within the grace: nobody is told he left; one who stays away is let go after it. */
async function cutOff(trouble) {
  const { room, host } = trouble;
  const [back, away] = trouble.others();
  const since = room.words.length;
  await Promise.all([back, away].map((id) => room.to(id, 'drop')));
  const began = performance.now();
  const during = await trouble.over(AWAY_MS);
  trouble.steady(during, [back, away], 'players cut off');
  await room.to(back, 'back');
  await room.all('begin');
  const left = await room.word('the word that a player is gone', (word) => word.heard === host && word.t === 'leave',
    { since, within: GRACE_MS + TOLD_MS });
  const seconds = (left.at - began) / 1000;
  trouble.expect(left.p === away, `${left.p} was said to have left, not ${away}`);
  const returned = (await room.read()).seats.find(({ id }) => id === back);
  const heard = returned.worlds / returned.seconds;
  trouble.expect(heard >= LEAST_WORLDS, `back in the room, a player heard ${heard.toFixed(1)} snapshots a second`);
  trouble.gone.push(away);
  await room.all('stop', () => ({ ids: [away] }));
  trouble.say(`Cut off: a player back after ${AWAY_MS / 1000} s heard ${heard.toFixed(1)} snapshots a second again and `
    + `nobody was told he left; one who stayed away was let go after ${seconds.toFixed(1)} s.`);
}

/** A full room takes no one more, and a place left is another's at once. */
async function places(trouble) {
  const { room } = trouble;
  const enter = (place) => room.seat([seatId(place)], { host: false }).then(() => '', (error) => error.message);
  const first = await enter(trouble.size);
  const second = await enter(trouble.size + 1);
  trouble.expect(first === '', `the place left was not free: ${first}`);
  trouble.expect(second === 'full', `a player past the room's size was answered "${second || 'come in'}"`);
  trouble.say(`Places: a newcomer took the place left at once, and the next was told the room is ${second}.`);
}

/** The room's host leaves mid-fight: an heir named, the fight unbroken, and the heir's next run on the same server. */
async function hostLeaves(trouble) {
  const { room, group } = trouble;
  const since = room.words.length;
  const watching = trouble.over(3000);
  await room.to(trouble.host, 'leave');
  const isIt = ({ t, p }) => t === 'leave' && p === trouble.host;
  const word = await room.word('the word of the host leaving', isIt, { since });
  const seats = await watching;
  trouble.expect(Boolean(word.host), 'no heir was named');
  const least = trouble.steady(seats, [trouble.host], 'the host leaving');
  trouble.gone.push(trouble.host);
  room.crewOf.delete(trouble.host);
  trouble.host = word.host;
  await trouble.fight(group.fs);
  await trouble.fought('the heir\'s run');
  trouble.say(`Host left: ${word.host} was named, the fight went on at ${least.toFixed(1)} snapshots a second or more, `
    + 'and the heir began the next with the same players.');
}

/** The fight service lost mid-fight: everyone told, and a new service takes the room's next fight. (How the host's
 *  page takes the lost one on is `lab fightservice`'s, which plays real pages.) */
async function serverLost(trouble) {
  const { room, group } = trouble;
  const since = room.words.length;
  const began = performance.now();
  room.servers.lose();
  const isIt = ({ t, p }) => t === 'leave' && p === group.fs;
  const word = await room.word('the word of the server lost', isIt, { since });
  const told = (word.at - began) / 1000;
  await room.servers.serve();
  const fs = await room.askServer(trouble.host);
  trouble.expect(fs !== group.fs, 'the lost server answered');
  await trouble.fight(fs);
  await trouble.fought('the new server\'s fight');
  trouble.say(`Server lost: the room was told after ${told.toFixed(1)} s, and a new service took its next fight.`);
}

/** Every incident in one full room of `size`: what was wrong (none: nothing). */
export async function playIncidents({ size, link, mobReports }) {
  // (the host and every hero and mob told of: whoever is left hears the room's words)
  const scouts = Array.from({ length: size }, (_, place) => seatId(place));
  const room = await SeatsRoom.open({ size, link, scouts });
  const trouble = new Trouble(room, { size, mobReports });
  console.log(`${size} players, Versus, four heroes against the rest, and what goes wrong:`);
  try {
    await trouble.fight(await room.askServer(trouble.host));
    await handOff(trouble);
    await slowPlayer(trouble);
    await cutOff(trouble);
    await places(trouble);
    await hostLeaves(trouble);
    await serverLost(trouble);
  } catch (error) {
    trouble.expect(false, error.message);
  } finally {
    room.close();
  }
  return trouble.problems;
}
