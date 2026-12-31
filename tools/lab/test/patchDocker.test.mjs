import assert from 'node:assert/strict';
import { test } from 'node:test';
import patch, { trialReport } from '../node/commands/patch.mjs';
import { dockerArgs } from '../node/patchDocker.mjs';
import { allocated, costs, pauses, pressure, relativeCost, timing } from '../node/patchMeasure.mjs';

test('the Docker lab runs offline with a bounded quota and only read-only worker inputs', () => {
  const args = dockerArgs('/built server', 100);
  for (const flag of ['--rm', '--read-only', '--network=none', '--pull=never', '--cpus=1', '--memory=512m']) {
    assert.ok(args.includes(flag), flag);
  }
  const mounts = args.filter((_, index) => args[index - 1] === '--mount');
  assert.ok(mounts.every(mount => mount.endsWith(',readonly')));
  const targets = mounts.map(mount => mount.split('target=/trial/')[1].split(',')[0]);
  assert.deepEqual(targets, [
    'server/patch/frames.ts', 'server/patch/pack.ts', 'src/net/unseenReports.ts',
    'tools/lab/node/patchClients.mjs', 'tools/lab/node/patchLoad.mjs',
    'tools/lab/node/patchMeasure.mjs', 'tools/lab/node/patchResume.mjs', 'tools/lab/node/patchRoom.mjs', 'build',
  ]);
  assert.ok(args.includes('type=bind,source=/built server,target=/trial/build,readonly'));
  assert.ok(dockerArgs('/test', 90, 2).includes('--cpus=2'));
  assert.ok(!args.some(a => a.startsWith('--cpuset-cpus=')));
  const short = dockerArgs('/test', 90, 1, { period: 10 });
  assert.ok(short.includes('--cpu-period=10000') && short.includes('--cpu-quota=10000'));
  assert.ok(!short.some(a => a.startsWith('--cpus=')));
  assert.ok(!args.some(a => a.includes('NODE_OPTIONS')));
  assert.ok(dockerArgs('/test', 90, 1, { pool: 1 }).includes('--env=NODE_OPTIONS=--v8-pool-size=1'));
  const memory = dockerArgs('/test', 90, 1, { pool: 1, semi: 8 });
  assert.ok(memory.includes('--env=NODE_OPTIONS=--v8-pool-size=1 --max-semi-space-size=8'));
  assert.ok(memory.includes('--memory=512m') && memory.includes('--cpus=1'));
  const capped = dockerArgs('/test', 90, 1, { tier: 2 });
  assert.deepEqual(capped.slice(-4), ['node', '--max-opt=2', 'tools/lab/node/patchRoom.mjs', '-']);
  assert.ok(!args.some(a => a.startsWith('--max-opt=')));
  const pinned = dockerArgs('/test', 90, 1, { core: 0 });
  assert.ok(pinned.includes('--cpuset-cpus=0') && pinned.includes('--cpus=1'));
});

test('a Docker measurement cannot silently become a native, browser or profiling run', async () => {
  await assert.rejects(patch.run({ tier: 2 }), /--tier/);
  for (const tier of [-1, 1.5, 4]) await assert.rejects(patch.run({ docker: true, tier }), /--tier/);
  await assert.rejects(patch.run({ trials: 1 }), /--trials/);
  for (const trials of [0, 1.5]) await assert.rejects(patch.run({ docker: true, trials }), /--trials/);
  await assert.rejects(patch.run({ isolate: true, active: true }), /--isolate/);
  await assert.rejects(patch.run({ isolate: true, docker: true }), /--isolate/);
  await assert.rejects(patch.run({ semi: 8 }), /--semi/);
  for (const semi of [0, 1.5, 17]) await assert.rejects(patch.run({ docker: true, semi }), /--semi/);
  await assert.rejects(patch.run({ docker: true, pool: 0 }), /--pool/);
  await assert.rejects(patch.run({ pool: 1 }), /--pool/);
  await assert.rejects(patch.run({ docker: true, period: 10, cpus: 2 }), /--period/);
  await assert.rejects(patch.run({ docker: true, period: 0 }), /--period/);
  await assert.rejects(patch.run({ docker: true, core: 0, cpus: 2 }), /--core/);
  await assert.rejects(patch.run({ docker: true, core: -1 }), /--core/);
  await assert.rejects(patch.run({ docker: true, allocations: true }), /--allocations/);
  await assert.rejects(patch.run({ built: 'old', allocations: true }), /--allocations/);
  await assert.rejects(patch.run({ profile: true, allocations: true }), /--allocations/);
  await assert.rejects(patch.run({ stalls: true }), /--stalls requires --docker/);
  await assert.rejects(patch.run({ deadlines: true }), /--docker/);
  await assert.rejects(patch.run({ cpus: 1 }), /--docker/);
  await assert.rejects(patch.run({ docker: true, cpus: 0 }), /positive CPU/);
  await assert.rejects(patch.run({ docker: true, profile: true }), /--profile/);
  await assert.rejects(patch.run({ docker: true, player: true }), /--player/);
});

test('a clean cold repeat keeps earlier misses and unknown throttle counts in the total', () => {
  const bad = { ticks: 1800, late: 2, lateCpu: 1, most: 49, lateWindows: 3, throttles: 2 };
  const good = { ticks: 1800, late: 0, lateCpu: 0, most: 14, lateWindows: 1, throttles: 1 };
  const text = trialReport([bad, good]);
  assert.match(text, /1 of 2 cold rooms/);
  assert.match(text, /2 late ticks of 3600, 1 also late on CPU, peak 49.00 ms/);
  assert.match(text, /4 over budget including clients and checks. Quota throttles in combat: 3/);
  assert.match(trialReport([bad, { ...good, throttles: 'unknown' }]), /combat: unknown/);
});

test('checkpoint costs include allocations reclaimed during the call and the cold outlier', () => {
  const heap = usedHeapSize => ({ heapStatistics: { usedHeapSize } });
  const bytes = allocated(95, 10, [
    { beforeGC: heap(105), afterGC: heap(25) },
    { beforeGC: heap(50), afterGC: heap(5) },
  ]);
  assert.equal(bytes, 40);
  const saves = Array.from({ length: 100 }, () => ({ ms: 1, heap: 10 }));
  saves[0] = { ms: 140, heap: bytes };
  saves[6].ms = 8;
  assert.deepEqual(costs(saves), { count: 100, total: 246, heap: 1030, median: 1, p99: 8, peak: 140 });
  assert.equal(costs([]).peak, 0);
});

test('checkpoint work relative to combat cancels a uniform change in CPU speed', () => {
  const ratio = scale => relativeCost({ count: 600, total: 700 * scale }, { count: 20, total: 100 * scale });
  assert.equal(ratio(1), 5);
  assert.equal(ratio(3), ratio(1));
  assert.equal(relativeCost({ count: 5, total: 7 }, { count: 0, total: 0 }), undefined);
});

test('the deadline counts the first tick, captures and commits, even below the top eight', () => {
  const period = 1000 / 30;
  const ticks = Array.from({ length: 600 }, () => ({ ms: period }));
  assert.equal(timing(ticks, period).late, 0);
  ticks[0].ms += 0.0001;
  ticks[0].input = 5;
  ticks[0].work = period - 4;
  ticks[1].input = 1;
  ticks[1].work = period - 1;
  for (let i = 1; i <= 10; i++) ticks[i].ms = period + i;
  ticks[9].phase = 'capture';
  ticks[10].wrote = true;
  const result = timing(ticks, period);
  assert.equal(result.most, period + 10);
  assert.equal(result.p99, period + 4);
  assert.equal(result.late, 11);
  assert.equal(result.lateCpu, 1);
  assert.equal(result.lateWrites, 1);
  assert.equal(result.lateCaptures, 1);
  assert.equal(result.slow.length, 11, 'include every miss even when more than eight');
  assert.equal(timing(ticks.slice(11), period).slow.length, 8);
});

test('stall counters cover a single tick and preserve unknown or reset readings', () => {
  const read = (ns, n) => pressure(file => file.endsWith('schedstat')
    ? `100 ${ns} 7\n` : `usage_usec 100\nnr_throttled ${n}\nthrottled_usec 22\n`);
  const a = read(500_000, 10), b = read(4_000_000, 12);
  assert.deepEqual(pauses(a, b), { wait: 3.5, quota: 2 });
  assert.deepEqual(pauses(b, b), { wait: 0, quota: 0 });
  assert.deepEqual(pauses(b, a), { wait: null, quota: null });
  const missing = pressure(() => { throw Error('not mounted'); });
  assert.deepEqual(pauses(a, missing), { wait: null, quota: null });
  assert.deepEqual(pauses(pressure(() => ''), b), { wait: null, quota: null });
});
