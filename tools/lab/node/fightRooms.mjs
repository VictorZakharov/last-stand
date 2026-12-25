// `lab fight`'s measure: the fight's server build (server/fight) run as the dedicated server will run it, rooms each in
// a worker thread of their own or several to a worker (`--pack`: each a V8 context of the fight's one script,
// node/fightContexts.mjs), each a battleground built as the game builds it and fought at the server's tick: a
// crowd of one foe round the hero, or a run from a wave (`--wave`), the party's hits dealt as the guests' come to the
// host. Says what a room costs (its load, its build, its step's time, its memory) and that it fought (a crowd came to
// the hero; a run cleared waves), with a canary room that must not (a crowd with no hero; a run no one strikes in).
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Worker } from 'node:worker_threads';
import { codeLines, codeOf, judgeCode } from './fightCode.mjs';
import { readSnapshot, weighLines, weighNew } from './fightHeap.mjs';
import { OUT, REPO } from './paths.mjs';

const run = promisify(execFile);
const MB = 1e6;

/** the server's build of the fight, and the config that makes it */
export const FIGHT_BUNDLE = join(REPO, 'server/fight/dist/fight.js');
/** the folder the server's build is written to */
const FIGHT_DIST = join(REPO, 'server/fight/dist');
/** the same as one script with no imports, for rooms as contexts (built after the bundle: its build empties dist) */
export const FIGHT_SCRIPT = join(REPO, 'server/fight/dist/contexts/fight.cjs');
/** the fight with every body as the game builds it, which the server's own build must fight as */
const WHOLE_DIST = join(FIGHT_DIST, 'whole');
const WHOLE_BUNDLE = join(WHOLE_DIST, 'fight.js');
const ROOM_WORKER = new URL('./fightRoom.worker.mjs', import.meta.url);

/** the server's tick (s): the snapshots' rate, 20 a second */
export const TICK = 1 / 20;
/** where the hero stands in a room (m): the arena's middle */
const HERO_AT = [0, 0];
/** the foes that walk up to a hero, of each battleground (what `cameNear` is judged on) */
export const MELEE_FOE = { forest: 'thornling', crypt: 'husk', desert: 'linenbound' };
/** a room's worker's heap, capped as the server will cap it (MB): a room keeps some 35 MB, and its battleground's build
 *  makes some 100 of garbage. Uncapped, V8 kept what the build had used: the process held 178 MB a room, 54 capped,
 *  each room's step as quick. */
export const ROOM_LIMITS = { maxYoungGenerationSizeMb: 8, maxOldGenerationSizeMb: 96 };
/** what each room more in a worker adds to its cap (MB): what a room keeps, and some to spare (the builds' garbage is
 *  made one room at a time) */
const ROOM_MORE_MB = 48;

/** A worker's heap capped for `rooms` rooms. */
export const limitsFor = (rooms) => ({
  ...ROOM_LIMITS,
  maxOldGenerationSizeMb: ROOM_LIMITS.maxOldGenerationSizeMb + ROOM_MORE_MB * (rooms - 1),
});
/** the share of a room's foes alive that must have come to its hero (one may be caught behind a prop, as in play) */
export const CAME_SHARE = 0.9;
/** the share of a boss's steps alive its body must have been posed in (a host poses a boss in view every frame) */
export const POSED_SHARE = 0.95;
/** the least share of its steps the canary's boss, posed in turns, must read as posed in (it is in about half): read as
 *  posed in none, its body wasn't read at all, and the canary was counted as caught over it */
export const TURNS_SHARE = 0.25;

/** The fight built for Node (`vite build` with each of the server's configs), its seconds; `readable`,
 *  unminified (its names kept, for `--weigh`). */
export async function buildFight(readable = false) {
  const start = performance.now();
  const vite = join(REPO, 'node_modules/vite/bin/vite.js');
  const env = { ...process.env, FIGHT_READABLE: readable ? '1' : '0' };
  const built = (config, ...more) => {
    const args = [vite, 'build', '--config', join(REPO, 'server/fight', config), ...more];
    return run(process.execPath, args, { cwd: REPO, env });
  };
  // (the server's first: it empties the folder the others go in)
  await built('vite.config.ts');
  await Promise.all([built('vite.contexts.config.ts'), built('whole.config.ts', '--outDir', WHOLE_DIST)]);
  return (performance.now() - start) / 1000;
}

/** `rooms` dealt to workers, `perWorker` to each (the last, the rest). */
export function workersOf(rooms, perWorker) {
  const workers = [];
  for (let at = 0; at < rooms.length; at += perWorker) workers.push(rooms.slice(at, at + perWorker));
  return workers;
}

/** Rooms in a worker of their own, fought to their end and left up (so the process's memory can be read with them):
 *  what it posted back (fightRoom.worker.mjs), and its worker; with `weigh` (`{ part, dir }`), its heap written as
 *  snapshots either side of that part. */
function openWorker(rooms, weigh) {
  return new Promise((resolve, reject) => {
    const { steps, dt } = rooms[0];
    const bundle = rooms[0].whole ? WHOLE_BUNDLE : FIGHT_BUNDLE;
    const workerData = { bundle, script: FIGHT_SCRIPT, rooms, steps, dt, weigh };
    const worker = new Worker(ROOM_WORKER, { workerData, resourceLimits: limitsFor(rooms.length) });
    worker.once('message', (report) => resolve({ report, worker }));
    worker.once('error', reject);
  });
}

/** The rooms asked for, each the same battleground and fight, and those run after them: the canary (a crowd's with
 *  no hero, a run's with no one striking), the first room's twin (its seed: it must come to the same), its whole twin
 *  (its seed, nothing it builds cut: it must come to the same too) and, for a run, the first room posing its foes in
 *  turns (`poseInTurns`: its boss's body must stand still in some steps). */
export function roomsOf({ biome, foe, count, wave, rooms, seconds }) {
  const steps = Math.round(seconds / TICK);
  const room = (index, heroes, mode) => ({ biome, seed: 1000 + index, heroes, mode, steps, dt: TICK });
  const mode = (strikes) => (wave ? { run: { wave, strikes } } : { crowd: { foe, count } });
  const fought = Array.from({ length: rooms }, (_, index) => room(index, [HERO_AT], mode(true)));
  const canary = wave ? room(rooms, [HERO_AT], mode(false)) : room(rooms, [], mode(true));
  const twin = room(0, [HERO_AT], mode(true));
  const whole = { ...room(0, [HERO_AT], mode(true)), whole: true };
  const inTurns = wave ? { ...room(0, [HERO_AT], mode(true)), poseInTurns: true } : null;
  return { fought, canary, twin, whole, inTurns };
}

/** The first room against its twin, fought from its seed: they must come to the same. A second room, fought from
 *  another seed, must come to something else, or the print sees no difference (its canary). */
export function judgeTwin(first, twin, second) {
  const problems = [];
  if (twin.print !== first.print) problems.push(`room 1's twin, fought from its seed, came to another fight`);
  if (second && second.print === first.print) problems.push('rooms 1 and 2, seeded apart, came to the same print');
  return problems;
}

/** The first room against its whole twin, fought from its seed with every body whole and nothing it builds cut: they
 *  must come to the same (what's cut was never read). */
export const judgeWhole = (first, whole) => (whole.print === first.print ? []
  : ["room 1's whole twin, nothing cut, came to another fight: a cut changed it (src/headless/cuts.ts, "
    + 'server/fight/bodies.ts)']);

/** The bosses a run followed that weren't posed in nearly every step they lived (`POSED_SHARE`), as problems. */
export function judgePosed(report) {
  const unposed = report.bosses.filter((boss) => boss.lived > 0 && boss.moved < boss.lived * POSED_SHARE);
  return unposed.map((boss) => `${boss.name} posed in ${boss.moved} of the ${boss.lived} steps it lived`);
}

/** Whether the canary posing in turns was caught: a boss of its short of `POSED_SHARE`, and read as moving at all. */
export function turnsCaught(report) {
  const read = report.bosses.filter((boss) => boss.lived > 0 && boss.moved >= boss.lived * TURNS_SHARE);
  return judgePosed({ bosses: read }).length > 0;
}

/** The bosses' steps posed, in words. */
const posedLine = (bosses) => bosses.map((boss) => `${boss.name} posed in ${boss.moved} of ${boss.lived} steps`)
  .join(', ');

/** A spread of step times as a line: the median, the 90th percentile and the most (ms). */
export function stepLine(stepMs) {
  const sorted = [...stepMs].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];
  return `median ${at(0.5).toFixed(2)} ms, 90% ${at(0.9).toFixed(2)}, most ${at(1).toFixed(2)}`;
}

/** A crowd judged: with a hero, most of those alive came to him (`CAME_SHARE`); the canary's came to no one. */
function judgeCrowd(report, canary) {
  if (canary) return report.cameNear === 0 ? [] : [`the canary's ${report.cameNear} foes came to a hero it hasn't`];
  if (report.alive === 0) return ['no foe alive at its end'];
  if (report.cameNear >= report.alive * CAME_SHARE) return [];
  return [`${report.cameNear} of ${report.alive} foes came to the hero`];
}

/** A run judged: struck in, it cleared a wave at least; the canary, struck in by no one, cleared none. */
function judgeRun(report, canary) {
  if (canary) return report.cleared === 0 ? [] : [`the canary cleared ${report.cleared} waves with no one striking`];
  return report.cleared > 0 ? [] : [`no wave cleared from wave ${report.from}`];
}

/** What a room's fight did, judged (`judgeCrowd`, `judgeRun`). */
export const judgeRoom = (report, canary) => ('cleared' in report ? judgeRun : judgeCrowd)(report, canary);

/** What came of a room's fight, in words. */
export function outcomeOf(report) {
  if (!('cleared' in report)) return `${report.cameNear} of ${report.alive} foes came to the hero`;
  const bosses = report.bosses.map((boss) => `${boss.name}${boss.fell ? ' fell' : ' standing'}`).join(', ');
  return `waves ${report.from} to ${report.reached}, ${report.cleared} cleared, ${report.kills} kills`
    + (bosses ? `, bosses: ${bosses}` : '');
}

/** What each part of a room keeps (MB, heap and buffers, each collected): the worker before the code, the code
 *  loaded, the battleground built, and the fight (its foes, their models); a room's share of each where its worker
 *  holds `rooms`. */
export function partsLine(parts, rooms = 1) {
  const share = (mb) => (mb / rooms).toFixed(1);
  const of = (a, b) => `${share(b.heap - a.heap)} + ${share(b.buffers - a.buffers)}`;
  const whose = rooms === 1 ? "a room's memory" : `a room's share of its worker's memory (${rooms} rooms to it)`;
  return `${whose} (heap + buffers, MB): the worker ${share(parts.start.heap)} + `
    + `${share(parts.start.buffers)}, the code ${of(parts.start, parts.loaded)}, `
    + `the battleground ${of(parts.loaded, parts.built)}, the fight ${of(parts.built, parts.fought)}`;
}

/** A worker's line: its rooms' code loaded, and its heap kept (a room's share of it, where it holds several). */
function workerLine(index, worker) {
  const rooms = worker.reports.length;
  const kept = worker.parts.fought.heap / rooms;
  const before = worker.heapMb / rooms;
  const share = rooms === 1 ? '' : ' a room';
  return `worker ${index + 1}: ${rooms} room${rooms === 1 ? '' : 's'}, loaded ${worker.loadMs.toFixed(0)} ms, `
    + `heap ${kept.toFixed(0)} MB kept${share} (${before.toFixed(0)} before a GC)`;
}

/** The room's line: its build, its step and what came of it. */
function roomLine(index, report) {
  return `room ${index + 1}: built ${report.buildMs.toFixed(0)} ms, step ${stepLine(report.stepMs)}, `
    + `${outcomeOf(report)}`;
}

/** The share of a core a room keeps busy, over the time it fought. */
function busyShare(reports, seconds) {
  const stepped = reports.flatMap((report) => report.stepMs).reduce((sum, ms) => sum + ms, 0);
  return stepped / reports.length / (seconds * 1000);
}

/** The line saying what the rooms fought. */
function fightLine(options) {
  const fought = options.wave ? `a run from wave ${options.wave}` : `${options.count} ${options.foe}`;
  const held = options.perWorker === 1 ? 'a worker each' : `${options.perWorker} to a worker, each a context`;
  return `${options.rooms} rooms of ${fought} in the ${options.biome}, `
    + `${options.seconds} s each at ${1 / TICK} steps a second, side by side (${held}):`;
}

/** where `--weigh`'s snapshots are written, and read */
const WEIGH_DIR = join(OUT, 'fight');
/** the moments either side of each part a room's worker can weigh (as the worker names them) */
const PART_BOUNDS = { code: ['start', 'loaded'], battleground: ['loaded', 'built'], fight: ['built', 'fought'] };
/** the parts `--weigh` takes */
export const WEIGHED_PARTS = Object.keys(PART_BOUNDS);

/** `lab fight --weigh <part>`: one room fought, its heap written either side of `part`, and what that part made and
 *  kept, by kind and by who holds its buffers (node/fightHeap.mjs); its lines. The snapshots are deleted once read. */
export async function weighFight(options, part) {
  // (the code weighed as the server runs it; the other parts by a build that keeps its names, which they don't hold)
  const readable = part !== 'code';
  const lines = [`built the fight for Node${readable ? ', unminified,' : ''} in ${(await buildFight(readable)).toFixed(1)} s`];
  mkdirSync(WEIGH_DIR, { recursive: true });
  const { fought } = roomsOf({ ...options, rooms: 1 });
  const { report, worker } = await openWorker(fought, { part, dir: WEIGH_DIR });
  await worker.terminate();
  lines.push(partsLine(report.parts));
  const [before, after] = PART_BOUNDS[part].map((moment) => report.snapshots[moment]);
  lines.push(...weighLines(`the ${part}`, weighNew(readSnapshot(before), readSnapshot(after))));
  for (const file of [before, after]) rmSync(file);
  return { lines, problems: [] };
}

/** `lab fight`: the fight built, its rooms run side by side and the canary after; its lines and problems. */
export async function measureFight(options) {
  const lines = [];
  const problems = [];
  lines.push(`built the fight for Node in ${(await buildFight()).toFixed(1)} s`);
  const code = codeOf(FIGHT_DIST);
  lines.push(...codeLines(code));
  problems.push(...judgeCode(code));
  const { fought, canary, twin, whole, inTurns } = roomsOf(options);
  const before = process.memoryUsage().rss;
  const workers = await Promise.all(workersOf(fought, options.perWorker).map((rooms) => openWorker(rooms)));
  const rss = process.memoryUsage().rss;
  for (const { worker } of workers) await worker.terminate();
  lines.push(fightLine(options));
  workers.forEach(({ report }, index) => lines.push(`  ${workerLine(index, report)}`));
  const reports = workers.flatMap(({ report }) => report.reports);
  reports.forEach((report, index) => {
    lines.push(`  ${roomLine(index, report)}`);
    for (const problem of judgeRoom(report, false)) problems.push(`room ${index + 1}: ${problem}`);
  });
  const first = workers[0].report;
  lines.push(partsLine(first.parts, first.reports.length));
  const allSteps = reports.flatMap((report) => report.stepMs);
  lines.push(`a room's step: ${stepLine(allSteps)}; `
    + `a room keeps ${(busyShare(reports, options.seconds) * 100).toFixed(2)}% of a core busy`);
  // (what a room's players wait for: its worker's whole tick, every room in it stepped, so one room's long step is
  // every packed room's)
  const allTicks = workers.flatMap(({ report }) => report.tickMs);
  lines.push(`a worker's tick, its rooms stepped in turn: ${stepLine(allTicks)}`);
  lines.push(`with every room up, each collected: the process ${((rss - before) / MB / options.rooms).toFixed(0)} `
    + `MB more a room (${(rss / MB).toFixed(0)} MB in all)`);
  const after = await Promise.all([canary, twin, whole, inTurns].filter(Boolean).map((room) => openWorker([room])));
  for (const { worker } of after) await worker.terminate();
  const [canaryReport, twinReport, wholeReport, inTurnsReport] = after.map(({ report }) => report.reports[0]);
  const canaryProblems = judgeRoom(canaryReport, true);
  const canaryOf = options.wave ? 'no one striking' : 'no hero';
  lines.push(`canary (${canaryOf}): ${outcomeOf(canaryReport)}, ${canaryProblems.length ? 'MISSED' : 'caught'}`);
  problems.push(...canaryProblems);
  const twinProblems = judgeTwin(reports[0], twinReport, reports[1]);
  const apart = reports[1] ? `, room 2 (another seed) ${reports[1].print}` : '';
  lines.push(`room 1's twin (its seed): print ${twinReport.print} against room 1's ${reports[0].print}${apart}`);
  problems.push(...twinProblems);
  lines.push(`room 1's whole twin (its seed, nothing cut): print ${wholeReport.print}`);
  problems.push(...judgeWhole(reports[0], wholeReport));
  if (inTurnsReport) {
    for (const [index, report] of reports.entries()) {
      for (const problem of judgePosed(report)) problems.push(`room ${index + 1}: ${problem}`);
    }
    lines.push(`bosses posed (room 1): ${posedLine(reports[0].bosses) || 'none came'}`);
    const caught = turnsCaught(inTurnsReport);
    lines.push(`canary (posed in turns): ${posedLine(inTurnsReport.bosses) || 'no boss came'}, `
      + `${caught ? 'caught' : 'MISSED'}`);
    if (!caught) {
      problems.push("the canary's boss, posed in turns, read as posed in every step or in none, or none came");
    }
  }
  return { lines, problems };
}
