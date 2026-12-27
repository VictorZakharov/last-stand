import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { easedBox } from '../../../src/world/castle/eased.ts';

test('keep boards retain winding, bevels, normals, grain and carved patches', () => {
  const front = { u0: 0.05, v0: 0.12, u1: 0.87, v1: 0.56 };
  const plain = { u0: 0.2, v0: 0, u1: 0.5, v1: 0.4 };
  const boards = [
    easedBox(0.3, 0.045, 1.9), easedBox(1.1, 0.008, 0.14),
    easedBox(0.24, 2, 0.12, { ease: 0, texel: 1.5 }),
    easedBox(0.6, 0.8, 0.1, { front, both: true, plain }),
    easedBox(0.35, 0.023, 1, { front, ease: 0.01 }),
  ];
  // Byte-for-byte output of the original per-board winding recipe.
  const hash = createHash('sha256');
  for (const board of boards) {
    for (const part of [board.attributes.position, board.attributes.normal, board.attributes.uv, board.index!]) {
      const { buffer, byteOffset, byteLength } = part.array;
      hash.update(new Uint8Array(buffer, byteOffset, byteLength));
    }
  }
  assert.equal(hash.digest('hex'), 'b6a21ef8a420911541f7e5d9c90275f55bd039aff1badd43b1e53feb5a1e7f7e');
  assert.notEqual(boards[0].index!.array.buffer, boards[3].index!.array.buffer);
  assert.notEqual(boards[0].attributes.normal.array.buffer, boards[3].attributes.normal.array.buffer);
});
