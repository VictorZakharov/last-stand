import assert from 'node:assert/strict';
import test from 'node:test';
import { beardAt, beardLift, FACES } from '../../../src/entities/models/face.ts';

test('the Ranger beard turns up at the jaw and retreats from the throat in paint and volume', () => {
  for (const face of [FACES.ranger, FACES['ranger-elder']]) {
    const y = face.beardUnder + 14;
    for (const read of [beardAt, beardLift]) {
      const chin = read(0, y, 80, face);
      assert.ok(chin > 0);
      assert.ok(read(42, y, 80, face) < chin);
      assert.ok(read(0, y, 55, face) < chin);
      assert.equal(read(42, y, 38, face), 0);
    }
  }
  assert.equal(beardLift(0, 0, 80, FACES['ranger-tracker']), 0);
});

test('Warrior stubble fades on the jaw below the sideburn', () => {
  const f = FACES.warrior;
  const at = z => beardAt(55, 30, z, f);
  assert.ok(at(-4) < at(5));
  assert.ok(at(5) < at(12));
  assert.ok(at(12) < at(21));
});
