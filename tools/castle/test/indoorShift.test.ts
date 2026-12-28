import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arch, indoorRoute } from '../../../src/world/castle/cellarDeliveryRoute.ts';
import { clearance, larder, pantry } from '../shiftRoom.ts';

const cellar = indoorRoute('cellar', [
  { x: -14.72, z: 0.34, yaw: Math.PI / 2 }, { x: -12.88, z: 0.34, yaw: -Math.PI / 2 },
]);
const kitchen = indoorRoute('kitchen', [
  { x: -14.52, z: 4.46, yaw: Math.PI + 0.65 }, { x: -14.69, z: 2.55, yaw: -0.55 },
]);

for (const route of [cellar, kitchen]) test((route === cellar ? 'cellar' : 'kitchen') +
  ' shift clears fittings, staff and the open household stair in both directions', () => {
  const boxes = route === cellar ? larder : pantry;
  const first = route.at(0, 0, true);
  assert.ok(clearance({ ...first, x: -11.3, z: route === cellar ? 0.35 : 6.2 }, boxes) === 0);
  for (const leaving of [false, true]) {
    const crossed = [0, 0];
    const last = [0, 1].map(i => route.at(i, 0, leaving));
    for (let frame = 1; frame <= Math.ceil(route.span * 60); frame++) {
      const t = frame / 60;
      const pair = [0, 1].map(i => route.at(i, t, leaving));
      for (const [i, p] of pair.entries()) {
        if (!p.shown) continue;
        assert.ok(clearance(p, boxes) > 0.35, 'blocked ' + JSON.stringify(p));
        const a = last[i];
        if (a.shown) {
          const delta = p.yaw - a.yaw;
          assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * 60 < 3.5, 'turn ' + JSON.stringify(p));
          assert.ok(Math.hypot(p.x - a.x, p.z - a.z, p.floor - a.floor) * 60 < 1.2);
          if (Math.hypot(p.x - arch.x, p.z - arch.z) < 2.8) {
            const ahead = (p.x - a.x) * Math.sin(p.yaw) + (p.z - a.z) * Math.cos(p.yaw);
            assert.ok(ahead * 60 > 0.4, 'stopped turning in the arch ' + JSON.stringify(p));
          }
        }
        if (Math.hypot(p.x - arch.x, p.z - arch.z) < 0.08) crossed[i]++;
        last[i] = p;
      }
      const [a, b] = pair;
      if (a.shown && b.shown) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.8);
    }
    assert.ok(crossed.every(count => count > 0));
  }
});

test('the two crews take the stair separately and arrive before the first carry', () => {
  assert.ok(cellar.start + cellar.span < kitchen.start);
  assert.ok(kitchen.close + kitchen.span < cellar.close);
  assert.ok(cellar.start + cellar.span < 100);
  assert.ok(kitchen.start + kitchen.span < 465);
});
