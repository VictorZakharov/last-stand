// `lab fight`'s weighing of the server's code (node/fightCode.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bytesBySource, CODE_BUDGET_MB, decodeSegment, forwardingOnly, groupOf, judgeCode, UNMAPPED,
} from '../node/fightCode.mjs';

const MB = 1e6;

test('only an empty entry forwarding local chunks can lack a source map', () => {
  assert.equal(forwardingOnly('import"./prepared-BhgXE7Ev.js";export{};'), true);
  assert.equal(forwardingOnly('import"three";export{};'), false);
  assert.equal(forwardingOnly('import"./prepared.js";run();export{};'), false);
});

test("a mapping's segment decodes to its numbers, each relative to the one before", () => {
  assert.deepEqual(decodeSegment('AAAA'), [0, 0, 0, 0]);
  assert.deepEqual(decodeSegment('GACA'), [3, 0, 1, 0]);
  // (a negative, and a number past one digit: 16 is 'gB')
  assert.deepEqual(decodeSegment('D'), [-1]);
  assert.deepEqual(decodeSegment('gB'), [16]);
});

test("a built file's bytes go to the source each segment maps to, to the next segment or its line's end", () => {
  const map = { sources: ['a.ts', 'b.ts'], mappings: 'AAAA,GCAA;AAAA' };
  const bytes = bytesBySource('abcdef\nxyz', map);
  assert.equal(bytes.get('a.ts'), 3);
  // (b.ts's three letters and the line's end, then the second line whole: the source carries on)
  assert.equal(bytes.get('b.ts'), 4 + 4);
  assert.equal(bytes.get(UNMAPPED), 0);
});

test('what comes before a line\'s first segment, or on a line with none, is unmapped', () => {
  const bytes = bytesBySource('  ab\nzz', { sources: ['a.ts'], mappings: 'EAAA' });
  assert.equal(bytes.get('a.ts'), 3);
  assert.equal(bytes.get(UNMAPPED), 2 + 3);
});

test("a source's group is its package's name, or the game's directory", () => {
  assert.equal(groupOf('node_modules/three/build/three.core.js'), 'three');
  assert.equal(groupOf('node_modules/@dgreenheck/ez-tree/src/lib/index.js'), '@dgreenheck/ez-tree');
  assert.equal(groupOf('src/entities/enemy.ts'), 'src/entities');
});

test("the server's code fails with any part of three or past its budget", () => {
  const code = (entries, total) => ({ total, bytes: new Map(entries) });
  assert.deepEqual(judgeCode(code([['src/world/ezTreeThree.ts', 100]], 0.9 * MB)), []);
  for (const file of ['build/three.core.js', 'build/three.webgpu.js', 'build/three.tsl.js', 'src/Three.js']) {
    const problems = judgeCode(code([['node_modules/three/' + file, 0.2 * MB]], 0.9 * MB));
    assert.equal(problems.length, 1);
    assert.ok(problems[0].includes(file));
  }
  assert.equal(judgeCode(code([], (CODE_BUDGET_MB + 0.1) * MB)).length, 1);
});
