import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WagonAlarm } from '../../../src/game/wagonAlarm.ts';
import { CRIES } from '../../../src/data/wagonSpeech.ts';
import { WagonTrip } from '../../../src/game/wagonTrip.ts';

test('the last enemy falls mid-sentence, then a second raid starts before the line ends', () => {
  const trip = new WagonTrip();
  const alarm = new WagonAlarm(trip.health);
  trip.phase = 'ambush';
  trip.strike();
  alarm.step(0.02, trip.health, 18, false, false);
  assert.equal(alarm.alarm, 'please');
  trip.step(0.2, { x: trip.x, z: trip.z }, true, 0);
  assert.equal(trip.phase, 'escort');
  const fighting = (state: WagonTrip) => state.phase === 'ambush';
  alarm.step(0.2, trip.health, Infinity, false, false, fighting(trip));
  assert.equal(alarm.alarm, 'please');
  assert.equal(alarm.elapsed, 0.2);
  alarm.nextRaid(trip.health);
  trip.phase = 'ambush';
  alarm.step(1.6, trip.health, 9, true, false, fighting(trip));
  assert.equal(alarm.alarm, 'please');
  alarm.step(CRIES.please.end - 1.8 + 0.01, trip.health, 9, true, false, fighting(trip));
  assert.equal(alarm.alarm, undefined);
  alarm.step(1.6, trip.health, 9, true, false, fighting(trip));
  assert.equal(alarm.alarm, 'archers');
});

test('a final plea on the crossing ends with the voice well before the camera cut', () => {
  for (const hz of [20, 60, 120]) {
    const alarm = new WagonAlarm(100);
    alarm.step(1 / hz, 92, Infinity, false, false);
    assert.equal(alarm.alarm, 'please');
    for (let i = 1; i < 5.6 * hz; i++) {
      alarm.step(1 / hz, 92, Infinity, false, false, false);
      if (i / hz < CRIES.please.end - 1 / hz) assert.equal(alarm.alarm, 'please');
      if (i / hz > CRIES.please.end + 1 / hz) assert.equal(alarm.alarm, undefined);
    }
  }
});

test('the road is quiet after the warning even if a final hit would have triggered a plea', () => {
  const alarm = new WagonAlarm(40);
  alarm.step(0.02, 40, 8, false, false);
  alarm.step(1, 32, Infinity, false, false, false);
  assert.equal(alarm.alarm, 'bandits');
  alarm.step(2, 32, Infinity, false, false, false);
  assert.equal(alarm.alarm, undefined);
});

test('Rowan warns at sight, reacts to new damage only and never restarts a shout on a second hit', () => {
  const alarm = new WagonAlarm(84);
  alarm.step(1, 84, 23, true, false);
  assert.equal(alarm.alarm, undefined);
  alarm.step(0.5, 84, 14, true, false);
  assert.equal(alarm.alarm, 'archers');
  alarm.step(3, 84, 6, true, false);
  assert.equal(alarm.alarm, undefined);
  alarm.step(0.2, 76, 1, false, false);
  assert.equal(alarm.alarm, 'please');
  alarm.step(1, 28, 1, false, false);
  assert.equal(alarm.alarm, 'please');
  assert.equal(alarm.elapsed, 1);
  alarm.step(2.5, 20, 1, false, false);
  assert.equal(alarm.alarm, 'hold');
  alarm.step(4.5, 12, 1, false, false);
  assert.equal(alarm.alarm, undefined);
});

test('defeat interrupts the warning once and holds through the pause in the recording', () => {
  const alarm = new WagonAlarm(4);
  alarm.step(1, 4, 12, false, false);
  assert.equal(alarm.alarm, 'bandits');
  alarm.step(0.1, 0, 0, false, true);
  assert.equal(alarm.alarm, 'lost');
  alarm.step(3.5, 0, Infinity, false, true);
  assert.equal(alarm.elapsed, 3.5);
  assert.equal(alarm.alarm, 'lost');
});
