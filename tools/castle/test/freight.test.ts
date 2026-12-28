import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEP, RAMP, alongLine, groundAt } from '../../../src/data/castlePlan.ts';
import { DELIVERY, droverAt, freightAt } from '../../../src/world/castle/freightRoute.ts';

test('the train parks square, with no travel or steering until the unloading is over', () => {
  const at = freightAt(DELIVERY.arrives);
  assert.ok(Math.abs(at.x - DELIVERY.x) < 1e-8);
  assert.ok(Math.abs(at.z - DELIVERY.z) < 1e-8);
  assert.equal(at.speed, 0);
  assert.ok(Math.abs(at.yaw - Math.PI) < 1e-8);
  for (const t of [57, 120, 200, 329.99, 330]) assert.deepEqual(freightAt(t), at);
});

test('the cart backs along its own tracks, turns under control and keeps its axle square', () => {
  const hz = 60;
  let fastest = 0, sideways = 0, first = 0, spinning = 0, at = 0;
  let last = freightAt(0);
  for (let i = 1; i <= DELIVERY.gone * hz; i++) {
    const now = freightAt(i / hz);
    const x = now.ax - last.ax, z = now.az - last.az, yaw = (now.yaw + last.yaw) / 2;
    const pace = Math.hypot(now.x - last.x, now.z - last.z) * hz;
    if (pace > fastest) {
      fastest = pace;
      at = i / hz;
    }
    spinning = Math.max(spinning, Math.abs(now.yaw - last.yaw) * hz);
    sideways = Math.max(sideways, Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) * hz);
    first = Math.max(first, Math.abs(now.distance - last.distance - x * Math.sin(yaw) - z * Math.cos(yaw)) * hz);
    last = now;
  }
  assert.ok(fastest < 1.5, `donkey pace ${fastest} at ${at}`);
  assert.ok(spinning < 0.85, `turn rate ${spinning}`);
  assert.ok(sideways < 0.025, `axle drift ${sideways}`);
  assert.ok(first < 0.002, `rolling error ${first}`);
});

test('the wheels, hub caps and handler clear the turret foot and kitchen table both ways', () => {
  const { x: across, z: along, r } = KEEP.turret;
  let gap = Infinity, worst = '';
  for (let i = 0; i <= DELIVERY.gone * 24; i++) {
    const t = i / 24;
    if (t > DELIVERY.arrives && t < DELIVERY.leaves) continue;
    const van = freightAt(t);
    const c = Math.cos(van.yaw), s = Math.sin(van.yaw);
    const check = (part: string, side: number, ahead: number, size: number) => {
      const x = van.x + side * c + ahead * s, z = van.z - side * s + ahead * c;
      const turret = Math.hypot(x - (KEEP.x - across), z - (KEEP.z + along)) - (r + 0.36);
      const table = Math.hypot(Math.max(0, Math.abs(x + 22.2) - 0.475), Math.max(0, Math.abs(z + 23.2) - 1.15));
      const ramp = alongLine(RAMP.line, x, z);
      const kerb = ramp.along > 0 && ramp.along < 10.2 ? RAMP.half - 0.14 - ramp.off : Infinity;
      const clear = Math.min(turret, table, kerb) - size;
      if (clear < gap) {
        gap = clear;
        worst = `${part} t=${t}, (${x}, ${z})`;
      }
    };
    for (const sign of [-1, 1]) {
      check('hub', sign * 0.69, -1.6, 0.025);
      for (const z of [-2.1, -1.6, -1.1]) check('tyre', sign * 0.565, z, 0.04);
    }
    const driver = droverAt(t, van);
    const dx = driver.x - van.x, dz = driver.z - van.z;
    check('driver', dx * c - dz * s, dx * s + dz * c, 0.24);
    assert.ok(Math.abs(groundAt(van.x, van.z) - groundAt(van.ax, van.az)) < 0.2, `off ramp at ${t}`);
  }
  assert.ok(gap > 0.01, `${worst} clearance ${gap} m`);
});
