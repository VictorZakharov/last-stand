import test from 'node:test';
import assert from 'node:assert/strict';
import { FINISHES, CUSTOM, finishRGB, swatches } from '../../../src/furniture/data/joinery.ts';

test('the room and sample tray have a colour for every labelled finish', () => {
  for (const [key, labels] of Object.entries(FINISHES)) {
    assert.equal(swatches[key].length, labels.length);
    assert.equal(new Set(labels).size, labels.length);
    for (const i of labels.keys()) {
      const rgb = finishRGB(key, i);
      assert.ok(Number.isInteger(rgb) && rgb >= 0 && rgb < CUSTOM);
    }
  }
});

test('custom colours include black and white without aliasing old save indices', () => {
  assert.equal(finishRGB('colour', 1), 0x15798c);
  for (const rgb of [0, 1, 0x12ab34, 0xffffff]) {
    assert.equal(finishRGB('colour', CUSTOM + rgb), rgb);
  }
});
