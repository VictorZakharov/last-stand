import assert from 'node:assert/strict';
import test from 'node:test';
import { measureRoutes, replayError } from '../node/rustRoutes.mjs';

const poses = (foes = 2) => Array.from({ length: 3 }, (_, i) => Array(9 + 6 * foes).fill(i));

test('combat comparisons catch drift even when the final poses match', () => {
  const compare = rows => replayError(poses(), rows, 3, 2);
  assert.equal(compare(poses()), null);
  for (const col of [0, 5, 6, 8, 9, 16, 20]) {
    const rows = poses();
    rows[1][col]++;
    assert.match(compare(rows), /drift at frame 1/);
  }
  const bad = poses();
  bad[2][7] = NaN;
  assert.match(replayError(bad, bad, 3, 2), /drift/);
  assert.match(compare(poses().slice(1)), /incomplete/);
  assert.match(compare(poses(1)), /incomplete/);
  assert.match(compare(undefined), /incomplete/);
});

test('each renderer boots once, with the same screen, fight order and detail worker', async () => {
  const calls = [];
  const side = {
    heroClass: 'ranger', bootedAs: 'cold', shownScreen: 'full',
    drainMessages: () => ({ errors: ['first page error'], warnings: [] }),
    production: { take: () => ['request'] },
    ready: (...args) => calls.push(args),
    showOn: screen => calls.push(screen),
    command(id, c) {
      assert.equal(id, 'rustHere');
      assert.ok(c.detailWorker && c.replay);
      calls.push([c.instances, c.foes ?? 'gate']);
      const replay = poses(c.foes);
      if (c.foes === 100 && c.instances === 'shared') replay[1][6]++;
      return { replay, text: 'ok', problems: [], moments: [] };
    },
  };
  const run = await measureRoutes(side, { passes: true, reverse: true, action: true }, { frames: 3 });
  assert.deepEqual(calls, [
    ['separate', 'gate'], ['separate', 36], ['separate', 100], ['ranger', 'cold'], 'full',
    ['shared', 'gate'], ['shared', 36], ['shared', 100],
  ]);
  assert.ok(side.used);
  assert.deepEqual(run.problems.slice(0, 2), ['first page error', 'asked production request']);
  assert.match(run.problems[2], /fight 100 shared replay drift at frame 1/);
  assert.equal(run.text.match(/identical combat/g).length, 1);
});

test('a single shipping fight does not collect a second trajectory or change renderer modes', async () => {
  const calls = [];
  await measureRoutes({ command(id, c) {
    calls.push(c);
    return { text: '', problems: [], moments: [] };
  } }, { action: true, current: true, crowd: 1000 }, { frames: 90 });
  assert.equal(calls.length, 1);
  const [fight] = calls;
  assert.ok(fight.surrounded && fight.fight && !fight.replay);
  assert.equal(fight.instances, undefined);
  assert.equal(fight.foes, 1000);
});
