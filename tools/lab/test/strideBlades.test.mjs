// How deep what he holds goes into his legs (`page/strideBlades.ts`), on two legs and a blade made up for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, Node } from '../../../src/engine/api/index.ts';
import * as shapes from '../../../src/engine/api/shapes/index.ts';
import { bladesCanary, bladesOver, judgeBlades } from '../page/strideBlades.ts';

/** the made-up legs: how far apart, how long a thigh and a shin are, and how thick (m) */
const APART = 0.4, LONG = 0.45, THICK = 0.09;

/** Two legs hanging straight down and a short blade in his left hand, its middle `aside` of his left thigh's (m). */
function standing(aside) {
  const root = new Node();
  const joints = { root, P: { thighR: THICK, shinR: THICK } };
  for (const [side, x] of [['L', APART / 2], ['R', -APART / 2]]) {
    const [thigh, knee, ankle] = [new Node(), new Node(), new Node()];
    root.add(thigh);
    thigh.add(knee);
    knee.add(ankle);
    thigh.position.set(x, 1, 0);
    knee.position.y = -LONG;
    ankle.position.y = -LONG;
    Object.assign(joints, { [`thigh${side}`]: thigh, [`knee${side}`]: knee, [`ankle${side}`]: ankle });
  }
  const blade = new Node();
  blade.add(new Mesh(shapes.box(0.01, 0.01, 0.2)));
  blade.children[0].position.z = 0.1;
  blade.position.set(APART / 2 + aside, 1 - LONG / 2, 0);
  root.add(blade);
  root.updateMatrixWorld(true);
  return { lab: { joints }, held: { L: blade } };
}
const read = (aside) => {
  const { lab, held } = standing(aside);
  return bladesOver(lab, held);
};

test('a blade beside his leg is clear of it, and one through it is as deep as it goes', () => {
  assert.ok(Math.abs(read(0.2).L.depth + 0.105) < 0.01, `${read(0.2).L.depth}`);
  const through = read(0);
  assert.equal(through.L.part, 'left thigh');
  assert.ok(through.L.depth > 0.08, `${through.L.depth}`);
  assert.equal(through.R, undefined);
});

test('a run is faulted for the frames a blade is through a leg, and none that it is not', () => {
  const clear = judgeBlades('a run', [{ blades: read(0.2) }, { blades: read(0.3) }]);
  assert.deepEqual(clear.faults, []);
  assert.match(clear.lines[0], /left hand holds: .* cm off his left thigh at the nearest \(at 0\)/);
  assert.match(clear.lines[0], /over 3 cm in 0 of 2/);
  const through = judgeBlades('a run', [{ blades: read(0.2) }, { blades: read(0) }]);
  assert.equal(through.faults.length, 1);
  assert.match(through.faults[0], /into his left thigh, .* cm ahead of his hand, at 1 \(over 3 cm in 1 of 2 frames\)/);
  assert.deepEqual(judgeBlades('bare hands', [{ blades: {} }]), { lines: [], faults: [] });
});

test('the canary puts the blade in his thigh, and back where it was', () => {
  const { lab, held } = standing(0.2);
  const was = held.L.position.clone();
  assert.match(bladesCanary(lab, held), /^caught/);
  assert.ok(held.L.position.distanceTo(was) < 1e-9);
  assert.equal(bladesCanary(lab, {}), undefined);
});
