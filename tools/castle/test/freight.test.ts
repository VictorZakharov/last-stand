import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEP, RAMP, alongLine, GATE, groundAt } from '../../../src/data/castlePlan.ts';
import {
  clearOfTeam, DELIVERY, droverAt, freightAt, gateHeight, openGate, TUB, wheelTravel,
} from '../../../src/world/castle/freightRoute.ts';

test('the drover eases into the outward bend without snapping across a path sample', () => {
  const hz = 240;
  let last = droverAt(DELIVERY.leaves).yaw;
  for (let i = 1; i <= 4 * hz; i++) {
    const t = DELIVERY.leaves + i / hz;
    const yaw = droverAt(t).yaw;
    assert.ok(Math.abs(yaw - last) * hz < 6, 'steering jumped at ' + t);
    last = yaw;
  }
});

test('the train parks square, with no travel or steering until the unloading is over', () => {
  const at = freightAt(DELIVERY.arrives);
  assert.ok(Math.abs(at.x - DELIVERY.x) < 1e-8);
  assert.ok(Math.abs(at.z - DELIVERY.z) < 1e-8);
  assert.equal(at.speed, 0);
  assert.ok(Math.abs(at.yaw - Math.PI) < 1e-8);
  for (const t of [57, 120, 200, 329.99, 330]) assert.deepEqual(freightAt(t), at);
});

test('the cart only travels forwards, turns under control and keeps its axle square', () => {
  const hz = 60;
  let fastest = 0, sideways = 0, first = 0, spinning = 0, at = 0;
  let last = freightAt(DELIVERY.begins);
  for (let i = DELIVERY.begins * hz + 1; i <= DELIVERY.gone * hz; i++) {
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
    assert.ok(now.distance >= last.distance - 1e-8, 'travel went backwards at ' + i / hz);
    last = now;
  }
  assert.ok(fastest < 1.5, `donkey pace ${fastest} at ${at}`);
  assert.ok(spinning < 0.85, `turn rate ${spinning}`);
  assert.ok(sideways < 0.025, `axle drift ${sideways}`);
  assert.ok(first < 0.002, `rolling error ${first}`);
});

test('both rims cover the slope on arrival and departure even when turning around', () => {
  for (const side of [-1, 1]) {
    // Read the same bilinear grade as the two wheels. Taking raw plan
    // heights would introduce a vertical kerb where ramp segments meet.
    const height = (x: number, z: number) => {
      const a = Math.floor(8 * x) / 8, b = Math.floor(8 * z) / 8;
      const row = (k: number) => groundAt(a, k) * (1 - 8 * (x - a)) + groundAt(a + 0.125, k) * 8 * (x - a);
      return row(b) * (1 - 8 * (z - b)) + row(b + 0.125) * 8 * (z - b);
    };
    const rim = (t: number) => {
      const p = freightAt(t);
      const x = p.ax + side * DELIVERY.track * Math.cos(p.yaw);
      const z = p.az - side * DELIVERY.track * Math.sin(p.yaw);
      const y = height(x, z);
      return { x, y, z, travel: wheelTravel(p.distance, p.yaw, side, y, t) };
    };
    const { begins, arrives, leaves, gone } = DELIVERY;
    for (const [from, to] of [[begins, arrives], [leaves, gone]]) {
      let prev = rim(from), error = 0, peak = 0;
      for (let i = from * 60 + 1; i <= to * 60; i++) {
        const next = rim(i / 60);
        const path = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
        const rolled = next.travel - prev.travel;
        error += rolled - path;
        peak = Math.max(peak, Math.abs(error));
        prev = next;
      }
      assert.ok(peak < 0.015, `side ${side} at ${from}–${to}s slipped ${peak} m`);
    }
  }
});

test('the wheels, hub caps and handler clear the turret foot and kitchen table both ways', () => {
  const { x: across, z: along, r } = KEEP.turret;
  let gap = Infinity, worst = '';
  for (let i = DELIVERY.begins * 24; i <= DELIVERY.gone * 24; i++) {
    const t = i / 24;
    if (t > DELIVERY.arrives && t < DELIVERY.leaves) continue;
    const van = freightAt(t);
    const c = Math.cos(van.yaw), s = Math.sin(van.yaw);
    const check = (part: string, side: number, ahead: number, size: number) => {
      const x = van.x + side * c + ahead * s, z = van.z - side * s + ahead * c;
      const turret = Math.hypot(x - (KEEP.x - across), z - (KEEP.z + along)) - (r + 0.36);
      const table = Math.hypot(Math.max(0, Math.abs(x + 22.71) - 0.475), Math.max(0, Math.abs(z + 23.2) - 1.15));
      const ramp = alongLine(RAMP.line, x, z);
      const kerb = ramp.along > 0 && ramp.along < 10.2 ? RAMP.half - 0.14 - ramp.off : Infinity;
      const bridge = z > 32.7 && z < 46.5 ? 1.99 - Math.abs(x - GATE.x) : Infinity;
      const tub = Math.hypot(x - TUB.x, z - TUB.z) - TUB.radius;
      const clear = Math.min(turret, table, kerb, bridge, tub) - size;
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
  assert.ok(gap > 0.12, `${worst} clearance ${gap} m`);
});

test('the grille waits for the inspection and clears both ends of the train on both trips', () => {
  let entered = 0, left = 0;
  for (let i = DELIVERY.begins * 30; i <= DELIVERY.gone * 30; i++) {
    const t = i / 30, p = freightAt(t);
    if (t >= DELIVERY.inspection && t <= DELIVERY.admitted) {
      assert.equal(p.speed, 0);
      assert.ok(p.z > GATE.z + GATE.deep);
    }
    if (t >= DELIVERY.inspection && t <= DELIVERY.inspection + 7) assert.equal(openGate(t), 0);
    if (Math.abs(p.az - 28.85) > 5) continue;
    for (const distance of [-0.8, 0, 1.6, 2.72]) {
      if (Math.abs(p.az + distance * Math.cos(p.yaw) - 28.85) > 0.8) continue;
      assert.equal(openGate(t), 1, 'gate not fully open at ' + t);
      if (t < 0) entered++;
      else left++;
    }
  }
  assert.ok(entered > 90 && left > 90);
});

test('the guard keeps the spikes up for a visitor caught on the far side', () => {
  let height = gateHeight(-22, 0, 0, true);
  assert.equal(height, 0);
  for (let i = -660; i < 60; i++) height = gateHeight(i / 30, height, 1 / 30, true);
  assert.equal(height, 2.64);
  for (let i = 60; i < 120; i++) {
    const next = gateHeight(i / 30, height, 1 / 30, false);
    assert.ok(height - next <= 1.71 / 30);
    height = next;
  }
  assert.equal(height, 0);
});

test('a raven cannot start, land or hop onto the route', () => {
  assert.equal(clearOfTeam(7, 19), false);
  assert.equal(clearOfTeam(-1.5, 4.5), true);
  for (const [start, end] of [[0, DELIVERY.arrives], [DELIVERY.leaves, DELIVERY.gone]]) {
    for (let i = start * 10; i <= end * 10; i++) {
      const t = i / 10;
      const p = freightAt(t);
      if (p.z > 32) continue;
      const drover = droverAt(t, p);
      assert.equal(clearOfTeam(drover.x, drover.z), false);
      for (const side of [-1, 1]) {
        const wheel = DELIVERY.track * side;
        assert.equal(clearOfTeam(p.ax + Math.cos(p.yaw) * wheel, p.az - Math.sin(p.yaw) * wheel), false);
      }
    }
  }
});
