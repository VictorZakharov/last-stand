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
  const { HOUSE_OBJECTS, HOUSES, houseDoor, outsideOf, insideOf } = await server.ssrLoadModule('/src/data/houses.ts');
  const { HOUSEHOLDS } = await server.ssrLoadModule('/src/data/households.ts');
  const { HOMES, STREETS } = await server.ssrLoadModule('/src/data/neighbours.ts');
  const { FARM_HOME, WORKERS, FARM } = await server.ssrLoadModule('/src/data/farmLife.ts');
  const { MILL } = await server.ssrLoadModule('/src/data/windmill.ts');
  const { FARM_WAYS } = await server.ssrLoadModule('/src/data/littleWood.ts');
  const { inRiver, FOOTBRIDGE } = await server.ssrLoadModule('/src/world/villageLand.ts');
  const { builtOf, gapBetween, walkwaysWide,
    WALKWAY } = await server.ssrLoadModule('/tools/lab/page/villageWalkways.ts');
  // A count of ten still passes when two households trade places or a child gets the adult's bed.
  const expected = {
    apiary: [2, 'Honeycomb Cottage', 'fenn', 'ena'],
    dyehouse: [9, 'Madder House', 'mara', 'pip'],
    gardener: [1, 'Gardener’s Cottage', 'marketGardener', 'stockman'],
    orchard: [7, 'Russet House', 'orrin', 'lark'],
    pottery: [6, 'Kiln End', 'nessa', 'bram'],
  };
  const homes = Object.keys(expected);
  assert.equal(new Set(Object.values(HOUSEHOLDS).flat()).size, 10);
  assert.deepEqual([...STREETS, FARM_HOME].sort(), homes);
  assert.deepEqual({ ...HOMES, [FARM_HOME]: WORKERS }, HOUSEHOLDS);
  assert.deepEqual(Object.keys(FARM).sort(), [...WORKERS].sort());
  for (const id of homes) {
    const [building, name, ...pair] = expected[id];
    assert.deepEqual(HOUSEHOLDS[id], pair, name);
    assert.equal(HOUSES[id].cottage, building, name);
    const plot = COTTAGES[building];
    assert.ok(plot && !plot.open && plot.wingOf === undefined, id + ' needs an enclosed, independent home');
    assert.deepEqual(Object.values(HOUSES).filter(h => h.cottage === building).map(h => h.id), [id]);
    const entries = HOUSE_OBJECTS.filter(o => o.use === 'enter' && o.into === id);
    const exits = HOUSE_OBJECTS.filter(o => o.use === 'leave' && o.room === id);
    assert.equal(entries.length, 1, name);
    assert.equal(exits.length, 1, name);
    assert.equal(entries[0].name, name);
    const outside = outsideOf(id);
    assert.deepEqual(entries[0].stand, [outside.x, outside.z]);
    const inside = insideOf(id);
    const [x, z] = exits[0].stand;
    assert.ok(Math.hypot(inside.x - x, inside.z - z) <= exits[0].reach, name + ' exit');
  }
  assert.equal(walkwaysWide(true).caught, true);
  assert.deepEqual(walkwaysWide(false).problems, []);
  const door = houseDoor('dyehouse');
  assert.ok(FARM_WAYS.some(([[x, z]]) => Math.hypot(door.x - x, door.z - z) < 0.1));
  const built = builtOf(COTTAGES);
  const walls = id => built.find(b => b.name === 'cottage ' + HOUSES[id].cottage).outline;
  for (const id of [FARM_HOME, 'dyehouse']) {
    for (const [x, z] of walls(id)) assert.ok(x > FOOTBRIDGE.x && !inRiver(x, z), id + ' must be on the village bank');
  }
  assert.deepEqual(homes.filter(id => houseDoor(id).x < FOOTBRIDGE.x), ['apiary']);
  const outline = walls('apiary');
  const clearance = gapBetween(outline, [[MILL.x, MILL.z]]) - MILL.foot;
  assert.ok(clearance >= WALKWAY, 'mill lane only ' + clearance + ' m wide');
  t.diagnostic('Mill lane ' + clearance.toFixed(2) + ' m wide');
});

// Houses added by the north wall bent the palisade off the crypt's gap, and its logs stood in the crypt's gate. A back
// gate cut in the yard's fence left a shield hanging in the air.
test('the palisade opens where the ways out stand, and the yard\'s shields hang on its fence', async (t) => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  t.after(() => server.close());
  const { ENTRANCES, GAP_HALF, YARD } = await server.ssrLoadModule('/src/data/village.ts');
  const { YARD_DRESSING } = await server.ssrLoadModule('/src/data/yardDressing.ts');
  const { COTTAGE, inBox, palisadePolygon } = await server.ssrLoadModule('/src/world/villagePlan.ts');
  const { COTTAGES } = await server.ssrLoadModule('/src/data/village.ts');
  const logs = palisadePolygon(720);
  for (const [id, { gap, out, portalOut }] of Object.entries(ENTRANCES)) {
    const inFrame = ([x, z]) => [
      (z - gap[1]) * out[0] - (x - gap[0]) * out[1],
      (x - gap[0]) * out[0] + (z - gap[1]) * out[1],
    ];
    const near = logs.map(inFrame).filter(([across, along]) => Math.hypot(across, along) < portalOut + GAP_HALF);
    const middle = Math.min(...near.map(([across, along]) => Math.hypot(across, along)));
    assert.ok(middle < 0.3, id + ': the palisade passes ' + middle.toFixed(2) + ' m from its gap');
    // (no log left standing on the walk from the gap to the portal, as wide as the gate)
    const standing = near.filter(([across, along]) =>
      Math.hypot(across, along) >= GAP_HALF && along > -1 && Math.abs(across) < 3.6);
    assert.deepEqual(standing, [], id + ': logs stand before its portal');
    for (let along = -0.8; along < portalOut; along += 0.5) {
      for (const across of [-GAP_HALF, GAP_HALF]) {
        const x = gap[0] + out[0] * along - out[1] * across, z = gap[1] + out[1] * along + out[0] * across;
        const met = COTTAGES.findIndex(c =>
          inBox(x, z, c.x, c.z, COTTAGE.w / 2 * c.size, COTTAGE.d / 2 * c.size, c.facing, 0.5));
        assert.equal(met, -1, id + ': cottage ' + met + ' stands in its walk');
      }
    }
  }
  const { halfX, gate, backGate } = YARD;
  for (const { id, x } of YARD_DRESSING.shields) {
    const [from, to] = x < backGate ? [-halfX, backGate - gate] : [backGate + gate, halfX];
    assert.ok(x > from && x < to, id + '\'s shield hangs in the back gate');
    // (the posts as the builder spaces them, world/village.ts: the shield midway between two)
    const bays = Math.max(2, Math.round((to - from) / 1.6)), along = (x - from) / (to - from) * bays % 1;
    assert.ok(Math.abs(along - 0.5) < 0.1, id + '\'s shield hangs over a post');
  }
});
