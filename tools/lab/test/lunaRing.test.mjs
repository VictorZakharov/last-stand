import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RING } from '../../../src/data/foes/lunaveil.ts';
import { flownTo, inRing, RING_AT, ringAt } from '../../../src/entities/lunaRing.ts';

const STEP = 1 / 60;
/** how fast the slowest hero walks (m/s), how long he takes to react (s), and his body's radius (m) */
const WALK = 4.6;
const REACTION = 0.4;
const BODY = 0.45;
const still = { x: 3, z: -2, from: 0.7, wander: 0 };
const wandering = { ...still, wander: RING.wander };
const hero = (x, z) => ({ pos: { x, z }, radius: BODY });
const on = (ring, angle, out) => hero(ring.x + Math.sin(angle) * out, ring.z + Math.cos(angle) * out);

test('dust lies only where she has flown', () => {
  const half = RING_AT.sheds + RING.fly / 2;
  const { angle } = flownTo(still, half);
  const middle = RING.radius * (1 - RING.thick / 2);
  assert.ok(inRing(on(still, angle - 0.3, middle), still, half));
  assert.ok(!inRing(on(still, angle + 0.3, middle), still, half));
  assert.ok(!inRing(on(still, angle - 0.3, middle), still, RING_AT.sheds - STEP));
  assert.ok(!inRing(on(still, angle - 0.3, middle), still, RING_AT.shut + STEP));
});

test('its middle is safe till it shuts, and outside it is safe throughout', () => {
  for (let time = 0; time < RING_AT.shut; time += STEP) {
    if (time < RING_AT.whole) assert.ok(!inRing(hero(still.x, still.z), still, time));
    for (let angle = 0; angle < 6; angle += 0.5) {
      assert.ok(!inRing(on(still, angle, RING.radius + BODY), still, time));
    }
  }
});

test('a hero who reacts late walks out by the gap unhurt, though it wanders', () => {
  for (const ring of [still, wandering]) {
    const { pos } = hero(ring.x, ring.z);
    let out = 0;
    for (let time = 0; time < RING_AT.shut; time += STEP) {
      if (time > RING_AT.sheds + REACTION && out < RING.radius + BODY) {
        const { gap } = ringAt(ring, time);
        const toX = ring.x + Math.sin(gap) * (RING.radius + 2) - pos.x;
        const toZ = ring.z + Math.cos(gap) * (RING.radius + 2) - pos.z;
        const far = Math.hypot(toX, toZ);
        pos.x += toX / far * WALK * STEP;
        pos.z += toZ / far * WALK * STEP;
      }
      out = Math.hypot(pos.x - ring.x, pos.z - ring.z);
      assert.ok(!inRing({ pos, radius: BODY }, ring, time), `stung at ${time.toFixed(2)} s`);
    }
    assert.ok(out > RING.radius);
  }
});

test('she flies from one side of the gap to the other, and it shuts within her grip', () => {
  const [start, end] = [RING_AT.sheds, RING_AT.whole].map((time) => flownTo(still, time).angle);
  assert.ok(Math.abs(start - still.from - RING.gap) < 1e-9);
  assert.ok(Math.abs(end - still.from - 2 * Math.PI + RING.gap) < 1e-9);
  assert.ok(ringAt(still, RING_AT.shut).radius < RING.grip);
});
