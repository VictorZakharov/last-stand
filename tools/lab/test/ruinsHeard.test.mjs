// Where the open ruins' waiting song is heard (`ruinsHeard`, src/data/sunkenTrials.ts), on the village's own plan: by
// the ruins, in the whole yard behind the hall, never at the stash, the chronicle or anywhere else before the hall, and
// changing once each way on a walk between them. Its canary puts back the circle that reached the stash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// (the game's modules name each other without their ending, as Vite reads them, and the plan lists its places' files by
// Vite's glob, which Node hasn't got: none are listed here)
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.')) throw error;
      return next(`${specifier}.ts`, context);
    }
  },
  load(url, context, next) {
    const loaded = next(url, context);
    if (!url.endsWith('/src/data/village.ts')) return loaded;
    return { ...loaded, source: `import.meta.glob = () => ({});\n${loaded.source}` };
  },
});
const { BACK_PATHS, CRACK, CRACK_OUT, RUINS_YARD, alongPath, ruinsHeard } = await import(
  '../../../src/data/sunkenTrials.ts');
const { COTTAGES, ROADS, START_SPOTS, TERRACE } = await import('../../../src/data/village.ts');
const { place: stash } = await import('../../../src/data/places/hallstash.ts');
const { place: chronicle } = await import('../../../src/data/places/chronicle.ts');

/** The circle round the stair as it was, through the hall to the stash. */
const oldCircle = (x, z, heard) => Math.hypot(x - CRACK.x, z - CRACK.z) <= (heard ? 32 : 28);
/** a step of a walk (m) */
const STEP = 0.1;

const COURT = [CRACK.x, CRACK.z + CRACK_OUT];
const STAIR_FOOT = [TERRACE.x, TERRACE.stairFoot];
/** The way from the terrace's foot round one side of the hall to the court before the stair. */
const roundTo = (path, side) => [STAIR_FOOT, [side, STAIR_FOOT[1]], [side, TERRACE.back], ...path, COURT];
const WEST = roundTo(BACK_PATHS[0], BACK_PATHS[0][0][0]);
const EAST = roundTo(BACK_PATHS[1], BACK_PATHS[1][0][0]);

/** Each change of tune on a walk along `line`: where, and whether to the ruins' song. */
function changes(line) {
  const found = [];
  let heard = ruinsHeard(...line[0], false);
  for (const [x, z] of alongPath(line, STEP)) {
    const now = ruinsHeard(x, z, heard);
    if (now !== heard) found.push({ x, z, ruins: now });
    heard = now;
  }
  return found;
}

/** The places before the hall that have the village's tune, by name. */
function beforeTheHall() {
  const spots = [['the stash', stash().stand], ['the chronicle', chronicle().stand], ['the steps', STAIR_FOOT]];
  for (const { name, at } of START_SPOTS) spots.push([name, at]);
  for (const [index, cottage] of COTTAGES.entries()) {
    spots.push([`cottage ${index}`, [cottage.x, cottage.z]]);
    for (const point of cottage.path ?? []) spots.push([`cottage ${index}'s path`, point]);
  }
  for (const [index, road] of ROADS.entries()) {
    for (const point of road.points) spots.push([`road ${index}`, point]);
  }
  return spots;
}

/** Those of them where the ruins' song is taken up, or kept by a hero who came hearing it. */
const songBeforeTheHall = (rule) => beforeTheHall()
  .filter(([, [x, z]]) => rule(x, z, false) || rule(x, z, true))
  .map(([name]) => name);

test('the village keeps its tune at the stash, the chronicle, the houses and along the roads', () => {
  assert.deepEqual(songBeforeTheHall(ruinsHeard), []);
});

test('nowhere on the terrace takes the ruins\' song up', () => {
  for (let x = TERRACE.x - TERRACE.half; x <= TERRACE.x + TERRACE.half; x += 0.5) {
    for (let z = TERRACE.back; z <= TERRACE.front; z += 0.5) {
      assert.equal(ruinsHeard(x, z, false), false, `heard at ${x}, ${z}`);
    }
  }
});

test('the ruins\' song is heard all over the yard behind the hall and along the paths through it', () => {
  const [x0, z0, x1, z1] = RUINS_YARD;
  const yard = [[x0, z0], [x1, z0], [x0, z1], [x1, z1], COURT];
  const paths = BACK_PATHS.flatMap((path) => alongPath(path, STEP));
  for (const [x, z] of [...yard, ...paths]) assert.equal(ruinsHeard(x, z, false), true, `not heard at ${x}, ${z}`);
});

test('a walk from the steps round the hall and back changes the tune once each way', () => {
  for (const way of [WEST, EAST]) {
    const [there, ...more] = changes(way);
    assert.deepEqual([there.ruins, more.length], [true, 0]);
    assert.ok(there.z < TERRACE.back, `taken up at z ${there.z}`);
    const [back, ...others] = changes([...way].reverse());
    assert.deepEqual([back.ruins, others.length], [false, 0]);
    assert.ok(back.z > there.z + 2 && back.z < TERRACE.front, `let go at z ${back.z}`);
  }
});

test('canary: the old circle plays the ruins\' song at the stash and the chronicle', () => {
  const found = songBeforeTheHall(oldCircle);
  assert.ok(found.includes('the stash') && found.includes('the chronicle') && found.includes('the steps'));
});
