// A browser's maths by its digits (tools/lab/page/mathPrint.ts): the same twice, and another where one answer of
// thousands is off by its last digit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mathLine, mathPrints } from '../page/mathPrint.ts';

test('the same functions print the same', () => {
  assert.deepEqual(mathPrints(), mathPrints());
});

test('one answer off by its last digit prints another', () => {
  const nudged = (value) => (value === 0 ? Math.cos(value) - Number.EPSILON / 2 : Math.cos(value));
  assert.notEqual(mathPrints({ cos: nudged }).cos, mathPrints({ cos: Math.cos }).cos);
});

test('the line names the browser, Edge before the Chrome it also calls itself', () => {
  assert.match(mathLine('Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36 Edg/140.0.1.2'), /\(Edg\/140\.0\.1\.2\)/);
  assert.match(mathLine('Mozilla/5.0 Chrome/141.0.0.0 Safari/537.36'), /\(Chrome\/141\.0\.0\.0\)/);
});
