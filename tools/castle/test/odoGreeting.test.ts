// Walk the dispatch rig in the translated road group. No heads, cloth or shop.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { VILLAGE_ARCH } from '../../../src/data/villageGrown.ts';
import { EAST_SILL, PARKED, roadX } from '../../../src/data/wagon.ts';

test('Odo steps into the greeting, settles both boots and leaves on the shop gait', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'odo-at-dispatch',
      transform(_code, id) {
        if (id.endsWith('/world/rooms.ts')) return 'export const keepApart = () => {};';
        if (id.endsWith('/audio/odo/poses.ts')) return 'export const recording = () => null;';
        if (id.endsWith('/audio/hollis/poses.ts')) return 'export const rest = {};';
        if (id.endsWith('/models/person/puttingOn.ts')) return `
          export function grownAhead() {}
          export class PuttingOn { *beforeShown() {} }`;
        if (id.endsWith('/models/merchant.ts')) return `
          import { LitMaterial } from '../../engine/api';
          import { buildHumanoid } from './rig';
          import { FolkGait } from './folkGait';
          import { jointsOf } from './hands';
          const BODY_Y = 0.03, FEET = { sole: 0.086, toe: 0.178496, heel: 0.075 };
          export function* odoFigure() {
            const j = buildHumanoid({skin: new LitMaterial()}, {}, true);
            const gait = new FolkGait(j, FEET);
            const worn = { frame() {}, scene: () => ({pose() {}}) };
            return { j, gait, handL: jointsOf(j.handL, 1), handR: jointsOf(j.handR, -1),
              worn, spot: {eyes: []}, height: BODY_Y };
          }`;
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, Vec3 } = await load('engine/api/index');
  const { wagonOdo } = await load('world/wagonOdo');
  const { odoGreeting } = await load('world/odoWalkHome');
  const town = { x: VILLAGE_ARCH.x - roadX(EAST_SILL), z: VILLAGE_ARCH.z - EAST_SILL };
  for (const fps of [24, 30, 60]) {
    const road = new Node();
    road.position.set(town.x, 0, town.z);
    road.updateMatrixWorld(true);
    const greet = wagonOdo(road).next().value;
    const root = road.children[0].children[0];
    const { feet, j } = root.userData.legs;
    const ankles = [j.ankleL, j.ankleR];
    const actual = [new Vec3(), new Vec3()];
    let spread = 0, highest = 0, drift = 0, planted = 0, swings = 0;
    const last = [new Vec3(), new Vec3()];
    const fixed = [false, false];
    for (let frame = -fps; frame < fps * 6; frame++) {
      const time = frame / fps;
      if (time < 4) {
        const p = odoGreeting(time);
        greet(roadX(PARKED) + p.x, PARKED + p.z, p.yaw, 1 / fps, time);
      } else {
        if (frame === fps * 4) greet.leave(town);
        greet.stepHome(1 / fps);
      }
      for (const [i, foot] of feet.entries()) {
        const ankle = ankles[i].getWorldPosition(actual[i]);
        const down = foot.state === 'plant';
        highest = Math.max(highest, ankle.y);
        if (time < 0 || (time > 3 && time < 4)) {
          if (down && fixed[i]) drift = Math.max(drift, ankle.distanceTo(last[i]));
          assert.ok(Math.abs(ankle.y - 0.086) < 0.005, 'raised boot at ' + time);
        }
        if (!down && fixed[i]) swings++;
        if (time > 3 && time < 4 && down) planted++;
        fixed[i] = down;
        last[i].copy(ankle);
      }
      spread = Math.max(spread, actual[0].distanceTo(actual[1]));
    }
    t.diagnostic(JSON.stringify({ fps, spread, highest, drift, swings, planted }));
    assert.ok(swings >= 4);
    assert.equal(planted, 2 * (fps - 1));
    assert.ok(spread < 0.9);
    assert.ok(highest < 0.28);
    assert.ok(drift < 0.005);
  }
});
