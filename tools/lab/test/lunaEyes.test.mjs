import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EYES } from '../../../src/data/foes/lunaveil.ts';
import { eyesTime, meetsEyes, staresOf } from '../../../src/entities/lunaEyes.ts';

const TURN = Math.PI;

test('her eyes take a hero before her who looks at her, and no one who turns his back or stands behind her', () => {
  const before = { x: 0, z: 8 };
  assert.ok(meetsEyes(before, TURN, 0, 0, 0));
  assert.ok(meetsEyes(before, -TURN, 0, 0, 0), 'the same way said the other way round');
  assert.ok(!meetsEyes(before, 0, 0, 0, 0), 'his back turned');
  assert.ok(!meetsEyes(before, TURN / 2, 0, 0, 0), 'looking off to his side');
  assert.ok(!meetsEyes({ x: 0, z: -8 }, 0, 0, 0, 0), 'behind her');
  assert.ok(!meetsEyes({ x: 0, z: EYES.reach + 0.1 }, TURN, 0, 0, 0), 'past her reach');
});

test('a hero who saw her eyes open has time to turn, and between two stares to look back', () => {
  const [reaction, turning] = [0.35, 0.4];
  assert.ok(EYES.warn > reaction + turning);
  assert.ok(EYES.every - EYES.warn > turning);
});

test('she stares again below half Health, and her heart is open to the end of it', () => {
  assert.deepEqual([staresOf(0), staresOf(1)], [1, 2]);
  assert.ok(Math.abs(eyesTime(1) - eyesTime(0) - EYES.every) < 1e-9);
  assert.ok(Math.abs(eyesTime(0) - EYES.warn - EYES.weak) < 1e-9);
});
