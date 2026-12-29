// A hand's pinch of a book by its spine (`pinch` in src/entities/models/hands.ts), its thumb brought from the near
// board round to the spine (its `spine`): as Brother Hollis lays a book on another, its thumb was 16 mm in the book
// below.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

/** the pinch he holds a book by (`PINCH`, `KNUCKLES` in src/world/scholarRounds.ts; m): the board before his palm, how
 *  far down his hand his knuckles are, and how far they're onto the board */
const BOARD = 0.015;
const KNUCKLES = 0.095;
const ON = 0.036;
/** how far his fingers slant from square to the spine (rad: `PINCH.slant`) */
const SLANT = 0.62;
/** how far across his hand the spine is END down it (m: `PINCH.thumb`) */
const AT = 0.02;
/** how far down his hand the spine is there (m), and how far past it his thumb's second bone ends (m: `PINCH.over`) */
const END = KNUCKLES - ON + AT * Math.tan(SLANT);
const OVER = 0.002;
const THICK = [0.026, 0.045, 0.07];
const STEPS = 60;
/** how far into the book a knuckle or its tip may go on the way round (m: as far as his grip of it,
 *  `GRAB.into`), and how far its pad may be off it at the end */
const INTO_MOST = 0.003;
const PAD_MOST = 0.002;
/** the most a joint may turn in a sixtieth of the way round (degrees: from dead straight a knuckle bends fast, and
 *  turned about, it is some 90 in one) */
const TURN_MOST = 20;
/** how far in from the spine his thumb's tip must be under a book it bears (m) */
const UNDER_LEAST = 0.01;
/** the thickest book it's to be so far under (m): under a tome his thumb's pad has the edge alone */
const BEARS_MOST = 0.055;

let host;
let api;
let hands;
let made;

before(async () => {
  host = await gameHost({ width: 640, height: 360 });
  api = await host.load('/src/engine/api/index.ts');
  hands = await host.load('/src/entities/models/hands.ts');
  made = [1, -1].map((side) => hands.jointedSide(side));
});
after(() => host?.close());

/** The thumb's knuckles and tip in the hand's own frame (its fingers down -y, its palm to -z). */
function thumbPoints(hand) {
  hand.vis.updateMatrixWorld(true);
  const { j, len } = hand.thumb;
  const points = j.map((joint) => joint.getWorldPosition(new api.Vec3()));
  points.push(j[2].localToWorld(new api.Vec3(0, -len[2], 0)));
  return points;
}

/** How far `point` is in from the book's spine, which slants across `hand` (m; less than 0: out past it). */
function pastSpine(hand, point) {
  const across = point.x * Math.sign(hand.thumb.j[0].position.x) - AT;
  return (-END - point.y) * Math.cos(SLANT) - across * Math.sin(SLANT);
}

/** How far `point`, a round of radius `round`, is into the book `hand` holds (m; less than 0: how far off it): past
 *  its spine, which slants across the hand, and between its boards. */
function intoBook(hand, point, round, thick) {
  const deep = Math.min(pastSpine(hand, point), -BOARD - point.z, point.z + BOARD + thick);
  return deep + round;
}

for (const thick of THICK.filter((each) => each <= BEARS_MOST)) {
  test(`his thumb is under a book ${thick * 1000} mm thick, not beside its spine`, () => {
    for (const hand of made) {
      hands.pinch(hand, BOARD, thick, END, 0, { slant: SLANT, at: AT, over: OVER });
      const tip = thumbPoints(hand)[3];
      const under = pastSpine(hand, tip);
      const off = -BOARD - thick - tip.z - hand.thumb.r;
      assert.ok(under > UNDER_LEAST, `its tip ${(under * 1000).toFixed(1)} mm in from the spine`);
      assert.ok(Math.abs(off) < PAD_MOST, `its pad ${(off * 1000).toFixed(1)} mm off the board`);
    }
  });
}

for (const thick of THICK) {
  test(`his thumb goes round to the spine of a book ${thick * 1000} mm thick, never through it`, () => {
    for (const hand of made) {
      const round = hand.thumb.r;
      let last = null;
      for (let step = 0; step <= STEPS; step++) {
        hands.pinch(hand, BOARD, thick, END, 0, { spine: step / STEPS, slant: SLANT, at: AT, over: OVER });
        const points = thumbPoints(hand);
        points.slice(1).forEach((point, n) => {
          const into = intoBook(hand, point, round, thick);
          assert.ok(into < INTO_MOST, `point ${n + 1} ${(into * 1000).toFixed(1)} mm in at ${step} of ${STEPS}`);
        });
        const turns = hand.thumb.j.map((joint) => joint.quaternion.clone());
        turns.forEach((turn, n) => {
          const by = last ? (turn.angleTo(last[n]) * 180) / Math.PI : 0;
          assert.ok(by < TURN_MOST, `joint ${n} turned ${by.toFixed(1)} degrees at ${step} of ${STEPS}`);
        });
        last = turns;
      }
      const tip = thumbPoints(hand)[3];
      const pad = intoBook(hand, tip, round, thick);
      assert.ok(Math.abs(pad) < PAD_MOST, `its pad ${pad} m off the spine`);
      assert.ok(tip.z - round > -BOARD - thick - PAD_MOST, 'its tip is below the book, in the one it lies on');
    }
  });
}
