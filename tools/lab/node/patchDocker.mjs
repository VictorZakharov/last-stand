// Run the same lab worker with the built room in a fresh, offline Linux container.
// The host rolls gear with Vite. Only plain game inputs cross into the worker.
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO } from './paths.mjs';

const FILES = [
  'server/patch/frames.ts', 'server/patch/pack.ts', 'src/net/unseenReports.ts',
  'tools/lab/node/patchClients.mjs', 'tools/lab/node/patchLoad.mjs',
  'tools/lab/node/patchMeasure.mjs', 'tools/lab/node/patchResume.mjs', 'tools/lab/node/patchRoom.mjs',
];

/** Mount only the worker and its inputs. No image pull, host port, repository or credentials. */
export function dockerArgs(server, limit, cpus = 1, { core, period, pool, semi, tier } = {}) {
  // Docker's --cpus shorthand uses its default CPU bandwidth period. Supply both microsecond
  // limits explicitly for a shorter period, keeping the same aggregate CPU allowance.
  const quota = period === undefined ? [`--cpus=${cpus}`]
    : ['--cpu-period=' + period * 1000, '--cpu-quota=' + period * 1000 * cpus];
  const options = [];
  if (pool !== undefined) options.push('--v8-pool-size=' + pool);
  if (semi !== undefined) options.push('--max-semi-space-size=' + semi);
  const mount = (source, file) => ['--mount', `type=bind,source=${source},target=/trial/${file},readonly`];
  return [
    'run', '--rm', '-i', '--pull=never', '--user=node', '--network=none', '--read-only', '--cap-drop=ALL',
    '--security-opt=no-new-privileges', ...quota, '--memory=512m', '--memory-swap=512m', '--pids-limit=64',
    ...(core === undefined ? [] : ['--cpuset-cpus=' + core]),
    ...(options.length ? ['--env=NODE_OPTIONS=' + options.join(' ')] : []),
    '--label=last-stand.lab=patch', '--workdir=/trial',
    ...FILES.flatMap(file => mount(resolve(REPO, file), file)), ...mount(server, 'build'),
    'node:24-alpine', 'timeout', '-s', 'KILL', String(limit), 'node',
    ...(tier === undefined ? [] : ['--max-opt=' + tier]), 'tools/lab/node/patchRoom.mjs', '-',
  ];
}

/** One fresh process for the room and, on recovery, another in the same container. */
export async function dockerRoom(plan, cpus, settings) {
  const gear = {};
  if (plan.groups.some(group => group.ai)) {
    const { aiSpecs } = await import('../../../server/patch/aiSpecs.ts');
    for (const { ai, wave, seed } of plan.groups) if (ai) gear[seed] = aiSpecs(ai, wave, 'expert', seed);
  }
  const limit = 60 + Math.ceil(plan.seconds * 2);
  const args = dockerArgs(dirname(fileURLToPath(plan.entry)), limit, cpus, settings);
  const input = JSON.stringify({ ...plan, entry: 'file:///trial/build/room.js', gear });
  const result = execFileSync('docker', args, {
    input, encoding: 'utf8', windowsHide: true, timeout: (limit + 10) * 1000,
  });
  return JSON.parse(result);
}
