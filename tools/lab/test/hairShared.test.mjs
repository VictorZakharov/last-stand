// Full detail gives lashes and lid lines their own meshes. Thinning combines them with brows and beard.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Attribute, Geometry } from '../../../src/engine/api/index.ts';
import { dye, hairOf } from '../../../src/entities/models/person/hairShared.ts';

const eyes = [0.01, 0.02, 0.03, 0, 0.05, 0.04, 0.03, 0];
const brow = [0.1, 0.08, 0.07, -0.001, 0.1, 0.08, 0.07, 0.001];

function dyed(points) {
  const colors = Float32Array.from(points);
  const geometryOf = () => new Geometry().setAttribute('color', new Attribute(colors, 4));
  const hair = hairOf({ geometryOf }, { colors }, [], null);
  dye(hair, [0.41, 0.41, 0.4]);
  const result = hair.worn.bare.attributes.color.array.slice();
  dye(hair, null);
  assert.deepEqual(hair.worn.bare.attributes.color.array, Float32Array.from(points));
  return result;
}

test('white hair leaves the lashes and lid lines in their original colours', () => {
  assert.deepEqual(dyed(eyes), Float32Array.from(eyes));
});

test('a brow takes the same dye on its own and together with the eye details', () => {
  const alone = dyed(brow);
  const together = dyed([...brow, ...eyes]);
  assert.ok(alone[0] > brow[0]);
  assert.deepEqual(alone.slice(0, 3), alone.slice(4, 7));
  assert.deepEqual(together, Float32Array.from([...alone, ...eyes]));
});
