import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { courierFrame, courierTimes } from '../../../src/world/homeCourierTrip.ts';
import type { CourierPose } from '../../../src/world/homeCourierModels.ts';

test('the courier hangs the lead, raises a case, carries it and sets it down before letting go', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'courier-articulation',
      transform(code, id) {
        if (id.endsWith('/world/props.ts')) return 'export const movesInShadows = () => {};';
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/homeCourierModels.ts')) return code + '\nexport { mount };';
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf, fistOn } = await load('entities/models/hands');
  const { outfit, proportions, SUPPLY_POST } = await load('world/castle/outfit');
  const { bodyOf } = await load('world/castle/folk');
  const { measureBody, breaches } = await load('entities/models/anatomy');
  const { mount } = await load('world/homeCourierModels');
  const { HANDLE_RADIUS } = await load('world/castle/porterCargo');
  const { CASTLE_BOOT } = await load('world/castle/limbwear');
  const { jointAt } = await load('entities/models/donkey');

  // Only the head and body bones take part in the hitch and transfer.
  // Stand them where the real harness is without loading the hair and skin.
  const room = new Node(), animal = new Node(), trunk = new Node(), head = new Node();
  room.position.set(9, 0, -14);
  animal.add(trunk, head);
  trunk.position.set(...jointAt('body'));
  head.position.set(...jointAt('head'));
  const look = outfit('chronicler', undefined, SUPPLY_POST);
  const j = buildHumanoid({ skin: new LitMaterial() }, proportions(look), true);
  j.root.scale.setScalar(look.tall);
  const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
  const body = bodyOf(j, null, hands, false, SUPPLY_POST);
  const { box, update } = mount(room, {
    root: animal, lead: new Vec3(0, -0.412, 0.09),
    bone: (id: string) => id === 'head' ? head : trunk,
    placed() {}, pose() {},
  }, body);
  const tray = animal.getObjectByName('Courier tray'), hook = animal.getObjectByName('Lead pin');
  const rein = animal.getObjectByName('Courier rein grip');
  const grips = { L: box.getObjectByName('Courier left grip'), R: box.getObjectByName('Courier right grip') };
  const at = new Vec3(), tip = new Vec3(), fore = new Vec3(), dir = new Vec3();
  const steps = { climb: [0, 0], descend: [0, 0] };
  let dip = 0, dipAt = '', float = 0, floatAt = '';
  let fast = 0, fastAt = '', previousDt = 0;
  const feet = [new Vec3(), new Vec3()];
  let slip = 0, slipped = '';
  const planted = [new Vec3(), new Vec3()];
  const rest = [0, 0];
  // The footing projects 100 mm, the upper face is set back 1 mm,
  // and the frame extends its threshold beyond the stone sill.
  function stairs(label: string, state: CourierPose, dt: number) {
    const along = (p: { x: number; z: number }) =>
      (p.x + 15.873243) * Math.sin(0.22) + (p.z + 0.622748) * Math.cos(0.22);
    const distance = along(state.worker);
    if (!animal.visible || distance > 1.34 || distance < -0.99 || Math.abs(state.worker.x + 15.87) > 0.52) {
      previousDt = 0;
      rest.fill(0);
      return;
    }
    const count = state.placed ? steps.descend : steps.climb;
    let lowest = Infinity;
    for (const ankle of [j.ankleL, j.ankleR]) {
      const index = Number(ankle === j.ankleR), prev = feet[index];
      ankle.getWorldPosition(at);
      if (previousDt === dt && dt && at.distanceTo(prev) / dt > fast) {
        fast = at.distanceTo(prev) / dt;
        fastAt = label + ' at ' + distance.toFixed(3);
      }
      prev.copy(at);
      const toe = room.worldToLocal(ankle.localToWorld(tip.set(0, -CASTLE_BOOT.sole, CASTLE_BOOT.toe)));
      const level = Math.abs(toe.y - 0.25) < 0.004 ? 1 : Math.abs(toe.y - 0.495) < 0.004 ? 2 : 0;
      if (level && level === rest[index]) {
        const d = planted[index].distanceTo(toe);
        if (d > slip) {
          slip = d;
          slipped = label + ' by ' + distance.toFixed(3);
        }
      } else planted[index].copy(toe);
      rest[index] = level;
      for (const [z, width] of CASTLE_BOOT.profile) for (const x of [-width, width]) {
        room.worldToLocal(ankle.localToWorld(tip.set(x, -CASTLE_BOOT.sole, z)));
        const out = along(tip);
        const floor = out > 0.82 ? 0 : out > 0.529 ? 0.25 : out > 0.243 ? 0.495 : out >= 0.003 ? 0.71 : 0.66;
        const gap = tip.y - floor;
        lowest = Math.min(lowest, gap);
        if (gap < dip) {
          dip = gap;
          dipAt = label + ' out ' + out.toFixed(3) + ' by ' + distance.toFixed(3);
        }
        if (Math.abs(gap) < 0.01) {
          if (floor === 0.25) count[0]++;
          if (floor === 0.495) count[1]++;
        }
      }
    }
    previousDt = dt;
    if (lowest > float) {
      float = lowest;
      floatAt = label + ' by ' + distance.toFixed(3);
    }
  }
  let finger = Infinity, fingerAt = '';
  let gap = 0, wrist = 0, curl = Infinity, knee = Infinity, held = 0, led = 0;
  let missed = '', bent = '', closest = '';
  const issues = new Map<string, { value: number; at: string; by: number }>();
  function sample(label: string, state: CourierPose, dt: number) {
    const { drop } = state;
    update(dt, state);
    j.root.updateMatrixWorld(true);
    stairs(label, state, dt);
    const angles = measureBody(j, { L: hands.L.vis, R: hands.R.vis });
    for (const fault of breaches(angles, 1)) {
      if (fault.by > (issues.get(fault.name)?.by ?? 0))
        issues.set(fault.name, { value: Math.round(fault.value), at: label, by: fault.by });
    }
    if (!state.carry) assert.ok(tray.getWorldPosition(at).distanceTo(box.getWorldPosition(tip)) < 1e-5);
    if (!state.lead && animal.visible) {
      assert.ok(hook.getWorldPosition(at).distanceTo(rein.getWorldPosition(tip)) < 1e-5);
    }
    if (state.placed === 1) assert.ok(box.position.distanceTo(at.set(drop.x, drop.y, drop.z)) < 1e-5);
    for (const side of ['L', 'R'] as const) {
      for (const digit of [...hands[side].f, hands[side].thumb]) for (const joint of digit.j) {
        box.worldToLocal(joint.getWorldPosition(at));
        const d = Math.hypot(Math.max(0, Math.abs(at.x) - 0.2), Math.max(0, -at.y, at.y - 0.228),
          Math.max(0, Math.abs(at.z) - 0.152));
        if (d < finger) {
          finger = d;
          fingerAt = label + ' ' + side;
        }
      }
      if (state.carry && state.grip) {
        box.worldToLocal(j['knee' + side].getWorldPosition(at));
        const d = Math.hypot(Math.max(0, Math.abs(at.x) - 0.2), Math.max(0, -at.y, at.y - 0.222),
          Math.max(0, Math.abs(at.z) - 0.152));
        if (d < knee) {
          knee = d;
          closest = label;
        }
      }
      const leash = state.lead >= 0.46 && side === 'R';
      if (!leash && state.grip !== 1) continue;
      if (leash) led++;
      else held++;
      const hand = hands[side];
      const contact = fistOn(hand, leash ? rein : grips[side], HANDLE_RADIUS / look.tall);
      const miss = Math.hypot(contact.off, contact.along);
      if (miss > gap) {
        gap = miss;
        missed = label + ' ' + side;
      }
      curl = Math.min(curl, contact.curl);
      fore.copy(j['hand' + side].getWorldPosition(at)).sub(j['elbow' + side].getWorldPosition(tip));
      const bend = fore.angleTo(dir.set(0, -1, 0).transformDirection(hand.vis.matrixWorld)) * 180 / Math.PI;
      if (bend > wrist) {
        wrist = bend;
        bent = label + ' ' + side;
      }
    }
  }
  const { halt, through, outside, homeward } = courierTimes;
  for (const hz of [24, 30, 60]) {
    for (let k = 0; k < (homeward - halt + 4) * hz; k++) {
      const sec = halt - 2 + k / hz;
      const indoors = sec > through + 3.05 && sec <= outside + 0.04;
      animal.visible = !indoors;
      sample(hz + 'Hz ' + sec.toFixed(2), courierFrame(sec, indoors), k ? 1 / hz : 0);
    }
  }
  const report = 'grip error ' + (1000 * gap).toFixed(2) + ' mm at ' + missed + ', wrist ' + wrist.toFixed(1)
    + '° at ' + bent + ', knee ' + (1000 * knee).toFixed(1) + ' mm at ' + closest
    + ', finger ' + (1000 * finger).toFixed(1) + ' mm at ' + fingerAt;
  t.diagnostic(report);
  const stairReport = 'dip ' + dip.toFixed(3) + ' at ' + dipAt + ', float ' + float.toFixed(3)
    + ' at ' + floatAt + ' steps ' + JSON.stringify(steps);
  t.diagnostic(stairReport);
  const motion = 'toe drift ' + slip.toFixed(3) + ' at ' + slipped
    + ', foot speed ' + fast.toFixed(3) + ' at ' + fastAt;
  t.diagnostic(motion);
  assert.ok(slip < 0.01 && fast < 5.3, motion);
  assert.ok(dip > -0.006 && float < 0.035 && Object.values(steps).every(hits => hits.every(v => v > 10)), stairReport);
  assert.deepEqual(Array.from(issues, ([name, a]) => name + '=' + a.value + ' at ' + a.at), []);
  assert.ok(held > 200 && led > 40 && curl > 0.55);
  assert.ok(gap < 0.003 && wrist < 45 && knee > 0.072 && finger > 0.009, report);
});
