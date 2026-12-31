import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('the weather follows the active room, keeping every shelter and the porch dry', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const { stormRoofs } = await load('world/stormRoofs') as typeof import('../../../src/world/stormRoofs');
    const { PLACES, STABLE_DEEP } = await load('data/castle') as typeof import('../../../src/data/castle');
    const plan = await load('data/castlePlan') as typeof import('../../../src/data/castlePlan');
    const { GATE, WALLS, groundAt, inFrame } = plan;
    const sites = await load('data/wagonStops') as typeof import('../../../src/data/wagonStops');
    const { ELDER, HALT, atSite, roadsideStops } = sites;
    const { TERRACE, PORTICO } = await load('data/village') as typeof import('../../../src/data/village');
    const { prepare, near, at } = stormRoofs();
    const front = GATE.z - GATE.deep;
    prepare('castle', GATE.x, front);
    for (const side of [-1, 1]) assert.equal(at(GATE.x + 1.25 * side, front + 0.8), WALLS.top);
    assert.equal(at(GATE.x, front - 0.02), -Infinity);
    for (const [x, z] of [inFrame(PLACES.stores, -1.36, 1.26), inFrame(PLACES.stable, 4.2, STABLE_DEEP + 0.46),
      inFrame(PLACES.mews, -0.4, 1.9)]) {
      prepare('castle', x, z);
      assert.ok(at(x, z) > groundAt(x, z) + 2.1, 'dry and enough headroom under the eaves');
    }
    const { byFountain, ROTUNDA } = await load('data/castleGarden') as typeof import('../../../src/data/castleGarden');
    const [gx, gz] = byFountain(ROTUNDA.east, 0);
    prepare('castle', gx, gz);
    const apex = at(gx, gz);
    assert.ok(apex > groundAt(gx, gz) + 4);
    const ring = near.find(r => r.dome);
    assert.ok(ring && ring.lips.length === 12);
    for (const lip of ring.lips) {
      const brim = at(lip.x - 0.01 * lip.sin, lip.z - 0.01 * lip.cos);
      assert.ok(brim >= lip.y && brim < apex);
      assert.equal(at(lip.x + 0.01 * lip.sin, lip.z + 0.01 * lip.cos), -Infinity, 'runoff falls outside');
    }
    assert.equal(at(gx + 1.6, gz + 1.6), -Infinity, 'there are no dry corners beyond the dome');
    prepare('village', TERRACE.x, PORTICO.z);
    const bay = (PORTICO.x[0] + PORTICO.x[1]) / 2;
    for (const side of [-1, 1]) assert.ok(at(TERRACE.x + bay * side, PORTICO.z - 0.15) > TERRACE.high + 6);
    assert.equal(at(TERRACE.x, TERRACE.front), -Infinity);
    assert.ok(prepare('wagon', TERRACE.x, PORTICO.z));
    assert.equal(at(TERRACE.x, PORTICO.z), -Infinity);
    prepare('wagon', ELDER.x, ELDER.z);
    assert.ok(at(ELDER.x, ELDER.z) > 2.4);
    assert.equal(at(ELDER.x + 0.3, ELDER.z), -Infinity);
    const { HERO_RADIUS } = await load('data/balance') as typeof import('../../../src/data/balance');
    prepare('wagon', HALT.x, HALT.z);
    const shed = atSite(HALT, 2.5, 0);
    assert.ok(at(shed.x, shed.z) > 2.5, 'shelter below intact rafters');
    assert.equal(at(HALT.x, HALT.z), -Infinity, 'rain through the missing roof');
    // The ten broken boards occupy a tiny part of the cloud. Sampling
    // from either side of a cell boundary must keep the same dry edges.
    const { boards } = sites.brokenBay();
    const points = boards.flatMap(b =>
      [-1, 0, 1].map(side => atSite(HALT, 2.55, b.v + side * (b.width / 2 - 0.001))));
    for (const dx of [-15.6, -4, 0, 3.98, 18, 0]) {
      prepare('wagon', HALT.x + dx, HALT.z);
      for (const p of points) assert.ok(at(p.x, p.z) > 2.5, 'lost an intact board');
      for (let k = 1; k < boards.length; k++) {
        const crack = atSite(HALT, 2.55, (boards[k - 1].v + boards[k].v) / 2);
        assert.equal(at(crack.x, crack.z), -Infinity, 'rain blocked in a gap');
      }
    }
    const stops = roadsideStops();
    // Turn off the approach to the fireplace, under the longest board.
    for (let i = 0; i <= 32; i++) {
      const p = atSite(HALT, i * 0.05, -0.204);
      assert.ok(stops.every(o => Math.hypot(p.x - o.x, p.z - o.z) > HERO_RADIUS + o.r), 'no way under the boards');
    }
    const dry = atSite(HALT, 1.4, -0.204), hole = atSite(HALT, 1.4, 0.18);
    assert.ok(Math.abs(at(dry.x, dry.z) - 3.184) < 0.01, 'rain through a long board');
    assert.equal(at(hole.x, hole.z), -Infinity, 'a short board shelters empty air');
    assert.equal(near.filter(r => r.z > HALT.z).reduce((sum, r) => sum + r.lips.length, 0), 3);
    for (const r of near) {
      for (const lip of r.lips) {
        assert.ok(Math.abs(at(lip.x - 0.01 * r.sin, lip.z - 0.01 * r.cos) - lip.y) < 0.01);
        assert.equal(at(lip.x + 0.01 * r.sin, lip.z + 0.01 * r.cos), -Infinity);
      }
    }
    prepare('wagon', ELDER.x, ELDER.z);
    const { wetSlate, rainExposed } = await load('world/wetSlate') as typeof import('../../../src/world/wetSlate');
    const api = await load('engine/api/index') as typeof import('../../../src/engine/api/index');
    const { LitMaterial, Mesh, Node } = api;
    const roof = rainExposed(new LitMaterial({ color: 0x808090, roughness: 0.78 }));
    const red = roof.color.r;
    wetSlate(1);
    assert.ok(roof.color.r < red && roof.roughness < 0.4);
    wetSlate(0);
    assert.equal(roof.color.r, red);
    assert.equal(roof.roughness, 0.78);
    const { stormLayer } = await load('world/storm') as typeof import('../../../src/world/storm');
    const { weather } = await load('game/weatherState') as typeof import('../../../src/game/weatherState');
    const scene = new Node();
    const camera = new Node();
    camera.position.set(ELDER.x + 6, 1.6, ELDER.z);
    camera.updateMatrixWorld(true);
    const layer = stormLayer(scene, { prepare, near, at });
    assert.equal(scene.children.length, 2, 'no extra draws for dripping gutters');
    const spray = scene.getObjectByName('Driving rain and spray');
    assert.ok(spray instanceof Mesh);
    const water = spray.geometry.getAttribute('position');
    const colours = spray.geometry.getAttribute('color');
    const full = water.count;
    let light = 0;
    weather.wet = weather.rain = 1;
    let outside = 0;
    for (let i = 0; i < 90; i++) {
      weather.gust = Math.sin(i / 5);
      layer.step(1 / 30, i / 30, ELDER.x, ELDER.z, () => 0, i < 45, camera);
      const count: number = spray.geometry.drawRange.count;
      if (!i) light = water.count;
      assert.equal(water.count, i < 45 ? light : full);
      assert.equal(colours.count, water.count);
      assert.ok(spray.visible && count <= water.count);
      for (let j = 0; j < count; j++) {
        const y = water.getY(j);
        if (y > 2.1) continue;
        const x: number = water.getX(j) + spray.position.x;
        const z: number = water.getZ(j) + spray.position.z;
        if (Math.abs(z - ELDER.z) > 0.6) continue;
        if (x > ELDER.x + 0.4 && x < ELDER.x + 1.4) outside++;
        assert.ok(x < ELDER.x - 0.99 || x > ELDER.x + 0.01, 'driving rain under the porch');
      }
    }
    assert.ok(outside > 180, 'the area beside the porch must get wet');
    assert.ok(light > 0 && light * 1.5 < full, 'the low shower still uploads the full cloud');
    const pools = scene.getObjectByName('Rainwater in hollows');
    assert.ok(pools instanceof Mesh);
    const damp = pools.geometry.getAttribute('position');
    const indexes = pools.geometry.index!;
    let beneathLip = false;
    for (let i = 0; i < pools.geometry.drawRange.count; i++) {
      const j = indexes.getX(i);
      const x: number = damp.getX(j) + pools.position.x;
      const z: number = damp.getZ(j) + pools.position.z;
      assert.equal(at(x, z), -Infinity, 'a puddle formed inside');
      if (Math.abs(z - ELDER.z) < 1.4 && x > ELDER.x + 0.25 && x < ELDER.x + 0.8) beneathLip = true;
    }
    assert.ok(beneathLip, 'water collecting below the porch eave');
    const first = indexes.getX(0);
    const worldX = damp.getX(first) + pools.position.x;
    layer.step(1 / 30, 3, ELDER.x + 0.7, ELDER.z, () => 0, false, camera);
    assert.equal(damp.getX(first) + pools.position.x, worldX, 'puddle slid with the hero');
    weather.rain = 0;
    weather.gust = 0.3;
    layer.step(1 / 30, 20, ELDER.x, ELDER.z, () => 0, false, camera);
    const details = spray.userData.weather;
    assert.ok(details.leaves > 0 && details.leaves === spray.geometry.drawRange.count / 3);
    assert.equal(details.falling + details.splashes + details.streams, 0, 'splash survived a gap without drawing');
    weather.gust = 0;
    layer.step(1 / 30, 21, ELDER.x, ELDER.z, () => 0, false, camera);
    assert.ok(!spray.visible && pools.visible, 'wet patches outlast the stream');
    weather.wet = 0;
    layer.step(1 / 30, 22, ELDER.x, ELDER.z, () => 0, false, camera);
    assert.ok(!spray.visible && !pools.visible, 'ground dries cleanly');
    const { VILLAGE_ARCH: gate } = await load('data/villageGrown') as typeof import('../../../src/data/villageGrown');
    const { roadX, EAST_SILL } = await load('data/wagon') as typeof import('../../../src/data/wagon');
    prepare('village', gate.x, gate.z);
    const lip = at(gate.x, gate.z);
    assert.ok(lip > 4.8);
    prepare('wagon', roadX(EAST_SILL), EAST_SILL);
    assert.equal(at(roadX(EAST_SILL), EAST_SILL), lip);

    // Return to a damp square in a lull. The next gust and a switch
    // to high must scatter new leaves instead of stacking them at 0,0.
    prepare('village', 0, 0);
    const square = new Node();
    const breeze = stormLayer(square, { prepare, near, at });
    const debris = square.getObjectByName('Driving rain and spray');
    assert.ok(debris instanceof Mesh);
    const vertices = debris.geometry.getAttribute('position');
    weather.wet = 0.5;
    breeze.step(1 / 30, 23, 0, 0, () => 0, true, camera);
    assert.ok(!debris.visible);
    weather.gust = 0.42;
    for (const low of [true, false]) {
      breeze.step(1 / 30, low ? 24 : 24 + 1 / 30, 0, 0, () => 0, low, camera);
      const count: number = debris.geometry.drawRange.count;
      const leaves = new Set<string>();
      for (let i = 0; i < count; i += 6) {
        const x = (vertices.getX(i) + vertices.getX(i + 2)) / 2;
        const z = (vertices.getZ(i) + vertices.getZ(i + 2)) / 2;
        leaves.add(Math.round(x) + ',' + Math.round(z));
      }
      assert.ok(debris.visible && count >= (low ? 6 : 15) * 6);
      assert.ok(leaves.size >= count / 8, 'leaves clumped on the first gust or a quality switch');
      assert.equal(vertices.count, debris.geometry.getAttribute('color').count);
      assert.ok(vertices.count >= count && vertices.count < light / 20, 'gust still uploads the rain cloud');
    }
    weather.rain = 1;
    breeze.step(1 / 30, 25, 0, 0, () => 0, false, camera);
    assert.equal(vertices.count, full, 'restore the cloud for the next shower');
    assert.ok(debris.geometry.drawRange.count > light / 2 && debris.geometry.drawRange.count <= full);
  } finally {
    await vite.close();
  }
});
