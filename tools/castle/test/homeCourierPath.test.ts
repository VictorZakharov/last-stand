// The team in the village plan and optionally against every standing prop in the actual scene.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { courierDropMark, courierMark, type CourierMark } from '../../../src/world/homeCourierMarks.ts';
import { homeCourierPath as routes } from '../../../src/world/homeCourierPath.ts';
import { courierFrame, courierTimes } from '../../../src/world/homeCourierTrip.ts';
import { HOME_DELIVERY } from '../../../src/data/houses/records.ts';

type Disc = { x: number; z: number; r: number };
type Walk = { length: number; at(metres: number): CourierMark };
type Host = { load(path: string): Promise<unknown>; close(): Promise<void>; PageWorker: typeof Worker };

function* marks(walk: Walk) {
  const n = Math.ceil(walk.length / 0.04);
  for (let i = 0; i <= n; i++) yield walk.at(i * walk.length / n);
}

function disc(p: CourierMark, side: number, ahead: number, r: number): Disc {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return { x: p.x + side * c + ahead * s, z: p.z - side * s + ahead * c, r };
}

function* team() {
  for (const path of [routes.outbound, routes.returning]) {
    for (const p of marks(path)) {
      yield disc(courierMark(p, 'lead'), 0, 0, 0.35);
      yield disc(p, 0, 0.78, 0.3);
      yield disc(p, 0, 0.32, 0.38);
      yield disc(p, 0, -0.45, 0.4);
      for (const side of [-0.47, 0.47]) yield disc(p, side, -0.065, 0.3);
    }
  }
  for (const p of marks(routes.toPack)) yield disc(p, 0, 0, 0.35);
}

function match(a: CourierMark, b: CourierMark, at: string) {
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.00001, at);
}

test('the team walks round the porch without reversing and stops within reach', ctx => {
  const { outbound, returning, toPack, tetherDistance, pack, toDoor, fromDoor, inside, fromDrop, drop } = routes;
  const donkey = outbound.at(outbound.length);
  match(donkey, returning.at(0), 'the donkey jumped');
  assert.ok(Math.cos(donkey.yaw - returning.at(0).yaw) > 0.9999);
  match(toPack.at(0), courierMark(donkey, 'lead'), 'leave lead');
  match(toPack.at(tetherDistance), courierMark(donkey, 'tether'), 'secure lead');
  match(toPack.at(toPack.length), pack, 'unload');
  match(toDoor.at(0), pack, 'leave pack');
  match(fromDoor.at(fromDoor.length), pack, 'return to pack');
  match(inside.at(inside.length), courierDropMark(drop), 'in reach');
  match(fromDrop.at(0), courierDropMark(drop), 'step back');
  let peak = 0;
  for (const route of [outbound, returning]) {
    let last = route.at(0);
    for (const here of marks(route)) {
      const gap = Math.hypot(here.x - last.x, here.z - last.z);
      assert.ok(gap < 0.0401);
      peak = Math.max(peak, Math.abs(here.yaw - last.yaw) / Math.max(gap, 1e-6));
      last = here;
    }
  }
  ctx.diagnostic('Tightest radius ' + (1 / peak).toFixed(2) + ' m');
  assert.ok(peak < 1.04);
});

test('both sides of the entrance agree on the case crossing the sill', () => {
  const sill = routes.toDoor.at(routes.toDoor.length - 1.15);
  const { through, outside } = courierTimes;
  for (const start of [through, outside]) {
    for (let k = 0; k < 190; k++) {
      const t = start + k / 60;
      const street = courierFrame(t, false), room = courierFrame(t, true);
      assert.ok(street.here && room.here && street.swing > .99 && room.swing > .99);
      const x = street.worker.x - sill.x, z = street.worker.z - sill.z;
      const passed = x * Math.sin(sill.yaw) + z * Math.cos(sill.yaw);
      assert.ok(Math.abs(passed - (11.4 - room.worker.z)) < .006, 'staggered doors at ' + t);
      assert.equal(street.grip, start === through ? 1 : 0);
      assert.equal(street.grip, room.grip);
    }
  }
});

test('the porter keeps a continuous stride and turns back without a spin', ctx => {
  let fastest = 0, turn = 0, where = 0;
  for (const inside of [false, true]) {
    let previous = courierFrame(0, inside);
    for (let f = 1; f < courierTimes.end * 60; f++) {
      const frame = courierFrame(f / 60, inside);
      if (frame.here && previous.here) {
        const a = frame.worker, b = previous.worker, dy = a.yaw - b.yaw;
        fastest = Math.max(fastest, Math.hypot(a.x - b.x, a.z - b.z) * 60);
        const rate = Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy))) * 60;
        if (rate > turn) {
          turn = rate;
          where = f / 60;
        }
        assert.ok(!frame.grip || !frame.lead);
      }
      previous = frame;
    }
  }
  ctx.diagnostic('Peak ' + fastest.toFixed(2) + ' m/s, ' + turn.toFixed(2) + ' rad/s at ' + where.toFixed(2));
  assert.ok(fastest < 2.6 && turn < 3.2);
});

test('the laden team clears the cottages, fences, trees, fire and benches', async ctx => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (id: string) => server.ssrLoadModule('/src/' + id + '.ts');
    const plan = await load('world/villagePlan') as typeof import('../../../src/world/villagePlan');
    const houses = await load('data/houses') as typeof import('../../../src/data/houses');
    const town = await load('data/village') as typeof import('../../../src/data/village');
    const treeData = await load('world/villageMaskData') as typeof import('../../../src/world/villageMaskData');
    const { mulberry } = await load('util');
    const [x, z] = town.CAMPFIRE;
    const logs = town.CAMPFIRE_LOGS;
    const props: Disc[] = [{ x, z, r: 1 }, { x: -12.632, z: 6.006, r: 0.25 }];
    for (const a of logs.at) {
      for (let k = -8; k <= 8; k++) {
        const along = k * logs.long / 16;
        props.push({ x: x + Math.cos(a) * logs.out + Math.sin(a) * along,
          z: z + Math.sin(a) * logs.out - Math.cos(a) * along, r: 0.33 });
      }
    }
    for (const tree of treeData.villageTreeSpots(mulberry(9001))) props.push({ x: tree.x, z: tree.z, r: 0.45 });
    let clear = Infinity, near = '';
    function note(d: number, name: string, p: Disc) {
      if (d >= clear) return;
      clear = d;
      near = name + ' at ' + p.x.toFixed(2) + ',' + p.z.toFixed(2);
    }
    for (const p of team()) {
      for (const house of town.COTTAGES) {
        const dx = p.x - house.x, dz = p.z - house.z;
        const s = Math.sin(house.facing), c = Math.cos(house.facing);
        const w = Math.abs(dx * c - dz * s) - plan.COTTAGE.w * house.size / 2;
        const d = Math.abs(dx * s + dz * c) - plan.COTTAGE.d * house.size / 2;
        note(Math.hypot(Math.max(0, w), Math.max(0, d)) - p.r, 'building', p);
      }
      if (!plan.insidePalisade(p.x, p.z, p.r + 0.4)) note(-p.r, 'palisade', p);
      for (const prop of props) note(Math.hypot(prop.x - p.x, prop.z - p.z) - prop.r - p.r, 'prop', p);
    }
    ctx.diagnostic('Minimum clearance ' + clear.toFixed(3) + 'm, ' + near);
    assert.ok(clear > 0.12);
    const front = houses.houseDoor('records');
    const door = routes.toDoor.at(routes.toDoor.length - 1.15);
    assert.ok(Math.hypot(door.x - front.x, door.z - front.z) < 0.001);
    assert.ok(Math.abs(door.y - 0.71) < 0.001);
    assert.ok(Math.cos(door.yaw - front.facing) < -0.999);
    const at = houses.roomAt('records');
    const ledge = routes.inside.at(1.15);
    assert.ok(Math.abs(ledge.z - at - houses.HOUSES.records.half[1]) < 0.001);
    assert.ok(Math.abs(routes.drop.z - at - HOME_DELIVERY.z) < 0.001);
  } finally {
    await server.close();
  }
});

async function built<T>(steps: Generator<void | PromiseLike<unknown>, T, undefined>): Promise<T> {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    if (next.value) await next.value;
  }
}

// Opt into the slower full-scene check with COURIER_SCENE=1 and node --test --test-force-exit.
// The lab's worker threads must be shut down with the host after this run.
if (process.env.COURIER_SCENE === '1') test('the actual village and Homestead let the team pass', async ctx => {
  const source = '../../lab/headless/host.mjs';
  const { gameHost } = await import(source);
  const host: Host = await gameHost({ width: 800, height: 600 });
  globalThis.Worker = host.PageWorker;
  const load = host.load;
  try {
    const { Node } = await load('/src/engine/api/index.ts') as typeof import('../../../src/engine/api/index.ts');
    const { villageSteps } = await load('/src/world/village.ts') as typeof import('../../../src/world/village');
    const village = await built(villageSteps(new Node()));
    village.wall.seal();
    const { BUILT_APART } = await load('/src/world/roomWorker.ts') as { BUILT_APART: Set<string> };
    const { sceneSteps } = await load('/src/world/houses.ts') as typeof import('../../../src/world/houses');
    for (const id of ['home', 'records']) BUILT_APART.delete(id);
    const home = (await built(sceneSteps('home'))).home!;
    const hits: Disc[] = [];
    function check(p: Disc, room: typeof home | typeof village, inDoor = false) {
      if (!inDoor && !room.wall.standsIn(p.x, p.z, p.r, 0.001)) hits.push(p);
      for (const o of room.obstacles) {
        if (o.h >= 0.3 && !o.aloft && Math.hypot(p.x - o.x, p.z - o.z) < p.r + o.r) hits.push(p);
      }
    }
    for (const p of team()) check(p, village);
    for (const p of marks(routes.toDoor)) {
      check(disc(p, 0, 0, 0.32), village, p.y > 0 || p.z < 0.47);
      check(disc(p, 0, 0.54, 0.25), village, p.y > 0 || p.z < 1.05);
    }
    for (const p of marks(routes.inside)) {
      check(disc(p, 0, 0, 0.32), home, p.z > 10.83);
      check(disc(p, 0, 0.54, 0.25), home, p.z > 11.37);
    }
    for (const p of marks(routes.fromDrop)) check(disc(p, 0, 0, 0.32), home, p.z > 10.83);
    ctx.diagnostic('Standing props: ' + village.obstacles.length + ' village, ' + home.obstacles.length + ' home');
    assert.ok(!hits.length, hits.length + ' collisions, first and last ' + JSON.stringify([hits[0], hits.at(-1)]));
  } finally {
    await host.close();
  }
});
