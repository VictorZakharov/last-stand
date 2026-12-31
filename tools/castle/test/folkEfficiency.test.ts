// Count the real engine calls made while a figure waits on each floor.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createServer } from 'vite';
import { initSync, Legs, legs_ground } from '../../../src/engine/pkg/bulwark.js';

test('stationary folk keep the same stance and crossing floors leaves the hero’s ground cache alone', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { LitMaterial } = await load('engine/api/index');
  const { setRelief, reliefStamp, onStorey, standsAloft, setAloft } = await load('world/ground');
  const { rustCallsReady } = await load('engine/rustCalls');
  const { FolkGait } = await load('entities/models/folkGait');
  const { buildHumanoid, resetPose } = await load('entities/models/rig');
  initSync({ module: readFileSync(new URL('../../../src/engine/pkg/bulwark_bg.wasm', import.meta.url)) });
  const sent: number[] = [];
  const stance = t.mock.method(Legs.prototype, 'stance');
  const reads = t.mock.method(Legs.prototype, 'feet');
  rustCallsReady({
    Legs,
    legs_ground(...args: Parameters<typeof legs_ground>) {
      sent.push(args[2][0]);
      legs_ground(...args);
    },
  });
  const heights = new Float32Array(81);
  const upper = { from: 1, top: 2, stair: [], heights: new Float32Array(81).fill(2) };
  const relief = { heights, half: 4, n: 9, cell: 1, dais: false, upper };
  setRelief(relief);
  const stamp = reliefStamp();
  function walker(y: number) {
    const j = buildHumanoid({ skin: new LitMaterial() }, {}, true);
    j.root.position.y = y;
    const gait = new FolkGait(j, { sole: .086, toe: .17, heel: .075 });
    function pose() {
      resetPose(j);
      gait.advance(1 / 30, 0);
      gait.cycle();
      gait.standOrWalk(true);
      gait.plant(1 / 30);
    }
    return { gait, pose };
  }
  const downstairs = walker(0), upstairs = walker(2);
  downstairs.pose();
  const initial = reads.mock.callCount();
  for (let i = 0; i < 60; i++) downstairs.pose();
  assert.equal(stance.mock.callCount(), 2);
  assert.equal(reads.mock.callCount() - initial, 60);
  assert.deepEqual(sent, [0]);
  downstairs.gait.stance(0, .11, .001);
  downstairs.gait.stance(0, .11, .001, .01);
  assert.equal(stance.mock.callCount(), 4, 'even a tiny adjustment and a change of yaw are sent');
  downstairs.gait.standOrWalk(false);
  downstairs.gait.standOrWalk(false);
  assert.equal(stance.mock.callCount(), 6, 'release both feet once at departure');
  onStorey(true, () => {
    upstairs.pose();
    upstairs.pose();
    assert.ok(upstairs.gait.legs.feet[0].P.y > 1.9);
  });
  assert.equal(standsAloft(), false);
  assert.equal(reliefStamp(), stamp);
  downstairs.pose();
  assert.ok(downstairs.gait.legs.feet[0].P.y < .2);
  assert.deepEqual(sent, [0, 2, 0]);
  setAloft(true);
  upstairs.pose();
  assert.notEqual(reliefStamp(), stamp);
  assert.deepEqual(sent, [0, 2, 0, 2]);
});
