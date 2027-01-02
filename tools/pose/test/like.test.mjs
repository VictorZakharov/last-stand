// A motion like another (like.mjs): by Node, no page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolve } from 'node:path';
import { over, readMotion } from '../like.mjs';
import axeKeys from '../../../src/entities/models/greataxe.json' with { type: 'json' };
import maulKeys from '../../../src/entities/models/maul.json' with { type: 'json' };

for (const [name, motion, live] of [['Greataxe', 'greataxe-thunder', axeKeys], ['Maul', 'maul-crush', maulKeys]]) {
  test(`the studio plays the shipped ${name} with continuous joins and full reach at impact`, () => {
    const file = resolve(import.meta.dirname, `../motions/${motion}.json`);
    const { strikeBody: keys, weapon, taps } = readMotion(file);
    assert.equal(weapon, name);
    assert.equal(taps[1], 3);
    assert.deepEqual(keys, live);
    for (const [before, after] of [[keys.open, keys.back], [keys.back, keys.drive]]) {
      assert.deepEqual(before.at(-1).slice(1), after[0].slice(1));
    }
    for (const beat of [1, 3, 5]) {
      assert.ok(keys.pace.some(([, at]) => at === beat));
      assert.equal(keys.slide.filter(([at]) => at <= beat).at(-1)[1], 0);
      assert.equal(keys.slide.find(([at]) => at >= beat)[1], 0);
    }
    const tracks = [keys.pace, keys.travel, keys.weapon, keys.arm, keys.roll, keys.slide, ...Object.values(keys.boots)];
    for (const rows of tracks) {
      assert.ok(rows.every(([at], i) => !i || at > rows[i - 1][0]));
    }
  });
}

const axe = {
  weapon: 'Axe', shield: true, armR: [[0, 'stood']],
  places: { leans: { grip: [0, 0, 0], points: [0, -1, 0.8], swings: 0.9 },
    clear: { grip: [1, 1, 1], points: [0, 1, 0] } },
  pieces: { weapon: [[0, 'hand']], offhand: [[0, 'hand']] },
};

test('only what is said changes, a place by its own fields', () => {
  const sword = over(axe, { like: 'axe', weapon: 'Sword', places: { leans: { points: [0, -1, 0.5] } } });
  assert.equal(sword.weapon, 'Sword');
  assert.deepEqual(sword.places.leans, { grip: [0, 0, 0], points: [0, -1, 0.5], swings: 0.9 });
  assert.deepEqual(sword.armR, axe.armR);
  assert.equal('like' in sword, false);
});

test('a null takes a field, a place or a piece out, and the first motion stays as it was', () => {
  const bare = over(axe, { like: 'axe', shield: null,
    places: { clear: null, leans: { swings: null } }, pieces: { offhand: null } });
  assert.deepEqual(Object.keys(bare.places), ['leans']);
  assert.equal('swings' in bare.places.leans, false);
  assert.deepEqual(Object.keys(bare.pieces), ['weapon']);
  assert.equal('shield' in bare, false);
  assert.equal(axe.places.leans.swings, 0.9);
});
