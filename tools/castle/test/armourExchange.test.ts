import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('the watch seats a blade on the hooks, then takes the next one by its grip', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'armoury-articulation',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { bodyOf } = await load('world/castle/folk');
  const { CASTLE_BOOT } = await load('world/castle/limbwear');
  const { jointsOf, fistOn } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { armourWatch, HANDLE, rackAt } = await load('world/castle/armourExchange');
  const { EXCHANGE, equipmentAt } = await load('world/castle/quartermaster');
  const { RECEIPT, ROUND, RUNS } = await load('world/castle/dayBook');
  for (let i = 0; i < RUNS; i++) {
    for (const at of [RECEIPT.chest.store, EXCHANGE.returned, EXCHANGE.issued, EXCHANGE.repaired, ROUND]) {
      for (const s of [at - 0.001, at]) {
        const rack = rackAt(i, s), ledger = equipmentAt(i, s);
        assert.equal(rack.reserve + Number(rack.ready), ledger.Swords.stored);
        assert.equal(rack.returning, s >= EXCHANGE.returned && s < EXCHANGE.repaired);
        assert.equal(rack.inHand, s < EXCHANGE.returned || s >= EXCHANGE.issued);
        assert.ok(rack.reserve >= 0 && rack.reserve <= 5);
        assert.ok(rack.shields >= 0 && rack.shields <= 3 && rack.cuffs >= 0 && rack.cuffs <= 3);
      }
    }
  }
  const { ISSUE_RACK, swordSlot } = await load('world/castle/armouryRack');
  const uniform = outfit('guard', undefined, 5);
  const j = buildHumanoid({ skin: new LitMaterial() }, proportions(uniform), true);
  j.root.scale.setScalar(uniform.tall);
  const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
  const update = armourWatch(bodyOf(j, null, hands, true, 5));
  const soles = [j.ankleL, j.ankleR].map(ankle => ({ ankle, last: new Vec3() }));
  let slip = 0, lateSlip = 0, samples = 0;
  const first = EXCHANGE.returned - 1.86 - 4.65;
  const second = EXCHANGE.issued + 3.56;
  const sword = new Node(), fingers = new Vec3(), wrist = new Vec3(), fore = new Vec3();
  const hook = new Vec3(), tip = new Vec3(), previous = new Vec3(), knee = new Vec3();
  let maxOff = 0, bend = 0, frames = 0, worst = 0, worstBend = 0;
  let gap = Infinity, worstOpen = 0;
  for (let k = 0; k <= 22 * 60; k++) {
    const s = 321 + k / 60;
    const held = s <= EXCHANGE.returned || s >= EXCHANGE.issued;
    update(1 / 60, s, s, EXCHANGE.returned, EXCHANGE.issued, held ? sword : undefined);
    const after = s < EXCHANGE.returned ? s - first : s - second;
    for (const { ankle, last } of soles) {
      ankle.localToWorld(tip.set(0, -CASTLE_BOOT.sole, CASTLE_BOOT.toe));
      if (after > -1.65 && after < 0 && tip.y < 0.002 && last.y < 0.002) {
        slip = Math.max(slip, tip.distanceTo(last));
        samples++;
      }
      if (after >= 0 && after < 0.2) lateSlip = Math.max(lateSlip, tip.distanceTo(last));
      last.copy(tip);
    }
    if (!held) {
      // Test the free hand throughout its travel, once it has uncurled
      // and before the fingers close on the second sword.
      if (s < EXCHANGE.returned + 0.24 || s > EXCHANGE.issued - 0.24) continue;
      for (const digit of [...hands.R.f, hands.R.thumb]) {
        for (const [i, joint] of digit.j.entries()) {
          for (const f of [0, 0.5, 1]) {
            joint.localToWorld(wrist.set(0, -digit.len[i] * f, 0));
            for (const slot of [5, 6]) {
              hook.set(ISSUE_RACK.x + swordSlot(slot), ISSUE_RACK.grip, ISSUE_RACK.z + ISSUE_RACK.reach);
              hook.y += Math.min(0.066, Math.max(-0.068, wrist.y - hook.y));
              const clearance = wrist.distanceTo(hook) - HANDLE - digit.r * hands.R.vis.scale.x * uniform.tall;
              if (clearance < gap) {
                gap = clearance;
                worstOpen = s;
              }
            }
          }
        }
      }
      continue;
    }
    const { along, off, across } = fistOn(hands.R, sword, HANDLE / uniform.tall);
    const drift = Math.hypot(along, off);
    if (drift > maxOff) {
      maxOff = drift;
      worst = s;
    }
    assert.ok(across < 0.01, 'grip crossed the palm at ' + s);
    fore.copy(j.handR.getWorldPosition(wrist)).sub(j.elbowR.getWorldPosition(fingers)).normalize();
    fingers.set(0, -1, 0).transformDirection(hands.R.vis.matrixWorld);
    const angle = fingers.angleTo(fore);
    if (angle > bend) {
      bend = angle;
      worstBend = s;
    }
    tip.set(0, -0.905, 0).applyQuaternion(sword.quaternion).add(sword.position);
    assert.ok(tip.y > 0.18 && tip.z > ISSUE_RACK.z + 0.2, 'point through the floor or wall at ' + s);
    if (k && s !== EXCHANGE.issued) assert.ok(previous.distanceTo(tip) < 0.044, 'point jumped at ' + s);
    previous.copy(tip);
    j.kneeR.getWorldPosition(knee);
    const f = (knee.y - sword.position.y) / (tip.y - sword.position.y);
    assert.ok(wrist.copy(sword.position).lerp(tip, f).distanceTo(knee) > 0.17, 'edge against knee at ' + s);
    if (s === EXCHANGE.returned || s === EXCHANGE.issued) {
      hook.set(ISSUE_RACK.x + swordSlot(s === EXCHANGE.returned ? 6 : 5), ISSUE_RACK.grip,
        ISSUE_RACK.z + ISSUE_RACK.reach);
      assert.ok(hook.distanceTo(sword.position) < 0.001, 'handover missed hooks at ' + s);
    }
    frames++;
  }
  t.diagnostic(frames + ' frames, maximum separation ' + maxOff + ' at ' + worst
    + ', wrist angle ' + bend * 180 / Math.PI + ' at ' + worstBend);
  t.diagnostic('Free hand clearance ' + gap + ' at ' + worstOpen);
  t.diagnostic(samples + ' planted boot frames, pivot slip ' + slip + ' m, exit ' + lateSlip + ' m');
  assert.ok(samples >= 120 && slip < 0.004, 'planted boot moved ' + slip + ' m');
  assert.ok(lateSlip < 0.02, 'boot snapped by ' + lateSlip + ' m leaving the turn');
  assert.ok(maxOff < 0.001 && bend < 0.46);
  assert.ok(gap > 0 && Number.isFinite(gap), 'finger through hilt at ' + worstOpen);
});
