import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('road scrub reuses corners without dropping the back of a leaf or changing its diagonal', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const { scrubShapes } = await server.ssrLoadModule('/src/world/castle/pass/scrubShapes.ts');
  const shrubs = scrubShapes();
  assert.equal(shrubs.length, 3);
  for (const [kind, cards] of [40, 32, 30].entries()) {
    const { attributes, index } = shrubs[kind];
    const vertices = (11 + 1) * (4 + 1) + 4 * cards;
    for (const key of ['position', 'normal', 'uv', 'color']) assert.equal(attributes[key].count, vertices);
    assert.equal(index.count, 11 * 4 * 6 + cards * 12);
    assert.ok(vertices < index.count / 3);
    for (let k = 0; k < cards; k++) {
      const i = 11 * 4 * 6 + 12 * k;
      const at = 60 + 4 * k;
      const corners = Array.from(index.array.slice(i, i + 12) as Uint32Array, j => j - at);
      assert.deepEqual(corners, [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
    }
  }
});
