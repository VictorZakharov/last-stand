import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import type { Node, SkinnedMesh, Vec3 } from '../../../src/engine/api/index.ts';
import type { LifeMessage } from '../../../src/net/placeLife.ts';
import type { Body, Doing } from '../../../src/world/castle/folk.ts';

test('village traffic on the lead and a guest catching up', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'foot-leader',
      transform(code, id) {
        if (id.endsWith('/world/villageStorm.ts')) return code + '\nexport { neighbour, squareView };';
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/world/neighbourFace.ts')) return 'export const greeting = () => () => {};';
        if (id.endsWith('/world/props.ts')) return 'export const movesInShadows = () => {};';
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, Vec3, PerspectiveCamera, LitMaterial } = await load('engine/api/index');
  const { neighbour, squareView } = await load('world/villageStorm');
  const { PlaceLife, placeLife } = await load('net/placeLife');
  const { heroesHere } = await load('world/heroesHere');
  const { TERRACE: deck, PORTICO } = await load('data/village');
  const { weather } = await load('game/weatherState');
  const { G } = await load('state');
  const player = () => ({ obj: new Node(), pos: new Vec3(), vel: new Vec3() });
  const visitor = player();
  G.player = player();
  G.player.obj.position.set(34, 0, -3);
  G.player.pos.copy(G.player.obj.position);
  G.camera = new PerspectiveCamera(60, 832 / 384, 0.1, 100);
  G.arena = { place: 'village' };
  const partner = { id: 'guest', slot: 1, player: visitor };
  let together = false;
  const traffic: string[] = [];
  placeLife.setLink({
    self: () => ({ id: 'host', slot: 0 }), here: () => together ? [partner] : [],
    now: () => placeLife.time * 1000,
    send(message: LifeMessage) {
      if (message.c) traffic.push((message.c[1] as { blocked: string }).blocked);
    },
  });
  placeLife.enter('village');
  together = true;

  // The route, poses' timing, rights of way and life messages run as in
  // the village. Only the head, ankle and arm joints need to be present.
  function actor(side: number) {
    const root = new Node(), j = { root, head: new Node(), ankleL: new Node(), ankleR: new Node(),
      shoulderL: new Node(), shoulderR: new Node(), elbowL: new Node(), elbowR: new Node() };
    const gaze = new Vec3();
    let poses = 0, placed = 0;
    const step = neighbour(new Node(), {
      root, j, gait: { place() { placed++; } },
      pose(_dt: number, _time: number, doing: { look: Vec3 }) {
        poses++;
        gaze.copy(doing.look);
      },
    }, side);
    return { root, step, gaze, get poses() { return poses; }, get placed() { return placed; } };
  }
  function walk(side: number, far: boolean, approach: (time: number, p: Vec3) => void,
    { skip = false, returning = false, fps = 60 } = {}) {
    const walker = actor(side), { root, step } = walker;
    G.camera.position.set(far ? 39 : 0, 4, 6);
    G.camera.lookAt(0, 1, -10);
    const heroes = [{ id: 'host', player: G.player }, partner];
    const path: Vec3[] = [], first = traffic.length;
    let jump = 0, gap = Infinity;
    for (let frame = 0; frame < fps * (returning ? 44 : 22); frame++) {
      weather.shelter = !returning || frame < fps * 20;
      approach(frame / fps, visitor.obj.position);
      visitor.vel.copy(visitor.obj.position).sub(visitor.pos).multiplyScalar(frame ? fps : 0);
      visitor.pos.copy(visitor.obj.position).setY(0);
      const drawn = !skip || frame < 100 || frame >= 126;
      placeLife.step(1 / fps, drawn);
      if (drawn) step(heroes, squareView());
      if (frame) jump = Math.max(jump, path[frame - 1].distanceTo(root.position));
      gap = Math.min(gap, root.position.distanceTo(visitor.obj.position));
      path.push(root.position.clone());
    }
    assert.ok(placeLife.leads && placeLife.shared);
    const covered = Math.abs(root.position.z - PORTICO.z) < 0.2 && root.position.y === deck.high;
    return { path, gap, poses: walker.poses, jump, covered, z: root.position.z, cues: traffic.slice(first) };
  }
  await t.test('a visitor crossing the braking stride is seen, a visitor leaving it is not', async () => {
    const { inTheWay } = await load('world/villageFootway');
    const from = new Vec3(), next = new Vec3(0, 0, -0.85);
    const hero = player();
    hero.obj.position.set(1.11, 0, -0.62);
    hero.vel.set(3, 0, 0);
    assert.ok(!inTheWay(hero, from, next));
    hero.vel.set(-3, 0, 0);
    assert.ok(inTheWay(hero, from, next));
    hero.vel.set(0, 0, 0);
    hero.obj.position.set(0.7, 0, -0.28);
    assert.ok(inTheWay(hero, from, next));
    hero.obj.position.z = 0.28;
    assert.ok(!inTheWay(hero, from, next));
  });
  function crossing(side: number, time: number, p: Vec3) {
    const approachAt = side < 0 ? 2.41 : 2.03;
    const offset = Math.max(approachAt - time, time - 7, 0);
    p.set(deck.x + side * (1.34 + Math.min(4, 4 * offset)), 0, deck.stairFoot + 0.6);
  }
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'Piers' : 'Giles';
    await t.test(name + ' keeps the same position while the distant pose rests', sub => {
      const clear = (_time: number, p: Vec3) => p.set(10, 0, 1);
      const near = walk(side, false, clear), far = walk(side, true, clear);
      const skipped = walk(side, true, clear, { skip: true });
      const drift = Math.max(...far.path.map((p, i) => p.distanceTo(near.path[i])));
      const missed = Math.max(...skipped.path.map((p, i) => p.distanceTo(near.path[i])));
      sub.diagnostic('root drift ' + drift.toFixed(3) + ' m, biggest step ' + far.jump.toFixed(3) + ' m');
      sub.diagnostic('26 undrawn frames, root drift ' + missed.toFixed(3) + ' m');
      assert.ok(near.covered && far.covered);
      assert.ok(far.poses > 0 && far.poses <= near.poses / 4, 'distant clothes posed every frame');
      assert.ok(drift < 0.001 && far.jump < 0.05 && missed < 0.001);
    });
    await t.test(name + ' clears a visitor standing at the lower bend', sub => {
      const trip = walk(side, false, (_, p) => p.set(deck.x + side * 1.34, 0, -6.88));
      sub.diagnostic('last z ' + trip.z.toFixed(3) + ', closest ' + trip.gap.toFixed(3) + ' m');
      assert.ok(trip.covered && trip.gap > 0.88);
    });
    await t.test(name + ' sees a guest step into the landing after the rain starts', sub => {
      const trip = walk(side, true, (time, p) =>
        p.set(deck.x + side * (1.64 + Math.max(0, 3 - 3 * time)), 0, -7.1));
      sub.diagnostic('last z ' + trip.z.toFixed(3) + ', closest ' + trip.gap.toFixed(3) + ' m');
      assert.ok(trip.covered && trip.gap > 0.88);
    });
    await t.test(name + ' rechecks the landing on the way back after rain', sub => {
      const trip = walk(side, false, (time, p) => {
        const distance = Math.min(3, Math.max(0, 3 - 3 * (time - 20)));
        p.set(deck.x + side * (1.64 + distance), 0, -7.1);
      }, { returning: true });
      sub.diagnostic('back to z ' + trip.z.toFixed(3) + ', closest ' + trip.gap.toFixed(3) + ' m');
      assert.ok(trip.path[19 * 60].z < -13 && trip.z > -5.17 && trip.gap > 0.88);
      assert.ok(trip.jump < 0.05);
    });
    await t.test(name + ' brakes if a visitor walks into the chosen lane and resumes when clear', sub => {
      const missed = [];
      for (const fps of [30, 60]) {
        const approach = (time: number, p: Vec3) => crossing(side, time, p);
        const trip = walk(side, true, approach, { fps }), close = walk(side, false, approach, { fps });
        const stopped = trip.path[6 * fps];
        sub.diagnostic(fps + ' Hz, closest ' + trip.gap.toFixed(3) + ' m, waiting z ' + stopped.z.toFixed(3));
        assert.ok(stopped.z > deck.stairFoot && trip.path[5 * fps].distanceTo(stopped) < 0.01);
        assert.ok(trip.path.every((p, i) => p.distanceTo(close.path[i]) < 0.001));
        assert.deepEqual(trip.cues, ['', 'guest', ''], 'rain, wait for partner, resume');
        assert.deepEqual(trip.cues, close.cues);
        if (!trip.covered || trip.gap <= 0.88) missed.push(fps);
      }
      assert.deepEqual(missed, []);
    });
  }

  // Replay snapshots emitted by the lead through a fresh guest clock.
  // Keep one copy of the scene modules but exchange which hero is local.
  function start(side: number, guest: boolean, send: (m: LifeMessage) => void) {
    Object.assign(placeLife, new PlaceLife());
    G.player = player();
    const other = player(), remote = { id: guest ? 'host' : 'guest', slot: guest ? 0 : 1, player: other, shownAt: NaN };
    const owner = guest ? other : G.player, visitor = guest ? G.player : other;
    owner.obj.position.set(34, 0, -3);
    owner.pos.copy(owner.obj.position);
    G.camera.position.set(guest ? 0 : 39, 4, -6);
    weather.shelter = true;
    let shared = guest;
    placeLife.setLink({
      self: () => ({ id: guest ? 'guest' : 'host', slot: guest ? 1 : 0 }), here: () => shared ? [remote] : [],
      now: () => placeLife.time * 1000, send,
    });
    placeLife.enter('village');
    placeLife.time = guest ? 0 : 10;
    shared = true;
    return { walker: actor(side), visitor };
  }
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'Piers' : 'Giles';
    await t.test(name + ' still waits for the same visitor as a guest catches up', sub => {
      const worst = [0, 0, 0];
      let firstStep = 0;
      for (const fps of [20, 24, 30, 48, 60, 72, 90, 120, 144]) {
        const snapshots: { message: LifeMessage; here: Vec3; visitor: Vec3 }[] = [];
        const cues: LifeMessage[] = [];
        let full: LifeMessage | undefined;
        const lead = start(side, false, message => {
          if (message.w) full = structuredClone(message);
          if (message.c) cues.push(structuredClone(message));
        });
        for (let frame = 0; frame < 10 * fps; frame++) {
          const { obj, pos, vel } = lead.visitor;
          crossing(side, frame / fps, obj.position);
          vel.copy(obj.position).sub(pos).multiplyScalar(frame ? fps : 0);
          pos.copy(obj.position);
          placeLife.step(1 / fps);
          lead.walker.step(heroesHere(), squareView());
          if ([5, 8, 10].includes((frame + 1) / fps)) {
            placeLife.heard({ t: 'life', p: 'village', ask: 1 }, 'guest');
            assert.ok(full);
            snapshots.push({ message: full, here: lead.walker.root.position.clone(), visitor: obj.position.clone() });
          }
        }
        assert.equal(snapshots.length, 3);
        assert.deepEqual(cues.map(c => (c.c![1] as { blocked: string }).blocked), ['', 'guest', ''],
          'only rain, yield and resume');
        const gaps = snapshots.map(({ message, here, visitor }, i) => {
          const { walker, visitor: me } = start(side, true, () => {});
          me.obj.position.copy(visitor);
          me.pos.copy(visitor);
          placeLife.heard(message, 'host');
          assert.ok(!placeLife.leads && placeLife.known && walker.placed === 1);
          const gap = walker.root.position.distanceTo(here);
          if (i === 0) {
            assert.ok(walker.root.position.distanceTo(visitor) > 0.88);
            placeLife.step(1 / 60);
            walker.step(heroesHere(), squareView());
            assert.ok(Math.hypot(walker.gaze.x - visitor.x, walker.gaze.z - visitor.z) < 0.01);
            // The local hero steps away before the lead's release arrives.
            // A visible walk must still accelerate from rest, without a jump.
            const waiting = walker.root.position.clone();
            for (let frame = 0; frame < 150; frame++) {
              crossing(side, 5 + (frame + 1) / 60, me.obj.position);
              me.vel.copy(me.obj.position).sub(me.pos).multiplyScalar(60);
              me.pos.copy(me.obj.position);
              placeLife.step(1 / 60);
              walker.step(heroesHere(), squareView());
            }
            assert.ok(placeLife.time > cues[2].l! + 0.2, 'release delayed by at least 200 ms');
            assert.ok(waiting.distanceTo(walker.root.position) < 0.001);
            placeLife.heard(cues[2], 'host');
            placeLife.step(1 / 60);
            walker.step(heroesHere(), squareView());
            const first = waiting.distanceTo(walker.root.position);
            assert.ok(first > 0 && first < 0.003, 'first live step ' + first);
            firstStep = Math.max(firstStep, first);
          }
          return gap;
        });
        gaps.forEach((d, i) => {
          assert.ok(d < 0.025, fps + ' Hz lead, replay gap ' + d + ' m');
          worst[i] = Math.max(worst[i], d);
        });
      }
      sub.diagnostic('20–144 Hz leads, largest gaps waiting, restarting and climbing in mm ' +
        worst.map(d => (1000 * d).toFixed(1)).join(', ') + ', first live step ' + (1000 * firstStep).toFixed(1));
    });
  }

  await t.test('the square keeps moving behind the camera and poses the first returning frame', async sub => {
    const { buildHumanoid } = await load('entities/models/rig');
    const { jointsOf, fistAxisLocal } = await load('entities/models/hands');
    const { outfit, proportions } = await load('world/castle/outfit');
    const { bodyOf } = await load('world/castle/folk');
    const { Dress } = await load('world/castle/dress');
    const { box } = await load('engine/api/shapes/index');
    const { advanceSocial } = await load('game/social');
    const roles = ['stablehand', 'chronicler', 'smith', 'quartermaster'];
    // Turn toward the square mid-walk, at a stop and at both handoffs.
    const turns = [150, 365, 855, 1118];
    function square(away: boolean) {
      Object.assign(placeLife, new PlaceLife());
      placeLife.enter('village');
      placeLife.time = 30;
      G.player.obj.position.set(0, 0, 6);
      G.player.pos.copy(G.player.obj.position);
      G.camera.position.set(0, 3, 6);
      G.camera.lookAt(0, 1, away ? 22 : -10);
      const counts = [0, 0, 0, 0];
      const frames: number[] = [], route: number[] = [], transfers: number[] = [], limbs: Vec3[] = [];
      const people = roles.map((role, i) => {
        const skin = new LitMaterial(), suit = outfit(role), j = buildHumanoid({ skin }, proportions(suit), true);
        j.root.scale.setScalar(suit.tall);
        // Bind one small piece in each actual material slot. They should
        // all draw on the moving root without rebinding any bones.
        const dress = new Dress(j.root);
        for (const stuff of ['cloth', 'metal', 'skin']) dress.add(box(0.1, 0.1, 0.1), 0xffffff, j.chest, stuff);
        const hanging = dress.hang({ cloth: skin, metal: skin, skin });
        let part = hanging.next();
        while (!part.done) part = hanging.next();
        const slots: SkinnedMesh[] = part.value;
        assert.equal(slots.length, 3);
        const bindings = slots.map(slot => slot.bindMatrix.clone());
        const size = suit.woman ? 0.94 : 1.05;
        const hands = { L: jointsOf(j.handL, 1, size), R: jointsOf(j.handR, -1, size) };
        const body: Body = bodyOf(j, null, hands, false, 0), pose = body.pose;
        body.pose = (dt: number, time: number, doing: Doing) => {
          assert.ok(dt > 0 && dt <= 0.101);
          counts[i]++;
          pose(dt, time, doing);
        };
        const update = neighbour(new Node(), body, i || -1, i === 2 ? 'planter' : i === 3 ? 'hallKeeper' : undefined);
        return { body, update, slots, bindings };
      });
      const gardener = people[2].body, blades: Node[] = [], p = new Vec3();
      gardener.root.traverse(part => { if (part.name === 'shears blade') blades.push(part); });
      const clip = gardener.root.getObjectByName('apron clip');
      assert.ok(clip && blades.length === 2);
      let clipped = false, slip = 0;
      for (let frame = 0; frame < 27 * 60; frame++) {
        weather.shelter = frame >= 8 * 60 && frame < 18 * 60;
        const turned = turns.some(start => frame >= start && frame < start + 17);
        if (away && (turns.includes(frame) || turns.includes(frame - 17))) G.camera.lookAt(0, 1, turned ? -10 : 22);
        placeLife.step(1 / 60);
        advanceSocial(1 / 60);
        const heroes = heroesHere(), camera = squareView();
        let mask = 0;
        for (const [i, { body, update }] of people.entries()) {
          const before = counts[i];
          update(heroes, camera);
          const { x, y, z } = body.root.position;
          route.push(x, y, z, body.root.rotation.y);
          if (counts[i] > before) mask |= 1 << i;
          if (i < 2 && z < deck.stairFoot && z > deck.front) assert.ok(counts[i] > before, 'missed a stair pose');
          if (turned) {
            const { handL, handR, ankleL, ankleR } = body.j;
            for (const joint of [handL, handR, ankleL, ankleR]) limbs.push(joint.getWorldPosition(new Vec3()));
          }
        }
        frames.push(mask);
        if (!away || turned) assert.equal(mask, 15, 'visible frame ' + frame);
        const resting = blades[0].parent!.parent === clip;
        if (resting !== clipped) {
          assert.ok(mask & 4, 'missed a grip transfer');
          transfers.push(frame);
          clipped = resting;
        }
        if (frame < 8 * 60) for (const [i, palm] of [gardener.hands.L, gardener.hands.R].entries()) {
          blades[i].worldToLocal(palm.vis.localToWorld(fistAxisLocal(palm, 0.014, p)));
          slip = Math.max(slip, Math.hypot(p.x, p.y));
        }
      }
      for (const { body, slots, bindings } of people) for (const [i, slot] of slots.entries()) {
        assert.ok(slot.parent === body.root && slot.userData.drawnOn === body.root);
        assert.ok(slot.userData.reach >= 11.8);
        assert.deepEqual(slot.bindMatrix.elements, bindings[i].elements);
      }
      assert.ok(blades.every(blade => !blade.userData.drawnOn));
      return { route, counts, frames, transfers, slip, limbs };
    }
    const seen = square(false), hidden = square(true);
    const limbs = Math.max(...seen.limbs.map((p, i) => p.distanceTo(hidden.limbs[i])));
    const opening = [1, 2, 4, 8].map(bit => hidden.frames.slice(0, 120).filter(mask => mask & bit).length);
    const total = (counts: number[]) => counts.reduce((a, b) => a + b);
    sub.diagnostic(JSON.stringify({ opening, seen: seen.counts, hidden: hidden.counts, transfers: hidden.transfers,
      slip: hidden.slip, limbs }));
    assert.ok(seen.route.every((v, i) => v === hidden.route[i]), 'the camera changed a walk');
    assert.ok(limbs < 0.003, 'wrists or ankles changed after a camera turn');
    assert.equal(seen.transfers.length, 2);
    assert.deepEqual(hidden.transfers, seen.transfers);
    assert.ok(hidden.slip < 0.001 && seen.slip < 0.001);
    assert.ok(total(opening) < 0.55 * 480 && total(hidden.counts) < total(seen.counts) * 0.8);
    // In the opening 300 ms Giles is already turning to walk. The other
    // three should take turns rather than refreshing on the same frame.
    for (const mask of hidden.frames.slice(1, 19)) {
      const resting = mask & ~2;
      assert.ok(!(resting & (resting - 1)), 'poses bunched together');
    }
  });

  await t.test('a turn, an approach and a speaker each wake a hidden neighbour immediately', async () => {
    Object.assign(placeLife, new PlaceLife());
    placeLife.enter('village');
    placeLife.time = 40;
    weather.shelter = false;
    G.camera.position.set(0, 3, 6);
    G.camera.lookAt(0, 1, 22);
    const { neighbours } = await load('game/social');
    const piers = actor(-1);
    function frames(n: number) {
      const before = piers.poses;
      for (let frame = 0; frame < n; frame++) {
        placeLife.step(1 / 60);
        piers.step(heroesHere(), squareView());
      }
      return piers.poses - before;
    }
    assert.ok(frames(12) < 5);
    const actorInfo = neighbours.get('village:west');
    const look = new Vec3(-1, 1.55, -1);
    actorInfo.cue = { active: true, speaking: true, prompted: false, open: 0.4, round: 0, elapsed: 0, look };
    assert.equal(frames(18), 18);
    assert.ok(piers.gaze.distanceTo(look) < 0.001);
    actorInfo.cue = null;
    assert.ok(frames(12) < 5);
    G.player.obj.position.set(-4, 0, 2.6);
    G.player.pos.copy(G.player.obj.position);
    assert.equal(frames(18), 18);
    G.player.obj.position.set(0, 0, 6);
    G.player.pos.copy(G.player.obj.position);
    G.camera.position.z = 35;
    G.camera.lookAt(0, 1, 51);
    assert.ok(frames(12) < 5);
    G.camera.lookAt(0, 1, -10);
    assert.equal(frames(1), 1, 'first frame of a distant view');
  });
});
