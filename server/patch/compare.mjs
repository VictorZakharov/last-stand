// Two builds of the server at the same fights: `node server/patch/compare.mjs <other>/fight.js`, the other one built
// from before a change that should alter nothing (a smaller server, a refactor). Every boss, a crowd and parties of AI
// heroes, in both arenas, must say the very same at every tick, and each build's time a tick is told beside.
// `--canary` moves one hero half a metre in the other's fights, which every one of them must notice.
import { fork } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Fight, Script, sweepCrowd } from './played.mjs';
import { bossWaves } from './saves.mjs';

const HERE = resolve(import.meta.dirname, 'dist/server/fight.js');
/** fights at a time, leaving the PC most of its cores */
const AT_ONCE = 6;
/** the tick the canary moves a hero from */
const CANARY_AT = 100;
/** the first ticks aren't timed: the code is still being compiled */
const WARMING = 150;

async function fights() {
  // Only the parent generates loadouts. The workers play the exact commands it sends.
  const { aiSpecs } = await import('./aiSpecs.ts');
  return ['crypt', 'forest'].flatMap((biome, index) => [
    ...bossWaves(biome).map(([wave, boss]) => ({ name: `${biome}: ${boss}`, biome, wave, ticks: 1200 })),
    { name: `${biome}: a crowd`, biome, wave: 39, ticks: 700 },
    { name: `${biome}: AI in a crowd`, biome, wave: 39, seed: 42 + index, players: 0, aiLevel: 'expert',
      ai: aiSpecs(4, 39, 'expert', 42 + index), ticks: 750 },
    { name: `${biome}: waves swept`, biome, wave: 3, sweeps: 90, ticks: 1500 },
    ...[1, 2].map((seed) => ({
      name: `${biome}: AI heroes, ${seed}`, biome, wave: 8 * seed, seed, players: 0, aiLevel: 'expert',
      ai: aiSpecs(4, 8 * seed, 'expert', seed), ticks: 900,
    })),
  ]);
}

const usage = process.threadCpuUsage ?? process.cpuUsage;
const scope = process.threadCpuUsage ? 'thread' : 'process';

/** All that a build's server says in `options`' fight, a list a tick, and its time a tick (ms). */
async function played(file, options, moved) {
  const { createFight } = await import(pathToFileURL(file));
  const fight = await Fight.open(createFight, options), players = new Script(1, options), said = [];
  let took = 0, cpu = 0;
  while (fight.tick < options.ticks) {
    const sent = players.at(fight.tick, fight.snapshot);
    if (moved && fight.tick > CANARY_AT) for (const [ch, data] of sent) if (ch === 'pl' || data.t === 'vsc') data[ch === 'pl' ? 'x' : 'mx'] += 0.5;
    const start = performance.now(), began = usage();
    said.push((await fight.step(sent)).join('\n'));
    if (fight.tick > WARMING) {
      took += performance.now() - start;
      const { user, system } = usage(began);
      cpu += user + system;
    }
  }
  return { said, ms: took / (options.ticks - WARMING), cpu: cpu / 1000 / (options.ticks - WARMING) };
}

/** One fight on both, in a process of its own: a build keeps its fight's state for as long as it's loaded. */
async function sideBySide({ options, other, canary, turn }) {
  const files = [HERE, other], sides = [];
  for (const side of turn ? [1, 0] : [0, 1]) sides[side] = await played(files[side], options, side === 1 && canary);
  const [here, there] = sides;
  const parts = here.said.findIndex((text, tick) => text !== there.said[tick]);
  return { parts, ms: [here.ms, there.ms], cpu: [here.cpu, there.cpu], bytes: here.said.join('').length };
}

const run = (job) => new Promise((done, fail) => {
  const child = fork(import.meta.filename, { execArgv: process.execArgv });
  child.once('message', done).once('error', fail).once('exit', (code) => fail(new Error(`${job.options.name}: ended with ${code}`)));
  child.send(job);
});

// Versioned changes to the random stream can change the next wave. Compare the
// same workload without weakening the exact replay check above.
async function kills(other) {
  for (const biome of ['crypt', 'forest']) {
    for (const which of ['before', 'after', 'after', 'before']) {
      const { createFight } = await import(pathToFileURL(which === 'before' ? other : HERE));
      const { deaths, tick, save, scope, cpu, hit, peak } = await sweepCrowd(createFight, biome);
      console.log(`${biome} ${which}: ${deaths.length} killed, tick ${tick}, ${cpu.toFixed(1)} ms ${scope} CPU over 31 ticks, `
        + `${hit.toFixed(1)} ms hit, ${peak.toFixed(1)} ms peak, ${Buffer.byteLength(save)} bytes saved`);
    }
  }
}

async function main([file, flag]) {
  if (!file) throw new Error('Which build beside this one? node server/patch/compare.mjs <other>/fight.js [--canary|--kills]');
  if (flag === '--kills') return kills(resolve(file));
  const canary = flag === '--canary', other = resolve(file), jobs = (await fights()).map((options, turn) => ({ options, other, canary, turn: turn % 2 }));
  let failed = 0;
  const sums = [0, 0], costs = [0, 0];
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { parts, ms, cpu, bytes } = await run(job);
      const right = canary ? parts >= CANARY_AT : parts < 0;
      if (!right) failed++;
      ms.forEach((each, side) => { sums[side] += each; costs[side] += cpu[side]; });
      console.log(`${right ? 'ok  ' : 'FAIL'} ${job.options.name}: ${parts < 0 ? 'the same' : `parts at tick ${parts}`}, `
        + `${bytes} bytes said, ${ms.map((each) => each.toFixed(2)).join(' and ')} ms elapsed, `
        + `${cpu.map(each => each.toFixed(2)).join(' and ')} ms ${scope} CPU a tick`);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  console.log(`${failed} failed; ${(sums[0] / sums[1]).toFixed(2)} of the other's time a tick, `
    + `${(costs[0] / costs[1]).toFixed(2)} of its ${scope} CPU`);
  process.exitCode = failed ? 1 : 0;
}

if (process.send) process.once('message', async (job) => process.send(await sideBySide(job), () => process.exit()));
else await main(process.argv.slice(2));
