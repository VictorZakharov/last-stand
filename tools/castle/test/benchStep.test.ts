// Keep the actual desk, sword and walking clocks running through both steps.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('Bram keeps the bench in front of him when switching between blade and quill', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'bench-step',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/castle/company.ts')) return code + '\nexport { Walker };';
        if (id.endsWith('/fx/particles.ts')) return 'export const particles = {};';
        if (id.endsWith('/core/renderer.ts')) return 'export const viewMode = {};';
        if (id.endsWith('/world/destructible.ts')) return 'export const state = {rev: 0}, TRAMPLES_FROM = Infinity';
        if (id.endsWith('/world/walkPath.ts')) return 'export const stands = () => true, wayTo = () => null;';
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { bodyOf } = await load('world/castle/folk');
  const { CASTLE_BOOT } = await load('world/castle/limbwear');
  const { equip } = await load('world/castle/acts');
  const { Routine } = await load('world/castle/routine');
  const { Walker } = await load('world/castle/company');
  const { KEEP_FOLK } = await load('data/castleKeep');
  const { armouryLoad } = await load('world/castle/dayBook');
  const id = 'quartermaster', { round } = KEEP_FOLK.find((p: { id: string }) => p.id === id);
  const hour = [8.2, 8.7, 9.2].find(h => !armouryLoad(Math.floor((h - 6) * 2)))!;
  const mat = new LitMaterial(), mats = new Proxy({}, { get: () => mat });
  const look = outfit(id), j = buildHumanoid({ skin: mat }, proportions(look), true);
  j.root.scale.setScalar(look.tall);
  const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
  const body = bodyOf(j, null, hands, false, 0);
  const group = new Node();
  group.add(j.root);
  const routine = new Routine(id, 0, true);
  const chat = { step: () => false, pose: body.pose };
  const walker = new Walker(body, id, round, 0, equip(id, body, mats), 0, { group, mats },
    false, [], routine, false, chat);
  const hz = 30;
  let time = 0;
  const tick = () => walker.update(1 / hz, time += 1 / hz, null, hour);
  tick();
  walker.stop = 4;
  walker.done = 0;
  const sole = new Vec3();
  for (const dest of [6, 0]) {
    while (time < 26 && (walker.stop !== dest || !walker.walking)) tick();
    assert.ok(time < 26, 'missed departure for stop ' + dest);
    const start = time;
    let yaw = 0, chest = 0, gaze = 0, gap = 0;
    const side = dest ? -1 : 1;
    // The first write starts once the shoulders settle. Taking the
    // sword off its saddles requires both feet square to the bench.
    const approaching = () => walker.walking || (dest ? Math.abs(walker.facing) > 0.35 : walker.rest.packed);
    while (time < start + 5 && approaching()) {
      tick();
      yaw = Math.max(yaw, Math.abs(j.root.rotation.y));
      chest = Math.max(chest, side * (j.spine.rotation.y + j.chest.rotation.y));
      gaze = Math.max(gaze, side * (j.neck.rotation.y + j.head.rotation.y));
      let low = Infinity;
      for (const ankle of [j.ankleL, j.ankleR]) for (const z of [-0.074, 0.182])
        low = Math.min(low, ankle.localToWorld(sole.set(0, -CASTLE_BOOT.sole, z)).y);
      gap = Math.max(gap, Math.abs(low));
    }
    const elapsed = time - start;
    t.diagnostic(JSON.stringify({ dest, yaw, chest, gaze, gap, elapsed }));
    assert.ok(yaw < 0.2, 'turned away from the workbench');
    assert.ok(chest > 0.1 && gaze > 0.35, 'missed the glance to the next tool');
    assert.ok(gap < 0.007, 'neither boot planted');
    assert.ok(Math.abs(elapsed - (dest ? 1.7 : 2.6)) < 1 / hz, 'changed the task clock');
    assert.deepEqual([j.root.position.x, j.root.position.z], round[dest].at);
  }
});
