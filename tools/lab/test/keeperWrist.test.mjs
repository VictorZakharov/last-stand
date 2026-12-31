// The keeper's wrists by numbers alone (entities/models/keeperWrist.ts): how far a hold may leave one bent, the turn
// of his elbow that leaves it least, and a hand's turn eased with no bend of its own on the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Quat, Vec3 } from '../../../src/engine/api/index.ts';

/** what the page's build finds for the module: its values with no page to set them, its maths, a palm's slant */
const STAND_INS = {
  '../../core/tuning': 'export const tunable = (name, values) => values;',
  './hands': 'export const SLANT = 0.44;',
};
registerHooks({
  resolve(specifier, context, next) {
    if (!context.parentURL?.endsWith('/models/keeperWrist.ts')) return next(specifier, context);
    if (specifier === '../../util') return next('../../util.ts', context);
    const standIn = STAND_INS[specifier];
    if (standIn === undefined) return next(specifier, context);
    return { url: `data:text/javascript,${encodeURIComponent(standIn)}`, shortCircuit: true };
  },
});
const {
  ElbowSwing,
  KEEPER_REACHES,
  KEEPER_WRISTS,
  easeHand,
  elbowNear,
  flatWithin,
  leanNear,
  leansFrom,
  slantFor,
  turnWithin,
  wayWithin,
} = await import('../../../src/entities/models/keeperWrist.ts');

const DEGREES = 180 / Math.PI;
const near = (read, wanted, slack, what) =>
  assert.ok(Math.abs(read - wanted) <= slack, `${what}: ${read}, not ${wanted}`);

/** a hand's length, towards its wrist */
const UP = new Vec3(0, 1, 0);

test('a handle slants across his palm on its lean\'s own side, and no further than a palm gives', () => {
  const lean = 0.4;
  near(slantFor(lean, 1), lean * KEEPER_WRISTS.share, 1e-9, 'a small lean\'s share');
  near(slantFor(lean, -1), -lean * KEEPER_WRISTS.share, 1e-9, 'the other hand\'s');
  assert.equal(slantFor(1.5, 1), slantFor(1.4, 1), 'a steep one is held at the most');
});

test('a bunched cloth is taken no further round than its most, and one within it as it lies', () => {
  const steep = new Vec3(0.2, 1, 0).normalize();
  const taken = wayWithin(steep, UP, 25, new Vec3());
  near(leansFrom(taken, UP) * DEGREES, 25, 1e-6, 'its lean');
  near(taken.length(), 1, 1e-9, 'its length');
  assert.ok(taken.x > 0 && Math.abs(taken.z) < 1e-9, 'turned out of its own plane');
  const flat = new Vec3(1, 0.1, 0).normalize();
  assert.deepEqual(wayWithin(flat, UP, 25, new Vec3()).toArray(), flat.toArray());
});

test('his elbow comes out before his hand turns to what it reaches for', () => {
  const { there, hand, elbow } = KEEPER_REACHES;
  assert.equal(elbowNear(elbow), 0);
  assert.equal(elbowNear(there), 1);
  near(leanNear(hand), KEEPER_WRISTS.reaching, 1e-9, 'a hand not there yet');
  near(leanNear(there), 90, 1e-9, 'a hand on it');
  assert.ok(elbowNear(hand) > 0.4, `the elbow is ${elbowNear(hand)} out as the hand begins to turn`);
});

test('with the forearm along what he holds, the elbow swings out until the wrist is within its range', () => {
  // (a stick stood upright, his forearm hanging down along it, his elbow behind him)
  const axis = new Vec3(0, -0.8, 0.6);
  const fore = new Vec3(0, -1, 0);
  const swing = new ElbowSwing().set(fore, axis, new Vec3(0, 1, 0), new Vec3(0, -0.6, -0.8), UP, 0, 1);
  const [best] = swing.tries();
  assert.ok(Math.abs(best) > 0.2, `it stays where it hung: ${best}`);
  assert.ok(swing.cost(best) < swing.cost(0));
  const least = swing.least(best - 0.13, best + 0.13);
  assert.ok(swing.cost(least) <= swing.cost(best) + 1e-9);
});

test('an elbow with nothing to turn for stays where it was', () => {
  const across = new ElbowSwing().set(new Vec3(0, -1, 0), new Vec3(0, -0.8, 0.6), new Vec3(1, 0, 0),
    new Vec3(0, -0.6, -0.8), UP, 0, 1);
  near(across.tries()[0], 0, 1e-9, 'its turn');
});

test('a hand laid flat points within a wrist\'s reach of its forearm, further to the little finger\'s side', () => {
  const ahead = new Vec3(0, -0.5, 0.8);
  const { flatLittle, flatThumb } = KEEPER_WRISTS;
  const headed = (degrees) => new Vec3(Math.sin(degrees / DEGREES), 0, Math.cos(degrees / DEGREES));
  const kept = (degrees, left) => {
    const way = flatWithin(headed(degrees), ahead, left);
    return Math.atan2(way.x, way.z) * DEGREES;
  };
  near(kept(80, true), flatLittle, 1e-6, 'his left hand turned out to his left');
  near(kept(-80, true), -flatThumb, 1e-6, 'and in to his right');
  near(kept(80, false), flatThumb, 1e-6, 'his right hand turned in to his left');
  near(kept(-80, false), -flatLittle, 1e-6, 'and out to his right');
  near(kept(5, true), 5, 1e-6, 'one within it');
});

test('a hand rolled over between two holds bends no further than the two', () => {
  const bend = (degrees) => new Quat().setFromAxisAngle(new Vec3(1, 0, 0), degrees / DEGREES);
  const roll = (degrees) => new Quat().setFromAxisAngle(UP, degrees / DEGREES);
  const from = roll(0).multiply(bend(12));
  const to = roll(-120).multiply(bend(16));
  const hand = from.clone();
  let most = 0;
  for (let step = 0; step < 60; step++) {
    easeHand(hand, to, 0.12, 0.09, false);
    most = Math.max(most, new Vec3(0, 1, 0).applyQuaternion(hand).angleTo(UP) * DEGREES);
  }
  assert.ok(most < 16.5, `it bent ${most} degrees on its way`);
  near(hand.angleTo(to) * DEGREES, 0, 2, 'it came to its hold');
});

test('a hand let go of a high tap turns back the way its forearm goes, never by the half turn none makes', () => {
  // (turned over by the roll from how it hangs: 0 there, the palm back; a
  // quarter to the thumb up; a half to the palm out)
  for (const [left, way] of [[false, -1], [true, 1]]) {
    const rolled = (degrees) => new Quat().setFromAxisAngle(UP, (way * degrees) / DEGREES);
    const hand = rolled(209);
    const passed = [];
    for (let step = 0; step < 80; step++) {
      easeHand(hand, rolled(0), 0.12, 0.09, left);
      passed.push(way * 2 * Math.atan2(hand.y, hand.w) * DEGREES);
    }
    assert.ok(passed.some((degrees) => degrees > 80 && degrees < 100), 'its thumb came up on the way');
    near(passed.at(-1), 0, 1, 'it hangs again');
  }
});

test('a bunched cloth turns with his forearm where it asks for more of a turn than one has', () => {
  const hanging = new Quat();
  // (a right hand hung palm back: its thumb's side to his left, +x; a half turn over from there is past its end)
  const kept = turnWithin(new Vec3(-1, 0, 0), hanging, false);
  assert.ok(kept.x > -0.99 && Math.abs(kept.length() - 1) < 1e-9, 'turned back to within it');
  const ahead = new Vec3(0, 0, 1);
  assert.deepEqual(turnWithin(ahead.clone(), hanging, false).toArray(), ahead.toArray(), 'one within it as it lies');
});
