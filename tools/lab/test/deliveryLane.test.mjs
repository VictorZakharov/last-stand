// The open square and the Northern Ridge plan put the campfire on opposite sides of Odo's approach.
import assert from 'node:assert/strict';
import test from 'node:test';
import { deliveryLane } from '../../../src/data/deliveryLane.ts';

const plans = [
  ['river', { x: 30.74, z: 2.82, facing: Math.PI + 0.16 }, [-27.92, 2.05]],
  ['square', { x: -18.085786, z: 18.085786, facing: Math.PI - 0.35 }, [-10.175, 11.50]],
  ['ridge', { x: -16.367901, z: 22.965814, facing: Math.PI - 0.53 }, [-18.9, 12]],
];

for (const [name, shop, fire] of plans) {
  test(name + ' cart lines up at the shop and returns clear of the benches', () => {
    const { arrive, leave, walk } = deliveryLane(shop, fire);
    assert.deepEqual(arrive.at(-1), leave[0]);
    const [x, z] = leave[0];
    const c = Math.cos(shop.facing), s = Math.sin(shop.facing);
    const across = (x - shop.x) * c - (z - shop.z) * s;
    const out = (x - shop.x) * s + (z - shop.z) * c;
    assert.ok(Math.abs(across - 3.48) < 0.01 && Math.abs(out - 5.26) < 0.01);
    // The seat logs are tangent to a 2.5 m circle. Sample the whole lane, including between bends.
    for (const path of [arrive, leave, walk]) {
      for (let i = 1; i < path.length; i++) {
        const [ax, az] = path[i - 1], [bx, bz] = path[i];
        for (let j = 0; j <= 40; j++) {
          const dx = ax + (bx - ax) * j / 40 - fire[0], dz = az + (bz - az) * j / 40 - fire[1];
          for (const a of [0.4, 2.3, 4.2]) {
            const normal = dx * Math.cos(a) + dz * Math.sin(a) - 2.5;
            const past = Math.max(0, Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) - 0.85);
            assert.ok(Math.hypot(normal, past) > 1.15, 'bench at ' + a + ' crossed by segment ' + i);
          }
        }
      }
    }
  });
}
