import assert from 'node:assert/strict';
import { test } from 'node:test';
import { afterItsFirst } from '../../../src/engine/compileOnce.ts';

test('a pool shader starts beside the scene but each family shares its first compile', async () => {
  const stage = { module: {}, entryPoint: 'fs_main', constants: { SAMPLES: 4, BLENDED: 0 } };
  const same = { ...stage, constants: { BLENDED: 0, SAMPLES: 4 } };
  const scene = Promise.withResolvers();
  const pool = Promise.withResolvers();
  const asks = [];
  const ask = (name, made) => () => {
    asks.push(name);
    return made ?? Promise.resolve();
  };
  const first = afterItsFirst(stage, false, ask('scene', scene.promise));
  const second = afterItsFirst(same, false, ask('scene again'));
  const pooled = afterItsFirst(stage, true, ask('pool', pool.promise));
  const more = afterItsFirst(same, true, ask('pool again'));
  await afterItsFirst({ ...stage, entryPoint: 'fs_depth' }, false, ask('depth'));
  assert.deepEqual(asks, ['scene', 'pool', 'depth']);
  pool.resolve();
  await Promise.all([pooled, more]);
  assert.deepEqual(asks, ['scene', 'pool', 'depth', 'pool again']);
  scene.reject(new Error('refused'));
  await assert.rejects(first, /refused/);
  await second;
  assert.equal(asks.at(-1), 'scene again');
});
