// The ward's upper floor as its map shows it: the walls' walk all the way round with its battlements, its towers (the open
// ones' flags, the others' slate cones), the gatehouse, the garden gate's tower, the turrets of the winding stairs, and the
// keep's roof within its own walk. Seen from the yard too, being its outline; bright over a dimmed yard once he's up there.
import {
  byWall, GATE, GATE_AT, KEEP, outwardAt, POSTERN, POSTERN_AT, RING, RISES, ROOFED, SPIRALS, STEP, STRETCHES, TOWER, TURRET, WALLS, type Frame, type Spot,
} from '../../../data/castlePlan';
import { HATCH, OPEN_TOPS, SLATED, topSteps } from '../../../data/castleRoof';
import { disc, tone } from '../../../ui/minimapPropKit';
import { mulberry } from '../../../util';
import { BEACON } from '../keepRoof';
import { battlements, boxed, circle, cone, crowned, INK, inPlace, lined, outlined, slope, standing, steps, stonesOf, through, type Ctx, type Metre } from './ink';

/** how far the walls' tops reach out over the ravine and in over the yard (m from their middle) */
const TOP = { out: WALLS.thick / 2 + 0.42, in: WALLS.thick / 2 + 0.12 };

const at = ({ x, z }: Frame): Spot => [x, z];
/** The top of the `nth` stretch. */
const wallShape = (nth: number): Path2D => through([
  at(byWall(nth, 0, -TOP.out)), at(byWall(nth, STRETCHES[nth], -TOP.out)), at(byWall(nth, STRETCHES[nth], TOP.in)), at(byWall(nth, 0, TOP.in)),
]);

/** What's stood on of the keep's roof: the walk round its slates, and its open turrets. */
export function roofShapes(): Path2D[] {
  const { half, deep, turret } = KEEP, slates = SLATED;
  const [north, south] = [slates.z - slates.deep - slates.over, slates.z + slates.deep + slates.over];
  const [out, back] = [half + 0.4, deep + 0.4];
  const at = (x0: number, z0: number, x1: number, z1: number): Path2D => boxed(KEEP.x + x0, KEEP.z + z0, KEEP.x + x1, KEEP.z + z1);
  return [
    at(-out, -back, out, north), at(-out, south, out, back), at(-out, north, -slates.half, south), at(slates.half, north, out, south),
    ...OPEN_TOPS.map(({ sx, sz }) => circle(turret.r + 0.34, KEEP.x + sx * turret.x, KEEP.z + sz * turret.z)),
  ];
}
/** The walls: their walk, their towers and their gates. */
export function wallShapes(): Path2D[] {
  const post = new Path2D();
  post.addPath(boxed(-POSTERN.half, -POSTERN.deep, POSTERN.half, POSTERN.deep), new DOMMatrix().translate(POSTERN_AT.x, POSTERN_AT.z).rotate((-POSTERN_AT.turn * 180) / Math.PI));
  return [
    ...RING.map((_, nth) => wallShape(nth)), ...RING.flatMap(([x, z], nth) => (nth === GATE_AT ? [] : [circle(TOWER.r + TOWER.over, x, z)])), post,
    boxed(GATE.x - GATE.half, GATE.z - GATE.deep, GATE.x + GATE.half, GATE.z + GATE.deep),
    ...[-1, 1].map((side) => circle(GATE.drum.r + 0.3, GATE.x + side * GATE.drum.apart, GATE.drum.z)), ...SPIRALS.map(({ at: { x, z } }) => circle(TURRET.r + 0.3, x, z)),
  ];
}

/** One stretch's walk: its flags, its steps up to the towers, its battlements outside and its rail over the yard. */
function stretch(c: Ctx, metre: Metre, nth: number, flags: CanvasPattern): void {
  const long = STRETCHES[nth], { x, z, turn } = byWall(nth, 0);
  c.save();
  c.translate(x, z);
  // (its own x along the stretch, the yard to its -z)
  c.rotate(-turn + Math.PI);
  const walk = boxed(0, -TOP.in, long, TOP.out);
  c.fillStyle = flags;
  c.fill(walk);
  for (const { nth: on, foot, head } of RISES) if (on === nth) steps(c, metre, head, -TOP.in + 0.24, foot, TOP.out - 0.5, 'x', STEP.going * 2, INK.paleFlag);
  battlements(c, metre, [0, TOP.out - 0.25], [long, TOP.out - 0.25]);
  lined(c, [[0, -TOP.in + 0.12], [long, -TOP.in + 0.12]], 0.24, tone(INK.cream, 0.92));
  lined(c, [[0, -TOP.in], [long, -TOP.in]], 0.08, INK.edge);
  lined(c, [[0, TOP.out], [long, TOP.out]], 0.08, INK.edge);
  c.restore();
}

/** A round tower's top at a corner: flags in its battlements, or a cone of slates by the walk. */
function tower(c: Ctx, metre: Metre, nth: number, flags: CanvasPattern): void {
  const [x, z] = RING[nth], r = TOWER.r + TOWER.over;
  c.save();
  c.translate(x, z);
  standing(c, metre, circle(r), flags, 3);
  if (ROOFED.has(nth)) {
    const way = outwardAt(nth);
    crowned(c, metre, r, 0.42);
    cone(c, metre, TOWER.upper + 0.55, Math.sin(way) * TOWER.set, Math.cos(way) * TOWER.set, 5);
  } else {
    for (const ring of [1.1, 2.1]) outlined(c, metre, circle(ring), 0.05, INK.joint);
    crowned(c, metre, r);
  }
  c.restore();
}

/** The gatehouse and its two drums, the garden gate's tower, and the winding stairs' turrets. */
function* gates(c: Ctx, metre: Metre, flags: CanvasPattern): Generator<void> {
  const { x, z, half, deep, drum } = GATE;
  for (const side of [-1, 1]) {
    c.save();
    c.translate(x + side * drum.apart, drum.z);
    standing(c, metre, circle(drum.r + 0.3), flags, 3);
    crowned(c, metre, drum.r + 0.3);
    c.restore();
  }
  yield;
  const house = boxed(x - half, z - deep, x + half, z + deep);
  standing(c, metre, house, flags, 3);
  battlements(c, metre, [x - half, z + deep - 0.25], [x + half, z + deep - 0.25]);
  battlements(c, metre, [x - half, z - deep + 0.25], [x + half, z - deep + 0.25]);
  // (the way through under it, its arch's stones at either end)
  for (const end of [z - deep, z + deep]) lined(c, [[x - 1.9, end], [x + 1.9, end]], 0.5, tone(INK.stone, 0.62));
  yield;
  inPlace(c, POSTERN_AT, () => {
    standing(c, metre, boxed(-POSTERN.half, -POSTERN.deep, POSTERN.half, POSTERN.deep), flags, 2.4);
    for (const end of [-1, 1]) battlements(c, metre, [-POSTERN.half, end * (POSTERN.deep - 0.25)], [POSTERN.half, end * (POSTERN.deep - 0.25)]);
    for (const end of [-1, 1]) lined(c, [[-1.2, end * POSTERN.deep], [1.2, end * POSTERN.deep]], 0.45, tone(INK.stone, 0.6));
  });
  for (const { at: turret } of SPIRALS) cone(c, metre, TURRET.r + 0.3, turret.x, turret.z, 4);
}

/** The keep's roof: the walk round it, its slates between its gables, its turrets, its beacon and the hatch down. */
function* keepTop(c: Ctx, metre: Metre): Generator<void> {
  const { half, deep, turret } = KEEP;
  c.save();
  c.translate(KEEP.x, KEEP.z);
  const flags = stonesOf(c, metre, INK.walk, 0.7, { seed: 61, spread: 0.09 });
  const top = boxed(-half - 0.4, -deep - 0.4, half + 0.4, deep + 0.4);
  yield;
  standing(c, metre, top, flags, 9);
  yield;
  battlements(c, metre, [-half, deep + 0.1], [half, deep + 0.1], 0.6);
  battlements(c, metre, [-half, -deep - 0.1], [half, -deep - 0.1], 0.6);
  battlements(c, metre, [-half - 0.1, -deep], [-half - 0.1, deep], 0.6);
  battlements(c, metre, [half + 0.1, -deep], [half + 0.1, deep], 0.6);
  for (const one of OPEN_TOPS) {
    const { x, head, foot } = topSteps(one);
    steps(c, metre, x - 0.7, head, x + 0.7, foot, 'z', STEP.going * 2, INK.paleFlag);
  }
  yield;
  yield* slates(c, metre);
  yield;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    c.save();
    c.translate(sx * turret.x, sz * turret.z);
    standing(c, metre, circle(turret.r + 0.34), flags, 3);
    if (OPEN_TOPS.some((one) => one.sx === sx && one.sz === sz)) {
      outlined(c, metre, circle(1.3), 0.05, INK.joint);
      crowned(c, metre, turret.r + 0.34);
    } else cone(c, metre, turret.r + 0.24, 0, 0, 5);
    c.restore();
  }
  yield;
  // (the beacon, laid and never lit; and the hatch's steps down to the watch room)
  c.save();
  c.translate(0, BEACON);
  standing(c, metre, circle(1.5), INK.cream, 0.6);
  standing(c, metre, circle(1.02), INK.stone, 1);
  disc(c, 0, 0, 0.72, INK.iron);
  for (const turn of [0.4, 1.4, 2.5]) lined(c, [[-Math.cos(turn) * 0.6, -Math.sin(turn) * 0.6], [Math.cos(turn) * 0.6, Math.sin(turn) * 0.6]], 0.2, INK.oak);
  c.restore();
  c.fillStyle = '#1c1510';
  c.fill(boxed(HATCH.x - HATCH.half, HATCH.z - HATCH.deep, HATCH.x + HATCH.half, HATCH.z + HATCH.deep));
  steps(c, metre, HATCH.x - HATCH.half, HATCH.z - HATCH.deep, HATCH.x + HATCH.half, HATCH.z + HATCH.deep * 0.4, 'z', 0.4, INK.oak);
  outlined(c, metre, boxed(HATCH.x - HATCH.half - 0.1, HATCH.z - HATCH.deep, HATCH.x + HATCH.half + 0.1, HATCH.z + HATCH.deep), 0.14, INK.cream);
  c.restore();
}

/** Its slates: the south slope in the light and the north in the shade, a gable at each end, dormers and chimneys. */
function* slates(c: Ctx, metre: Metre): Generator<void> {
  const { half, deep, z, over } = SLATED;
  c.save();
  c.translate(0, z);
  standing(c, metre, boxed(-half, -deep - over, half, deep + over), INK.slateDark, 7);
  slope(c, metre, -half + 0.3, 0, half - 0.3, -deep - over, INK.slate, 0, 20, 1.12);
  yield;
  slope(c, metre, -half + 0.3, 0, half - 0.3, deep + over, INK.slate, 0, 21, 0.84);
  yield;
  lined(c, [[-half, 0], [half, 0]], 0.3, '#9aa6b4');
  for (const side of [-1, 1]) {
    standing(c, metre, boxed(side * half - 0.35, -deep - 0.35, side * half + 0.35, deep + 0.35), INK.cream, 0.8);
    for (let step = 1; step < 7; step++) for (const way of [-1, 1]) {
      const line = way * (1 - step / 7) * (deep + 0.35);
      lined(c, [[side * half - 0.35, line], [side * half + 0.35, line]], 0.07, 'rgba(60,48,32,.6)');
    }
  }
  for (const x of [-7.6, 0, 7.6]) {
    // (a dormer: two small slopes meeting over its window)
    for (const side of [-1, 1]) {
      const wing = through([[x, 3.2], [x + side * 1.15, 5.2], [x + side * 1.15, 7.1], [x, 7.1]]);
      standing(c, metre, wing, tone(INK.slate, side < 0 ? 1.25 : 0.72), 0.9);
    }
    lined(c, [[x - 1, 7.15], [x + 1, 7.15]], 0.24, INK.cream);
  }
  const rng = mulberry(8);
  for (const [x, line, pots] of [[-10, -3.4, 2], [3.8, -4.4, 3], [10.2, 2.6, 2]] as const) {
    const wide = pots * 0.62 + 0.4;
    standing(c, metre, boxed(x - wide / 2, line - 0.55, x + wide / 2, line + 0.55), INK.cream, 1.6);
    for (let k = 0; k < pots; k++) disc(c, x + (k - (pots - 1) / 2) * 0.62, line, 0.2, rng() < 0.5 ? '#2a1c14' : '#38241a');
  }
  c.restore();
}

/** All of the upper floor, or all but the keep's roof (`opened`). */
export function* paintWalls(c: Ctx, metre: Metre, opened = false): Generator<void> {
  const flags = stonesOf(c, metre, INK.walk, 0.62, { seed: 60 });
  c.lineJoin = 'round';
  // (its shade on the yard and the ravine first, under all of it)
  for (let nth = 0; nth < RING.length; nth++) {
    if (nth % 5 === 4) yield;
    standing(c, metre, wallShape(nth), INK.walk, 5);
  }
  for (let nth = 0; nth < RING.length; nth++) {
    if (nth % 4 === 0) yield;
    stretch(c, metre, nth, flags);
  }
  for (let nth = 0; nth < RING.length; nth++) {
    if (nth % 4 === 0) yield;
    if (nth !== GATE_AT) tower(c, metre, nth, flags);
  }
  yield;
  yield* gates(c, metre, flags);
  yield;
  if (!opened) yield* keepTop(c, metre);
  yield;
}
