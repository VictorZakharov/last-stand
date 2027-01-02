import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import type { Doing } from '../../../src/world/castle/folk.ts';
import { FIRST, RECEIPT, ROUND, RUNS } from '../../../src/world/castle/dayBook.ts';

test('Bram can sign both columns without missing the stroke or catching the bench', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'stores-articulation',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { KEEP_FOLK, KEEP_PLACES } = await load('data/castleKeep');
  const { bodyOf } = await load('world/castle/folk');
  const { handwork } = await load('world/castle/handwork');
  const { Routine } = await load('world/castle/routine');
  const { StoresBook } = await load('world/castle/storesBook');
  const stop = KEEP_FOLK.find((p: { id: string }) => p.id === 'quartermaster').round[6];
  const [bx, bz] = KEEP_PLACES.armourBench;
  const mat = new LitMaterial(), room = new Node();
  const look = outfit('quartermaster');
  const j = buildHumanoid({ skin: mat }, proportions(look), true);
  j.root.scale.setScalar(look.tall);
  j.root.position.set(stop.at[0], 0, stop.at[1]);
  j.root.rotation.y = stop.facing;
  const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
  const body = bodyOf(j, null, hands, false, 0);
  const routine = new Routine('quartermaster', 0, true);
  const book = new StoresBook(body, room, new Proxy({}, { get: () => mat }));
  const pen = room.getObjectByName('stores quill'), ink = room.getObjectByName('stores ink');
  const nib = new Vec3(), tip = new Vec3(), wrist = new Vec3(), fore = new Vec3(), dir = new Vec3();
  const prev = new Vec3(), last = new Vec3();
  const parked = pen.localToWorld(new Vec3(0, 0.16, 0));
  let total = 0, largest = 0, lift = 0, worst = 0, entry = 0;
  for (let round = 0; round < RUNS; round++) {
    let strokes = 0, miss = 0, clearance = 1, jumped = 0, bend = 0;
    const hz = 30;
    for (let k = -hz; k <= (stop.secs + 1) * hz; k++) {
      const time = k / hz;
      const doing: Doing = { left: null, right: null, look: null, speed: 0, goal: null, turn: 0, lean: 0 };
      routine.pose(stop, 6, time, time >= 0 && time < stop.secs, stop.deed, doing);
      const before = ink.geometry.drawRange.count;
      book.reach(routine, doing, FIRST + (round * ROUND + RECEIPT.basket.weigh + 15 + time) / 3600);
      body.pose(1 / hz, time + round * stop.secs, doing);
      handwork(body, routine, doing);
      book.hands();
      pen.localToWorld(nib.set(0, 0.16, 0));
      if (time >= stop.secs) assert.ok(nib.distanceTo(parked) < 0.0001);
      if (time >= 0 && doing.look && nib.distanceTo(parked) > 0.0001 && nib.distanceTo(doing.look) > lift) {
        lift = nib.distanceTo(doing.look);
        worst = time;
        entry = round;
      }
      if (time >= 0 && doing.look && ink.geometry.drawRange.count > before) {
        strokes++;
        miss = Math.max(miss, nib.distanceTo(doing.look));
      }
      for (const side of ['L', 'R'] as const) {
        const hand = hands[side];
        const elbow = side === 'L' ? j.elbowL : j.elbowR;
        fore.copy(hand.vis.getWorldPosition(wrist)).sub(elbow.getWorldPosition(tip)).normalize();
        dir.set(0, -1, 0).transformDirection(hand.vis.matrixWorld);
        bend = Math.max(bend, fore.angleTo(dir));
        const digit = hand.f[1];
        digit.j[2].localToWorld(tip.set(0, -digit.len[2], 0));
        const old = side === 'R' ? last : prev;
        if (time >= 0) jumped = Math.max(jumped, tip.distanceTo(old));
        old.copy(tip);
        for (const finger of [...hand.f, hand.thumb]) {
          finger.j[2].localToWorld(tip.set(0, -finger.len[2], 0));
          if (Math.abs(tip.x - bx) < 1.2 && Math.abs(tip.z - bz) < 0.4) {
            clearance = Math.min(clearance, tip.y - finger.r * hand.vis.scale.x * look.tall - 0.92);
          }
        }
      }
    }
    total += strokes;
    largest = Math.max(largest, miss);
    assert.ok(strokes > 10);
    assert.ok(miss < 0.002, 'nib missed the stroke by ' + miss + ' m in round ' + round);
    assert.ok(clearance > 0, 'finger under bench by ' + -clearance + ' m');
    assert.ok(jumped < 0.1, 'fingertip jumped ' + jumped + ' m in one frame');
    assert.ok(bend < 1, 'bent wrist by ' + bend + ' radians');
  }
  t.diagnostic(total + ' ink frames, widest gap ' + largest + ' m writing, ' + lift + ' m in transit');
  assert.ok(lift < 0.002, 'quill offset ' + lift + ' m at ' + worst + ' s on line ' + entry);
});
