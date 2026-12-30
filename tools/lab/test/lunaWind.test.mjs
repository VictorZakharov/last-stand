import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUST, SWOOP } from '../../../src/data/foes/lunaveil.ts';
import {
  flown, gustMeets, gustsOf, gustTime, RUN, swoopMeets, swoopsOf, swoopTime,
} from '../../../src/entities/lunaWind.ts';

const STEP = 1 / 60;
/** how fast the slowest hero walks (m/s), how long he takes to see a mark (s), and his body's radius (m) */
const WALK = 4.6;
const REACTION = 0.3;
const BODY = 0.45;
const AIM = 0.7;

/** A hero `off` m down her aim and `across` m to its side. */
const heroAt = (off, across) => ({
  radius: BODY,
  pos: { x: 3 + Math.sin(AIM) * off + Math.cos(AIM) * across, z: -2 + Math.cos(AIM) * off - Math.sin(AIM) * across },
});

/** How many frames of her wind meet `hero`, `step` s a frame. */
function gusted(hero, step = STEP) {
  let met = 0;
  for (let time = 0; time < GUST.reach / GUST.speed; time += step) {
    met += gustMeets(hero, 3, -2, AIM, time * GUST.speed, (time + step) * GUST.speed);
  }
  return met;
}

/** How many frames of a swoop `length` m long meet `hero`. */
function swept(hero, length, step = STEP) {
  let met = 0;
  for (let time = 0; time < SWOOP.fly; time += step) {
    met += swoopMeets(hero, 3, -2, AIM, flown(time) * length, flown(time + step) * length);
  }
  return met;
}

test('her wind meets whoever stands in the fan at any frame rate, and no one beside, behind or past it', () => {
  for (const step of [STEP, 0.1]) {
    for (const off of [1, 3, 6, 11]) {
      assert.ok(gusted(heroAt(off, 0), step), `${off} m ahead at ${step} s a frame`);
      assert.equal(gusted(heroAt(off, Math.tan(GUST.half) * off + BODY * 1.6), step), 0, `beside it ${off} m ahead`);
    }
    assert.equal(gusted(heroAt(-2, 0), step), 0);
    assert.equal(gusted(heroAt(GUST.reach + 1, 0), step), 0);
  }
});

test('she meets whoever stands in her lane at any frame rate, and no one beside or past it', () => {
  for (const step of [STEP, 0.1]) {
    for (const off of [1, 5, 11]) {
      assert.ok(swept(heroAt(off, 0), 12, step), `${off} m ahead`);
      for (const side of [-1, 1]) assert.equal(swept(heroAt(off, side * (SWOOP.wide + BODY)), 12, step), 0);
    }
    assert.ok(swept(heroAt(13.2, 0), 12, step), 'his back to what stopped her');
    assert.equal(swept(heroAt(13.5, 0), 12, step), 0);
  }
});

test('she leaves one end of her lane and reaches the other without a jump', () => {
  assert.equal(flown(0), 0);
  assert.equal(flown(SWOOP.fly), 1);
  let last = 0;
  for (let time = STEP; time <= SWOOP.fly; time += STEP) {
    const far = flown(time) * SWOOP.most;
    assert.ok(far > last && far - last < 0.45, `${(far - last).toFixed(2)} m in a frame`);
    last = far;
  }
});

test('a hero in the middle of a mark who reacts late still walks out of it', () => {
  // (the wind takes a while to come to him, and the fan is wider there)
  for (const off of [2, 5, 8, 11]) {
    const time = GUST.warn + (off - BODY) / GUST.speed - REACTION;
    assert.ok(time * WALK > off * Math.sin(GUST.half) + BODY * 0.5, `${off} m from her`);
  }
  assert.ok((SWOOP.warn - REACTION) * WALK > SWOOP.wide + BODY * 0.5);
});

test('her second phase adds a gust and a swoop, each after the last is over', () => {
  assert.deepEqual([gustsOf(0), gustsOf(1), swoopsOf(0), swoopsOf(1)], [2, 3, 1, 2]);
  assert.ok(GUST.every > GUST.warn);
  assert.ok(Math.abs(gustTime(1) - gustTime(0) - GUST.every) < 1e-9);
  assert.ok(Math.abs(swoopTime(1) - swoopTime(0) - RUN) < 1e-9);
});
