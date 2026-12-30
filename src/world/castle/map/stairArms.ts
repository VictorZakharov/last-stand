// The great stair on the maps of the keep's two lower floors (keepFloors.ts). The engine's picture of the hall is cut under its
// landing and its two sweeping flights, which were a thin hoop on bare flags; and from the galleries they lay in the dark of
// the hall below, a rug ending at an edge. Drawn on the hall's floor, and told from what's under the galleries on theirs.
import { HALL, INSIDE, KEEP_PLACES, STAIR, SWEEP, SWEEP_LONG, sweepSpot, UPPER } from '../../../data/castleKeep';
import type { Spot } from '../../../data/castlePlan';
import { tone } from '../../../ui/minimapPropKit';
import { boxed, circle, INK, lined, outlined, standing, through, type Ctx, type Metre } from './ink';

const LOOK = {
  step: '#c0ab7e', joint: 'rgba(40,30,18,.6)', carpet: '#212439', hem: '#7e2f22', thread: '#c08a48', edge: 'rgba(10,8,6,.92)', rail: '#d8cdb3',
  gilt: '#cf9a58', cushion: '#3f649c',
} as const;
/** the carpet's half width on the flight up to the landing and on each arm, and its hem's (m) */
const CARPET = { flight: 0.9, arm: 0.75, hem: 0.19 } as const;
/** its lozenges: how far apart, half their length and half their width, and the small knots between them (m) */
const WOVEN = { apart: 1.3, long: 0.42, wide: 0.36, knot: 0.07, aside: 0.3 } as const;
/** the height the picture of the hall is cut at is so many steps up the first flight, which are drawn on from there */
const PICTURED = 10;
/** the arms' balustrade on their inner edge: how wide, and how far in from the edge its middle is (m) */
const RAIL = { wide: 0.4, in: 0.14 } as const;
/** the empty seat on the landing under its canopy: half its width and its depth (m) */
const SEAT = { half: 0.95, deep: 0.55 } as const;

type Spots = [x: number, z: number][];
/** The spots along an arm `from` the turn's middle, from the landing up to the gallery. */
const alongArm = (from: number, n = 24): Spots => Array.from({ length: n + 1 }, (_, k) => sweepSpot((k / n) * SWEEP_LONG, from));

/** One arm from above, the east one: from its inner edge out to the walls it's built against. */
const armShape = (): Path2D => through([
  ...alongArm(SWEEP.inner), [HALL.half, UPPER.north], [HALL.half, -INSIDE.z], [SWEEP.x, -INSIDE.z],
]);

/** `draw` for each arm, the west one turned over. */
function eachArm(c: Ctx, draw: () => void): void {
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    draw();
    c.restore();
  }
}

/** Each step of an arm in turn, as `ink` has it by how far up it is (0 at the landing). */
function treads(c: Ctx, ink: (up: number) => string): void {
  // (out past the walls' corner: the arm's own shape cuts it)
  const past = Math.hypot(HALL.half, INSIDE.z);
  for (let k = 0; k < SWEEP.steps; k++) {
    const [from, to] = [k, k + 1].map((step) => (step / SWEEP.steps) * SWEEP_LONG);
    c.fillStyle = ink(k / SWEEP.steps);
    c.fill(through([sweepSpot(from, 0.5), sweepSpot(from, past), sweepSpot(to, past), sweepSpot(to, 0.5)]));
  }
}
/** The line of an arm's every step, over its carpet. */
function risers(c: Ctx): void {
  for (let k = 0; k <= SWEEP.steps; k++) {
    const along = (k / SWEEP.steps) * SWEEP_LONG;
    lined(c, [sweepSpot(along, SWEEP.inner), sweepSpot(along, HALL.half)], 0.07, LOOK.joint);
  }
}

/** The carpet up a flight, `half` wide each side of the line `at` gives by how far along it and how far aside, as the hall's runner is
 *  woven: a hem, a thread in from it, lozenges down the middle. Flat, it was a patch on the end of that one. */
function woven(c: Ctx, at: (along: number, aside: number) => Spot, from: number, to: number, half: number): void {
  const middle = Array.from({ length: 25 }, (_, k) => at(from + ((to - from) * k) / 24, 0)), { hem } = CARPET;
  for (const [wide, ink] of [[half, LOOK.hem], [half - hem + 0.05, LOOK.thread], [half - hem, LOOK.carpet]] as const) lined(c, middle, wide * 2, ink);
  const { apart, long, wide, knot, aside } = WOVEN, count = Math.max(1, Math.round((to - from) / apart)), each = (to - from) / count;
  const lozenge = (along: number, share: number): Path2D => through([
    at(along - long * share, 0), at(along, wide * share), at(along + long * share, 0), at(along, -wide * share),
  ]);
  for (let k = 0; k < count; k++) {
    const along = from + (k + 0.5) * each;
    for (const [share, ink] of [[1, LOOK.thread], [0.84, LOOK.hem], [0.46, LOOK.carpet], [0.26, LOOK.thread]] as const) {
      c.fillStyle = ink;
      c.fill(lozenge(along, share));
    }
    if (k) for (const side of [-aside, 0, aside]) c.fill(circle(knot, ...at(from + k * each, side)));
  }
}

/** The stair as it goes up from the hall's floor: the last steps to its landing, the seat there, and its two arms, each step
 *  lighter than the one under it. */
export function stairUp(c: Ctx, metre: Metre): void {
  const top = STAIR.head, cut = top + (STAIR.steps - PICTURED) * STAIR.run;
  const landing = boxed(-SWEEP.x, -INSIDE.z, SWEEP.x, top);
  c.fillStyle = LOOK.step;
  c.fill(landing);
  c.fill(boxed(-STAIR.half, top, STAIR.half, cut));
  // (over a hand's breadth of the picture's own, or the floor shows in between)
  woven(c, (z, x) => [x, z], KEEP_PLACES.seat[1] + SEAT.deep, cut + 0.1, CARPET.flight);
  for (let z = top; z < cut + 0.05; z += STAIR.run) lined(c, [[-STAIR.half, z], [STAIR.half, z]], 0.07, LOOK.joint);
  eachArm(c, () => {
    const shape = armShape();
    c.save();
    c.clip(shape);
    treads(c, (up) => tone(LOOK.step, 0.74 + 0.36 * up));
    woven(c, (along, aside) => sweepSpot(along, SWEEP.r + aside), 0, SWEEP_LONG, CARPET.arm);
    risers(c);
    c.restore();
    outlined(c, metre, shape, 0.1, LOOK.edge);
    // (as wide as the balustrade's own foot in the picture, which stood beside it)
    lined(c, alongArm(SWEEP.inner - RAIL.in), RAIL.wide + 0.14, LOOK.edge);
    lined(c, alongArm(SWEEP.inner - RAIL.in), RAIL.wide, LOOK.rail);
  });
  const [x, z] = KEEP_PLACES.seat;
  standing(c, metre, boxed(x - SEAT.half, z - SEAT.deep, x + SEAT.half, z + SEAT.deep, 0.12), LOOK.gilt, 1.4, 0.1);
  c.fillStyle = LOOK.cushion;
  c.fill(boxed(x - SEAT.half + 0.2, z - SEAT.deep + 0.2, x + SEAT.half - 0.2, z + SEAT.deep - 0.2, 0.06));
}

/** `well` less the arms, which come up out of it to the galleries. */
export function besideArms(well: Path2D): Path2D {
  const shape = new Path2D(well);
  for (const side of [1, -1]) shape.addPath(armShape(), new DOMMatrix([side, 0, 0, 1, 0, 0]));
  return shape;
}

/** The arms as they go down from the galleries: their picture darker by each step, and the galleries' `rail` on down them. */
export function stairDown(c: Ctx, rail: string): void {
  eachArm(c, () => {
    c.save();
    c.clip(armShape());
    treads(c, (up) => `rgba(10,14,20,${(0.62 * (1 - up)).toFixed(3)})`);
    risers(c);
    c.restore();
    lined(c, alongArm(SWEEP.inner), 0.34, INK.edge);
    lined(c, alongArm(SWEEP.inner), 0.16, rail);
  });
}
