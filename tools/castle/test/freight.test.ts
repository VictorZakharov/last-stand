import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEP, RAMP, alongLine, fromFrame, groundAt, inFrame } from '../../../src/data/castlePlan.ts';
import {
  clearOfTeam, DELIVERY, droverAt, freightAt, openShed, SHED, wheelTravel,
} from '../../../src/world/castle/freightRoute.ts';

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

test('both rims cover the slope on arrival and departure and turn backwards on the return track', () => {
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
    const { arrives, leaves, backed, gone } = DELIVERY;
    for (const [from, to] of [[0, arrives], [leaves, backed], [backed, gone]]) {
      let prev = rim(from), error = 0, peak = 0;
      const reverse = from === leaves;
      for (let i = from * 60 + 1; i <= to * 60; i++) {
        const next = rim(i / 60);
        const path = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
        const rolled = next.travel - prev.travel;
        error += (reverse ? -rolled : rolled) - path;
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

test('the shed screens the whole team at both boundaries and opens clear of their passage', () => {
  const hz = 60;
  let near = Infinity, worst = '', crosses = 0;
  for (let i = -12 * hz; i <= 12 * hz; i++) {
    const t = i < 0 ? DELIVERY.gone + i / hz : i / hz;
    const p = freightAt(t);
    const driver = droverAt(t, p);
    const test = (part: string, x: number, z: number, radius: number) => {
      const [across, out] = fromFrame(SHED, x, z);
      const back = out + SHED.depth;
      const post = SHED.half - Math.abs(across);
      const side = out < 0 ? post : Math.hypot(post, out);
      const edge = openShed(t) < 1 ? Math.abs(out) - 0.08 : Infinity;
      const sand = Math.hypot(x + 12.2, z - 10) - 4.78;
      const gap = Math.min(side, back, edge, sand) - radius;
      if (gap < near) {
        near = gap;
        worst = part + ' at ' + t.toFixed(2);
      }
      if (Math.abs(out) < radius) crosses++;
      if (i === 0 || i === -1) assert.ok(out + radius < -0.12, part + ' outside at handoff');
    };
    test('driver', driver.x, driver.z, 0.28);
    for (const along of [0.88, 0.42, 0, -0.42]) {
      const x = p.x + Math.sin(p.yaw) * along, z = p.z + Math.cos(p.yaw) * along;
      test('donkey', x, z, along > 0.5 ? 0.27 : 0.41);
    }
    for (const side of [-1, 1]) {
      for (const k of [-0.55, 0, 0.55]) {
        const x = p.ax + Math.sin(p.yaw) * k + Math.cos(p.yaw) * side * 0.546;
        const z = p.az + Math.cos(p.yaw) * k - Math.sin(p.yaw) * side * 0.546;
        test('cart', x, z, 0.154);
      }
    }
  }
  assert.ok(near > 0.02, worst + ' at ' + near + ' m');
  assert.ok(crosses > 200);
  for (const t of [-1, 0, 57, 330, DELIVERY.gone]) assert.equal(openShed(t), 0);
});

test('the shed footprint clears the road, bowyer and training circle', () => {
  const bowyer = { x: -4.2, z: 14.8, turn: 0.55 + Math.PI / 2 };
  const road: [number, number][] = [[-5, 5.2], [-3.9, 6.9], [1.4, 10.6], [6.2, 17]];
  let gap = Infinity, where = '';
  for (let i = -11; i <= 11; i++) {
    for (let j = 0; j <= 50; j++) {
      const [x, z] = inFrame(SHED, i / 10, -j / 10);
      const [a, b] = fromFrame(bowyer, x, z);
      const bench = Math.hypot(Math.max(Math.abs(a) - 1.3, 0), Math.max(Math.abs(b) - 0.55, 0));
      const d = Math.min(bench, Math.hypot(x + 12.2, z - 10) - 4.78, alongLine(road, x, z).off - 1.6);
      if (d < gap) {
        gap = d;
        where = [x, z].join(',');
      }
    }
  }
  assert.ok(gap > 0.1, where + ' clearance ' + gap);
});

test('a raven cannot start, land or hop under the shed or onto the route', () => {
  assert.equal(clearOfTeam(-3.6, 10.4), false);
  assert.equal(clearOfTeam(-1.5, 4.5), true);
  for (const [start, end] of [[0, DELIVERY.arrives], [DELIVERY.leaves, DELIVERY.gone]]) {
    for (let i = start * 10; i <= end * 10; i++) {
      const t = i / 10;
      const p = freightAt(t);
      const drover = droverAt(t, p);
      assert.equal(clearOfTeam(drover.x, drover.z), false);
      for (const side of [-1, 1]) {
        const wheel = DELIVERY.track * side;
        assert.equal(clearOfTeam(p.ax + Math.cos(p.yaw) * wheel, p.az - Math.sin(p.yaw) * wheel), false);
      }
    }
  }
});
