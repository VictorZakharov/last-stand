// Stop partway through a step, wait for both shoes to land, then start
// again. Use the actual boot edge and both of the household's proportions.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { STAIR, SWEEP, UPPER } from '../../../src/data/castleKeep.ts';

test('each foot clears the runner on a stopped and resumed climb or descent', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    type Engine = typeof import('../../../src/engine/api/index.ts');
    type Rig = typeof import('../../../src/entities/models/rig.ts');
    type Gallery = typeof import('../../../src/world/castle/galleryTreads.ts');
    type Boots = typeof import('../../../src/world/castle/limbwear.ts');
    const { Vec3, LitMaterial } = await vite.ssrLoadModule('/src/engine/api/index.ts') as Engine;
    const { buildHumanoid, resetPose } = await vite.ssrLoadModule('/src/entities/models/rig.ts') as Rig;
    const load = (name: string) => vite.ssrLoadModule('/src/world/castle/' + name + '.ts');
    const { GalleryTreads } = await load('galleryTreads') as Gallery;
    const { CASTLE_BOOT } = await load('limbwear') as Boots;
    const { outfit, proportions } = await load('outfit');
    const { FOOT, TURN, LONG, TREAD, LANDING, RISE, onSweep } = await load('sweepLine');
    const plain = new LitMaterial();
    const point = new Vec3();
    const rim = CASTLE_BOOT.profile.flatMap(([z, w]) => [-1, 1].flatMap(s => [0.97, 1].map(size =>
      new Vec3(s * (w + 0.004) * size, -CASTLE_BOOT.sole + (size === 1 ? 0.004 : 0), 0.055 + size * (z - 0.055)))));
    const bend = Array.from({ length: 7 }, (_, k) => onSweep(TURN * k / 6, k ? SWEEP.r : SWEEP.r - 0.35));
    const dt = 1 / 60;
    let pauses = 0;
    const failures: string[] = [];
    for (const id of ['housekeeper', 'page']) for (const sweep of [false, true]) for (const sign of [-1, 1]) {
      const look = outfit(id);
      const j = buildHumanoid({ skin: plain }, proportions(look), true);
      j.root.scale.setScalar(look.tall);
      const stairs = new GalleryTreads([CASTLE_BOOT, CASTLE_BOOT]);
      const end = sweep ? LONG : STAIR.steps * STAIR.run;
      const run = sweep ? TREAD : STAIR.run;
      const feet = [j.ankleL, j.ankleR];
      const last = new Map<typeof feet[number], typeof point>();
      // Follow the actual six chords rather than idealising the route as an arc.
      function pose(d: number, wait: boolean): void {
        let x = 0, z = FOOT - d, yaw = Math.PI;
        if (sweep) {
          if (d >= TURN) {
            x = -SWEEP.x - SWEEP.r;
            z = SWEEP.z + d - TURN;
            yaw = 0;
          } else {
            const u = d * 6 / TURN, k = Math.max(0, Math.floor(u));
            const a = bend[k], b = bend[k + 1];
            x = -a.x - (u - k) * (b.x - a.x);
            z = a.z + (u - k) * (b.z - a.z);
            yaw = Math.atan2(a.x - b.x, b.z - a.z);
          }
        }
        resetPose(j);
        j.root.position.set(x, stairs.height(x, z), z);
        j.root.rotation.y = sign > 0 ? yaw : yaw + Math.PI;
        stairs.place(j, wait ? null : { x: sign * Math.sin(yaw), z: sign * Math.cos(yaw) }, dt);
      }
      let worst = 0, air = 0, rest = 0, when = '', speed = 0, fastest = 0;
      let hipY: number | undefined, rise = 0, at = 0;
      function measure(d: number, stopped: boolean) {
        assert.equal(stairs.uphill, -sign);
        assert.equal(stairs.gather, 1);
        const y = j.hips.getWorldPosition(point).y;
        if (hipY !== undefined && Math.abs(y - hipY) / dt > rise) {
          rise = Math.abs(y - hipY) / dt;
          at = d;
        }
        hipY = y;
        let support = Infinity;
        for (const ankle of feet) {
          ankle.updateWorldMatrix(true, false);
          const toe = point.set(0, -CASTLE_BOOT.sole, CASTLE_BOOT.toe).applyMatrix4(ankle.matrixWorld);
          const before = last.get(ankle);
          if (before && toe.distanceTo(before) / dt > speed) {
            speed = toe.distanceTo(before) / dt;
            fastest = d;
          }
          if (before) before.copy(toe);
          else last.set(ankle, toe.clone());
          let gap = Infinity;
          for (const edge of rim) {
            const { x, y, z } = point.copy(edge).applyMatrix4(ankle.matrixWorld);
            const at = !sweep ? FOOT - z : z < SWEEP.z
              ? SWEEP.r * Math.atan2(-x - SWEEP.x, SWEEP.z - z) : TURN + z - SWEEP.z;
            const k = sweep && at < -0.007 ? 0 : Math.max(0, Math.min(12, Math.ceil((at + 0.037) / run)));
            const apron = !sweep && at < -0.05 || at > end + (sweep ? 0 : 0.05);
            let h = (sweep ? LANDING : 0) + k * RISE + (apron ? 0.012 : k ? 0.007 : 0);
            const rod = k * run - (sweep && !k ? 0 : 0.03);
            const across = sweep && rod < TURN ? Math.hypot(x + SWEEP.x, z - SWEEP.z)
              * Math.sin((at - rod) / SWEEP.r) : at - rod;
            const offset = across + (sweep ? 0.026 : 0.02);
            if (k < 12 && Math.abs(offset) < 0.0125) {
              h += 0.024 - (k ? 0.007 : 0) + Math.sqrt(0.0125 ** 2 - offset ** 2);
            }
            gap = Math.min(gap, y - h);
            if (-gap > worst) {
              worst = -gap;
              when = `root ${d.toFixed(3)} tread ${k} at ${at.toFixed(3)} y ${y.toFixed(3)}`;
            }
          }
          if (stopped) rest = Math.max(rest, gap);
          support = Math.min(support, gap);
        }
        air = Math.max(air, support);
      }
      const count = Math.ceil(end / (0.72 * dt));
      let next = 19;
      for (let n = 0; n <= count; n++) {
        const d = end * (sign > 0 ? n : count - n) / count;
        pose(d, false);
        if (d > end - 0.15) continue;
        measure(d, false);
        if (n !== next) continue;
        next += 61;
        pauses++;
        for (let i = 0; i < 30; i++) {
          pose(d, true);
          measure(d, i >= 24);
        }
      }
      const where = id + ' ' + (sweep ? 'sweep' : 'straight') + ' direction ' + sign;
      pose(sign > 0 ? end + 0.21 : -0.41, false);
      assert.ok(stairs.gather > 0 && stairs.gather < 1);
      if (sign < 0 && !sweep) {
        pose(-0.82, false);
        assert.ok(stairs.gather > 0 && stairs.gather < 0.43);
      }
      pose(sign > 0 ? end + 0.42 : -1.2, false);
      assert.equal(stairs.gather, 0);
      if (!(worst < 0.008)) failures.push(where + ' sank ' + worst.toFixed(3) + ' m at ' + when);
      if (!(air < 0.015)) failures.push(where + ' neither foot down ' + air.toFixed(3));
      if (!(rest < 0.015)) failures.push(where + ' raised foot at rest ' + rest.toFixed(3));
      if (!(speed < 4.2)) failures.push(where + ' toe speed ' + speed.toFixed(2) + ' m/s at ' + fastest.toFixed(3));
      if (!(rise < 1.65)) failures.push(where + ' hip rise ' + rise.toFixed(2) + ' m/s at ' + at.toFixed(3));
      assert.equal(stairs.height(0, FOOT + 0.6), 0);
      assert.equal(stairs.height(-4.9, -6.4), UPPER.top);
    }
    assert.ok(pauses > 40);
    assert.deepEqual(failures, []);
  } finally {
    await vite.close();
  }
});
