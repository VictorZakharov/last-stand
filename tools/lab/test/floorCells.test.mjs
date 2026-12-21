// A floor's grid of cells, what's drawn and kept off marked on it (page/floorCells.ts, `lab solids`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gridOver, markCircle, markTriangle, grown, patchesOf } from '../page/floorCells.ts';

/** A 1 m floor in 10 cm cells. */
const metre = () => gridOver({ x: 0, z: 0 }, { x: 1, z: 1 }, 0.1);

const count = (cells) => cells.reduce((sum, cell) => sum + (cell ? 1 : 0), 0);

test('a triangle seen from above marks the cells under it', () => {
  const grid = metre();
  const cells = new Int32Array(grid.columns * grid.rows);
  markTriangle(grid, cells, { x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 1 }, 1);
  assert.ok(count(cells) >= 50 && count(cells) <= 70, `half the floor, ${count(cells)} cells`);
});

test('a board stood on edge, a line from above, still marks the cells it stands on', () => {
  const grid = metre();
  const cells = new Int32Array(grid.columns * grid.rows);
  markTriangle(grid, cells, { x: 0.05, z: 0.55 }, { x: 0.95, z: 0.55 }, { x: 0.05, z: 0.55 }, 1);
  assert.equal(count(cells), 10);
});

test('a circle marks the cells whose middles it holds', () => {
  const grid = metre();
  const cells = new Int32Array(grid.columns * grid.rows);
  markCircle(grid, cells, { x: 0.5, z: 0.5, r: 0.2 }, 1);
  assert.equal(count(cells), 12);
});

test('a mask grown by a reach, and its patches joined side to side', () => {
  const grid = metre();
  const mask = new Uint8Array(grid.columns * grid.rows);
  mask[0] = 1;
  mask[99] = 1;
  assert.equal(patchesOf(grid, mask).length, 2);
  const wider = grown(grid, mask, 0.1);
  assert.equal(count(wider), 6);
  assert.equal(patchesOf(grid, wider).length, 2);
});
