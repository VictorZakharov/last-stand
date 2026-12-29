import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOONFALL, STARS } from '../../../src/data/foes/lunaveil.ts';
import { FALL_AT, FALL_TIME, fallPose, outOfReach, stalk } from '../../../src/entities/lunaSky.ts';

const STEP = 1 / 60;
/** how fast the slowest hero walks (m/s), and his body's radius (m) */
const WALK = 4.6;
const BODY = 0.45;

test('she climbs without a jump, is over the canopy as her shadow hunts, and lies on the floor after', () => {
  let last = 0;
  for (let time = 0; time <= FALL_TIME; time += STEP) {
    const { high } = fallPose(time);
    assert.ok(high >= 0 && high <= MOONFALL.height);
    // her fall is the fastest she ever moves, and never a jump from one place to another
    assert.ok(Math.abs(high - last) < 1.6, `${(high - last).toFixed(2)} m in a frame at ${time.toFixed(2)} s`);
    last = high;
  }
  assert.equal(fallPose(FALL_AT.marked).high, MOONFALL.height);
  assert.equal(fallPose(FALL_AT.lands).high, 0);
  assert.equal(fallPose(FALL_AT.lands).stuck, 1);
  const end = fallPose(FALL_TIME);
  assert.ok(end.high + end.stuck + end.crouch + end.climb + end.dive < 1e-9);
});

test('nothing reaches her only while she is well clear of the floor', () => {
  for (let time = 0; time <= FALL_TIME; time += STEP) {
    if (outOfReach(time) && time < FALL_AT.dives) assert.ok(fallPose(time).high > 2.5);
    if (!outOfReach(time)) assert.ok(fallPose(time).high < 4);
  }
  assert.ok(!outOfReach(0) && !outOfReach(FALL_AT.lands) && !outOfReach(FALL_TIME));
});

test('a hero under the mark who reacts late still walks out of it', () => {
  const reaction = 0.35;
  assert.ok((MOONFALL.lock - reaction) * WALK > MOONFALL.radius + BODY);
});

test('her shadow closes on a hero, never overshoots him and stays inside the arena', () => {
  const edge = 20;
  const hero = { x: 9, z: -4 };
  let at = { x: -3, z: 5 };
  let far = Math.hypot(hero.x - at.x, hero.z - at.z);
  for (let time = FALL_AT.gone; time < FALL_AT.marked; time += STEP) {
    at = stalk(at, hero, STEP, edge);
    const left = Math.hypot(hero.x - at.x, hero.z - at.z);
    assert.ok(left <= far + 1e-9);
    far = left;
  }
  assert.ok(far < 1e-6);
  const out = stalk({ x: 19.9, z: 0 }, { x: 40, z: 0 }, 1, edge);
  assert.ok(Math.hypot(out.x, out.z) <= edge + 1e-9);
});

test('the stars round her crater leave her side and the way out open', () => {
  const { shards, orbit, stuck, radius } = MOONFALL;
  const apart = 2 * orbit * Math.sin(Math.PI / shards);
  assert.ok(apart > 2 * (STARS.radius + BODY), 'no way out between two stars');
  assert.ok(orbit - STARS.radius - BODY > 2, 'no room at her side');
  assert.ok(orbit - STARS.radius > radius, 'a star inside her crater');
  assert.ok(STARS.warn < stuck);
});
