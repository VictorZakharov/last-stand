// Surfaces lying on each other (../faces.ts): boxes set flush, apart, back to back and out of sight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedPlanes } from '../faces.ts';

type Corner = [number, number, number];

/** a box from `low` to `high`, its twelve triangles facing out */
function box(low: Corner, high: Corner): number[] {
  const out: number[] = [];
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const end of [0, 1]) {
      const corner = (a: number, b: number): Corner => {
        const at: Corner = [0, 0, 0];
        at[axis] = [low, high][end][axis];
        at[u] = [low, high][a][u];
        at[v] = [low, high][b][v];
        return at;
      };
      const square = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
      const [a, b, c, d] = end ? square : square.reverse();
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return out;
}

const found = (...boxes: number[][]) => sharedPlanes({
  corners: new Float32Array(boxes.flat()),
  parts: new Int32Array(boxes.flatMap((one, part) => new Array(one.length / 9).fill(part))),
});

test('a stump inside its own wall shares its two faces and its ends', () => {
  const shared = found(box([0, 0, 0], [4, 3, 0.5]), box([0, 0, 0], [4, 0.35, 0.5]));
  assert.equal(shared.length, 5);
  assert.ok(Math.abs(shared[0].area - 2) < 1e-3 || Math.abs(shared[0].area - 1.4) < 1e-3);
});

test('a small face on a large one is found', () => {
  const [shared] = found(box([0, 0, 0], [20, 1, 20]), box([3, 0.5, 3], [3.1, 1, 3.1]));
  assert.ok(Math.abs(shared.area - 0.01) < 1e-4);
});

test('a box standing on another is clean', () => {
  assert.deepEqual(found(box([0, 0, 0], [2, 1, 2]), box([0.5, 1, 0.5], [1, 2, 1])), []);
});

test('faces a rug apart are clean', () => {
  assert.deepEqual(found(box([0, 0, 0], [2, 1, 2]), box([0.5, 0.5, 0.5], [1, 1.004, 1])), []);
});

test('faces shared inside a third box are not seen', () => {
  const inside = [box([1, 1, 1], [2, 2, 2]), box([1, 1, 1], [2, 1.5, 2])];
  assert.deepEqual(found(...inside, box([0, 0, 0], [3, 3, 3])), []);
});

/** a disc's worth of slivers `out` from the middle of the place, slantwise to every axis, `proud` of where it'd be
 * flush */
function sawnEnd(out: number, proud: number): number[] {
  const [across, forth]: [Corner, Corner] = [[0.56, 0, -0.8285], [0.8285, 0, 0.56]];
  const corner = (angle: number, r: number): number[] => [0, 1, 2].map((k) => (
    forth[k] * proud + across[k] * (out + r * Math.cos(angle)) + (k === 1 ? 1.5 + r * Math.sin(angle) : 0)));
  const faces: number[] = [];
  for (let k = 0; k < 10; k++) {
    const [a, b] = [(k * Math.PI) / 5, ((k + 1) * Math.PI) / 5];
    faces.push(...corner(a, 0.07), ...corner(a, 0.08), ...corner(b, 0.08));
    faces.push(...corner(a, 0.07), ...corner(b, 0.08), ...corner(b, 0.07));
  }
  return faces;
}

test('a small face far from the middle of the place is told by its own gap, '
  + 'not by where its plane is worked out', () => {
  const total = (shared: ReturnType<typeof found>): number => shared.reduce((sum, { area }) => sum + area, 0);
  assert.ok(total(found(sawnEnd(55, 0), sawnEnd(55, 0))) > 0.002);
  assert.equal(total(found(sawnEnd(55, 0), sawnEnd(55, 0.0026))), 0);
});
