import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { COURT } from '../../../src/data/castlePlan.ts';
import { handover, inspectorAt, SHOW_BILL } from '../../../src/world/castle/inspection.ts';

test('four hands share the sheet, take turns reading it and leave each other room to release', async (ctx) => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const { Quat, Vec3, LitMaterial, Node } = await load('engine/api/index');
    const { buildHumanoid, resetPose, reachArm } = await load('entities/models/rig');
    const { jointsOf, poseHand } = await load('entities/models/hands');
    const { outfit, proportions, SUPPLY_POST } = await load('world/castle/outfit');
    const { inspectionBoard, steadyBoard } = await load('world/castle/inspectionBoard');
    const { palm } = await load('world/castle/handwork');
    const { hitchAt } = await load('world/castle/freightHitch');
    // A late arrival, redraw or low frame rate can skip either change of
    // grip. Evaluate absolute times on both sides of the exchange.
    for (const hz of [24, 30, 60]) {
      let snug = 0, taking = 0;
      for (let i = 49 * hz; i <= 330 * hz; i++) {
        const t = i / hz;
        const { reach, seat, tug, release } = hitchAt(t);
        if (seat) assert.equal(reach, 1);
        if (tug) assert.equal(seat, 1);
        if (release) assert.equal(tug, 1);
        if (handover(t).merchant) assert.equal(release, 1);
        if (tug > 0 && tug < 1) {
          if (t < 53) snug++;
          else taking++;
        }
      }
      assert.ok(snug >= 0.16 * hz && taking >= 0.24 * hz);
      assert.equal(hitchAt(330).reach, 0);
    }
    const { droverAt } = await load('world/castle/freightRoute');
    const skin = new LitMaterial();
    const mats = new Proxy({}, { get: () => skin });
    function actor(id: string) {
      const outfitAt = outfit(id, undefined, SUPPLY_POST);
      const j = buildHumanoid({ skin }, proportions(outfitAt), true);
      const size = outfitAt.woman ? 0.94 : 1.05;
      j.root.scale.setScalar(outfitAt.tall);
      return { j, root: j.root, hands: { L: jointsOf(j.handL, 1, size), R: jointsOf(j.handR, -1, size) } };
    }
    const clerk = actor('chronicler'), merchant = actor('rowan');
    const bill = inspectionBoard(new Node(), mats, clerk, merchant);
    const face = bill.tablet.getObjectByName('receipt board');
    const ink = face.getObjectByName('receipt Refused  broken seal');
    const well = bill.tablet.parent.getObjectByName('inspection quill');
    const point = new Vec3(), tip = new Vec3();
    const faults: string[] = [];
    const prior = new Quat();
    let oldTurn = 0, oldTime = -1;
    const hands = [
      [merchant, 'R', 'merchant'], [merchant, 'L', 'merchant'],
      [clerk, 'L', 'clerk'], [clerk, 'R', 'clerk'],
    ] as const;
    const { boardClearance } = await vite.ssrLoadModule('/tools/castle/inspection.ts');
    const clearance = boardClearance(hands);
    let clear = Infinity, close = '', four = 0, check = 0, read = 0;
    let foot = Infinity, footAt = '';
    const observers = hands.map(([body, side, role]) => {
      let gap = 0, when = 0, bend = 0, peak = 0, count = 0;
      const last = new Quat(), current = new Quat();
      let previous = -1, twist = 0, fast = 0;
      const hand = body.hands[side];
      function sample(t: number, amount: number) {
        if (!amount) return;
        // The outer fingers pass close to the little turned feet,
        // particularly as the hands slide out over the desk.
        for (const d of hand.f) for (const joint of d.j) {
          face.worldToLocal(joint.getWorldPosition(tip));
          const r = d.r * hand.vis.scale.x * body.root.scale.x;
          const dx = Math.abs(tip.x) - 0.124, dz = Math.abs(Math.abs(tip.z) - 0.057);
          const distance = Math.hypot(Math.max(0, Math.hypot(dx, dz) - 0.012),
            Math.max(0, -0.052 - tip.y, tip.y)) - r;
          if (distance < foot) {
            foot = distance;
            footAt = role + side + '@' + t.toFixed(2);
          }
        }
        hand.vis.getWorldQuaternion(current);
        const step = current.angleTo(last) * 180 / Math.PI;
        if (t - previous < 0.034 && step > twist) {
          twist = step;
          fast = t;
        }
        last.copy(current);
        previous = t;
        if (amount < 1) {
          // A direct half-turn can choose opposite signs on neighbouring
          // frames as the wrist rises into the transfer.
          if (role === 'clerk' && side === 'L' && t > 310 && t < 311.15) {
            hand.vis.quaternion.identity();
            point.set(0, 0, -1).transformDirection(bill.tablet.matrixWorld);
            tip.set(0, -1, 0).transformDirection(bill.tablet.matrixWorld);
            const f = Math.min(1, amount / 0.7);
            palm(hand, point, tip, f * f * (3 - 2 * f));
            hand.vis.getWorldQuaternion(current);
            if (t - oldTime < 0.034) oldTurn = Math.max(oldTurn, current.angleTo(prior) * 180 / Math.PI);
            oldTime = t;
            prior.copy(current);
          }
          return;
        }
        count++;
        const fore = hand.vis.parent.getWorldPosition(point).sub(body.j['elbow' + side].getWorldPosition(tip));
        hand.vis.updateWorldMatrix(true, false);
        const angle = fore.angleTo(tip.set(0, -1, 0).transformDirection(hand.vis.matrixWorld)) * 180 / Math.PI;
        if (angle > bend) {
          bend = angle;
          peak = t;
        }
        for (const d of [hand.thumb, ...hand.f]) {
          d.j[2].localToWorld(tip.set(0, -d.len[2], 0));
          bill.tablet.worldToLocal(tip);
          const r = d.r * hand.vis.scale.x * body.root.scale.x;
          const thumb = d === hand.thumb;
          const error = Math.max(Math.abs(tip.y - (thumb ? 0.019 + r : -r)),
            Math.abs(tip.x) - 0.108, Math.abs(tip.z) - 0.15, thumb ? 0.11 - Math.abs(tip.z) : 0);
          if (error > gap) {
            gap = error;
            when = t;
          }
        }
      }
      function report() {
        if (!count || gap > 0.003 || bend > 45) {
          faults.push(`${role} pad ${gap.toFixed(4)} at ${when}, wrist ${bend.toFixed(1)}° at ${peak}`);
        }
        if (twist > 30) faults.push(`${role} rotated ${twist.toFixed(1)}° at ${fast}`);
        ctx.diagnostic(`${role} ${side} pad ${(gap * 1000).toFixed(2)} mm at ${when.toFixed(2)}, `
          + `wrist ${bend.toFixed(1)}° at ${peak.toFixed(2)}, turn ${twist.toFixed(1)}° at ${fast.toFixed(2)}`);
      }
      return { sample, report };
    });
    for (const start of [52, 289]) for (let frame = 0; frame <= 28 * 30; frame++) {
      const t = start + frame / 30;
      const pass = handover(t);
      if (!pass.merchant && !pass.clerk) continue;
      for (const [who, at] of [[merchant, droverAt(t)], [clerk, inspectorAt(t)]] as const) {
        resetPose(who.j);
        who.root.position.set(at.x, COURT, at.z);
        who.root.rotation.y = at.yaw;
      }
      for (const [actor, which] of hands) poseHand(actor.hands[which], 0.43, 0.11);
      bill.move(t, true);
      bill.brace(t);
      const amounts = [pass.merchant, pass.merchant * steadyBoard(t), pass.clerk, pass.clerk];
      if (amounts.every(v => v === 1)) four++;
      const measured = clearance(amounts);
      if (measured.gap < clear) {
        clear = measured.gap;
        close = measured.pair + '@' + t.toFixed(2);
      }
      if (t > 60 && t < 62.7 || t >= 305 && t < 313.2) {
        const reader = t < 100 ? clerk : merchant;
        const toward = reader.root.position.clone().sub(bill.tablet.position);
        toward.y = 0;
        const tilt = point.set(0, 1, 0).applyQuaternion(bill.tablet.quaternion).dot(toward.normalize());
        ink.updateWorldMatrix(true, false);
        const down = tip.set(0, 0, 1).transformDirection(ink.matrixWorld);
        assert.ok(down.dot(toward) > 0.8, `Reader sees inverted text at ${t}: ${down.dot(toward)}`);
        if (reader === clerk && pass.clerk === 1 && tilt > 0.2) check++;
        if (reader === merchant && amounts[1] === 1 && tilt > 0.24) read++;
      }
      observers.forEach((observer, i) => observer.sample(t, amounts[i]));
    }
    observers.forEach(observer => observer.report());
    assert.ok(check >= 30 && read >= 30, `seal ${check} frames, signed slip ${read} frames`);
    assert.ok(oldTurn > 90, `Missed the old wrist flip at release: ${oldTurn.toFixed(1)}°`);
    ctx.diagnostic(`${four} four-hand frames, clearance ${(1000 * clear).toFixed(2)} mm at ${close}`);
    ctx.diagnostic(`Foot clearance ${(1000 * foot).toFixed(2)} mm at ${footAt}`);
    assert.ok(foot > 0);
    assert.ok(four >= 14 && clear > 0.003);
    assert.deepEqual(faults, []);
    const desk = inspectorAt(290);
    const { j } = clerk;
    const finger = clerk.hands.R.f[0], old = new Quat(), current = new Quat();
    const pole = new Vec3(-0.55, -1, -0.45);
    let touch = 0, gap = 0, bend = 0, snap = 0, paper = Infinity;
    let pushing = 0, pivot = 0, where = '', clearanceToPot = Infinity;
    for (const run of [8, 9]) for (let frame = 0; frame < 96; frame++) {
      const t = SHOW_BILL.start + 0.01 + frame / 30;
      resetPose(j);
      clerk.root.position.set(desk.x, COURT, desk.z);
      clerk.root.rotation.y = desk.yaw;
      bill.move(t, true);
      const doing = { right: null as typeof point | null, lean: 0, look: new Vec3() };
      bill.paper.reach(run, t, doing);
      assert.ok(doing.right);
      j.spine.rotation.x = 0.6 * doing.lean;
      j.chest.rotation.x = 0.4 * doing.lean;
      const target = j.chest.worldToLocal(j.root.localToWorld(doing.right));
      reachArm(j.shoulderR, j.elbowR, j.P.upperL, j.P.foreL, target, pole, 1, 0.06);
      poseHand(clerk.hands.R, 0.43, 0.11);
      bill.paper.hands();
      for (const d of [clerk.hands.R.thumb, ...clerk.hands.R.f.slice(1)]) {
        for (let k = 1; k <= 3; k++) {
          d.j[Math.min(2, k)].localToWorld(tip.set(0, k === 3 ? -d.len[2] : 0, 0));
          face.worldToLocal(tip);
          if (Math.abs(tip.x) < 0.15 && Math.abs(tip.z) < 0.16) {
            const h = tip.y - 0.019 - d.r * clerk.hands.R.vis.scale.x * clerk.root.scale.x;
            if (h < paper) {
              paper = h;
              where = `run ${run} finger ${clerk.hands.R.f.indexOf(d)} joint ${k} at ${t.toFixed(2)}`;
            }
          }
        }
      }
      clerk.hands.R.vis.getWorldQuaternion(current);
      if (frame) snap = Math.max(snap, old.angleTo(current) * 180 / Math.PI);
      old.copy(current);
      const indicating = run === 8 && t >= SHOW_BILL.point && t <= SHOW_BILL.lift;
      const turning = t >= SHOW_BILL.turn && t <= SHOW_BILL.stop;
      if (!indicating && !turning) continue;
      // An extended middle finger hid the red line in the overhead view
      // even while the index pad was touching it.
      for (const other of clerk.hands.R.f.slice(1)) {
        other.j[2].localToWorld(tip.set(0, -other.len[2], 0));
        const chord = tip.distanceTo(other.j[0].getWorldPosition(point));
        const length = (other.len[0] + other.len[1] + other.len[2]) * clerk.hands.R.vis.scale.x * clerk.root.scale.x;
        assert.ok(chord < length * 0.82, 'Only the index should be extended');
      }
      finger.j[2].localToWorld(tip.set(0, -finger.len[2], 0));
      tip.y -= finger.r * clerk.hands.R.vis.scale.x * clerk.root.scale.x;
      if (indicating) {
        touch++;
        gap = Math.max(gap, tip.distanceTo(doing.look));
      } else {
        pushing++;
        face.worldToLocal(tip);
        pivot = Math.max(pivot, tip.distanceTo(point.set(0.129, 0.022, 0)));
        // The parked nib is nine millimetres off centre in the well.
        // Bound the full jar from that point and sweep every board corner.
        well.localToWorld(tip.set(0, 0.16, 0));
        face.worldToLocal(tip);
        const x = Math.max(0, Math.abs(tip.x) - 0.139), z = Math.max(0, Math.abs(tip.z) - 0.15);
        clearanceToPot = Math.min(clearanceToPot, Math.hypot(x, z) - 0.047 - 0.009);
      }
      const fore = j.handR.getWorldPosition(point).sub(j.elbowR.getWorldPosition(tip));
      bend = Math.max(bend, fore.angleTo(tip.set(0, -1, 0).applyQuaternion(current)) * 180 / Math.PI);
    }
    ctx.diagnostic(`Board turn ${pushing} frames, stud gap ${pivot.toFixed(5)} m`);
    ctx.diagnostic(`Clear of inkwell by at least ${(clearanceToPot * 1000).toFixed(2)} mm`);
    ctx.diagnostic(`Refusal ${touch} frames, gap ${gap.toFixed(5)} m, bend ${bend.toFixed(1)}°, `
      + `step ${snap.toFixed(1)}°, clearance ${paper.toFixed(4)} m ${where}`);
    assert.ok(touch >= 8 && gap < 0.002 && bend < 45 && snap < 30 && paper >= 0);
    assert.ok(pushing >= 76 && pivot < 0.002 && clearanceToPot > 0);
  } finally {
    await vite.close();
  }
});
