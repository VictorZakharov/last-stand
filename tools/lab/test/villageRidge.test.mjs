import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('the northern library and Odo have clear approaches and correctly signed doors', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  t.after(() => server.close());
  const load = name => server.ssrLoadModule('/' + name + '.ts');
  const { COTTAGES } = await load('src/data/village');
  const { HOUSES, houseDoor, outsideOf } = await load('src/data/houses');
  const { SIGNPOSTS } = await load('src/data/signposts');
  const { footpathOf, insidePalisade, solidAt } = await load('src/world/villagePlan');
  const { walkwaysWide } = await load('tools/lab/page/villageWalkways');
  assert.equal(walkwaysWide(true).caught, true);
  assert.deepEqual(walkwaysWide(false).problems, []);
  for (const [id, label, x, z] of [['merchant', 'Odo', -16.367901, 22.965814], ['library', 'Library', -22, -42]]) {
    const cottage = COTTAGES[HOUSES[id].cottage];
    assert.ok(Math.hypot(cottage.x - x, cottage.z - z) < 0.001);
    const door = houseDoor(id);
    const arm = SIGNPOSTS.flatMap(post => post.arms).find(arm => arm.name === label);
    assert.deepEqual(arm.to, [door.x, door.z]);
    for (const p of [cottage, door, outsideOf(id)]) assert.ok(insidePalisade(p.x, p.z, 2.5));
    for (const [px, pz] of footpathOf(cottage)) {
      assert.ok(!solidAt(px, pz), label + ' path blocked at ' + [px, pz]);
    }
  }
});
