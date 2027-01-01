import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COCOON, FOES } from '../../../src/data/foes/lunaveil.ts';
import { COCOON_AT, COCOON_TIME, stirring, wound } from '../../../src/entities/lunaCocoon.ts';

const STEP = 1 / 60;

test('she is wound in without a jump, whole till she bursts out, and out of it at once', () => {
  let last = 0;
  for (let time = 0; time < COCOON_AT.bursts; time += STEP) {
    assert.ok(wound(time) - last < 0.05 && wound(time) >= last);
    last = wound(time);
  }
  assert.equal(last, 1);
  assert.equal(wound(COCOON_AT.bursts), 0);
  assert.equal(stirring(COCOON_AT.stirs), 0);
  assert.equal(stirring(COCOON_TIME), 0);
});

test('a hero beside her as it stirs walks clear of the burst', () => {
  const [walk, reaction, body] = [4.6, 0.35, 0.45];
  const beside = FOES.lunaveil.def.radius + body;
  assert.ok(beside + (COCOON.stir - reaction) * walk > COCOON.radius - 0.5);
});
