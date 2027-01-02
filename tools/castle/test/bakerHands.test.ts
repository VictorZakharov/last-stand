// Exercise the baker and the two pages with the same job clock and implements as the keep.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import type { Doing } from '../../../src/world/castle/folk.ts';

test('the baker and the pages change grips without snapping or catching a finger', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'castle-articulation',
      transform(code, id) {
        // Only the body rig. No head sculpt, clothing worker or renderer.
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf, fistAxisLocal, fistOn } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { KEEP_HANDS, KEEP_PLACES } = await load('data/castleKeep');
  const { bodyOf } = await load('world/castle/folk');
  const { rollingPin, equip } = await load('world/castle/acts');
  const { sphere } = await load('engine/api/shapes/index');
  const { add } = await load('world/castle/kit');
  const { bakingThings, cauldron } = await load('world/castle/kitchenPieces');
  const { OVEN_HEARTH } = await load('world/castle/hearths');
  const { handwork, PalmTurn } = await load('world/castle/handwork');
  const { Bread } = await load('world/castle/bread');
  const { Kettle } = await load('world/castle/kettle');
  const { mealAt } = await load('world/castle/kitchenIssue');
  const { Routine } = await load('world/castle/routine');
  const { HallService, PITCHER, NAPKIN } = await load('world/castle/serving');
  const { GalleryService } = await load('world/castle/galleryService');
  const { servingPieces } = await load('world/castle/hallPieces');
  for (const hz of [24, 30, 60]) {
    bake(hz);
    serve(hz, false);
    serve(hz, true);
  }

  function serve(hz: number, upper: boolean) {
    const dt = 1 / hz;
    const material = new LitMaterial();
    const mats = new Proxy({}, { get: () => material });
    const room = new Node();
    for (const [x, z] of [KEEP_PLACES.tableWest, KEEP_PLACES.tableEast]) {
      const table = new Node();
      table.position.set(x, 0, z);
      room.add(table);
      servingPieces(table, mats);
    }
    const look = outfit('page', undefined, +upper);
    const joints = buildHumanoid({ skin: material }, proportions(look), true);
    joints.root.scale.setScalar(look.tall);
    const hands = { L: jointsOf(joints.handL, 1, 1.05), R: jointsOf(joints.handR, -1, 1.05) };
    const body = bodyOf(joints, null, hands, false, +upper);
    const routine = new Routine('page', +upper, true);
    const carry = equip('page', body, mats, true, upper);
    const jug = body.root.getObjectByName('serving pitcher');
    const service = upper ? undefined : new HallService(body, room, mats);
    const gallery = upper ? new GalleryService(body, room) : undefined;
    const pages = KEEP_HANDS.filter((worker: { livery: string }) => worker.livery === 'page');
    const { round, up = 0 } = pages[+upper];
    const fore = new Vec3(), along = new Vec3(), wrist = new Vec3(), tip = new Vec3();
    const tips = { L: new Vec3(), R: new Vec3() };
    let held = 0, supports = 0, gap = 0, clearance = Infinity, separation = Infinity;
    let wipe = 0, wave = 0, grip = 0;
    for (const index of upper ? [2] : [0, 1, 3]) {
      const stop = round[index];
      body.root.position.set(stop.at[0], up, stop.at[1]);
      body.root.rotation.y = stop.facing;
      for (let k = 0; k < stop.secs * hz; k++) {
        const time = k / hz;
        const doing: Doing = { left: null, right: null, look: null, speed: 0, goal: null, turn: 0, lean: 0 };
        const deed = routine.pose(stop, index, time, true, stop.deed, doing);
        if (service && deed !== 'lay' && !['toast', 'knot', 'measure'].includes(routine.action)) doing.left = PITCHER;
        if (service && !doing.right) doing.right = NAPKIN;
        const serving = service?.reach(body, routine, doing);
        const lifting = gallery?.reach(body, routine, doing);
        body.pose(dt, time, doing);
        handwork(body, routine, doing);
        carry?.(time, 0, deed, dt, routine);
        if (serving) service.hands(body, routine.u);
        service?.linen(!!serving);
        if (lifting) gallery.hands(body);
        if (k < Math.ceil(0.25 * hz)) continue;
        if (!upper || gallery.occupied) {
          const { off, along } = fistOn(hands.L, jug, 0.013);
          held++;
          grip = Math.max(grip, Math.hypot(off, along) * 1000);
        }
        for (const side of ['L', 'R'] as const) {
          const hand = hands[side];
          const elbow = side === 'L' ? joints.elbowL : joints.elbowR;
          fore.copy(hand.vis.getWorldPosition(wrist)).sub(elbow.getWorldPosition(along)).normalize();
          along.set(0, -1, 0).transformDirection(hand.vis.matrixWorld);
          assert.ok(along.angleTo(fore) * 180 / Math.PI < 65, 'Bent wrist during ' + routine.action);
          hand.f[1].j[2].localToWorld(tip.set(0, -hand.f[1].len[2], 0));
          const speed = tips[side].distanceTo(tip) * hz;
          tips[side].copy(tip);
          if (upper || side === 'L') continue;
          if (routine.action === 'wipe') wipe = Math.max(wipe, speed);
          if (routine.action === 'wave') wave = Math.max(wave, speed);
          for (const digit of hand.f.slice(0, 2)) {
            digit.j[2].localToWorld(tip.set(0, -digit.len[2], 0));
            jug.worldToLocal(tip);
            const radius = Math.hypot(tip.x, tip.z - 0.1);
            const distance = Math.max(radius - 0.088, tip.y - 0.136, -0.12 - tip.y) - digit.r;
            if (routine.action !== 'knot') separation = Math.min(separation, distance);
            else {
              clearance = Math.min(clearance, distance);
              if (routine.u >= 0.36 && routine.u <= 0.64) {
                supports++;
                gap = Math.max(gap, Math.abs(-0.12 - tip.y - digit.r));
              }
            }
          }
        }
      }
    }
    assert.ok(held > hz && grip < 2, 'The handle left the pitcher hand by ' + grip + ' mm');
    if (!upper) {
      t.diagnostic(hz + ' Hz, support gap ' + (gap * 1000).toFixed(2) + ' mm, free hand '
        + (separation * 1000).toFixed(2) + ' mm, wipe and wave ' + wipe.toFixed(2) + ' / ' + wave.toFixed(2) + ' m/s');
      assert.ok(supports > 0 && gap < 0.004 && clearance > -0.003 && separation > 0.006);
      assert.ok(wipe > 0 && wipe < 3.5, 'Finger jump when fetching the napkin');
      assert.ok(wave > 0 && wave < 3.5, 'Finger jump after checking the pitcher');
    }
  }

  function bake(hz: number) {
    const material = new LitMaterial();
    const mats = new Proxy({}, { get: () => material });
    const group = new Node();
    const table = new Node();
    const hearth = new Node();
    table.position.set(KEEP_PLACES.kitchenTable[0], 0, KEEP_PLACES.kitchenTable[1]);
    hearth.position.set(OVEN_HEARTH[1], 0, OVEN_HEARTH[2]);
    hearth.rotation.y = OVEN_HEARTH[3];
    group.add(table);
    group.add(hearth);
    bakingThings(table, mats, 0.92);
    cauldron(hearth, mats, 0.95);
    const roller = rollingPin(table, mats, 0.92);
    const dough = add(table, sphere(0.17, 40, 32), material, 0, 0.95, -0.27);
    dough.scale.set(1.15, 0.5, 0.95);
    const look = outfit('cook', undefined, 0);
    const joints = buildHumanoid({ skin: material }, proportions(look), true);
    joints.root.scale.setScalar(look.tall);
    const hands = { L: jointsOf(joints.handL, 1, 1.05), R: jointsOf(joints.handR, -1, 1.05) };
    const body = bodyOf(joints, null, hands, false, 0);
    const routine = new Routine('cook', 0, true);
    const bread = new Bread(dough, mats, body);
    const kettle = new Kettle(group, mats);
    const { round } = KEEP_HANDS.find((worker: { livery: string }) => worker.livery === 'cook');
    const dt = 1 / hz;
    const palms = { L: new PalmTurn(), R: new PalmTurn() };
    const wrist = new Vec3(), along = new Vec3(), fore = new Vec3(), tip = new Vec3();
    const tips = { L: new Vec3(), R: new Vec3() };
    const starts = new Set<string>();
    let deepest = -Infinity, grip = 0, pinBend = 0, peakPress = 0, peakSkim = 0;
    for (const index of [0, 1]) {
      const stop = round[index];
      body.root.position.set(stop.at[0], 0, stop.at[1]);
      body.root.rotation.y = stop.facing;
      for (let k = 0; k < stop.secs * hz; k++) {
        const time = k / hz;
        const doing: Doing = { left: null, right: null, look: null, speed: 0, goal: null, turn: 0, lean: 0 };
        bread.flour.supply(mealAt(12), dt);
        kettle.stew.supply(mealAt(12));
        routine.pose(stop, index, time, true, stop.deed, doing);
        const baking = bread.reach(body, routine, doing, dt);
        kettle.reach(body, routine, doing, dt);
        if (routine.action === 'season') kettle.season(body, routine.u, doing);
        body.pose(dt, time, doing);
        if (baking) bread.hands(body, routine);
        else {
          handwork(body, routine, doing);
          kettle.hand(body, routine);
        }
        for (const side of ['L', 'R'] as const) {
          const hand = hands[side], vis = hand.vis;
          palms[side].follow(hand, dt, false);
          // Start each work station on its own. Leave time for the rig to settle into the new heading.
          if (time < 0.2) continue;
          const action = routine.action;
          starts.add(action);
          const mark = action + ' ' + side + ' hand at ' + time + 's, ' + hz + 'Hz';
          const elbow = side === 'L' ? joints.elbowL : joints.elbowR;
          fore.copy(vis.getWorldPosition(wrist)).sub(elbow.getWorldPosition(along)).normalize();
          along.set(0, -1, 0).transformDirection(vis.matrixWorld);
          const bend = along.angleTo(fore) * 180 / Math.PI;
          assert.ok(bend < 60, mark + ' bent ' + bend + ' degrees');
          if (action === 'roll') {
            pinBend = Math.max(pinBend, bend);
            vis.localToWorld(fistAxisLocal(hand, 0.015 / body.root.scale.x, tip));
            roller.worldToLocal(tip);
            grip = Math.max(grip, Math.hypot(tip.x, tip.z, tip.y - hand.s * 0.205));
          }
          hand.f[1].j[2].localToWorld(tip.set(0, -hand.f[1].len[2], 0));
          const speed = tips[side].distanceTo(tip) * hz;
          tips[side].copy(tip);
          if (action === 'press') peakPress = Math.max(peakPress, speed);
          if (action === 'sample' && side === 'R') peakSkim = Math.max(peakSkim, speed);
          if (index === 1) continue;
          // The central five planks run from -0.513 to 0.513, 85 mm thick.
          for (const digit of [...hand.f, hand.thumb]) {
            const radius = digit.r * vis.scale.x * body.root.scale.x;
            for (const [i, joint] of digit.j.entries()) {
              for (const fraction of [0, 0.5, 1]) {
                joint.localToWorld(tip.set(0, -digit.len[i] * fraction, 0));
                table.worldToLocal(tip);
                const above = Math.max(0, tip.y - 0.92, 0.835 - tip.y);
                const gap = Math.hypot(above, Math.max(0, Math.abs(tip.z) - 0.513));
                deepest = Math.max(deepest, radius - gap);
              }
            }
          }
        }
      }
    }
    t.diagnostic(hz + ' Hz, bench clearance ' + (-deepest * 1000).toFixed(2) + ' mm, pin bend '
      + pinBend.toFixed(1) + ' degrees, grip error ' + (grip * 1000).toFixed(2)
      + ' mm, press and skim ' + peakPress.toFixed(2) + ' / ' + peakSkim.toFixed(2) + ' m/s');
    assert.deepEqual([...starts], ['knead', 'flour', 'roll', 'pin', 'press', 'stir', 'season', 'fan', 'sample']);
    assert.ok(deepest <= 0, 'Finger through the planks');
    assert.ok(pinBend < 45 && grip < 0.006, 'Check both hands on the pin as it leaves the hooks');
    assert.ok(peakPress > 0 && peakPress < 3, 'Finger jump from pinching to pressing');
    assert.ok(peakSkim > 0 && peakSkim < 3, 'Finger jump on taking up the ladle');
  }
});
