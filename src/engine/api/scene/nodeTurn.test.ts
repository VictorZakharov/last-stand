// A turn handed on as numbers reads and turns again as it did where it was made (scene/nodeTurn.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Node } from './node.ts';
import { keepTurn, turnOf } from './nodeTurn.ts';
import { near } from './testing.ts';

const angles = (node: Node): number[] => [node.rotation.x, node.rotation.y, node.rotation.z];

/** `node`'s turn sent as a worker sends it, on a node of its own. */
function handedOn(node: Node): Node {
  const made = new Node();
  keepTurn(made, structuredClone(turnOf(node)));
  return made;
}

test('half a turn about y, handed on and written again, still faces round', () => {
  const node = new Node();
  node.rotation.y = Math.PI;
  const made = handedOn(node);
  assert.deepEqual(angles(made), [0, Math.PI, 0]);
  assert.deepEqual(made.quaternion.toArray(), node.quaternion.toArray());
  made.rotation.y = Math.PI;
  assert.deepEqual(made.quaternion.toArray(), node.quaternion.toArray());
});

test('by its quaternion alone the same write turns it back (what the angles are kept for)', () => {
  const node = new Node();
  node.rotation.y = Math.PI;
  const made = new Node();
  made.quaternion.fromArray(node.quaternion.toArray());
  made.rotation.y = Math.PI;
  near(made.quaternion.toArray().map(Math.abs), [0, 0, 0, 1], 1e-9);
});

test('angles in another order keep it', () => {
  const node = new Node();
  node.rotation.set(0.4, 2.5, -1.1, 'YZX');
  const made = handedOn(node);
  assert.equal(made.rotation.order, 'YZX');
  assert.deepEqual(angles(made), [0.4, 2.5, -1.1]);
  assert.deepEqual(made.quaternion.toArray(), node.quaternion.toArray());
});

test('a turn written as a quaternion is handed on as one', () => {
  const node = new Node();
  node.quaternion.set(0.5, 0.5, 0.5, 0.5);
  assert.equal(turnOf(node).angles, null);
  assert.deepEqual(handedOn(node).quaternion.toArray(), [0.5, 0.5, 0.5, 0.5]);
});
