import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import type { Node, Vec3 } from '../../../src/engine/api/index.ts';
import type { Doing } from '../../../src/world/castle/folk.ts';

test('the terrace rounds meet within earshot and clear stairs, columns, lanes and eaves', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { TERRACE: deck, COTTAGES, PORTICO, HALL } = await load('data/village');
  const { stormRoofs } = await load('world/stormRoofs');
  const { beforeStop, hallWalk, inTheWay } = await load('world/villageFootway');
  const { ALYS, EDWIN, terraceWalk, flowerBoxes, trimming } = await load('world/hallRounds');
  const { gardenShears, raisedCut } = await load('world/castle/shears');
  const roof = stormRoofs();
  roof.prepare('village', 6, -14);
  const hall = hallWalk(1), beds = terraceWalk('planter'), rounds = terraceWalk('hallKeeper');
  await t.test('a visitor beyond the next work stop cannot prevent arrival', sub => {
    let waiting = 0;
    const missed = [];
    for (const [name, route] of [
      ['Piers', hallWalk(-1)], ['Giles', hall], ['Alys', beds], ['Edwin', rounds],
    ] as const) {
      const goal = route.park;
      for (const dir of [-1, 1]) {
        const at = goal - dir * 0.08;
        const from = route.point(at, new Vec3());
        const stop = route.point(goal, new Vec3());
        const ahead = route.point(goal + dir * 0.47, new Vec3()).sub(stop).normalize();
        const hero = { obj: { position: stop.clone().addScaledVector(ahead, 1.14) } };
        const next = route.point(beforeStop(at, goal, 0.55), new Vec3());
        assert.ok(from.distanceTo(hero.obj.position) > 1.1, name + ' too close already');
        if (inTheWay(hero, from, next)) waiting++;
        hero.obj.position.copy(stop);
        if (!inTheWay(hero, from, next)) missed.push(name);
      }
    }
    sub.diagnostic('last 8 cm of eight approaches, false stops ' + waiting + ', missed visitors ' + missed.length);
    assert.equal(waiting, 0);
    assert.deepEqual(missed, []);
  });
  for (const [hour, rest, closed] of [[4, true, true], [5, true, false], [6, false, false],
    [19.5, true, false], [23, true, true]]) {
    assert.equal(beds.offShift(hour), rest);
    assert.equal(rounds.offShift(hour), closed);
  }
  const stations = (route: typeof beds) =>
    Array.from({ length: 151 }, (_, i) => route.point(route.length * i / 150, new Vec3()) as Vec3);
  const stairs = stations(hall), garden = stations(beds), terrace = stations(rounds);
  const p = new Vec3(), q = new Vec3();
  let gap = Infinity;
  for (const at of [...garden, ...terrace]) {
    assert.equal(at.y, deck.high);
    assert.ok(at.x > deck.x + deck.stairHalf + 0.9 && at.x < deck.x + deck.half - 0.5);
    assert.ok(at.z < deck.front - 0.5 && at.z > deck.back + 0.5);
    if (at.z < HALL.door) assert.ok(at.x > deck.x + HALL.half + 0.5);
    for (const x of PORTICO.x) assert.ok(Math.hypot(at.x - deck.x - x, at.z - PORTICO.z) > 0.88);
    for (const stair of stairs) assert.ok(stair.distanceTo(at) > 1.25);
    for (const [x, z] of COTTAGES[4].path) assert.ok(Math.hypot(at.x - x, at.z - z) > 20);
  }
  for (const a of garden) for (const b of terrace) gap = Math.min(gap, a.distanceTo(b));
  assert.ok(gap > 1.18, 'the two routes crossed by a step ' + gap);
  for (const stop of [garden.at(-1)!, terrace.at(-1)!]) {
    for (const dx of [-0.24, 0.24]) for (const dz of [-0.24, 0.24]) {
      assert.ok(roof.at(stop.x + dx, stop.z + dz) > deck.high + 2.1);
    }
  }
  for (const at of [0, beds.park]) {
    const distance = beds.point(at, p).distanceTo(rounds.point(rounds.park, q));
    assert.ok(distance > 1.2 && distance < 3.65);
  }
  t.diagnostic('minimum distance between rounds ' + gap.toFixed(3));
  const { buildHumanoid, resetPose, reachArm } = await load('entities/models/rig');
  const { jointsOf, fistAxisLocal } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  for (const [job, dyes] of [['smith', ALYS], ['quartermaster', EDWIN]]) {
    const base = structuredClone(outfit(job));
    const changed = outfit(job, undefined, 0, dyes);
    assert.notEqual(base.tunic, changed.tunic);
    assert.notEqual(base.over.colour, changed.over.colour);
    assert.deepEqual(proportions(base), proportions(changed));
    assert.deepEqual(base, outfit(job));
  }
  const scene = new Node();
  flowerBoxes(scene);
  const stems: Vec3[][] = scene.children.map((box: Node) => {
    const mesh = box.children[2] as import('../../../src/engine/api/index.ts').Mesh;
    const a = mesh.geometry.attributes.position;
    return Array.from({ length: a.count }, (_, i) => mesh.localToWorld(new Vec3(a.getX(i), a.getY(i), a.getZ(i))));
  });
  const skin = new LitMaterial();
  for (const who of ['smith', 'gardener']) {
    const uniform = outfit(who, undefined, 0, who === 'smith' ? ALYS : undefined);
    const j = buildHumanoid({ skin }, proportions(uniform), true);
    j.root.scale.setScalar(uniform.tall);
    const size = uniform.woman ? 0.94 : 1.05;
    const hands = [jointsOf(j.handL, 1, size), jointsOf(j.handR, -1, size)];
    const body = { j, root: j.root, hands: { L: hands[0], R: hands[1] } };
    const garden = who === 'smith' ? trimming(body) : null;
    const tool = garden ? null : gardenShears(body, { iron: skin, planks: skin, gold: skin, steel: skin });
    const blades: Node[] = [];
    j.root.traverse((n: Node) => { if (n.name === 'shears blade') blades.push(n); });
    assert.equal(blades.length, 2);
    const edge = blades[1].getObjectByName('shears cutting edge')!;
    let slip = 0, low = Infinity, high = 0, shut = 0, clear = Infinity;
    const contacts: number[] = [];
    for (const [i, at] of [0, beds.park].entries()) {
      beds.point(at, j.root.position);
      let previous = 0;
      for (let k = 0; k < 246; k++) {
        const time = k / 60;
        const doing: Doing = { turn: 0, lean: 0, speed: 0, goal: null, left: null, right: null, look: null };
        resetPose(j);
        if (garden) {
          garden.advance(1 / 60, false);
          garden.work(doing, time);
        }
        else raisedCut(doing, new Vec3(), new Vec3(), new Vec3(), time, time / 4.1, false);
        j.spine.rotation.x = doing.lean * 0.6;
        j.chest.rotation.x = doing.lean * 0.4;
        j.spine.rotation.y = j.chest.rotation.y = doing.turn * 0.5;
        for (const [s, hand] of hands.entries()) {
          const target = j.chest.worldToLocal(j.root.localToWorld(p.copy(s ? doing.right! : doing.left!)));
          reachArm(s ? j.shoulderR : j.shoulderL, s ? j.elbowR : j.elbowL,
            j.P.upperL, j.P.foreL, target, q.set(hand.s * 0.55, -1, -0.45), 1, 0.06);
        }
        if (garden) garden.pose(1 / 60);
        else tool(1 / 60, { action: 'prune', onArch: true, putAway: 0 });
        for (const [s, blade] of blades.entries()) {
          const palm = hands[s];
          blade.worldToLocal(palm.vis.localToWorld(fistAxisLocal(palm, 0.014, p)));
          slip = Math.max(slip, Math.hypot(p.x, p.y));
          low = Math.min(low, -p.z);
          high = Math.max(high, -p.z);
          blade.getObjectByName('shears cutting edge')!.localToWorld(q.set(0, 0, 0.265));
          if (garden && q.z > deck.front) clear = Math.min(clear, q.y - deck.high - 0.967);
        }
        const angle = blades[1].rotation.y + edge.rotation.y;
        if (previous > 0 && angle <= 0) {
          shut++;
          if (garden) {
            let gap = Infinity;
            for (let point = 0.08; point < 0.266; point += 0.01) {
              edge.localToWorld(p.set(0, 0, point));
              for (const leaf of stems[i]) gap = Math.min(gap, p.distanceTo(leaf));
            }
            contacts.push(gap);
          }
        }
        previous = angle;
      }
    }
    if (garden) {
      beds.point(beds.length, j.root.position);
      j.root.rotation.y = beds.facing(beds.length);
      const pivot = blades[0].parent!, clip = j.root.getObjectByName('apron clip');
      const last = new Vec3(), point = new Vec3();
      let clipped = 0, transfers = 0, jump = 0, aperture = -Infinity, held = 0, was = false;
      for (let k = 0; k < 390; k++) {
        const away = k >= 60 && k < 239;
        const doing: Doing = { turn: 0, lean: 0, speed: 0, goal: null, left: null, right: null, look: null };
        resetPose(j);
        garden.advance(1 / 60, away);
        garden.work(doing, -1);
        j.spine.rotation.x = doing.lean * 0.6;
        j.chest.rotation.x = doing.lean * 0.4;
        for (const [s, h] of hands.entries()) {
          const target = s ? doing.right : doing.left;
          if (!target) continue;
          reachArm(s ? j.shoulderR : j.shoulderL, s ? j.elbowR : j.elbowL, j.P.upperL, j.P.foreL,
            j.chest.worldToLocal(j.root.localToWorld(p.copy(target))), q.set(h.s * 0.55, -1, -0.45), 1, 0.06);
        }
        garden.pose(1 / 60);
        const hooked = pivot.parent === clip;
        edge.localToWorld(point.set(0, 0, 0.265));
        if (hooked !== was) {
          transfers++;
          jump = Math.max(jump, last.distanceTo(point));
        }
        last.copy(point);
        was = hooked;
        const angle = blades[1].rotation.y + edge.rotation.y;
        if (hooked) {
          clipped++;
          assert.ok(Math.abs(angle) < 1e-6 && point.y < pivot.getWorldPosition(q).y - 0.18);
        } else if (k >= 24 && k < 60 || k > 370) {
          held++;
          aperture = Math.max(aperture, angle);
          for (const [s, blade] of blades.entries()) {
            const palm = hands[s];
            blade.worldToLocal(palm.vis.localToWorld(fistAxisLocal(palm, 0.014, p)));
            assert.ok(Math.hypot(p.x, p.y) < 0.012);
          }
        }
      }
      t.diagnostic(JSON.stringify({ held, clipped, transfers, jump, aperture }));
      assert.equal(transfers, 2);
      assert.ok(held >= 50 && clipped > 120 && jump < 0.04 && aperture < 0.02);
      // A guest may take the lead's snapshot halfway through the reach.
      // Replay the remaining time off camera, then draw one frame.
      garden.seek(0.45);
      assert.notEqual(pivot.parent, clip);
      garden.advance(0.5, true);
      assert.equal(pivot.parent, clip);
      garden.advance(1.6, true);
      assert.equal(garden.progress, 1);
      garden.seek(0);
      assert.notEqual(pivot.parent, clip);
      garden.seek(1);
      assert.equal(pivot.parent, clip);
      garden.advance(2.2, false);
      assert.equal(garden.progress, 0);
      assert.notEqual(pivot.parent, clip);
    }
    t.diagnostic(JSON.stringify({ who, slip, low, high, contacts, shut, clear }));
    assert.ok(shut >= 6);
    assert.ok(slip < 0.012 && low > 0.07 && high < 0.24);
    if (garden) assert.ok(contacts.every(gap => gap < 0.035) && clear > 0.01);
  }
});
