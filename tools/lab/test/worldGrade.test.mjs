// The place's own tone over the frame (src/engine/worldGrade.ts) under a mood's exposure: the village keeps its tone as
// the hero nears the sleeping ruins, whose gloom eases the frame's exposure down (core/renderer.ts `liftScene`), and
// photo mode, which holds the same controls, is left alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mat3 } from '../../../src/engine/api/index.ts';
import { worldGrade } from '../../../src/engine/worldGrade.ts';

/** A frame's grade as `render` hands it over, `look` over the one that changes nothing. */
const frame = (look) => ({
  vignette: 1.05,
  look: {
    on: false, exposure: 1, contrast: 1, saturation: 1, filterLo: new Mat3(), filterHi: new Mat3(), filterMix: 0,
    blur: 0, focusY: 0.5, focusBand: 0.1, bloom: 1, ...look,
  },
});
const PLACES = ['village', 'crypt', 'forest'];

test('a mood asking for a hair less light changes the frame by a hair, in every place, by day and by night', () => {
  for (const place of PLACES) for (const daylight of [0, 0.5, 1]) {
    const rest = worldGrade(frame({}), place, daylight);
    const mood = worldGrade(frame({ on: true, exposure: 0.999 }), place, daylight);
    assert.equal(mood.vignette, rest.vignette);
    for (const key of ['contrast', 'saturation', 'filterMix', 'bloom']) {
      assert.equal(mood.look[key], rest.look[key], `${place}'s ${key}`);
    }
    assert.ok(Math.abs(mood.look.exposure / rest.look.exposure - 0.999) < 1e-9);
  }
});

test('a mood\'s or a veil\'s exposure is laid whole over the place\'s own', () => {
  const rest = worldGrade(frame({}), 'village', 1).look.exposure;
  assert.ok(Math.abs(worldGrade(frame({ on: true, exposure: 0.82 }), 'village', 1).look.exposure - rest * 0.82) < 1e-9);
  assert.equal(worldGrade(frame({ on: true, exposure: 0 }), 'village', 1).look.exposure, 0);
});

test('photo mode\'s look is the player\'s own', () => {
  const photo = frame({ on: true, photo: true, exposure: 1.3, saturation: 0.4 });
  assert.equal(worldGrade(photo, 'village', 1), photo);
});
