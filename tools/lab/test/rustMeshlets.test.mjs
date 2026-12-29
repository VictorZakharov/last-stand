import assert from 'node:assert/strict';
import test from 'node:test';
import { meshletUploads } from '../page/rustMeshlets.ts';

test('worker vertex order survives transfer and the timed raw canary expands both runs', () => {
  const words = Uint32Array.of(2, 0, 1, 9, 8, 7, 0, 2, 1, 6, 3, 1);
  const runs = Uint32Array.of(0, 3, 6, 3);
  const args = [13, words, runs, Uint32Array.of(1, 0), new Float32Array(8), Float32Array.of(2, 0)];
  const engine = {
    add_packed_clusters(...got) {
      assert.equal(this, engine);
      got.forEach((v, i) => assert.equal(v, args[i]));
      return true;
    },
    add_clusters(id, indices, spans, ...tail) {
      assert.equal(id, 13);
      assert.deepEqual([...indices], [7, 9, 8, 6, 1, 3]);
      assert.deepEqual([...spans], [0, 3, 3, 3]);
      assert.deepEqual(tail, args.slice(3));
      return true;
    },
  };
  const original = engine.add_packed_clusters;
  for (const path of ['raw', 'packed']) {
    const probe = meshletUploads(engine, path);
    assert.ok(engine.add_packed_clusters(...args));
    assert.deepEqual(probe.counts, { uploads: 1, clusters: 2, corners: 6 });
    probe.restore();
    assert.equal(engine.add_packed_clusters, original);
  }
  engine.add_clusters = () => false;
  const probe = meshletUploads(engine, 'raw');
  assert.throws(() => engine.add_packed_clusters(...args), /refused/);
  probe.restore();
});
