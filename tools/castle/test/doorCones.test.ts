// What's seen through an opening in a thick wall is never left out, and what the wall's own thickness hides is
// (`src/world/doorCones.ts`): lines from an eye through both faces of the opening, against the cones' answer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Vec3 } from '../../../src/engine/api/index.ts';
import { boxThroughDoor, conesFrom } from '../../../src/world/doorCones.ts';
import type { Opening } from '../../../src/world/doorwayShape.ts';
import { mulberry } from '../../../src/util.ts';

/** a window of the hall of heroes: 1.1 m wide and 2.4 high in a wall 0.8 m thick, its outer face on x = 0 */
const WINDOW: Opening = { sill: new Vec3(0, 2.6, 0), out: new Vec3(1, 0, 0), half: 0.55, high: 2.4, thick: 0.8 };
const DOOR = { ...WINDOW, sill: new Vec3(0, -50, 0), thick: undefined };

/** whether the line from `eye` to `point` goes through the opening at `depth` metres into the wall */
function through(eye: Vec3, point: Vec3, depth: number): boolean {
  const share = (-depth - eye.x) / (point.x - eye.x);
  const y = eye.y + (point.y - eye.y) * share;
  const z = eye.z + (point.z - eye.z) * share;
  return Math.abs(z) < WINDOW.half && y > WINDOW.sill.y && y < WINDOW.sill.y + WINDOW.high;
}

test('nothing seen through a window in a thick wall is left out, from near it, far and well aside', () => {
  const random = mulberry(7);
  const between = (least: number, most: number): number => least + (most - least) * random();
  let seen = 0, hidden = 0, leftOut = 0;
  for (let turn = 0; turn < 60000; turn++) {
    const eye = new Vec3(-between(1.2, 9), between(1.5, 8), between(-12, 12));
    // (points past the wall, half of them aimed at the opening so enough are seen)
    const at = new Vec3(0, WINDOW.sill.y + random() * WINDOW.high, between(-WINDOW.half, WINDOW.half));
    const aimed = at.clone().sub(eye).multiplyScalar(between(1.1, 5)).add(eye);
    const point = turn % 2 ? aimed : new Vec3(between(1, 40), between(0, 9), between(-40, 40));
    conesFrom({ ...DOOR, windows: [WINDOW] }, eye, false);
    const drawn = boxThroughDoor(new Box3(point.clone(), point.clone()));
    if (through(eye, point, 0) && through(eye, point, 0.8)) {
      seen++;
      assert.ok(drawn, `from ${eye.toArray()} the point ${point.toArray()} is seen and left out`);
    } else {
      hidden++;
      if (!drawn) leftOut++;
    }
  }
  assert.ok(seen > 5000, `only ${seen} points were seen`);
  assert.ok(leftOut > hidden * 0.7, `${leftOut} of ${hidden} hidden points were left out`);
});

test('from well along the wall its thickness hides all there is past the window', () => {
  const eye = new Vec3(-2, 4, 9);
  const past = new Box3(new Vec3(5, 0, -40), new Vec3(40, 9, -5));
  conesFrom({ ...DOOR, windows: [{ ...WINDOW, thick: 0 }] }, eye, false);
  assert.ok(boxThroughDoor(past), 'by the outer face alone it reads as seen');
  conesFrom({ ...DOOR, windows: [WINDOW] }, eye, false);
  assert.ok(!boxThroughDoor(past), 'through the wall it is hidden');
});
