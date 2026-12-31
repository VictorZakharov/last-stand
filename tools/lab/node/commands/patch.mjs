// Build the exact SDK handlers, then measure each cold room in a fresh Node process.
import { relativeCost } from '../patchMeasure.mjs';

/** the platform's allowance: handlers' CPU a second, and what it keeps of a room */
const BUDGET_MS = 500, MEMORY_BYTES = 512_000;
const ARENAS = ['crypt', 'forest'];

/** The rooms to measure, 64 players in each: an arena each with one hero and 63 mob players, or one room of two groups,
 *  4 heroes and 28 mob players in each arena. With `ai` every hero is an
 * AI one, four a group, and every player a mob. */
function rooms({ biome, groups, wave, ai, full }) {
  const party = (heroes, mobs) => (ai ? { heroes: 0, ai: 4, mobs: heroes + mobs } : { heroes, ai: 0, mobs });
  if (groups === 2) {
    const village = ARENAS.map((arena, i) => ({ biome: arena, seed: 42 + i, wave, ...party(4, 28) }));
    return [{ name: 'two groups', groups: village }];
  }
  return (biome ? [biome] : ARENAS)
    .map((arena) => ({ name: arena, groups: [{ biome: arena, seed: 42, wave, full, ...party(1, 63) }] }));
}

const whole = (value) => Math.round(value);

function measured(name, { count, total, median, p99, peak, heap }) {
  const memory = heap ? `, estimated JS allocations ${whole(heap / 1024)} KiB total` : '';
  return `  ${name} CPU (${count}) median ${median.toFixed(2)} ms, p99 ${p99.toFixed(2)} ms,`
    + ` peak ${peak.toFixed(2)} ms, total ${total.toFixed(2)} ms${memory}.`;
}

/** What one room's process measured, in lines. */
function report(name, result) {
  const { joins, start, loading, setup, combat, saved, write, heap, sends, groups, recovery } = result;
  const cost = (label, w) => `  ${label} peak ${result.cpu} CPU through tick ${w.end}: `
    + `${whole(w.handlers)} ms in handlers`
    + ` (${whole(w.input)} input, ${whole(w.step)} tick), plus ${whole(w.delivery)} in local send checks.`;
  const lines = [
    `${name}: joins ${whole(joins)}, start ${whole(start)}, arenas up in ${loading} ticks. Busiest second ` +
      `${whole(setup.second)} in all, ${whole(combat.second)} in combat (the whole process ${whole(setup.process)}` +
      ` and ` +
      `${whole(combat.process)}); worst tick ${whole(setup.tick)} and ${whole(combat.tick)}.`,
    cost('All', setup),
    cost('Combat', combat),
    `  ${whole(result.streams / result.seconds)} outgoing stream calls a second.`,
    ...groups.map(
      group =>
        `  ${group.biome}: ${group.worlds} worlds, up to ${group.most} foes, ${group.held} possessed at the end` +
        (group.ai ? `, ${group.ai} reports of its AI heroes.` : '.')
    ),
    `  Kept every second: ${saved} bytes at most, ${write.toFixed(1)} ms median tick difference. ` +
      `${whole(sends.second)} sends a second, the largest ${sends.largest} bytes, ` +
      `${whole(sends.bytes / 1000 / result.seconds)} KB a second. Heap ${whole(heap / 1e6)} MB.`,
  ];
  for (const { biome, controls, full } of groups) {
    lines.push(`  ${biome}: up to ${controls.peak} foes steered together, ${controls.heroes} AI heroes reporting.`);
    if (full) {
      lines.push(`  Moves confirmed for ${controls.moved} players. 64 vs 4 for ${controls.seconds.toFixed(2)} s`
        + ` continuously, averaging ${whole(controls.average)} ms of handler CPU per second during that stretch.`);
    }
  }
  if (result.paced) {
    const { ticks, late, p99, most, rss, elapsed, writes, lateWrites, throttles } = result.paced;
    lines.push(`  ${ticks} combat ticks in ${elapsed.toFixed(2)} s. Handler p99 ${p99.toFixed(2)} ms,`
      + ` worst ${most.toFixed(2)} ms, ${late} over 33.33 ms. Peak worker RSS ${whole(rss / 1024)} MiB.`);
    lines.push(`  ${result.paced.lateCpu} of ${late} late ticks also exceeded the deadline in handler CPU.`);
    const { window, lateWindows } = result.paced;
    lines.push(`  Including client inputs and delivery checks: p99 ${window.p99.toFixed(2)} ms,`
      + ` peak ${window.peak.toFixed(2)} ms, ${lateWindows} over 33.33 ms.`);
    lines.push(measured('Combat tick', result.paced.cpu), measured('Save', result.paced.save));
    if (result.paced.capture.count) {
      lines.push(measured('Capture', result.paced.capture), measured('Encode', result.paced.encode));
    }
    const ratio = relativeCost(result.paced.cpu, result.paced.save);
    if (ratio !== undefined) lines.push(`  Mean save CPU equals ${ratio.toFixed(2)} ticks of other handler work.`);
    lines.push(`  ${lateWrites} of ${writes} commit ticks over budget. Quota throttles in combat: ${throttles}.`);
    const { lateCaptures, capture } = result.paced;
    if (capture.count) lines.push(`  ${lateCaptures} of ${capture.count} capture ticks over budget.`);
    for (const sample of result.paced.slow) {
      const { tick, ms, inputWall, input, work, phase, save, wrote, pause, wall, collections } = sample;
      lines.push(`  Tick ${tick} took ${ms.toFixed(2)} ms (${inputWall.toFixed(2)} input).`
        + ` CPU ${input.toFixed(2)} input, ${(work - save).toFixed(2)} step, ${save.toFixed(2)} ${phase}.`
        + (wrote ? ' Checkpoint committed.' : ''));
      if (pause) {
        const wait = pause.wait === null ? 'unknown' : pause.wait.toFixed(2) + ' ms';
        lines.push(`    Tick window: scheduler wait ${wait}, quota throttles ${pause.quota ?? 'unknown'}.`
          + (wall === undefined ? '' : ` ${phase} elapsed ${wall.toFixed(2)} ms, GC events ${collections}.`));
      }
    }
  }
  if (result.rows) lines.push('  Largest checkpoint by field count: ' + result.rows);
  if (result.poses) lines.push('  Foes at checkpoints (pose scripts / bodies): ' + result.poses);
  if (recovery) {
    lines.push(cost('Recovery', recovery));
    if (recovery.restore) {
      lines.push(measured('Recovery tick', recovery.cpu), measured('Restore slice', recovery.restore));
    }
    const delays = recovery.back.map((n) => (n / 30).toFixed(1) + ' s').join(' and ');
    lines.push(`  Recovery from ${recovery.bytes} bytes: back after ${delays}, `
      + `busiest second ${whole(recovery.second)} (${whole(recovery.process)}), worst tick ${whole(recovery.tick)}. `
      + `The next ${recovery.worlds.join(' and ')} worlds match.`);
  }
  return lines.join('\n');
}

/** Count all scheduled ticks. One clean repeat must never hide a previous miss. */
export function trialReport(runs) {
  const sum = key => runs.reduce((total, run) => total + run[key], 0);
  const peak = Math.max(...runs.map(run => run.most));
  const clean = runs.filter(run => run.late === 0).length;
  const quota = runs.every(run => Number.isInteger(run.throttles)) ? sum('throttles') : 'unknown';
  return `${clean} of ${runs.length} cold rooms met every handler deadline. `
    + `${sum('late')} late ticks of ${sum('ticks')}, ${sum('lateCpu')} also late on CPU, peak ${peak.toFixed(2)} ms. `
    + `${sum('lateWindows')} over budget including clients and checks. Quota throttles in combat: ${quota}.`;
}

export default {
  summary: 'local CPU, saved bytes and recovery of a 64-member Patch room, one Versus group or two at once',
  help: 'build the optional Patch server and time its handlers locally in a cold process per room',
  options: {
    ai: { kind: 'switch', help: 'four AI heroes a group, played by the server, against the room\'s 64 mob players' },
    allocations: { kind: 'switch', help: 'sample native combat allocations into out/profile' },
    active: { kind: 'switch', help: 'every player moves, strikes or steers a possessed foe at the game\'s send rate' },
    built: { kind: 'text', usage: 'folder', help: 'use a saved build containing room.js, skipping the server build' },
    unseen: { kind: 'switch', help: 'with --active, send hidden heroes less often but steer at full rate' },
    biome: {
      kind: 'choice',
      choices: ['forest', 'crypt'],
      usage: 'forest|crypt',
      help: 'only this arena (default both)',
    },
    core: { kind: 'number', usage: 'n', help: 'add Docker affinity to one logical CPU, keeping the one-CPU quota' },
    cpus: { kind: 'number', usage: 'n', help: 'Docker CPU quota in cores (default 1)' },
    deadlines: { kind: 'switch', help: 'fail a Docker run on any combat tick over 1/30 second' },
    docker: { kind: 'switch', help: 'pace the local fight at 30 Hz in an offline node:24-alpine container' },
    full: { kind: 'switch', help: 'require 64 players steering and attacking four live Expert AI heroes together' },
    groups: {
      kind: 'number',
      usage: '1|2',
      default: 1,
      help: '2: one room with a group in each arena at once, 32 players each',
    },
    isolate: { kind: 'switch', help: 'generate live client packets on a separate worker in the same Docker quota' },
    pool: { kind: 'number', usage: 'n', help: 'set the number of V8 background workers in Docker' },
    period: { kind: 'number', usage: 'ms', help: 'Docker CPU quota refill interval in ms for a one-CPU run' },
    player: {
      kind: 'switch',
      help: 'after build and build:patch, play a private room in two browser pages and compare the web build',
    },
    part: {
      kind: 'choice',
      choices: ['bank', 'party', 'room', 'versus'],
      usage: 'bank|party|room|versus',
      help: 'with --player, only this part of it',
    },
    poses: { kind: 'switch', help: 'count enemy pose scripts and bodies in the checkpoints, by kind' },
    profile: { kind: 'switch', help: 'keep function names and save a Node CPU profile per room under out/profile' },
    recover: { kind: 'switch', help: 'then restart in a fresh process and compare the next second' },
    seconds: { kind: 'number', usage: 'n', help: 'how long it is fought (10 seconds, 20 with --full)' },
    semi: { kind: 'number', usage: 'MiB', help: 'set the V8 semi-space limit in Docker, in MiB' },
    stalls: { kind: 'switch', help: 'sample Linux scheduler and quota counters around each Docker tick' },
    tier: { kind: 'number', usage: 'n', help: 'limit V8 optimization to tier 0 through 3 in Docker' },
    trials: { kind: 'number', usage: 'n', help: 'repeat the Docker arenas n times, each in a fresh container' },
    wave: { kind: 'number', usage: 'n', help: 'the wave fought (1, or 119 with --full)' },
  },
  async run(options) {
    const { biome, groups, profile, recover, player, part, built, unseen, poses, full, docker } = options;
    let { ai, wave, seconds, active } = options;
    const { allocations, core, cpus, deadlines, isolate, period, pool, semi, stalls } = options;
    if (allocations && (docker || player || profile || built)) {
      throw Error('--allocations needs a fresh native room without --docker, --player, --profile or --built');
    }
    const { tier, trials = 1 } = options;
    if (tier !== undefined && (!docker || !Number.isInteger(tier) || tier < 0 || tier > 3)) {
      throw Error('--tier requires --docker and a V8 optimization tier from 0 to 3');
    }
    if (options.trials !== undefined && (!docker || !Number.isSafeInteger(trials) || trials < 1)) {
      throw Error('--trials requires --docker and a positive whole number of trials');
    }
    if (isolate && (!docker || !(active || full))) {
      throw Error('--isolate requires --docker and either --active or --full');
    }
    if (semi !== undefined && (!docker || !Number.isInteger(semi) || semi < 1 || semi > 16)) {
      throw Error('--semi requires --docker and a whole number of MiB from 1 to 16');
    }
    if (pool !== undefined && (!docker || !Number.isInteger(pool) || pool < 1 || pool > 16)) {
      throw Error('--pool requires --docker and 1 to 16 background workers');
    }
    if (period !== undefined && (!docker || !Number.isInteger(period) || period < 1 || period > 1000
      || (cpus ?? 1) !== 1)) {
      throw Error('--period requires --docker, a one-CPU quota and a whole number of ms from 1 to 1000');
    }
    if (core !== undefined && (!docker || !Number.isSafeInteger(core) || core < 0 || (cpus ?? 1) !== 1)) {
      throw Error('--core requires --docker, a nonnegative logical CPU and a one-CPU quota');
    }
    if (stalls && !docker) throw Error('--stalls requires --docker');
    if (deadlines && !docker) throw Error('--deadlines requires --docker');
    if (cpus !== undefined && (!docker || !Number.isFinite(cpus) || cpus <= 0)) {
      throw Error('--cpus requires --docker and a positive CPU quota');
    }
    if (docker && (player || profile)) throw Error('--docker measures a built room without --player or --profile');
    if (full) {
      if (groups !== 1 || player) throw Error('--full needs one group in the local handler test');
      active = true;
      ai = true;
    }
    wave ??= full ? 119 : 1;
    seconds ??= full ? 20 : 10;
    if (player) return (await import('../patchPlayer.mjs')).checkPlayer(part);
    const { execFile } = await import('node:child_process');
    const { join, resolve } = await import('node:path');
    const { promisify } = await import('node:util');
    const { OUT, REPO } = await import('../paths.mjs');
    const run = promisify(execFile);
    if (unseen && !active) throw Error('--unseen requires --active');
    if (built && profile) throw Error('--profile requires a fresh readable build');
    if (!built)
      await run(
        process.execPath,
        ['node_modules/vite/bin/vite.js', 'build', '--config', 'server/patch/vite.config.ts'],
        {
          cwd: REPO,
          timeout: 60000,
          env: { ...process.env, FIGHT_READABLE: profile || allocations ? '1' : '0' },
        }
      );
    const { pathToFileURL } = await import('node:url');
    const entry = pathToFileURL(resolve(REPO, built || 'server/patch/dist/server', 'room.js')).href;
    if (built) console.log('Using existing handlers from ' + entry);
    console.log('Local time in the handlers (ms), 64 players in a room. No Patch network or persistence.');
    if (docker) console.log(`Offline Docker, CPU quota ${cpus ?? 1}, 512 MiB. Main fight at 30 Hz.`);
    if (isolate) console.log('The live clients run on a separate worker in the same Docker quota.');
    if (tier !== undefined) console.log(`V8 maximum optimization tier ${tier}.`);
    if (period !== undefined) console.log(`CPU quota of ${period} ms per ${period} ms interval.`);
    if (pool !== undefined) console.log(`V8 background worker pool size ${pool}.`);
    if (semi !== undefined) console.log(`V8 semi-space limit ${semi} MiB.`);
    if (core !== undefined) console.log(`All container threads limited to logical CPU ${core}.`);
    if (profile) console.log('Profiling a readable build. Run again without --profile to measure the upload.');
    let failed = false;
    const arenas = rooms({ biome, groups, wave, ai, full });
    const runs = [];
    for (let i = 0; i < trials * arenas.length; i++) {
      const room = arenas[i % arenas.length];
      const tag = trials === 1 ? room.name : `trial ${1 + Math.floor(i / arenas.length)}/${trials} ${room.name}`;
      const flags = profile
        ? [
            '--cpu-prof',
            '--cpu-prof-dir=' + join(OUT, 'profile'),
            `--cpu-prof-name=patch-${room.name.replace(' ', '-')}.cpuprofile`,
          ]
        : [];
      const heap = allocations && join(OUT, 'profile', `patch-${room.name.replace(' ', '-')}.heapprofile`);
      if (heap) {
        const { mkdir } = await import('node:fs/promises');
        await mkdir(join(OUT, 'profile'), { recursive: true });
        console.log('Sampling a readable build. Ignore timings here. Heap profile: ' + heap);
      }
      const plan = { heap, isolate, groups: room.groups, seconds, active, recover, unseen, entry, poses, stalls };
      let result;
      if (docker) {
        const { dockerRoom } = await import('../patchDocker.mjs');
        result = await dockerRoom(plan, cpus, { core, period, pool, semi, tier });
      } else {
        const args = [...flags, 'tools/lab/node/patchRoom.mjs', JSON.stringify(plan)];
        const { stdout } = await run(process.execPath, args, { cwd: REPO, timeout: 60000 + seconds * 2000 });
        result = JSON.parse(stdout);
      }
      console.log(report(tag, result));
      if (trials > 1) runs.push(result.paced);
      if (deadlines && result.paced.late) {
        console.error(`FAILED: ${tag} exceeded the 30 Hz deadline on ${result.paced.late} combat ticks`);
        failed = true;
      }
      const busiest = Math.max(result.setup.handlers, result.recovery?.handlers ?? 0);
      if (busiest >= BUDGET_MS) console.warn(`Reached the approximate ${BUDGET_MS} ms room CPU budget here.`);
      const quiet = result.groups.filter((group) => group.worlds < seconds * 20 || !group.most || (ai && !group.ai));
      if (full) {
        const { controls } = result.groups[0];
        if (controls.seconds < 1) {
          console.error('FAILED: need 64 steering against four live heroes for a second after all 64 make moves');
          failed = true;
        }
      }
      if (quiet.length || result.saved > MEMORY_BYTES) {
        console.error('FAILED: expected 20 shared worlds a second with foes appearing, and a save the room can keep');
        failed = true;
      }
    }
    if (runs.length) console.log(trialReport(runs));
    return failed ? 1 : 0;
  },
};
