import assert from 'node:assert/strict';
import { test } from 'node:test';
import patch from '../node/commands/patch.mjs';
import { dockerArgs } from '../node/patchDocker.mjs';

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
    'tools/lab/node/patchLoad.mjs', 'tools/lab/node/patchResume.mjs', 'tools/lab/node/patchRoom.mjs', 'build',
  ]);
  assert.ok(args.includes('type=bind,source=/built server,target=/trial/build,readonly'));
  assert.ok(dockerArgs('/test', 90, 2).includes('--cpus=2'));
});

test('a Docker measurement cannot silently become a native, browser or profiling run', async () => {
  await assert.rejects(patch.run({ cpus: 1 }), /--docker/);
  await assert.rejects(patch.run({ docker: true, cpus: 0 }), /positive CPU/);
  await assert.rejects(patch.run({ docker: true, profile: true }), /--profile/);
  await assert.rejects(patch.run({ docker: true, player: true }), /--player/);
});
