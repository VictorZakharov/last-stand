import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { COURT } from '../../../src/data/castlePlan.ts';
import { handover, inspectorAt } from '../../../src/world/castle/inspection.ts';

test('the merchant and clerk can support the sheet with both finger pads and thumb', async (ctx) => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const { Quat, Vec3, LitMaterial, Node } = await load('engine/api/index');
    const { buildHumanoid, resetPose } = await load('entities/models/rig');
    const { jointsOf, poseHand } = await load('entities/models/hands');
    const { outfit, proportions, SUPPLY_POST } = await load('world/castle/outfit');
    const { inspectionBoard } = await load('world/castle/inspectionBoard');
    const { palm } = await load('world/castle/handwork');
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
    const clerk = actor('chronicler'), merchant = actor('stablehand');
    const bill = inspectionBoard(new Node(), mats, clerk, merchant);
    const point = new Vec3(), tip = new Vec3();
    const faults = [];
    const prior = new Quat();
    let oldTurn = 0, oldTime = -1;
    for (const [body, side, role] of [[merchant, 'R', 'merchant'], [clerk, 'L', 'clerk']] as const) {
      let gap = 0, when = 0, bend = 0, peak = 0, count = 0;
      const last = new Quat(), current = new Quat();
      let previous = -1, twist = 0, fast = 0;
      const hand = body.hands[side];
      for (const start of [52, 289]) for (let frame = 0; frame <= 25 * 30; frame++) {
        const t = start + frame / 30;
        const amount = handover(t)[role];
        if (!amount) continue;
        for (const [who, at] of [[merchant, droverAt(t)], [clerk, inspectorAt(t)]] as const) {
          resetPose(who.j);
          who.root.position.set(at.x, COURT, at.z);
          who.root.rotation.y = at.yaw;
        }
        poseHand(hand, 0.43, 0.11);
        bill.move(t, true);
        bill.brace(t);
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
          if (role === 'clerk' && t > 310 && t < 311.15) {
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
          continue;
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
          const error = Math.max(Math.abs(tip.y - (d === hand.thumb ? 0.019 + r : -r)),
            Math.abs(tip.x) - 0.108, Math.abs(tip.z) - 0.111);
          if (error > gap) {
            gap = error;
            when = t;
          }
        }
      }
      if (!count || gap > 0.003 || bend > 45) {
        faults.push(`${role} pad ${gap.toFixed(4)} at ${when}, wrist ${bend.toFixed(1)}° at ${peak}`);
      }
      if (twist > 30) faults.push(`${role} rotated ${twist.toFixed(1)}° at ${fast}`);
      ctx.diagnostic(`${role} pad ${(gap * 1000).toFixed(2)} mm, wrist ${bend.toFixed(1)}°, `
        + `turn ${twist.toFixed(1)}° at ${fast.toFixed(2)}`);
    }
    assert.ok(oldTurn > 90, `Missed the old wrist flip at release: ${oldTurn.toFixed(1)}°`);
    assert.deepEqual(faults, []);
  } finally {
    await vite.close();
  }
});
