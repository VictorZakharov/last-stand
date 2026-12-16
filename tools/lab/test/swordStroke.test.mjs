import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { SwordContact } from '../../../src/combat/swordContact.ts';
import { SwordStroke } from '../../../src/combat/swordStroke.ts';

function replay(hz, { speed = 6, plan = speed, recoil = 0, clear = () => false, duration = 0.1 } = {}) {
  const pass = new SwordContact();
  const intent = { at: t => ({ x: 0, y: plan * t, z: 0, tx: 0, ty: 1.12 + plan * t, tz: 0 }) };
  for (let i = 0; i <= duration * hz; i++) {
    const t = i / hz, y = t * speed, x = clear(t) ? -0.8 : -0.43;
    const pose = { a: new Vec3(x, y + 0.13, 0), b: new Vec3(x, y + 1.12, 0), yaw: 0, time: t,
      links: [{ name: 'ribs', a: new Vec3(0, t * recoil, 0), b: new Vec3(0, 2 + t * recoil, 0), r: 0.4 }] };
    const hit = pass.advance(intent, pose, true);
    if (hit) return { at: (i - 1 + hit.fraction) / hz, hit };
  }
}

test('one Sword, same paid tick for a continuous motion between 30 and 240 Hz', () => {
  for (const hz of [30, 48, 60, 90, 120, 144, 240]) {
    const result = replay(hz);
    assert.ok(result);
    assert.ok(Math.abs(result.at - 11 / 240) < 1e-7);
    assert.ok(Math.abs(result.hit.draw - 0.275) < 1e-6);
    assert.ok(Math.abs(result.hit.slice - 0.275) < 1e-6);
  }
});

test('a correction, moving defender, stalled arm and disconnected touches earn no damage', () => {
  for (const hz of [60, 120, 240]) {
    assert.equal(replay(hz, { plan: 0 }), undefined);
    assert.equal(replay(hz, { plan: -6 }), undefined);
    assert.equal(replay(hz, { recoil: 6 }), undefined);
    assert.equal(replay(hz, { plan: 6, speed: 0, recoil: -12 }), undefined);
    assert.equal(replay(hz, { plan: 6, speed: 1, recoil: -12 }), undefined);
    assert.equal(replay(hz, { speed: 16, duration: 0.033 }), undefined);
    assert.equal(replay(hz, { clear: t => t >= 0.032 && t < 0.08 }), undefined);
  }
});

test('the cast keeps one trajectory in seconds including the join and release', () => {
  const stroke = new SwordStroke(0.231, 0.189, 1.26);
  const fine = Array.from({ length: 101 }, (_, i) => stroke.at(i / 240));
  for (let i = 0; i < 25; i++) assert.deepEqual(stroke.at(i / 60), fine[4 * i]);
  const a = stroke.at(0.22), b = stroke.at(0.26), c = stroke.at(0.31);
  assert.ok(c.ty < b.ty && b.ty < a.ty && c.tx > b.tx && b.tx > a.tx);
  assert.ok(a.ty - c.ty > 0.9);
});

// The old opening cut moved the hand out, back and out again. It met
// the target on time and passed the one-plane check with a narrow arc.
test('the opening cut sweeps past the grip without a second reach', () => {
  for (const gap of [1.03, 1.26, 1.62]) for (const rate of [0.75, 1, 1.6]) {
    const wind = 0.231 / rate, out = 0.189 / rate;
    const stroke = new SwordStroke(wind, out, gap);
    const first = stroke.at(wind * 0.7), last = stroke.at(wind + out * 0.5);
    const width = last.tx - first.tx, grip = last.x - first.x;
    assert.ok(width - grip > 1.35);
    let peak = -Infinity;
    for (let i = 0; i <= 40; i++) {
      const t = wind * 0.82 + i * (wind * 0.18 + out * 0.2) / 40;
      const { z } = stroke.at(t);
      peak = Math.max(peak, z);
      assert.ok(peak - z < 0.1);
    }
  }
});

test('the released Sword rotates one way in one plane, including between ticks', () => {
  const normal = new Vec3(-0.6, -0.8, 1).normalize();
  for (const gap of [1.03, 1.26, 1.62]) for (const rate of [0.75, 1, 1.6]) {
    const wind = 0.231 / rate, out = 0.189 / rate;
    const stroke = new SwordStroke(wind, out, gap);
    let first, previous;
    for (let tick = 0; tick <= 180; tick++) {
      const t = (wind + out) * tick / 180;
      const { x, y, z, tx, ty, tz } = stroke.at(t);
      const d = new Vec3(tx - x, ty - y, tz - z);
      assert.ok(Math.abs(d.length() - 1.12) < 1e-9);
      if (t < 0.68 * wind) continue;
      assert.ok(Math.abs(normal.dot(d)) < 1e-9);
      if (previous) assert.ok(d.clone().cross(previous).dot(normal) > 0);
      first ??= d;
      previous = d;
    }
    assert.ok(first.angleTo(previous) > 1.9);
  }
});
