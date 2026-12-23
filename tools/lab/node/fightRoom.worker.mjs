// `lab fight`'s worker: the rooms the dedicated server would hold in one worker thread, each fought to its end. One
// room imports the fight's module build (the fight's state is the game's module-wide `G`, one fight to a module
// graph); several each run the fight's one script in a V8 context of their own (node/fightContexts.mjs), its code
// compiled once for them all. Opens each room's battleground and fights it, a crowd of one foe or a run from a wave
// (node/fightRooms.mjs), the rooms stepped in turn at each tick, and posts back what it took and what came of it.
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import { setImmediate as turn, setTimeout as delay } from 'node:timers/promises';
import { getHeapStatistics, setFlagsFromString, writeHeapSnapshot } from 'node:v8';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fightScript } from './fightContexts.mjs';

const MB = 1e6;
/** how near a hero a foe counts as come to him (m) */
const CAME_NEAR = 4;
/** how often the party's blows land in a run (steps), and what they are: a blow at what stands by each hero, and the
 *  party's shots at every foe further off, each a share of the foe's most life (as the guests' hits come to the host) */
const STRIKE_EVERY = 10;
const STRIKES = { near: { reach: 2.5, share: 0.15 }, far: { reach: 60, share: 0.04 } };
/** how often the worker gives its thread back (steps), as the server's tick does: a boss's code loads meanwhile */
const TURN_EVERY = 20;

const { bundle, script, rooms, steps, dt, weigh } = workerData;
/** the moments between a room's parts, each part's either side of it (`--weigh`: node/fightHeap.mjs) */
const PART_BOUNDS = { code: ['start', 'loaded'], battleground: ['loaded', 'built'], fight: ['built', 'fought'] };
/** the heap snapshots written for `--weigh`, by the moment each was written at */
const snapshots = {};
/** this worker's own heap in use (its isolate's: the process's figures are every worker's) */
const heapMb = () => getHeapStatistics().used_heap_size / MB;

// (the collector, for what each part of the worker keeps: a worker takes no `--expose-gc`, so the flag is set here
// and the collector fetched from a fresh context, where it's then defined)
setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc');
/** how long V8's sweeper is given to free the buffers a collection let go (ms) */
const SWEPT_MS = 50;
/** What the worker keeps now, its garbage collected (MB): its heap, and the buffers outside it (its geometry's). A
 *  turn first, as a buffer let go is freed only once its turn has ended; and collected twice, `SWEPT_MS` apart, as V8
 *  frees a buffer's store off the thread after the collection that let it go: read at once, the crypt's build was
 *  charged 15 MB of buffers where a heap snapshot holds 4.8, and the fight after it -7. */
async function kept() {
  await turn();
  collect();
  await delay(SWEPT_MS);
  collect();
  const stats = getHeapStatistics();
  return { heap: stats.used_heap_size / MB, buffers: stats.external_memory / MB };
}

/** What the worker keeps at moment `name` (`kept`), and with `--weigh`, its heap written as a snapshot there if it's
 *  either side of the part weighed. */
async function keptAt(name) {
  const now = await kept();
  if (weigh && PART_BOUNDS[weigh.part].includes(name)) {
    snapshots[name] = writeHeapSnapshot(join(weigh.dir, `${name}.heapsnapshot`));
  }
  return now;
}

/** Each room's fight: the module build imported for one, else a context each of the one script. */
async function fightsFor(count) {
  if (count === 1) return [await import(pathToFileURL(bundle).href)];
  const openContext = fightScript(script);
  return Array.from({ length: count }, () => openContext());
}

/** a foe's distance to the room's hero nearest it (m), or Infinity with none */
const toHero = (enemy, heroes) => Math.min(...heroes.map(([x, z]) => Math.hypot(enemy.pos.x - x, enemy.pos.z - z)));

/** A crowd of `count` of `foe` round the hero: how many of those alive came to him. */
function crowdOf(fight, { foe, count }, heroes) {
  const G = fight.fightState();
  fight.spawnFoes(foe, count);
  return {
    step: () => fight.stepFight(dt),
    outcome() {
      const alive = G.enemies.filter((enemy) => enemy.alive);
      const cameNear = alive.filter((enemy) => toHero(enemy, heroes) < CAME_NEAR).length;
      return { foes: G.enemies.length, alive: alive.length, cameNear };
    },
  };
}

/** The party's blows, near and far, from every hero (a canary's party strikes nothing). */
function partyStrikes(fight, strikes) {
  if (!strikes) return;
  for (const hero of fight.fightState().players) {
    fight.strikeAround(hero.slot, STRIKES.near.reach, STRIKES.near.share);
    fight.strikeAround(hero.slot, STRIKES.far.reach, STRIKES.far.share);
  }
}

/** Each joint relative to its parent. A walking boss moves and turns the root even on skipped pose frames,
 *  so its world matrices cannot tell us whether the thrower's hand was posed. Read from its place, turn and size: a
 *  node's `matrix` is made only as its world matrix is read, and one nothing read stood as it was built (the
 *  Thornheart and the Rootmother, posed every step, read as posed in none). */
function bodyAt(model) {
  let sum = 0;
  model.root.traverse((part) => {
    if (part === model.root) return;
    const { position, quaternion, scale } = part;
    sum += position.x + position.y * 3 + position.z * 7 + scale.x;
    sum += quaternion.x * 5 + quaternion.y * 11 + quaternion.z * 13 + quaternion.w * 17;
  });
  return sum;
}

/** A boss followed step by step from the one after it came: the steps it lived, and those its body moved in (posed
 *  anew). */
function followBoss(enemy) {
  let last = bodyAt(enemy.model);
  const boss = { name: enemy.name, fell: false, lived: 0, moved: 0 };
  return {
    boss,
    step() {
      boss.fell = !enemy.alive;
      if (!enemy.alive) return;
      const now = bodyAt(enemy.model);
      boss.lived++;
      if (Math.abs(now - last) > 1e-6) boss.moved++;
      last = now;
    },
  };
}

/** A run from `wave`, the party striking and voting to continue after each wave: the waves cleared and the bosses that
 *  came and fell, and how many of their steps their bodies were posed in. */
function runOf(fight, { wave, strikes }) {
  const G = fight.fightState();
  fight.beginWaves(wave);
  const bosses = new Map();
  let cleared = 0;
  let wasCleared = false;
  let stepped = 0;
  return {
    step() {
      if (stepped++ % STRIKE_EVERY === 0) partyStrikes(fight, strikes);
      fight.continueAll();
      const ms = fight.stepFight(dt);
      for (const followed of bosses.values()) followed.step();
      // (after the others' step: read in the step it came, a boss is held to itself, one step never posed, and one that
      // came 14 steps before the run's end failed on it)
      for (const enemy of G.enemies) {
        if (enemy.boss && !bosses.has(enemy.id)) bosses.set(enemy.id, followBoss(enemy));
      }
      const isCleared = G.run.phase === 'cleared';
      if (isCleared && !wasCleared) cleared++;
      wasCleared = isCleared;
      return ms;
    },
    outcome() {
      const followed = [...bosses.values()].map(({ boss }) => boss);
      return { from: wave, reached: G.run.wave, cleared, kills: G.run.kills, bosses: followed };
    },
  };
}

/** What a room's fight came to, as one number: each foe's kind, life and place (to the millimetre), the fight's clock
 *  and its kills. Two rooms fought from one seed must agree on it, two from two seeds must not. */
function printOf(G) {
  let print = Math.round(G.time * 1000) + (G.run?.kills ?? 0) * 7919;
  G.enemies.forEach((enemy, index) => {
    const of = [enemy.life, enemy.pos.x, enemy.pos.z].map((value) => Math.round(value * 1000));
    const kind = [...enemy.type].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
    print = (print * 31 + kind + of[0] * 3 + of[1] * 5 + of[2] * 11 + index) % 2147483647;
  });
  return print;
}

const parts = { start: await keptAt('start') };
const loadStart = performance.now();
const fights = await fightsFor(rooms.length);
const loadMs = performance.now() - loadStart;
parts.loaded = await keptAt('loaded');
const buildMs = rooms.map((room, index) => {
  fights[index].poseInTurns(room.poseInTurns ?? false);
  // (the whole twin: nothing the room builds cut, src/headless/cuts.ts)
  if (room.whole) fights[index].cutNothing();
  return fights[index].openFight(room.biome, room.seed, room.heroes);
});
parts.built = await keptAt('built');
const fought = rooms.map((room, index) => {
  const fight = fights[index];
  return room.mode.run ? runOf(fight, room.mode.run) : crowdOf(fight, room.mode.crowd, room.heroes);
});

const stepMs = rooms.map(() => []);
/** each tick's time, every room's step in it: how late a tick runs for each of the worker's rooms */
const tickMs = [];
for (let step = 0; step < steps; step++) {
  if (step % TURN_EVERY === 0) await turn();
  // (a boss's code loaded before the next step, as if at once: landing as the machine allows, it came a step later in
  // one of two rooms fought from one seed, src/headless/bossLoads.ts)
  while (fights.some((fight) => fight.bossesLoading())) await turn();
  const tickStart = performance.now();
  fought.forEach((room, index) => stepMs[index].push(room.step()));
  tickMs.push(performance.now() - tickStart);
}

const unCollectedMb = heapMb();
parts.fought = await keptAt('fought');
const reports = fought.map((room, index) => {
  const print = printOf(fights[index].fightState());
  return { buildMs: buildMs[index], stepMs: stepMs[index], print, ...room.outcome() };
});
parentPort.postMessage({ loadMs, heapMb: unCollectedMb, parts, reports, tickMs, snapshots });
