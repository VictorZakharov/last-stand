// The engine's shared materials (src/engine/sharedMaterials.ts): one stays while its maps do, however few are drawn
// with it, and goes with a map of its own as soon as nothing is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SharedMaterials } from '../../../src/engine/sharedMaterials.ts';

/** The shared materials over an engine that gives ids in turn, and those it has dropped. */
function made() {
  const dropped = [];
  let given = 0;
  const shared = new SharedMaterials((id) => dropped.push(id));
  const take = (signature, ...maps) => shared.take(signature, maps, () => ++given);
  return { shared, take, dropped };
}

test('those alike share one, kept for the next while its maps stay', () => {
  const { shared, take, dropped } = made();
  const stone = take('stone', 7, 0);
  assert.equal(take('stone', 7, 0), stone);
  shared.leave(stone);
  shared.leave(stone);
  assert.deepEqual(dropped, []);
  assert.equal(take('stone', 7, 0), stone);
});

test('one whose map goes is dropped once nothing is drawn with it', () => {
  const { shared, take, dropped } = made();
  const paper = take('paper', 3, 4);
  take('paper', 3, 4);
  shared.mapGone(4);
  shared.leave(paper);
  assert.deepEqual(dropped, []);
  shared.leave(paper);
  assert.deepEqual(dropped, [paper]);
  assert.notEqual(take('paper', 3, 4), paper);
});

test('one nothing is drawn with goes with its map, and no other', () => {
  const { shared, take, dropped } = made();
  const paper = take('paper', 3), stone = take('stone', 3, 5), wood = take('wood', 6);
  shared.leave(paper);
  shared.leave(wood);
  shared.mapGone(3);
  assert.deepEqual(dropped, [paper]);
  // (the engine has given the map's id to another since)
  shared.leave(take('brick', 3));
  shared.leave(stone);
  shared.mapGone(5);
  assert.deepEqual(dropped, [paper, stone]);
});
