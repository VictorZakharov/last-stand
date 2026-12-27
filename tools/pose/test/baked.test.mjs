// Every motion the game plays by is baked from the studio's as it now is: one changed and not baked again plays the old
// one, and the clip agreed isn't what's seen.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import test from 'node:test';
import { gameMotions } from '../baking.mjs';
import { readMotion, sumOf } from '../like.mjs';

for (const file of gameMotions()) {
  const name = basename(file, '.json');
  test(`${name} is baked as it is`, () => {
    const baked = JSON.parse(readFileSync(
      new URL(`../../../src/data/sitMotions/${name}.json`, import.meta.url), 'utf8'));
    assert.equal(baked.sum, sumOf(readMotion(file)), `npm run pose -- tools/pose/motions/${name}.json --bake`);
    assert.ok(baked.hurry.values.every((times) => times >= 1), 'hurried, he goes slower than he was posed');
  });
}
