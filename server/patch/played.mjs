// A fight played by a script, for the checks of a save: four heroes who run, strike foes with every kind of blow,
// fall, get up and vote, and mob players who take foes over; or fewer of them, beside AI heroes the fight plays itself.
// What they send follows from the tick and from what the
// fight last said, and is written down, so a fight made again from a save can be sent the very same.
const TICK = 1 / 30;
const HEROES = [['a', 0, 'mage'], ['b', 1, 'ranger'], ['c', 2, 'warrior'], ['d', 3, 'mage']];
const MOBS = [['m', 'Mob one'], ['n', 'Mob two']];

/** what kinds of blow a hero deals in turn: a hit report's fields after its foe (`HitReport` in net/sync.ts), given
 *  the foe's life */
const BLOWS = [
  (life) => [life * 0.3, 0, 0],
  (life) => [life * 0.2, 1, 1, 6, 0, 0],
  (life) => [life * 0.1, 0, 2, 0, 0, 0, 2],
  (life) => [life * 0.1, 0, 2, 0, 0, 0, 0, 1.2],
  () => [0, 0, 0, 0, 0, 0, 0, 0, 0.8],
  () => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 1, 0],
  () => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3],
  () => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1.5],
  (life) => [life, 1, 0, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0.6, 0.4, 5],
];

/** Numbers in turn from a seed. */
function rolls(seed) {
  let at = seed;
  return () => {
    at = (Math.imul(at, 1103515245) + 12345) & 0x7fffffff;
    return at / 0x7fffffff;
  };
}

/** The run they ask for: `players` of the heroes a player's, and `ai` heroes at `aiLevel`. */
export const command = ({ seed = 7, biome = 'crypt', wave = 4, players = HEROES.length, ai, aiLevel } = {}) => ({
  t: 'fight', seed, biome, wave, training: false, party: HEROES.slice(0, players), versus: { key: 'k', mobs: MOBS },
  ...(ai && { ai, aiLevel }),
});
/** everyone in it, its host first */
export const PLAYERS = [...HEROES, ...MOBS].map(([id]) => id);

/** What the players send at each tick. */
export class Script {
  /** `leaves`: the tick hero d leaves at; `sweeps`: every so many ticks, hero a strikes down every foe; `falls`: the tick the
   *  last hero falls at, to lie where he is; `players`: how many of the heroes a player's */
  constructor(seed, { leaves = 0, sweeps = 0, falls = 0, players = HEROES.length } = {}) {
    this.roll = rolls(seed);
    this.heroes = HEROES.slice(0, players);
    this.leaves = leaves;
    this.sweeps = sweeps;
    this.falls = falls;
    this.hits = [0, 0, 0, 0];
  }

  /** the messages before step `tick`, given the last snapshot: `[channel, data, from]`, or `['left', from]` */
  at(tick, snapshot) {
    const said = [];
    if (tick === 0) for (const [id] of [...this.heroes, ...MOBS]) said.push(['ctl', { t: 'inrun' }, id]);
    this.heroes.forEach(([id], slot) => {
      if (slot === 3 && this.leaves && tick >= this.leaves) return;
      const down = this.falls && slot === this.heroes.length - 1 && tick >= this.falls;
      const at = down ? this.falls : tick;
      if (at === tick && down) said.push(['ev', { a: [{ t: 'died' }] }, id]);
      const turn = at * TICK * 0.7 + slot * 1.7, far = 5 + slot * 2 + 3 * Math.sin(at * 0.01 + slot);
      const state = { x: Math.sin(turn) * far, z: Math.cos(turn) * far, run: 1 };
      if (slot === 1 && tick % 900 > 420 && tick % 900 < 600) state.rs = 2;
      said.push(['pl', state, id]);
      if ((tick + slot) % 4 === 0) this.strike(said, slot, id, snapshot);
    });
    if (this.sweeps && tick % this.sweeps === 0) this.sweep(said, snapshot);
    if (tick % 900 === 400 && this.heroes.length > 2) said.push(['ev', { a: [{ t: 'died' }] }, 'c']);
    if (this.leaves && tick === this.leaves) said.push(['left', 'd']);
    if (snapshot?.r[1] === 2 && tick % 30 === 0) for (const [id] of this.heroes) said.push(['ctl', { t: 'vote' }, id]);
    this.possess(said, tick, snapshot);
    return said;
  }

  strike(said, slot, id, snapshot) {
    const foes = snapshot?.e ?? [];
    if (!foes.length) return;
    const foe = foes[Math.floor(this.roll() * foes.length)];
    const blow = BLOWS[Math.floor(this.roll() * BLOWS.length)](foe[4]);
    said.push(['dmg', [[++this.hits[slot], foe[0], ...blow]], id]);
  }

  sweep(said, snapshot) {
    const rows = (snapshot?.e ?? []).map(([id]) => [++this.hits[0], id, 100000, 0, 0]);
    if (rows.length) said.push(['dmg', rows, 'a']);
  }

  possess(said, tick, snapshot) {
    const foes = snapshot?.e ?? [];
    MOBS.forEach(([id], i) => {
      if (!foes.length) return;
      if (tick % 240 === 60 + i * 90) {
        this[id] = foes[Math.floor(this.roll() * foes.length)][0];
        said.push(['ctl', { t: 'vs?', k: 'k', id: this[id] }, id]);
      } else if (this[id] && tick % 3 === 0) {
        const move = tick % 45 === 0 ? tick / 45 % 4 : -1;
        said.push(['ctl', { t: 'vsc', k: 'k', id: this[id], mx: Math.sin(tick * 0.02), mz: Math.cos(tick * 0.02), ax: 2, az: 3, m: move }, id]);
      }
    });
  }
}

/** One fight of `createFight`'s, its clock counted in ticks. */
export class Fight {
  constructor(createFight, options) {
    this.tick = 0;
    this.said = [];
    this.peer = createFight({
      self: '$fight', now: () => this.tick * TICK * 1000, date: () => 1e12 + Math.floor(this.tick * TICK * 1000),
      send: (ch, data, to) => {
        if (ch === 'w' && data.s) this.snapshot = data.s;
        this.said.push(JSON.stringify([ch, data, to]));
      },
    });
    const start = command(options), [host] = start.party[0] ?? MOBS[0];
    for (const _ of this.peer.startSteps(start, host));
  }

  /** One set to begin, its arena named as the room names it. */
  static async open(createFight, options) {
    const fight = new Fight(createFight, options);
    await fight.peer.waitForBosses();
    for (const _ of fight.peer.nameArena());
    return fight;
  }

  /** The messages `inputs` heard and a step taken; what the fight said. */
  async step(inputs) {
    for (const [ch, data, from] of inputs) {
      if (ch === 'left') this.peer.left(data);
      else this.peer.hear(ch, structuredClone(data), from);
    }
    this.peer.step(TICK);
    this.tick++;
    await this.peer.waitForBosses();
    return this.said.splice(0);
  }
}

/** A fight of `ticks` played whole and saved every `every` ticks: what was sent, what it said, its saves. */
export async function play(createFight, options) {
  const { ticks, every, script = 1 } = options;
  const fight = await Fight.open(createFight, options), players = new Script(script, options);
  const inputs = [], said = [], saves = [];
  while (fight.tick < ticks) {
    const sent = players.at(fight.tick, fight.snapshot);
    inputs.push(sent);
    said.push(await fight.step(sent));
    if (fight.tick % every) continue;
    const start = performance.now(), { save, problems } = fight.peer.save();
    saves.push({ tick: fight.tick, ms: performance.now() - start, text: save, problems, ...fight.peer.state() });
  }
  return { options, inputs, said, saves };
}

/** The fight of `save` made again and played on as `played` was, for `ticks`. Throws where it says anything else, and
 *  returns it. */
export async function playOn(createFight, played, save, ticks) {
  const fight = await Fight.open(createFight, played.options);
  for (const _ of fight.peer.restore(save.text));
  fight.tick = save.tick;
  const again = fight.peer.save().save, { unpack, nameOf } = fight.peer;
  const parts = (a, b) => firstParting(unpack(a), unpack(b), nameOf);
  if (again !== save.text) throw new Error(`Saved at tick ${save.tick}, made again and saved again, it differs: ${parts(save.text, again)}`);
  const end = Math.min(played.inputs.length, save.tick + ticks);
  while (fight.tick < end) {
    const { tick } = fight, said = await fight.step(played.inputs[tick]);
    const was = played.said[tick].join('\n'), now = said.join('\n');
    if (was !== now) throw new Error(`Saved at tick ${save.tick}, it differs at tick ${tick}: ${firstDifference(was, now)}`);
    const later = played.saves.find((other) => other.tick === fight.tick);
    if (!later) continue;
    const state = fight.peer.save().save;
    if (state !== later.text) throw new Error(`Saved at tick ${save.tick}, its state differs at tick ${tick}: ${parts(later.text, state)}`);
  }
  return fight;
}

/** The way to the first thing two saves hold otherwise, from the modules' variables and the arena's things down, each
 *  row beside the one that stands for it (freeze.ts's rows and cells). Built with `FIGHT_READABLE=1`, `nameOf` says
 *  what a thing of the arena is. */
function firstParting(was, now, nameOf) {
  const [shapes, rows, changed, lets, weak, ways] = was, [shapesNow, rowsNow, changedNow, letsNow, weakNow, waysNow] = now;
  const pairs = new Map(), waiting = [];
  const text = (value) => JSON.stringify(value)?.slice(0, 160);
  const isRow = (cell) => Array.isArray(cell) && Number.isInteger(cell[0]) && cell[0] >= 0 && cell.length <= 2
    && rows[cell[0]];
  let found;
  const cells = (a, b, way) => {
    if (found) return;
    if (a.length !== b.length) found = `${way}: ${a.length} against ${b.length}: ${text(a)} against ${text(b)}`;
    else a.forEach((cell, i) => compare(cell, b[i], `${way}.${i}`));
  };
  const compare = (a, b, way) => {
    if (found) return;
    if (isRow(a) && isRow(b)) {
      if (a[1] !== b[1] || (pairs.has(a[0]) && pairs.get(a[0]) !== b[0])) found = `${way}: another thing, ${text(rows[a[0]])} against ${text(rowsNow[b[0]])}`;
      else if (!pairs.has(a[0])) {
        pairs.set(a[0], b[0]);
        waiting.push([a[0], b[0], way]);
      }
    } else if (Array.isArray(a) && Array.isArray(b)) cells(a, b, way);
    else if (!Object.is(a, b)) found = `${way}: ${text(a)} against ${text(b)}`;
  };
  // (a body's parts or nodes that changed: a place among them and what's there, in turn)
  const places = (a, b, way) => {
    const at = (list) => list.filter((_, i) => i % 2 === 0);
    if (text(at(a)) !== text(at(b))) found ??= `${way}: ${text(at(a))} against ${text(at(b))}`;
    else a.forEach((cell, i) => i % 2 && cells(cell, b[i], `${way} ${a[i - 1]}`));
  };
  cells(lets, letsNow, 'variables');
  // (a thing of the arena is its number, then what changed in it)
  const numbers = (list) => list.map(([number]) => number);
  if (text(numbers(changed)) !== text(numbers(changedNow))) {
    const [here, there] = [numbers(changed), numbers(changedNow)];
    const only = (list, other) => list.filter((number) => !other.includes(number));
    found ??= `arena: ${text(only(here, there))} changed there alone, ${text(only(there, here))} here alone`;
  }
  changed.forEach(([number, ...content], i) => cells(content, changedNow[i].slice(1), `arena ${nameOf(number) ?? number}`));
  while (waiting.length && !found) {
    const [a, b, way] = waiting.shift(), row = rows[a], other = rowsNow[b];
    const fields = typeof row[0] === 'number' ? shapes[row[0]] : null;
    if (fields && text(fields) !== text(shapesNow[other[0]])) found = `${way}: ${text(fields)} against ${text(shapesNow[other[0]])}`;
    else if (fields) row.slice(1).forEach((cell, i) => compare(cell, other[i + 1], `${way}.${fields[i + 1]}`));
    else if (row[0] === 'b' && row[1] === other[1]) {
      compare(row[2], other[2], `${way}(${row[1]}).parent`);
      places(row[3], other[3], `${way}(${row[1]}) part`);
      places(row[4], other[4], `${way}(${row[1]}) node`);
    } else cells(row, other, `${way}(${row[0]})`);
  }
  if (!found) cells(weak, weakNow, 'weak');
  if (!found) cells(ways, waysNow, 'ways');
  return found ?? 'the order alone';
}

/** Where two texts part, with what's round it. */
export function firstDifference(was, now) {
  let at = 0;
  while (at < was.length && was[at] === now[at]) at++;
  const round = (text) => text.slice(Math.max(0, at - 120), at + 80);
  return `at ${at}\n  was ${round(was)}\n  now ${round(now)}`;
}

/** A late wave, then one lethal hit per target in one tick. Use the same public damage
 *  path as the players. No vote or extra attacks while measuring the following second. */
export async function sweepCrowd(createFight, biome) {
  const fight = await Fight.open(createFight, { wave: 39, biome });
  await fight.step(PLAYERS.map(id => ['ctl', { t: 'inrun' }, id]));
  while ((fight.snapshot?.e.length ?? 0) < 40 && fight.tick < 750) await fight.step([]);
  // Leave the newest arrivals alone while they are invulnerable.
  if ((fight.snapshot?.e.length ?? 0) < 40) throw Error('Never reached a crowd in ' + biome);
  const targets = fight.snapshot.e.slice(0, 24);
  const blows = targets.map(([id], i) => [i + 1, id, 100000, 1, 0, 6, 0, 0]);
  // Exclude other processes, and on newer Node also exclude compiler and background threads.
  const usage = process.threadCpuUsage ?? process.cpuUsage;
  const start = usage(), times = [];
  let events;
  for (let i = 0; i <= 30; i++) {
    const at = performance.now();
    const said = await fight.step(i ? [] : [['dmg', blows, 'a']]);
    times.push(performance.now() - at);
    if (!i) events = said;
  }
  const cpu = usage(start);
  const deaths = events.map(line => JSON.parse(line)[1]).flatMap(m => m.x ?? []).filter(e => e.k === 'die');
  if (!deaths.length || !deaths.every(e => e.f?.length)) throw Error('Missing death impulses in ' + biome);
  const { save, problems } = fight.peer.save();
  if (problems.length) throw Error(problems.join(', '));
  return { deaths, tick: fight.tick, save, scope: process.threadCpuUsage ? 'thread' : 'process',
    cpu: (cpu.user + cpu.system) / 1000, peak: Math.max(...times), hit: times[0] };
}
