// A motion like another (like.mjs): by Node, no page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { over } from '../like.mjs';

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
