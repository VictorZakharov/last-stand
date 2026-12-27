import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldstones } from '../../../src/core/fieldstones.ts';

const place = fieldstones();

/** A constant leaf sample isolates the procedural layer and its seam. */
function sample(u, v) {
  const pixel = { r: 0.18, g: 0.17, b: 0.13, rough: 0.9, h: 0.5 };
  place(u, v, pixel);
  return pixel;
}

test('both edges of the fieldstone tile join, including colour, relief and roughness', () => {
  for (let i = 0; i <= 256; i++) {
    const t = i / 256;
    for (const [a, b] of [[sample(t, 0), sample(t, 1)], [sample(0, t), sample(1, t)]]) {
      for (const key of Object.keys(a)) assert.ok(Math.abs(a[key] - b[key]) < 1e-9, key);
    }
  }
});

test('stone tops rise above rougher moss and litter', () => {
  let tops = 0, joints = 0;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const pixel = sample(x / 128, y / 128);
      if (pixel.h > 0.7 && pixel.rough < 0.8) tops++;
      if (pixel.h < 0.25 && pixel.rough > 0.9) joints++;
    }
  }
  assert.ok(tops > 2000);
  assert.ok(joints > 1000);
});
