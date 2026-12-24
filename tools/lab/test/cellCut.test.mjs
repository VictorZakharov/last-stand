// One big geometry cut into cells the engine culls each on its own (src/world/cellCut.ts: the Guardian's Deep's roof).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Attribute, Geometry } from '../../../src/engine/api/index.ts';
import { cutInCells } from '../../../src/world/cellCut.ts';

/** Triangles 1 m across with their first corner at each of `corners`, numbered in a colour of three bytes. */
function triangles(corners) {
  const geometry = new Geometry();
  const positions = corners.flatMap(([x, z]) => [x, 0, z, x + 1, 0, z, x, 0, z + 1]);
  const colours = corners.flatMap((_, at) => Array(9).fill(at));
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new Attribute(new Uint8Array(colours), 3, true));
  return geometry;
}

/** Each triangle of `geometry` in words: where its corners are and its colour. */
function written(geometry) {
  const { position, color } = geometry.attributes;
  const found = [];
  for (let first = 0; first < position.count; first += 3) {
    const corners = Array.from(position.array.slice(first * 3, first * 3 + 9));
    const colours = Array.from(color.array.slice(first * 3, first * 3 + 9));
    found.push(`${corners} ${colours}`);
  }
  return found;
}

test('every triangle goes to one cell, whole and unchanged', () => {
  const whole = triangles([[0, 0], [12, 3], [-7, 2], [1, 1], [12, -9], [3, 25]]);
  const cells = cutInCells(whole, 10);
  assert.equal(cells.length, 5);
  assert.deepEqual(cells.flatMap(written).sort(), written(whole).sort());
  for (const cell of cells) {
    assert.ok(cell.attributes.color.normalized);
    assert.ok(cell.attributes.color.array instanceof Uint8Array);
  }
});

test('a triangle goes by its middle', () => {
  // (from x 9.9 to 10.9: its middle at 10.23, past the line at 10)
  const cells = cutInCells(triangles([[9.9, 1], [8, 1]]), 10);
  assert.equal(cells.length, 2);
});

test('an indexed geometry is refused', () => {
  const whole = triangles([[0, 0]]);
  whole.setIndex([0, 1, 2]);
  assert.throws(() => cutInCells(whole, 10), /indexed/);
});
