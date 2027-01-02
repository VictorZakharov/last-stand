// Run the real cart, load and two walks on level ground. The mesh, audio and swords
// are irrelevant here. Check the wheels, not just the donkey's path at the bends.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';
import { STEP } from '../../../src/net/sharedRound.ts';

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
  plugins: [{
    name: 'empty-workshop',
    load(id) {
      if (id.endsWith('/world/ground.ts')) return 'export const groundHeight = () => 0';
      if (id.endsWith('/world/smithTools.ts')) return 'export const laid = () => {}';
      if (id.endsWith('/world/forgeTools.ts')) return 'export const SWORD = {}';
    },
  }],
});
after(() => vite.close());
const load = path => vite.ssrLoadModule('/src/' + path + '.ts');
const { Node } = await load('engine/api/index');
const { DonkeyTeam } = await load('world/donkeyTeam');
const { CART } = await load('world/donkeyCart');
const { SwordPickup, FORGE_GROUND, LOAD } = await load('world/swordPickup');
const { Villager } = await load('world/villager');
const { OdoErrand } = await load('world/odoErrand');
const { smithPacks } = await load('world/smithPacks');
const { roadLines, toPolyline, solidAt } = await load('world/villagePlan');
const { squareOutline } = await load('world/villageCurbs');
const { WORN } = await load('data/swordPickup');
const { fromShop } = await load('world/shopWay');
const { swordRun } = await load('world/castle/swordRun');
const { docket } = await load('world/castle/inspection');
const { roundAt } = await load('world/castle/dayBook');
const { caravanRound } = await load('world/castle/bayQueue');
const { WAITS } = await load('data/swordPickup');

test('only the two sword orders use the village donkey and the inspected armoury docket', () => {
  const calls = [];
  for (let index = 0; index < 48; index++) {
    const run = swordRun({ index, time: 15 });
    if (run) calls.push(index);
  }
  assert.deepEqual(calls, [3, 15]);
  for (const index of calls) {
    const at = t => swordRun(caravanRound(6 + index / 2 + t / 3600));
    assert.equal(at(-85).check, true);
    assert.equal(at(-65).loaded, true);
    assert.equal(at(-21).phase, 'castle');
    assert.equal(at(424).phase, 'castle');
    assert.equal(at(432).loaded, false);
    assert.equal(at(486), null);
    assert.match(docket(index)[0], /Village forge/);
    assert.match(docket(index)[1], /Swords/);
    assert.equal(roundAt(6 + index / 2).index, index);
    const stable = at(460).team;
    assert.ok(Math.hypot(stable.x - WAITS.x, stable.z - WAITS.z) < 0.01);
    for (const start of [-105, 425]) {
      let last;
      for (let k = 0; k < 510; k++) {
        const { team, handler } = at(start + k / 10);
        assert.ok(!solidAt(team.x, team.z), JSON.stringify(team));
        if (last) assert.ok(Math.hypot(team.x - last.x, team.z - last.z) < 0.17);
        if (handler) assert.ok(!solidAt(handler.x, handler.z), JSON.stringify(handler));
        last = team;
      }
    }
  }
});

test('the forge team rolls on both tyres through the arch, the yard turn and backing up', t => {
  const { team } = crew();
  team.cart.wheels = [new Node(), new Node()];
  const at = sec => swordRun(caravanRound(13.5 + sec / 3600)).team;
  const hz = 60;
  for (const [start, end] of [[-77, -54], [425, 459]]) {
    let last, drift = 0, error = 0, pace = 0, spin = 0, travel = 0, reverse = 0;
    const blocked = [];
    for (let k = start * hz; k < end * hz; k++) {
      const p = at(k / hz);
      team.follow(p);
      const wheels = [-1, 1].map((side, i) => {
        const { x, z } = team.spot(side * CART.track, CART.axle.z);
        if (!(k % 6) && solidAt(x, z)) blocked.push([k / hz, x, z]);
        return { x, z, roll: team.cart.wheels[i].rotation.x * CART.wheel };
      });
      if (last) {
        const delta = p.yaw - last.p.yaw;
        const yaw = last.p.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) / 2;
        const step = Math.hypot(p.x - last.p.x, p.z - last.p.z);
        travel += step;
        if (p.speed < 0) reverse += step;
        pace = Math.max(pace, step * hz);
        spin = Math.max(spin, 2 * Math.abs(yaw - last.p.yaw) * hz);
        for (const [i, w] of wheels.entries()) {
          const old = last.wheels[i], dx = w.x - old.x, dz = w.z - old.z;
          drift = Math.max(drift, Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) * hz);
          error = Math.max(error, Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw) - w.roll + old.roll) * hz);
        }
      }
      last = { p, wheels };
    }
    t.diagnostic(JSON.stringify({ start, drift, error, pace, spin, travel, reverse, blocked: blocked[0] }));
    assert.ok(travel > 16 && (start < 0 || reverse > 2));
    assert.ok(drift < 0.025 && error < 0.006 && spin < 0.95 && pace < 1.65);
    assert.equal(blocked.length, 0);
  }
});

function crew(trips = 0) {
  const actor = () => ({ root: new Node(), placed() {} });
  const donkey = { ...actor(), bone: () => donkey.root, saddle: () => 0, pose() {} };
  const cart = { node: new Node(), body: new Node(), gate: new Node(), wheels: [], hooks: [new Node(), new Node()] };
  const team = new DonkeyTeam(donkey, cart);
  const crate = () => ({ node: new Node(), swords: [] });
  const tell = { say() {}, knock() {}, clink() {} };
  const pickup = new SwordPickup(team, { knot() {} }, [crate(), crate()], new Node(), tell);
  pickup.trips = trips;
  const smith = new Villager(actor(), new Node(), { x: 0, z: 0, yaw: 0 }, FORGE_GROUND);
  smith.braced = true;
  const odo = new OdoErrand(actor(), new Node(), pickup, { node: new Node() }, {});
  return { team, pickup, smith, odo };
}

for (let trip = 0; trip < 3; trip++) {
  test('smith and Odo keep apart through loading, walk ' + (trip + 1) + ' and handoff', context => {
    const { smith, odo, pickup } = crew(trip);
    pickup.box.fill(LOAD);
    smith.hung = 0;
    smith.putAt(pickup.mark({ ground: FORGE_GROUND }, pickup.box.beside(1, 0.13)));
    smith.chore = function* () { yield; };
    const work = smithPacks(smith, pickup, {}, {});
    work.next();
    odo.setsOut();
    const closest = {};
    const motion = [{}, {}];
    for (let t = 0; !odo.alone && t < 240; t += STEP) {
      pickup.tick(STEP, t);
      odo.tick(STEP);
      smith.dt = STEP;
      work.next(STEP);
      const a = smith.stands, b = odo.stands;
      // Follow each body, not just the smooth centre of the box. A snapped tangent
      // used to pull the outside walker forward and kick the other one backwards.
      if (pickup.heard('street: up') && !pickup.heard('street: there')) {
        for (const [i, p] of [a, b].entries()) {
          const m = motion[i];
          if (m.last) {
            const vx = (p.x - m.last.x) / STEP, vz = (p.z - m.last.z) / STEP;
            if (m.vx !== undefined) {
              m.peak = Math.max(m.peak ?? 0, Math.hypot(vx - m.vx, vz - m.vz) / STEP);
            }
            m.vx = vx;
            m.vz = vz;
          }
          m.last = { x: p.x, z: p.z };
        }
      }
      const gap = Math.hypot(a.x - b.x, a.z - b.z);
      if (gap < (closest[smith.doing]?.gap ?? Infinity)) closest[smith.doing] = { gap, t, a, b };
    }
    context.diagnostic('peak acceleration in m/s², smith and Odo: ' + motion.map(m => m.peak?.toFixed(2)));
    for (const m of motion) assert.ok(m.peak > 0 && m.peak < 4, 'jerk on a turn: ' + m.peak);
    assert.ok(odo.alone, 'both men must reach the shop, set the crate down and say goodbye');
    context.diagnostic('minimum separation on the street: ' + closest.carry.gap.toFixed(3) + ' m');
    for (const [phase, pair] of Object.entries(closest)) {
      assert.ok(pair.gap > 0.85, phase + ': ' + JSON.stringify(pair, round));
    }
  });
}

const round = (_, n) => typeof n === 'number' ? +n.toFixed(3) : n;
const square = squareOutline();
const lanes = WORN.filter(r => r.left === 0);
function clearance(x, z) {
  let inside = false;
  for (let i = 0, j = square.length - 1; i < square.length; j = i++) {
    const [ax, az] = square[i], [bx, bz] = square[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return Math.max(inside ? toPolyline(x, z, square, true) : 0,
    ...roadLines.map(r => r.width / 2 - toPolyline(x, z, r.line)),
    ...lanes.map(r => r.wide / 2 - toPolyline(x, z, r.along)));
}

function wheels(team) {
  let nearest = { gap: Infinity };
  for (let t = 0, frame = 0; team.going && t < 90; t += STEP) {
    team.tick(STEP);
    if (frame++ % 8 !== 0 && team.going) continue;
    for (const side of [-1, 1]) {
      const { x, z } = team.spot(side * CART.track, CART.axle.z);
      assert.ok(!solidAt(x, z), 'wheel on a building at ' + x + ', ' + z);
      const gap = clearance(x, z);
      if (gap < nearest.gap) nearest = { gap, x, z, side, t };
    }
  }
  assert.ok(!team.going);
  return nearest;
}

test('both wheels stay on the road or bare approach to the shop and back', t => {
  const { pickup, team } = crew();
  pickup.sendToShop();
  const there = wheels(team);
  const tail = team.spot(0, CART.tail), { x, out } = fromShop(tail.x, tail.z);
  assert.ok(Math.abs(x) < 2 && Math.abs(out - 3) < 2);
  pickup.sendHome();
  const back = wheels(team);
  for (const [direction, closest] of Object.entries({ there, back })) {
    t.diagnostic('minimum wheel clearance ' + direction + ': ' + closest.gap.toFixed(3) + ' m');
    // Leave room for the wheel rim and the meadow mask's softened edge.
    assert.ok(closest.gap > 0.28, direction + ': ' + JSON.stringify(closest, round));
  }
});
