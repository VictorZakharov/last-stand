// The depth of a point in a piece of furniture (page/blockDepth.ts): in a chair's back and in a round table's top.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockDepth, frontDepth, roundTopDepth } from '../page/blockDepth.ts';

const BACK = { min: { x: -0.25, y: 0.5, z: -0.25 }, max: { x: 0.25, y: 1.14, z: -0.19 } };
const TOP = { x: 0, z: 0.67, radius: 0.43, low: 0.71, high: 0.76 };

const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 1e-9, `${value}, not ${wanted}`);

test('a point in the middle of a thin back is half its thickness in', () => {
  near(blockDepth({ x: 0, y: 0.8, z: -0.22 }, BACK), 0.03);
});

test('a point near the back\'s far face went nearly all the way through it from its front', () => {
  near(frontDepth({ x: 0, y: 0.8, z: -0.24 }, BACK), 0.05);
  near(frontDepth({ x: 0.24, y: 0.8, z: -0.24 }, BACK), 0.01);
});

test('a point before the back is as far out as it stands off it', () => {
  near(blockDepth({ x: 0, y: 0.8, z: -0.09 }, BACK), -0.1);
});

test('a point off the back\'s corner is as far out as its corner is', () => {
  near(blockDepth({ x: 0.28, y: 0.8, z: -0.15 }, BACK), -0.05);
});

test('a point in a table\'s top is in it to the nearest of its rim and its two sides', () => {
  near(roundTopDepth({ x: 0, y: 0.75, z: 0.67 }, TOP), 0.01);
  near(roundTopDepth({ x: 0, y: 0.735, z: 0.26 }, TOP), 0.02);
});

test('a point over the table, or before its rim, is out of it', () => {
  near(roundTopDepth({ x: 0, y: 0.86, z: 0.67 }, TOP), -0.1);
  near(roundTopDepth({ x: 0, y: 0.73, z: 0.14 }, TOP), -0.1);
});
