// What the pose studio calls wrong with a strike (strikeFaults.ts): each fault planted once, and a clean strike let by.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  facingFault, ForearmTurn, HeadFlow, TrunkFlow, TrunkTurn, turnedFrom, WeaponWay, wristFault, type Point2, type Point3,
} from '../strikeFaults.ts';

/** before any blow, and as one is struck */
const RAISED = 0.3;
const STRUCK = 0.9;

/** The faults of a weapon drawn at each of `places` in turn. */
function faultsOf(places: Point2[], beat: number): string[] {
  const way = new WeaponWay();
  return places.map((at) => way.step(at, beat)).filter((fault) => fault !== undefined);
}

const across = (from: number, by: number, steps: number): Point2[] =>
  Array.from({ length: steps }, (_, k) => [from + by * k, 0]);

test('a weapon that crosses the view evenly is let by, however fast', () => {
  assert.deepEqual(faultsOf(across(-0.9, 0.3, 7), RAISED), []);
});

test('one drawn elsewhere for a step jumps', () => {
  const places = across(-0.2, 0.02, 9);
  places[4] = [0.5, 0.4];
  assert.match(faultsOf(places, RAISED)[0], /weapon jumps/);
});

test('a blow may start and stop at once, and what is out of view is nobody\'s jump', () => {
  assert.deepEqual(faultsOf([[0, 0], [0, 0], [0.5, 0], [0.5, 0]], STRUCK), []);
  assert.deepEqual(faultsOf([[3, 0], [3, 0], [4, 0], [4, 0]], RAISED), []);
});

test('the head carries on across a join, a reversal at equal speed jumps, and impact can stop it', () => {
  const head = new HeadFlow();
  head.step([0, 0, 0], 1.84);
  head.step([0, 0.1, 0], 1.93);
  assert.equal(head.step([0, 0.2, 0], 1.99), undefined);
  assert.match(head.step([0, 0.1, 0], 0.03)!, /head jumps 20 cm/);
  assert.equal(head.step([0, 0.3, 0], STRUCK), undefined);
});

test('a wrist past what a grip bends is a fault until the blow has landed', () => {
  assert.equal(wristFault(30, 20, RAISED), undefined);
  assert.match(wristFault(40, 30, RAISED)!, /wrist bent 50/);
  assert.equal(wristFault(40, 30, 1.2), undefined);
});

test('a trunk that turns evenly is let by, one that snaps round is not', () => {
  const trunk = new TrunkTurn();
  assert.deepEqual([3, 4, 5].map((by) => trunk.step(by, RAISED)), [undefined, undefined, undefined]);
  assert.match(trunk.step(14, RAISED)!, /trunk jerks 9/);
});

/** a forearm's range (degrees) */
const RANGE = [-90, 90] as const;

test('a forearm at the end of its range is let by', () => {
  const turn = new ForearmTurn();
  [-90, 40, 92].forEach((degrees, k) => turn.step(k, degrees, RANGE, STRUCK));
  assert.equal(turn.take(), undefined);
});

test('one wrung past it is said once a blow, at its most, whichever way it is wrung', () => {
  const turn = new ForearmTurn();
  [100, -165, 120].forEach((degrees, k) => turn.step(k, degrees, RANGE, STRUCK));
  assert.deepEqual(turn.take(), { at: 1, said: 'forearm turned 75 degrees past its range at beat 0.90' });
  assert.equal(turn.take(), undefined);
});

/** the way to the foe, and a haft held up and laid back from it */
const FOE: Point3 = [0, 0, 1];
const LAID_BACK: Point3 = [0, Math.SQRT1_2, -Math.SQRT1_2];

test('a head whose either face looks at the foe is let by, however far the haft is laid back', () => {
  for (const side of [1, -1]) {
    const turned = turnedFrom(LAID_BACK, [0, side * Math.SQRT1_2, side * Math.SQRT1_2], FOE);
    assert.ok(turned < 1, `${turned} degrees`);
    assert.equal(facingFault('overhead', turned), undefined);
  }
});

test('a maul held up broadside to its foe is said', () => {
  const turned = turnedFrom(LAID_BACK, [1, 0, 0], FOE);
  assert.match(facingFault('overhead', turned)!, /overhead held with its head turned 90 degrees/);
});

test('a trunk frozen as the next cut begins is said, one that turns on is not', () => {
  const read = (turns: number[]) => {
    const flow = new TrunkFlow();
    const beats = [1.8, 1.9, 1.98, 0.06, 0.14, 0.22, 0.3];
    return turns.map((by, k) => flow.step(by, beats[k])).filter(Boolean);
  };
  assert.match(read([3, 3, 3.3, 0, 0.1, 0.8, 2])[0]!, /freezes as the cut ends/);
  assert.deepEqual(read([3, 3, 3.3, 3, 2.6, 2, 2]), []);
});
