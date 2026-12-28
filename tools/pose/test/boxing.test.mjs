// Rampage's combination on the Warrior's bare joints: through all four blows his shoulders stay in a shoulder's range
// and no joint jumps. `lab range` reads it in the game, 80 s a time; this takes seconds. TOLD=1 prints every reading.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { gameModules, skeleton } from '../../lab/choreo/skeleton.mjs';

/** frames a second, and beats (a blow each) a second at his own pace */
const FRAMES = 60, BEATS = 5;
/** a whole combination, begun once he is in it */
const FROM = 4, TO = 8;
/** the furthest a shoulder may read past its range (degrees), and an elbow or a fist go in a frame (m): an elbow made
 * to swing
 *  back into range flipped 0.51 */
const LIMITS = { past: 3, elbow: 0.42, fist: 0.46 };

let modules;
before(async () => { modules = await gameModules(); });
after(() => modules.close());

/** Every frame of the combination: how far each shoulder is past its range, and how far each elbow and fist went. */
async function readCombination() {
  const { fistRampage } = await modules.load('/src/entities/models/warriorFists.ts');
  const { measureBody } = await modules.load('/src/entities/models/anatomy.ts');
  const { joints, read, reset } = await skeleton(modules.load);
  const readings = [];
  let last;
  for (let beat = FROM - BEATS / FRAMES; beat < TO; beat += BEATS / FRAMES) {
    reset();
    fistRampage(joints, beat, 1, beat / BEATS, false);
    const places = read(), angles = measureBody(joints);
    if (last) {
      for (const side of ['L', 'R']) {
        readings.push({
          beat: beat - FROM, side,
          past: angles[`shoulder${side}.excess`],
          raised: angles[`shoulder${side}.elevation`],
          plane: angles[`shoulder${side}.plane`],
          turned: angles[`shoulder${side}.rotation`],
          elbow: places[`elbow${side}`].distanceTo(last[`elbow${side}`]),
          fist: places[`hand${side}`].distanceTo(last[`hand${side}`]),
        });
      }
    }
    last = places;
  }
  return readings;
}

test('his shoulders stay in range and nothing jumps through the combination', async () => {
  const readings = await readCombination();
  if (process.env.TOLD) {
    console.table(readings.map((row) => Object.fromEntries(Object.entries(row)
      .map(([name, value]) => [name, typeof value === 'number' ? Number(value.toFixed(2)) : value]))));
  }
  for (const name of Object.keys(LIMITS)) {
    const worst = readings.reduce((most, row) => (row[name] > most[name] ? row : most));
    assert.ok(worst[name] <= LIMITS[name],
      `${name} ${worst[name].toFixed(2)} at beat ${worst.beat.toFixed(2)} (${worst.side}), at most ${LIMITS[name]}`);
  }
});
