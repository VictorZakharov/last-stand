// Real wrist solvers and shift clocks on a single job. Skip the rest of the
// ward so the same frame can be interrupted at several points in its stroke.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('the desk and stable retain contact over pauses and handoffs', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'job-contact',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/castle/company.ts')) return code + '\nexport { Walker };';
        if (id.endsWith('/fx/particles.ts')) return 'export const particles = {};';
        if (id.endsWith('/core/renderer.ts')) return 'export const viewMode = {};';
        if (id.endsWith('/world/destructible.ts')) return 'export const state = {rev: 0}, TRAMPLES_FROM = Infinity';
        if (id.endsWith('/world/walkPath.ts')) {
          return 'export function wayTo(x,z,a,b){return {found:true,points:[[a,b]]}} export const stands=()=>true';
        }
      },
    }],
  });
  t.after(() => vite.close());
  const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Quat, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { bodyOf } = await load('world/castle/folk');
  const { equip } = await load('world/castle/acts');
  const { Routine } = await load('world/castle/routine');
  const { Walker } = await load('world/castle/company');
  const { Orders } = await load('world/castle/orders');
  const { castleTalk } = await load('world/castle/talking');
  const { CASTLE_FOLK, PLACES } = await load('data/castle');
  const { DESK, passRoad } = await load('world/castle/castellan');
  const { KEEP_FOLK } = await load('data/castleKeep');
  const { groundAt } = await load('data/castlePlan');
  const mat = new LitMaterial(), mats = new Proxy({}, { get: () => mat });
  const build = (id: string, stop = 0, dt = 1 / 30) => {
    const { round } = [...CASTLE_FOLK, ...KEEP_FOLK].find(p => p.id === id);
    const inside = id === 'chronicler';
    const look = outfit(id), j = buildHumanoid({ skin: mat }, proportions(look), true);
    j.root.scale.setScalar(look.tall);
    const size = look.woman ? 0.94 : 1.05;
    const hands = { L: jointsOf(j.handL, 1, size), R: jointsOf(j.handR, -1, size) };
    const body = bodyOf(j, null, hands, false, 0);
    const group = new Node();
    group.add(j.root);
    for (const name of ['sealing wax', 'pressed star']) {
      const part = new Node();
      part.name = name;
      group.add(part);
    }
    const routine = new Routine(id, 0, inside);
    const chat = { step: () => false, pose: body.pose };
    const tools = equip(id, body, mats, inside);
    const orders = id === 'castellan' ? new Orders(body, group, mats) : undefined;
    const built = { group, mats, floorAt: inside ? undefined : groundAt };
    const walker = new Walker(body, id, round, 0, tools, 0, built, false, [], routine, false, chat, orders);
    let time = 0;
    const step = (hour = 12) => walker.update(dt, time += dt, null, hour);
    if (stop) {
      step();
      walker.stop = stop;
      [walker.at.x, walker.at.z] = round[stop].at;
      walker.facing = round[stop].facing;
      walker.at.x -= 1.2 * Math.sin(walker.facing);
      walker.at.z -= 1.2 * Math.cos(walker.facing);
      walker.walking = true;
      walker.done = 0;
    }
    const until = (action: string, fraction: number, hour = 12) => {
      for (let k = 0; k < 900 && (routine.action !== action || routine.u < fraction); k++) step(hour);
      assert.equal(routine.action, action);
      assert.ok(routine.u >= fraction);
    };
    const pause = (hour = 12) => {
      const before = routine.u;
      const action = routine.action;
      castleTalk.with = id;
      try {
        for (let i = 0; i < 15; i++) step(hour);
        assert.equal(routine.action, action);
        assert.equal(routine.u, before);
      } finally {
        castleTalk.with = null;
      }
    };
    return { walker, routine, orders, group, j, hands, step, until, pause };
  };
  await t.test('Isolde clears the desk before supper even when the signet is down', sub => {
    const { walker, orders, group, hands, routine, until, step, pause } = build('castellan');
    until('read', 0.8);
    pause();
    const ink = group.getObjectByName('ledger ink');
    assert.ok(ink.visible && ink.geometry.drawRange.count > 0);
    step(19.1);
    assert.equal(walker.shift, 'work', 'she must finish signing before leaving');
    const origin = new Vec3(PLACES.table.x, groundAt(PLACES.table.x, PLACES.table.z), PLACES.table.z + DESK.out);
    until('stamp', 0.5, 19.1);
    pause(19.1);
    const die = group.getObjectByName('signet').localToWorld(new Vec3(0, 0.084, 0));
    const wax = new Vec3(DESK.wax[0], DESK.top + 0.011, DESK.wax[1]).add(origin);
    const miss = die.distanceTo(wax);
    assert.ok(miss < 0.003);
    assert.equal(group.getObjectByName('pressed star').visible, false);
    until('trace', 0.5, 19.1);
    pause(19.1);
    const index = hands.L.f[0], end = index.j[2];
    const tip = end.localToWorld(new Vec3(0, -index.len[2], 0));
    const u = (routine.u - 0.295) / 0.41;
    const road = passRoad(0.712 + 0.25 * u * u * (3 - 2 * u), new Vec3()).add(origin);
    road.y += 0.0034 + index.r * new Vec3().setFromMatrixScale(end.matrixWorld).x;
    const off = road.distanceTo(tip);
    sub.diagnostic('die ' + (miss * 1000).toFixed(2) + ' mm, finger ' + (off * 1000).toFixed(2) + ' mm');
    assert.ok(off < 0.005);
    for (let n = 0; n < 240 && walker.shift !== 'supper'; n++) step(19.1);
    assert.equal(walker.shift, 'supper');
    assert.equal(orders.attending, false, 'still occupied by the ledger at supper');
    assert.ok(!ink.visible && !ink.geometry.drawRange.count);
    assert.ok(group.getObjectByName('pressed star').visible);
  });
  await t.test('Perrin lifts the nib continuously from the last letter to the dip', sub => {
    const { group, routine, until, step, pause } = build('chronicler');
    const pen = group.getObjectByName('writing quill');
    const tip = () => pen.localToWorld(new Vec3(0, 0.16, 0));
    until('write', 0.995);
    pause();
    const before = tip();
    step();
    assert.equal(routine.action, 'dip');
    const gap = before.distanceTo(tip());
    sub.diagnostic('nib step ' + (gap * 1000).toFixed(2) + ' mm');
    assert.ok(gap < 0.003);
  });
  for (const hz of [30, 60]) await t.test('Tobin takes the pad from his belt at ' + hz + ' fps', sub => {
    const dt = 1 / hz;
    const { group, until, step, pause, j, routine } = build('stablehand', 1, dt);
    const pad = group.getObjectByName('grooming pad');
    const brush = group.getObjectByName('grooming brush');
    const atBelt = (item: typeof pad) => j.hips.worldToLocal(item.getWorldPosition(new Vec3()));
    until('brush', 0.02);
    const p = atBelt(pad), b = atBelt(brush);
    while (routine.elapsed < 0.34 && atBelt(pad).distanceTo(p) < 0.0002) step();
    const dp = atBelt(pad).distanceTo(p), db = atBelt(brush).distanceTo(b);
    const taken = routine.elapsed;
    sub.diagnostic('at ' + taken.toFixed(3) + ' s, pad ' + (dp * 1000).toFixed(2)
      + ' mm, brush ' + (db * 1000).toFixed(2) + ' mm');
    const contact = () => {
      const bristle = pad.worldToLocal(brush.localToWorld(new Vec3(0, 0, 0.06)));
      return Math.abs(bristle.z + 0.0165);
    };
    const current = new Quat(), previous = brush.getWorldQuaternion(new Quat());
    let roll = 0;
    while (routine.u < 0.18) {
      step();
      brush.getWorldQuaternion(current);
      roll = Math.max(roll, previous.angleTo(current));
      previous.copy(current);
    }
    let gap = 0;
    while (routine.u < 0.82) {
      if (routine.u >= 0.35 && routine.u < 0.35 + dt / routine.duration) pause();
      gap = Math.max(gap, contact());
      step();
    }
    until('brush', 0.98);
    const pp = atBelt(pad), bb = atBelt(brush);
    const rp = pp.distanceTo(p), rb = bb.distanceTo(b);
    sub.diagnostic('back to pad ' + (rp * 1000).toFixed(2) + ' mm, brush ' + (rb * 1000).toFixed(2) + ' mm');
    sub.diagnostic('gap ' + (gap * 1000).toFixed(2) + ' mm');
    sub.diagnostic('worst turn ' + (roll * 180 / Math.PI).toFixed(2) + ' degrees');
    assert.ok(roll * 180 / Math.PI < 25);
    assert.ok(taken >= 0.245 && taken <= 0.29);
    assert.ok(Math.max(dp, db) < 0.005);
    assert.ok(Math.max(rp, rb) < 0.0001);
    assert.ok(gap < 0.003, 'bristles just compress on the pad');
  });
});
