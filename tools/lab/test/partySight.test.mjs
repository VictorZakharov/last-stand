import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hiddenSamples } from '../../../src/ui/overlay/sight.ts';

const heights = [1.6, 1.1, 0.6];
const flat = () => 0;
const eye = { x: 0, y: 1, z: 0 };
const foe = (worldY, height) => ({
  deadT: -1, obj: { visible: true }, pos: { x: 5, z: 0 }, radius: 0.5, worldY, height,
});

test('an obstacle is intersected once, and overlapping blockers count each body point once', () => {
  const prop = { x: 5, z: 0, r: 1, h: 1 };
  let requests = 0;
  const ground = () => {
    requests++;
    return 0;
  };
  const upper = foe(1.15, 1);
  const lower = foe(0, 1);
  const count = (props, foes) => hiddenSamples(eye, 10, 0, 0, heights, props, ground, foes, 0.4);
  assert.equal(count([prop], [lower, upper, upper]), 2);
  assert.equal(requests, 1);
  assert.equal(count([], [upper, lower, foe(1, 0.1)]), 3);
  upper.obj.visible = false;
  lower.deadT = 0;
  assert.equal(count([], [upper, lower]), 0);
  assert.equal(count([{ ...prop, z: 1 }], []), 0); // tangent
  assert.equal(count([{ ...prop, x: 9 }, { ...prop, x: 0.5 }], []), 0); // own post and camera
  assert.equal(hiddenSamples(eye, 0, 0, 0, heights, [prop], flat), 0);
  assert.equal(hiddenSamples(eye, 10, 1, 0, [0], [prop], flat), 0); // exactly at the top
  assert.equal(hiddenSamples(eye, 10, 1, 0, [0], [prop], () => 0.1), 1);
});

// The original independent segment tests are the reference, including the camera inside a column.
function single(from, x, y, z, props, ground, foes) {
  const dx = x - from.x, dy = y - from.y, dz = z - from.z, a = dx * dx + dz * dz;
  if (a < 1e-6) return false;
  function hit(cx, cz, r, low, high, enemy) {
    if (Math.hypot(x - cx, z - cz) < r + 0.4) return false;
    const ox = from.x - cx, oz = from.z - cz;
    const b = ox * dx + oz * dz, c = ox * ox + oz * oz - r * r;
    if (enemy ? c < 0 : Math.hypot(ox, oz) < r) return false;
    const disc = b * b - a * c;
    if (disc <= 0) return false;
    const start = Math.max(0, (-b - Math.sqrt(disc)) / a), end = Math.min(1, (-b + Math.sqrt(disc)) / a);
    if (start >= end) return false;
    const y0 = from.y + dy * start, y1 = from.y + dy * end;
    return Math.min(y0, y1) < high && Math.max(y0, y1) > low;
  }
  return props.some(p => hit(p.x, p.z, p.r, -Infinity, ground(p.x, p.z) + p.h, false)) ||
    foes.some(e => e.obj.visible && e.deadT < 0 &&
      hit(e.pos.x, e.pos.z, e.radius, e.worldY, e.worldY + e.height, true));
}

test('partner and label visibility match independent rays through mixed props and foes', () => {
  let seed = 7214;
  const roll = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
  const point = () => ({ x: roll() * 12, z: roll() * 12, y: roll() * 8 - 2 });
  const ground = (x, z) => (x - z) * 0.15;
  const counts = new Set();
  for (let i = 0; i < 2000; i++) {
    const from = point(), { x, z } = point(), base = ground(x, z);
    const props = Array.from({ length: 10 }, () => ({ ...point(), r: roll() * 2, h: roll() * 4 }));
    const foes = Array.from({ length: 10 }, () => ({ ...foe(roll() * 2 - 1, roll() * 3), pos: point() }));
    const want = heights.filter(h => single(from, x, base + h, z, props, ground, foes)).length;
    counts.add(want);
    assert.equal(hiddenSamples(from, x, base, z, heights, props, ground, foes, 0.4), want);
    const label = single(from, x, base, z, props, ground, []);
    assert.equal(hiddenSamples(from, x, base, z, [0], props, ground), Number(label));
  }
  assert.equal(counts.size, 4);
});
