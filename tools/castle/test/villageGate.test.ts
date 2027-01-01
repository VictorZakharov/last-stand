import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { atGate, VILLAGE_ARCH } from '../../../src/data/villageGrown.ts';
import { EAST_SILL, keepOnRoad, PAVED_APRON, roadCut, roadLimits, roadX } from '../../../src/data/wagon.ts';
import { roadsideStops } from '../../../src/data/wagonStops.ts';
import { roadTrees } from '../../../src/data/wagonWoods.ts';
import { apronHalf, apronPieces, pavingEnd } from '../../../src/world/wagonApron.ts';

test('Highwarden Road leaves through the east arch and the Crypt has its own street south of the square', async ctx => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const beta = await load('core/betaFeatures');
    beta.holdBetas(['castle']);
    const { VILLAGE_OBJECTS, exitPlace, GAP_HALF, ENTRANCES, yardClearance } = await load('data/village');
    const { outsideOf, HOUSE_OBJECTS } = await load('data/houses') as typeof import('../../../src/data/houses');
    const plan = await load('world/villagePlan') as typeof import('../../../src/world/villagePlan');
    const object = (id: string) => VILLAGE_OBJECTS.find((o: { id: string }) => o.id === id);
    const gate = object('castleArch'), crypt = object('crypt');
    assert.equal(gate.into, 'wagon');
    assert.equal(gate.away?.(), true, 'no hold, click or touch target across the open road');
    assert.ok(!HOUSE_OBJECTS.some(o => o.room === 'wagon' && o.use === 'leave'), 'no return prompt at the sill');
    assert.ok(HOUSE_OBJECTS.some(o => o.id === 'castleKeepOut'), 'ordinary doors are still interactive');
    assert.equal(object('wagonContract'), undefined, 'the roadside board must not start the escort');
    const { ODO } = await load('data/talk') as typeof import('../../../src/data/talk');
    const offer = ODO.nodes.start.replies.find(r => r.to === 'wagon')!;
    const context = { canEscort: true } as import('../../../src/data/talk').TalkContext;
    assert.ok(offer.when?.(context));
    assert.ok(!offer.when?.({ ...context, canEscort: false }));
    assert.equal(offer.act, undefined, 'asking about the job must not accept it');
    assert.ok(ODO.nodes.wagon.replies.some(r => r.act === 'wagon' && r.to === null));
    assert.ok(ODO.nodes.wagon.replies.some(r => !r.act && r.to === 'start'));
    assert.equal(crypt.biome, 'crypt');
    assert.equal(object('forest').biome, 'forest');
    assert.ok(!VILLAGE_OBJECTS.some((o: { into?: string }) => o.into === 'castle'));
    const lane = plan.roadLines[0].line;
    const axis = ([x, z]: readonly number[]) => {
      const dx = x - VILLAGE_ARCH.x, dz = z - VILLAGE_ARCH.z;
      return { across: 0.6 * dx + 0.8 * dz, inside: -0.8 * dx + 0.6 * dz };
    };
    const i = lane.findIndex(p => axis(p).inside <= 0);
    assert.ok(i > 10 && i < lane.length - 7);
    const end = axis(lane[lane.length - 1]);
    assert.ok(Math.abs(end.inside + PAVED_APRON) < 0.001 && Math.abs(end.across) < 0.001);
    assert.ok(PAVED_APRON < 4, 'the paving should end before the team turns');
    const width = plan.roadLines[0].width;
    assert.equal(width, 2 * apronHalf);
    const course = Array.from({ length: apronPieces + 1 }, (_, j) => pavingEnd(width * j / apronPieces - apronHalf));
    assert.equal(course[0], PAVED_APRON);
    assert.equal(course[apronPieces], PAVED_APRON);
    assert.ok(Math.min(...course) > -axis(lane[lane.length - 7]).inside, 'worn edge folds back into the road');
    assert.ok(Math.min(...course) < PAVED_APRON - 0.9, 'last course cuts straight across the path');
    for (let j = 0; j < apronPieces; j++) {
      const mid = pavingEnd(width * (j + 0.5) / apronPieces - apronHalf);
      assert.ok(Math.abs(mid - (course[j] + course[j + 1]) / 2) < 1e-6, 'gravel ignores the broken edge');
    }
    const before = axis(lane[i - 1]).inside;
    const u = i - 1 + before / (before - axis(lane[i]).inside);
    let length = before;
    for (let k = 1; k < i; k++) {
      length += Math.hypot(lane[k][0] - lane[k - 1][0], lane[k][1] - lane[k - 1][1]);
    }
    ctx.diagnostic(`Gate at ${u.toFixed(2)} of ${lane.length} samples, ${length.toFixed(2)} m from start`);
    for (const p of lane.slice(i - 7, i + 7)) assert.ok(Math.abs(axis(p).across) < 0.15);
    for (const o of [gate, crypt]) {
      const [x, z] = o.stand;
      assert.ok(Math.hypot(x - o.at[0], z - o.at[1]) < o.reach);
      assert.ok(plan.pavedAt(x, z), 'unmade approach to ' + o.id);
      assert.ok(!plan.solidAt(x, z), 'blocked approach to ' + o.id);
    }
    const back = outsideOf('wagon'), returned = exitPlace('crypt');
    assert.ok(plan.pavedAt(back.x, back.z) && plan.pavedAt(returned.x, returned.z));
    assert.ok(plan.toPolyline(...atGate(0, 0), lane) < 0.02);
    const gap = ENTRANCES.crypt.gap as [number, number];
    const south = plan.roadLines.find(road => plan.toPolyline(...gap, road.line) < 0.02);
    assert.ok(south && south.line !== lane && gap[1] > 30, 'no independent south gate');
    assert.ok(Math.hypot(...south.line[0]) < plan.SQUARE_EDGE, 'no street from the square');
    assert.ok(plan.toPolyline(returned.x, returned.z, south.line) < 0.02);
    assert.ok(plan.toPolyline(returned.x, returned.z, lane) > 30);
    const { PARCHMENTS } = await load('data/quests/hollis');
    const page = PARCHMENTS.find((s: { id: string }) => s.id === 'cryptway');
    assert.ok(plan.toPolyline(page.at[0], page.at[1], south.line) < 0.3, 'Hollis lost a page on the wrong road');
    const { SIGNPOSTS } = await load('data/signposts') as typeof import('../../../src/data/signposts');
    assert.deepEqual(SIGNPOSTS.flatMap(p => p.arms).find(arm => arm.name === 'Crypt')?.to, gap);
    const wood = ENTRANCES.forest.gap as [number, number];
    assert.deepEqual(SIGNPOSTS.flatMap(p => p.arms).find(arm => arm.name === 'Thornwood')?.to, wood);
    assert.ok(plan.toPolyline(...wood, plan.roadLines[1].line) < 0.05);
    const { portalPlace } = await load('data/village') as typeof import('../../../src/data/village');
    const { VILLAGE_VIEW } = await load('ui/roadMap');
    for (const id of ['forest', 'crypt'] as const) {
      const { x, z } = portalPlace(id);
      const back = exitPlace(id);
      assert.ok(plan.pavedAt(back.x, back.z) && plan.insidePalisade(back.x, back.z));
      assert.ok(!plan.insidePalisade(x, z));
      assert.ok(Math.min(x - VILLAGE_VIEW.x0, VILLAGE_VIEW.x1 - x, z - VILLAGE_VIEW.z0, VILLAGE_VIEW.z1 - z) > 10);
    }
    const { walkwaysWide } = await vite.ssrLoadModule('/tools/lab/page/villageWalkways.ts');
    assert.deepEqual(walkwaysWide(false).problems, []);
    const { planCrossings } = await vite.ssrLoadModule('/tools/lab/page/villagePathsFenced.ts');
    assert.deepEqual(planCrossings(false).found, []);
    assert.equal(planCrossings(true).found.length, 1, 'expected one blocked road after closing a gate');
    const { curbLines } = await load('world/villageCurbs') as typeof import('../../../src/world/villageCurbs');
    const curbs = curbLines();
    for (const { line, width } of plan.roadLines.filter(road => road.fork || road === south || road.line === lane)) {
      for (const [j, [x, z]] of line.entries()) {
        const [ax, az] = line[Math.max(0, j - 1)];
        const [bx, bz] = line[Math.min(j + 1, line.length - 1)];
        const angle = Math.atan2(bz - az, bx - ax);
        if (line === south.line) {
          assert.ok(curbs.every(c => plan.toPolyline(x, z, c.line) > width / 2 - 0.05), 'curb across the lane');
        }
        const edge: number = line === south.line ? width / 2 + 0.35 : width * 0.45;
        for (const side of [-edge, 0, edge]) {
          const px = x - side * Math.sin(angle), pz = z + side * Math.cos(angle);
          assert.ok(!plan.solidAt(px, pz), 'road inside a building ' + px + ',' + pz);
          if (line === south.line) assert.ok(yardClearance(px, pz) < 0, 'curb in the training yard ' + px + ',' + pz);
        }
      }
    }
    const maskPlan = await load('world/villageMaskData') as typeof import('../../../src/world/villageMaskData');
    const { mulberry } = await load('util');
    const trees = maskPlan.villageTreeSpots(mulberry(9001));
    // Both rooms draw together across the sill. Transform the actual woodland
    // and the playable verges into the same frame as Wardenhollow's trees.
    const dx = VILLAGE_ARCH.x - roadX(EAST_SILL), dz = VILLAGE_ARCH.z - EAST_SILL;
    const woods = roadTrees.map(({ x, z }) => ({ x: x + dx, z: z + dz }));
    const beyond = [...trees, ...woods].filter(({ x, z }) => {
      const { inside, across } = axis([x, z]);
      return inside < -12 && inside > -26 && Math.abs(across) < 4;
    });
    assert.ok(beyond.length >= 3, 'the east gate looks out on an empty horizon');
    const road = Array.from({ length: EAST_SILL * 4 + 1 }, (_, i): [number, number] => {
      const z = i / 4;
      return [dx + roadX(z), dz + z];
    });
    const stops = roadsideStops();
    const blocked: string[] = [];
    for (const { x, z } of trees) {
      assert.ok(plan.toPolyline(x, z, lane) > 3.6, 'tree in carriageway ' + x + ',' + z);
      assert.ok(plan.toPolyline(x, z, south.line) > 3.3, 'tree in burial lane ' + x + ',' + z);
      const p = { x: x - dx, z: z - dz };
      if (p.x > roadLimits.left && p.x < roadLimits.right && p.z > roadLimits.far && p.z < roadCut(p.x)) {
        blocked.push('trunk on the missing ground ' + p.x + ',' + p.z);
      }
      keepOnRoad(p, 0);
      const where = x.toFixed(1) + ',' + z.toFixed(1);
      if (plan.toPolyline(x, z, road) < 3.6) blocked.push('ridge lane ' + where);
      if (Math.hypot(p.x + dx - x, p.z + dz - z) < 1) blocked.push('playable verge ' + where);
      if (woods.some(t => Math.hypot(t.x - x, t.z - z) < 2.25)) blocked.push('woodland trunk ' + where);
      if (stops.some(s => Math.hypot(s.x + dx - x, s.z + dz - z) < s.r + 1)) blocked.push('roadstop ' + where);
    }
    const stockade = plan.palisadePolygon();
    for (const { x, z } of woods) {
      assert.ok(!plan.insidePalisade(x, z) && plan.toPolyline(x, z, stockade, true) > 1,
        'ridge tree at the stockade ' + x + ',' + z);
    }
    assert.deepEqual(blocked, [], 'village scenery blocks the ridge road');
    let openings = 0, previousGap = false;
    for (const { x, z } of plan.palisadeCurve.getSpacedPoints(1600)) {
      const inGap = plan.fromGap(x, z) < GAP_HALF;
      if (inGap && !previousGap) openings++;
      previousGap = inGap;
      if (inGap) continue;
      const reach = { x: x - dx, z: z - dz };
      keepOnRoad(reach, 0.38);
      assert.ok(Math.hypot(reach.x + dx - x, reach.z + dz - z) > 0.55,
        'ridge walk reaches a stockade log at ' + x + ',' + z);
      assert.ok(plan.toPolyline(x, z, south.line) > 3.6, 'stockade in the burial court');
      const p = axis([x, z]);
      if (Math.abs(p.across) > 8 || Math.abs(p.inside) > 6) continue;
      assert.ok(Math.abs(p.across) > 3.6, 'stockade in the archway');
    }
    assert.equal(openings, 3, 'expected only the main gate and the two portal openings');
    const { Node, LitMaterial, Raycaster, Vec3 } = await load('engine/api/index');
    const { villageFloor } = await load('world/groundDisk');
    const { stairHole } = await load('data/sunkenTrials');
    const { mergeStill } = await load('world/stillMerge');
    const { standStill } = await load('world/propKit');
    const { Wall } = await load('world/wall');
    const { gatehouse } = await load('world/places/castle');
    const material = new LitMaterial();
    const { squareBenches } = await load('world/squareBenches');
    const benches: { x: number; z: number; r: number }[] = [];
    const square = new Node();
    const seats = squareBenches(square, material, benches);
    square.updateMatrixWorld(true);
    const { seatPointed, SIT_REACH } = await load('world/seats');
    for (const seat of seats) {
      const x = (seat.ax + seat.bx) / 2, z = (seat.az + seat.bz) / 2;
      const along = (distance: number) => new Vec3(x + distance * seat.faces.x, 0, z + distance * seat.faces.z);
      const from = along(SIT_REACH - 0.1);
      const rail = new Raycaster(along(-0.23).setY(2), new Vec3(0, -1, 0));
      const hit = seatPointed(rail.ray, seats, from, SIT_REACH);
      assert.ok(hit?.seat === seat && hit.y > 0.8, 'no outline on the back rail');
      assert.ok(Math.hypot(from.x - hit.x, from.z - hit.z) <= SIT_REACH, 'E cannot reach the outlined spot');
      assert.equal(seatPointed(rail.ray, seats, along(SIT_REACH + 0.1), SIT_REACH), null);
    }
    assert.ok(benches.length);
    for (const road of plan.roadLines) {
      const clearance = Math.min(...benches.map(({ x, z, r }) =>
        plan.toPolyline(x, z, road.line) - r - road.width / 2));
      assert.ok(clearance >= 0.45, 'fountain bench too close to street at ' + road.line[0] + ' clearance ' + clearance);
    }
    const M = new Proxy({}, { get: () => material });
    for (const open of [true, false]) {
      beta.holdBetas(open ? ['castle'] : []);
      assert.equal(beta.offered(gate), open);
      const floor = new Node(), stair = stairHole();
      villageFloor(floor, material, stair, maskPlan.villageRoadCut());
      standStill(floor);
      mergeStill(floor);
      floor.updateMatrixWorld(true);
      const paved = (x: number, z: number) => {
        const ray = new Raycaster(new Vec3(x, 2, z), new Vec3(0, -1, 0));
        return floor.children.some((mesh: typeof floor) => mesh.visible && ray.intersectObject(mesh, false).length);
      };
      assert.equal(typeof floor.userData.joinedRoad, 'function');
      for (const joined of open ? [false, true, false] : [false]) {
        floor.userData.joinedRoad?.(joined);
        assert.ok(!paved((stair[0] + stair[2]) / 2, (stair[1] + stair[3]) / 2), 'buried the sunken stair');
        for (const x of [roadLimits.left + 0.1, -21, -11, roadX(EAST_SILL), -4, 0, 26, roadLimits.right - 0.1]) {
          const z = roadCut(x);
          assert.ok(paved(x + dx, z + dz + 0.001), 'gap on village bank at ' + x);
          assert.equal(paved(x + dx, z + dz - 0.001), !joined, 'meadow cut at ' + x);
          assert.equal(paved(x + dx, roadLimits.far + dz + 0.01), !joined, 'meadow beyond bend at ' + x);
        }
      }
      const scene = new Node(), wall = new Wall('village');
      const obstacles: { x: number; z: number; r: number }[] = [];
      const updaters: (() => void)[] = [];
      const building = gatehouse({ M, scene, wall, obstacles, updaters });
      building.updateMatrixWorld(true);
      wall.seal();
      const clear = (across: number, height: number) => {
        const [x, z] = atGate(across, 4);
        const ray = new Raycaster(new Vec3(x, height, z), new Vec3(0.8, 0, -0.6));
        return !ray.intersectObject(building, true).length;
      };
      assert.equal(clear(0, 1.2), open);
      assert.ok(!clear(0, 4.6), 'missing timber lintel');
      for (const across of [-4.25, -2.86, 0, 2.86, 4.25]) {
        assert.ok(clear(across, 5.4), 'village gate higher than the palisade');
      }
      assert.ok(!clear(2.8, 1.2), 'no jamb');
      if (open) {
        for (let i = -10; i <= 10; i++) {
          for (const height of [0.1, 2.5, 3.85]) assert.ok(clear(i * 0.21, height), 'blocked carriageway');
        }
      }
      for (const [x, z] of [gate.stand, [back.x, back.z]]) {
        const body = { x, z };
        wall.keepIn(body, 0.38);
        assert.ok(Math.hypot(body.x - x, body.z - z) < 0.001, 'gate wall overlaps the player');
      }
      const [x, z] = atGate(0, -2);
      const body = { x, z };
      wall.keepIn(body, 0.38);
      assert.ok(axis([body.x, body.z]).inside > -1.2, 'walked out through the palisade');
      standStill(building);
      mergeStill(scene);
      for (const enabled of [open, !open, open]) {
        beta.holdBetas(enabled ? ['castle'] : []);
        for (const update of updaters) update();
        assert.equal(gate.away?.(), enabled, 'only a closed gate offers the Castle beta notice');
        assert.equal(clear(0, 1.2), enabled, 'the leaves follow the live beta switch');
        const [cx, cz] = atGate(0, 0.12);
        const blocked = obstacles.some(o => Math.hypot(o.x - cx, o.z - cz) < o.r + 0.38);
        assert.equal(blocked, !enabled, 'the gate collisions move with the leaves');
      }
    }
  } finally {
    await vite.close();
  }
});
