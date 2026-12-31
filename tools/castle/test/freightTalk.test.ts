import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('the merchant can visit only between loads on the receiving clock', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=6.0333333333'" },
    plugins: [{
      name: 'merchant-stance',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        // The gate guard shares the timing helper, not this fixture.
        if (id.endsWith('/castle/visitor.ts') || id.endsWith('/world/rooms.ts')) {
          return 'export const visitor=null, keepApart=null';
        }
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, Vec3, Geometry, LitMaterial, floats, Line3 } = await load('engine/api/index');
  const { G } = await load('state');
  const { neighbours } = await load('game/social');
  const { castleTalk } = await load('world/castle/talking');
  const { freightTalk } = await load('world/castle/freightTalk');
  const { MERCHANTS } = await load('world/castle/freightOrigins');
  const { handover, inspectorAt } = await load('world/castle/inspection');
  const { hitchAt } = await load('world/castle/freightHitch');
  const { freightAt, droverAt } = await load('world/castle/freightRoute');
  const { unloading } = await load('world/castle/unload');
  const { bodyOf } = await load('world/castle/folk');
  const { outfit, proportions, SUPPLY_POST } = await load('world/castle/outfit');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf } = await load('entities/models/hands');
  const skin = new LitMaterial(), suit = outfit('rowan', undefined, SUPPLY_POST);
  const j = buildHumanoid({ skin }, proportions(suit), true);
  j.root.scale.setScalar(suit.tall);
  const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
  const body = bodyOf(j, null, hands, false, SUPPLY_POST);
  const train = new Node(), talk = freightTalk(body);
  train.add(j.root);
  G.arena = { room: 'castle' };
  const dt = 1 / 60;
  const look = new Vec3(-22.75, 2.76, -29);
  const line = () => ({ active: true, prompted: true, speaking: true, look, open: 0.35, round: 0.1, elapsed: 0 });

  await t.test('one step clear of the shaft, back to the clerk before either hand is needed', () => {
    const desk = droverAt(55), floor = droverAt(120);
    assert.ok(desk.x - floor.x > 0.12);
    assert.equal(droverAt(307).x, desk.x);
    for (let i = 69 * 30; i <= 304 * 30; i++) {
      const time = i / 30;
      const driver = droverAt(time), clerk = inspectorAt(time);
      assert.ok(Math.hypot(clerk.x - driver.x, clerk.z - driver.z) > 0.6);
      assert.ok(Math.abs(droverAt(time + 1 / 30).x - driver.x) * 30 < 0.4);
      assert.equal(hitchAt(time).release, 1);
      assert.equal(handover(time).merchant, 0);
    }
  });

  await t.test('the four portraits have their own names and never compete for a turn', () => {
    for (const [index, who] of MERCHANTS.entries()) {
      const id = 'castle:rowan:' + who.name.toLowerCase();
      for (let time = -54; time <= 425; time += 0.5) {
        talk.step(dt, time, who, false, false);
        const free = time >= 107 && time <= 129 || time >= 173 && time <= 189 || time >= 229 && time <= 249;
        assert.equal(neighbours.size, Number(free), who.name + ' at ' + time);
        if (!free) continue;
        const actor = neighbours.get(id);
        assert.equal(actor.name, who.name);
        assert.ok(!actor.named && !actor.locked && actor.root === j.root && actor.head === j.head);
        const job = unloading(index, time);
        assert.ok(!job.scale && !job.returning && !job.catchGrip);
        assert.equal(droverAt(time).stop, 1);
        assert.equal(hitchAt(time).release, 1);
        assert.equal(handover(time).merchant, 0);
      }
    }
    talk.step(dt, 120, MERCHANTS[0], false, false);
    const rowan = neighbours.get('castle:rowan:rowan');
    rowan.cue = line();
    talk.step(dt, 120, MERCHANTS[1], false, false);
    assert.equal(rowan.cue, null);
    assert.equal(neighbours.size, 1);
    assert.equal(neighbours.get('castle:rowan:cedric').cue, null);
  });

  await t.test('escort, hidden team, another room and authored conversations take priority', () => {
    for (const reason of ['escort', 'hidden', 'room', 'speech']) {
      talk.step(dt, 120, MERCHANTS[0], false, true);
      const merchant = neighbours.get('castle:rowan:rowan');
      merchant.cue = line();
      train.visible = reason !== 'hidden';
      if (reason === 'room') G.arena.room = 'castleKeep';
      if (reason === 'speech') castleTalk.with = 'castellan';
      talk.step(dt, 120, MERCHANTS[0], reason === 'escort', false);
      assert.equal(merchant.cue, null);
      assert.equal(neighbours.size, 0);
      train.visible = true;
      castleTalk.with = null;
      G.arena.room = 'castle';
    }
  });

  await t.test('the driver turns toward a visitor without moving the hitch or delaying the scale', async check => {
    const { makeCanvasesWith } = await load('core/canvasMaker');
    makeCanvasesWith((width: number, height: number) => ({ width, height }));
    (await load('core/textures')).mapsAsRecipes();
    const { Donkey, jointAt } = await load('entities/models/donkey');
    const { freightDriver } = await load('world/castle/freightDriver');
    const { setRelief } = await load('world/ground');
    setRelief({ n: 2, cell: 80, half: 40, heights: new Float32Array(4).fill(1.2), dais: false });
    // Only the skeleton and a saddle anchor are needed by the two straps.
    const sample = new Geometry().setIndex([]).setAttribute('position', floats([0, 0, 0], 3))
      .setAttribute('skinIndex', floats([0, 0, 0, 0], 4)).setAttribute('skinWeight', floats([1, 0, 0, 0], 4));
    const donkey = new Donkey({ hide: sample, hair: sample, horn: sample, leather: sample,
      steel: sample, lead: new Vec3(...jointAt('head')), hook: new Vec3(0.35, 1.1, 0.03) });
    const bed = new Node(), cap = new Node(), at = freightAt(120), mark = droverAt(120);
    cap.name = 'near shaft cap';
    cap.position.set(0.35, 0.8, 0.445);
    bed.add(cap);
    train.add(bed, donkey.root);
    for (const part of [bed, donkey.root]) {
      part.position.set(at.x, 1.2, at.z);
      part.rotation.y = at.yaw;
    }
    const materials = { leather: skin, iron: skin, gold: skin, sack: skin };
    const drive = freightDriver(train, materials, donkey, body, bed, talk.pose);
    const loop = train.getObjectByName('hitch loop'), pin = train.getObjectByName('hitch pin');
    const start = new Vec3(), pos = new Vec3(), aim = new Vec3(), point = new Vec3();
    const grip = train.getObjectByName('drover grip'), end = train.getObjectByName('lead stopper');
    const cord = new Line3(), thigh = new Line3(), nearest = new Vec3(), forearm = new Vec3(), wrist = new Vec3();
    let step = 0, gap = Infinity, error = 0, lastYaw = mark.yaw, margin = Infinity, leg = Infinity;
    function clearance(radius: number) {
      const distance = pos.distanceTo(cord.closestPointToPoint(pos, true, nearest));
      margin = Math.min(margin, distance - radius - 0.011);
      leg = Math.min(leg, pos.distanceTo(thigh.closestPointToPoint(pos, true, nearest)) - radius - 0.09);
    }
    const arms = (['L', 'R'] as const).map(side => {
      const hand = hands[side];
      return { side, digits: [...hand.f, hand.thumb].flatMap(finger => finger.j) };
    });
    for (let frame = 0; frame <= 15 * 60; frame++) {
      const time = 124 + frame * dt;
      // Approach from either end of the paving, crossing behind him
      // the second time to check that he doesn't turn the long way round.
      if (frame === 30 || frame === 240) neighbours.get('castle:rowan:rowan').cue = line();
      if (frame === 184) neighbours.get('castle:rowan:rowan').cue = null;
      if (frame >= 240) look.z = -26.95 - Math.min(1.32, (frame - 240) * dt * 0.75);
      talk.step(dt, time, MERCHANTS[0], false, !frame);
      drive(time, dt, at, !frame);
      if (!frame) loop.getWorldPosition(start);
      assert.ok(loop.getWorldPosition(pos).distanceTo(start) < 0.0001);
      assert.ok(Math.hypot(j.root.position.x - mark.x, j.root.position.z - mark.z) < 0.0001);
      step = Math.max(step, Math.abs(j.root.rotation.y - lastYaw));
      lastYaw = j.root.rotation.y;
      pin.getWorldPosition(point);
      grip.localToWorld(cord.start.set(0, 0.5, 0));
      end.getWorldPosition(cord.end);
      for (const { side, digits } of arms) {
        j['thigh' + side].getWorldPosition(thigh.start);
        j['knee' + side].getWorldPosition(thigh.end);
        j['elbow' + side].getWorldPosition(forearm);
        j['hand' + side].getWorldPosition(wrist);
        gap = Math.min(gap, wrist.distanceTo(point));
        for (let k = 0; k <= 5; k++) {
          pos.lerpVectors(wrist, forearm, k / 5);
          clearance(0.053);
        }
        for (const joint of digits) {
          joint.getWorldPosition(pos);
          clearance(0.012);
        }
      }
      if (frame === 180 || frame === 420) {
        j.head.getWorldDirection(aim).setY(0).normalize();
        error = Math.max(error, aim.angleTo(pos.copy(look).sub(j.head.getWorldPosition(point)).setY(0).normalize()));
      }
      if (time >= 137) assert.equal(neighbours.size, 0);
      else if (time >= 130) assert.ok(neighbours.has('castle:rowan:rowan'), 'last line cut off');
    }
    check.diagnostic(JSON.stringify({ mark, step, gap, error, margin, leg, yaw: lastYaw }));
    assert.ok(step < 0.06 && gap > 0.09 && error < 0.18 && margin > 0 && leg > 0);
    assert.ok(Math.abs(lastYaw - mark.yaw) < 0.001);
  });
});
