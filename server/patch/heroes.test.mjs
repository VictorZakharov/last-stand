// Where an AI hero's shots leave him and his free hand is, on the server (heroBodies.ts) beside the game's own models
// with every weapon he may carry.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { runnerImport } from 'vite';
import fight from '../fight/whole.config.ts';

const { module: { heroes, inGame, onServer } } = await runnerImport(resolve(import.meta.dirname, 'heroMeasure.ts'), {
  root: fight.root, logLevel: 'error', resolve: fight.resolve, define: fight.define,
});

/** Metres a place may stand from the game's. The body carries no weapon: its tip is a middling one's. */
const CLOSE = 0.08, WEAPON = 0.25;

const show = (place) => place.map((n) => n.toFixed(2)).join(' ');
const between = (one, other) => Math.hypot(...one.map((n, axis) => n - other[axis]));

function apart(real, bare) {
  const off = [];
  for (const [weapon, tips] of Object.entries(real.tips)) {
    const palm = real.palms[weapon];
    if (between(bare.palms[weapon], palm) > CLOSE) off.push(weapon + ': the free hand is at ' + show(palm));
    for (const [action, place] of Object.entries(bare.tips[weapon])) {
      if (between(place, tips[action]) > WEAPON) off.push(`${weapon}, ${action}: at ${show(tips[action])}`);
    }
  }
  return off;
}

test('every class has a body on the server', () => assert.deepEqual(Object.keys(onServer).sort(), [...heroes].sort()));

for (const id of heroes) {
  test(id + ' casts from where the game has him cast', () => {
    assert.ok(Object.keys(inGame[id].tips).length > 1);
    assert.deepEqual(apart(inGame[id], onServer[id]), []);
    assert.equal(onServer[id].height, inGame[id].height);
    assert.ok(Math.abs(onServer[id].scale - inGame[id].scale) < 1e-6);
  });
}

test('the crossbow grip is checked even with other bows in the same run', () => {
  const bare = structuredClone(onServer.ranger);
  bare.palms.Crossbow = Object.entries(bare.palms).find(([weapon]) => weapon !== 'Crossbow')[1];
  assert.deepEqual(apart(inGame.ranger, bare).map(note => note.split(':')[0]), ['Crossbow']);
});

test('a staff held elsewhere is caught', () => {
  const moved = structuredClone(onServer.mage);
  for (const { point } of Object.values(moved.tips)) point[1] += 0.5;
  assert.match(apart(inGame.mage, moved)[0], /^\w+, point: at /);
});

test('a crossbow resting in the low bow position is caught', () => {
  const moved = structuredClone(onServer.ranger);
  moved.tips.Crossbow.rest = Object.entries(moved.tips).find(([weapon]) => weapon !== 'Crossbow')[1].rest;
  assert.match(apart(inGame.ranger, moved)[0], /^Crossbow, rest: at /);
});
