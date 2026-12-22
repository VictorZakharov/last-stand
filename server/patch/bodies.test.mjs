// Every foe's joints, posed with its surface out as the Patch build has it, beside the native fight's own body.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bodyAlone } from '../fight/bodies.ts';
import { gameBodies } from '../fight/gameBodies.ts';
import { omitPresentation } from './presentation.ts';

const game = await gameBodies();
const patch = await gameBodies([omitPresentation()], { __REACHES__: JSON.stringify(game.reaches()) });

/** The first number the two runs of poses differ at, or none. */
function firstDifference(real, bare) {
  if (real.places.length !== bare.places.length) return `${real.count} joints became ${bare.count}`;
  const at = real.places.findIndex((n, i) => Math.abs(n - bare.places[i]) > 1e-5);
  if (at < 0) return null;
  const joint = Math.floor(at / 16) % real.count, pose = Math.floor(at / 16 / real.count);
  return `joint ${joint} at pose ${pose}: ${real.places[at]} became ${bare.places[at]}`;
}

test('the Patch build has every foe the game has', () => assert.deepEqual(patch.models, game.models));

for (const id of game.models) {
  test(`${id} stands, moves and falls on the same joints`, () => {
    const real = game.poses(id), bare = patch.poses(id);
    assert.equal(firstDifference(real, bare), null);
    assert.deepEqual(bare.named, real.named);
    assert.ok(new Set(real.places).size > real.count, 'the poses moved nothing');
  });
}

test('each body reaches as far as the native fight measures it, at any size', () => {
  const real = game.reaches(), bare = patch.reaches();
  for (const id of game.models) for (const key of ['top', 'out', 'crown']) assert.ok(Math.abs(real[id][key] - bare[id][key]) < 1e-9, id);
});

test('a joint out of place is caught', () => {
  const real = game.poses('husk'), moved = { ...real, places: [...real.places] };
  moved.places[real.count * 16 * 3 + 12] += 1e-3;
  assert.match(firstDifference(real, moved), /joint 0 at pose 3/);
});

test('a surface that drew from the stream leaves its draws behind', () => {
  const source = `import { mulberry } from '../../util'; import { Sculpt } from './shapes';
    export function build() { const r = mulberry(1), S = new Sculpt();
      for (let i = 0; i < 3; i++) S.add(sphere(r()), i % 2 ? skin : r());
      return joint(root, r(), 0, 0); }`;
  const bare = bodyAlone(source, 'G:/game/src/entities/models/some.ts');
  assert.doesNotMatch(bare, /S\.add/);
  assert.match(bare, /r\(\)[^]*r\(\)[^]*joint\(root, r\(\)/);
});
