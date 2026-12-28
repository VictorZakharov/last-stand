// The sum by which the walls hide what grows past them (`src/world/castle/pastWalls.ts`), held to walks from the eye
// out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beyondRing, fromWalls, WALLS } from '../../../src/data/castlePlan.ts';
import { mulberry } from '../../../src/util.ts';

/** how fine the walk from the eye to a spot is, as a share of it */
const STEPS = 4000;

/** How many times as far off (x, z) is as the spot where the way there leaves the walls' outer faces, Infinity where it
 *  never comes inside them. */
function walkedOut(eye: { x: number; z: number }, x: number, z: number): number {
  let cameIn = fromWalls(eye.x, eye.z) > -WALLS.thick;
  for (let step = 1; step <= STEPS; step++) {
    const share = step / STEPS;
    const isOut = fromWalls(eye.x + (x - eye.x) * share, eye.z + (z - eye.z) * share) < -WALLS.thick;
    if (isOut && cameIn) return 1 / share;
    cameIn ||= !isOut;
  }
  return cameIn ? 1 : Infinity;
}

/** Checks 300 ways out from eyes `isEye` takes, and says how many of them never came inside the walls. */
function checkWays(seed: number, isEye: (inside: number) => boolean): number {
  const random = mulberry(seed);
  let [checked, never, clipped] = [0, 0, 0];
  while (checked < 300) {
    const eye = { x: -36 + random() * 72, z: -58 + random() * 86 };
    const [x, z] = [-110 + random() * 230, -120 + random() * 230];
    if (!isEye(fromWalls(eye.x, eye.z)) || fromWalls(x, z) > -WALLS.thick - 1) continue;
    const told = beyondRing(eye, { min: { x, z }, max: { x, z } }).most;
    const walked = walkedOut(eye, x, z);
    // (a way that clips a corner by less than a step is told and not walked)
    if (told !== Infinity && walked === Infinity) {
      assert.ok(++clipped < 5, 'ways told to come inside that none walked did');
      continue;
    }
    assert.ok(Math.abs(1 / told - 1 / walked) < 2 / STEPS, `${told} told, ${walked} walked`);
    if (walked === Infinity) never++;
    checked++;
  }
  return never;
}

test('how many times past the walls a spot is, from anywhere inside them', () => {
  assert.equal(checkWays(91, (inside) => inside >= 0), 0);
});

test('and from out past a wall, where some ways never come inside', () => {
  const never = checkWays(92, (inside) => inside < -WALLS.thick - 0.3 && inside > -WALLS.thick - 4);
  assert.ok(never > 30 && never < 270, `${never} of 300 never came in`);
});

test('and what is said of a stretch of ground holds for every spot of it', () => {
  const random = mulberry(93);
  let [loose, checked] = [0, 0];
  while (checked < 200) {
    const eye = { x: -30 + random() * 60, z: -50 + random() * 70 };
    if (fromWalls(eye.x, eye.z) < 0) continue;
    const [x, z] = [-110 + random() * 230, -120 + random() * 230];
    const box = { min: { x, z }, max: { x: x + random() * 30, z: z + random() * 30 } };
    const { least, most } = beyondRing(eye, box);
    for (let k = 0; k < 12; k++) {
      const [spotX, spotZ] = [x + random() * (box.max.x - x), z + random() * (box.max.z - z)];
      const spot = { x: spotX, z: spotZ };
      const { most: there } = beyondRing(eye, { min: spot, max: spot });
      assert.ok(there >= least - 1e-6 && there <= most + 1e-6, `${there} is outside ${least} to ${most}`);
    }
    loose += least / most;
    checked++;
  }
  // (nor so wide that nothing is ever hidden by it)
  assert.ok(loose / checked > 0.6, `${(loose / checked).toFixed(2)} of its greatest is its least`);
});
