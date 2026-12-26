// Use the same plan and clearance checks as lab village, without booting a renderer.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('the farm households have distinct doors and a clear lane by the windmill', async (t) => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  t.after(() => server.close());
  const { COTTAGES } = await server.ssrLoadModule('/src/data/village.ts');
  const { HOUSE_OBJECTS, HOUSES, houseDoor } = await server.ssrLoadModule('/src/data/houses.ts');
  const { HOMES, STREETS } = await server.ssrLoadModule('/src/data/neighbours.ts');
  const { FARM_HOME, WORKERS } = await server.ssrLoadModule('/src/data/farmLife.ts');
  const { MILL } = await server.ssrLoadModule('/src/data/windmill.ts');
  const { FARM_WAYS } = await server.ssrLoadModule('/src/data/littleWood.ts');
  const { inRiver, FOOTBRIDGE } = await server.ssrLoadModule('/src/world/villageLand.ts');
  const { builtOf, gapBetween, walkwaysWide, WALKWAY } = await server.ssrLoadModule('/tools/lab/page/villageWalkways.ts');
  const homes = [...STREETS, FARM_HOME];
  assert.equal(homes.length, 5);
  assert.deepEqual(Object.fromEntries(homes.map(id => [HOUSES[id].cottage, [...(HOMES[id] ?? WORKERS)].sort()])), {
    1: ['marketGardener', 'stockman'],
    2: ['ena', 'fenn'],
    6: ['bram', 'nessa'],
    7: ['lark', 'orrin'],
    9: ['mara', 'pip'],
  });
  assert.equal(new Set([...Object.values(HOMES).flat(), ...WORKERS]).size, 10);
  assert.equal(new Set(homes.map(id => HOUSES[id].cottage)).size, homes.length);
  for (const id of homes) {
    const plot = COTTAGES[HOUSES[id].cottage];
    assert.ok(plot);
    assert.ok(!plot.open && plot.wingOf === undefined, id + ' needs an enclosed, independent home');
    assert.deepEqual(Object.keys(HOUSES).filter(key => HOUSES[key].cottage === HOUSES[id].cottage), [id]);
    assert.equal(HOUSE_OBJECTS.filter(o => o.use === 'enter' && o.into === id).length, 1);
  }
  assert.equal(walkwaysWide(true).caught, true);
  assert.deepEqual(walkwaysWide(false).problems, []);
  const door = houseDoor('dyehouse');
  assert.ok(FARM_WAYS.some(([[x, z]]) => Math.hypot(door.x - x, door.z - z) < 0.1));
  const built = builtOf(COTTAGES);
  const walls = id => built.find(b => b.name === 'cottage ' + HOUSES[id].cottage).outline;
  assert.equal(HOUSES[FARM_HOME].cottage, 1, 'the gardeners live in the original farmhouse');
  for (const id of [FARM_HOME, 'dyehouse']) {
    for (const [x, z] of walls(id)) assert.ok(x > FOOTBRIDGE.x && !inRiver(x, z), id + ' must be on the village bank');
  }
  assert.deepEqual(homes.filter(id => houseDoor(id).x < FOOTBRIDGE.x), ['apiary']);
  const outline = walls('apiary');
  const clearance = gapBetween(outline, [[MILL.x, MILL.z]]) - MILL.foot;
  assert.ok(clearance >= WALKWAY, 'mill lane only ' + clearance + ' m wide');
  t.diagnostic('Mill lane ' + clearance.toFixed(2) + ' m wide');
});
