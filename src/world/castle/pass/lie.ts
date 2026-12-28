// How the land lies round the castle: the level top of its crag, the ditch before its gate, the valley the crag falls to with
// a stream down it and a tarn under the west walls, and the mountains all round that. Two roads leave the gate: the north
// road the Marshal rode out by and the merchant comes in by, behind a ridge, round the garden, over the stream and up the far
// side; and the pass road, which forks off it down and away to the south till the slide that took it this spring. Heights are
// the lower ward's (m). Plain numbers, for a worker.
import { alongLine, COURT, type Spot } from '../../../data/castlePlan.ts';
import { valueNoise3 } from '../../../core/patterns.ts';
import { depthIn } from '../plots.ts';
import { PASS_ROAD as WAY_IN } from '../wayIn.ts';
import { Course, smoothed, type Beside } from './lines.ts';
import { eased, noiseAt, ridgesAt } from './noise.ts';

/** the middle of the castle's land, the ring and its garden (m): the mountains stand round it */
export const LAND = { x: 13, z: -14 };
/** how far out the land goes (m): the camera draws 300 m, and he stands as far as 50 m from its middle */
export const EDGE = 244;

/** how far out the crag's top is level, for what stands on it, and how far on from there it's rolling in full (m) */
const LEVEL = 50, ROLLS = 26;
/** the ditch's middle line, how far each side of it its banks go, and how deep it's dug (m) */
export const DITCH = {
  line: [[-33, 23], [-16, 31.6], [-2, 38], [7, 39.6], [16, 38], [27, 31], [38, 14], [50, 6], [61, 2.6], [74, -10]] as readonly Spot[],
  half: 5.2, deep: 3.4,
};
/** the level ground on top of the crag: past its edge it falls away, sheer on the north and the west, and by a long green
 *  slope the way the roads go down */
const TOP: readonly Spot[] = [[-41, -8], [-42.5, -41], [-31, -60], [-12, -63], [8, -64], [30, -60.5], [40, -49], [54, -44.5], [66, -40], [78, -30], [84, -10],
  [80, 14], [66, 36], [46, 56], [22, 66], [-4, 62], [-26, 48], [-36, 28], [-38, 12]];
/** how far down the valley is, and how far out from the top's edge the ground is all the way down: sheer, and by the slope (m) */
const FALL = { deep: 17, sheer: 19, slope: 58 };
/** where the mountains begin to rise and how high they'd stand at the land's edge (m) */
const RISE = { from: 98, high: 112, least: 0.26, wide: 118 };

/** the ridge between the road and the walls, which the cart comes out from behind (from the walls and the keep's roof it would
 *  come out of the air): its crest's line, how high it stands along that, and how far down its sides go (m) */
const KNOLL = { line: [[14.5, 53.5], [20, 54.5], [28, 53], [37, 51.5], [47, 47], [55, 42]] as readonly Spot[], highs: [3.6, 7, 7.4, 5.4, 3.4, 0.6], side: 12 };
/** how high the ridge stands at a spot (m) */
export function knollAt(x: number, z: number): number {
  if (x < 0 || x > 70 || z < 28 || z > 68) return 0;
  // (its foot and its crest wander: drawn true, it was an upturned bowl)
  const [warpX, warpZ] = [x + noiseAt(x * 0.13, z * 0.13, 61) * 7, z + noiseAt(x * 0.13, z * 0.13, 62) * 5];
  const { along, off } = alongLine(KNOLL.line, warpX, warpZ);
  let [left, k] = [along, 0];
  for (; k < KNOLL.line.length - 2; k++) {
    const long = Math.hypot(KNOLL.line[k + 1][0] - KNOLL.line[k][0], KNOLL.line[k + 1][1] - KNOLL.line[k][1]);
    if (left <= long) break;
    left -= long;
  }
  const long = Math.hypot(KNOLL.line[k + 1][0] - KNOLL.line[k][0], KNOLL.line[k + 1][1] - KNOLL.line[k][1]);
  const crest = KNOLL.highs[k] + (KNOLL.highs[k + 1] - KNOLL.highs[k]) * Math.min(1, left / long);
  return crest * eased(1 - off / KNOLL.side) * (1 + noiseAt(x * 0.22, z * 0.22, 63) * 0.3);
}
/** the way in as the cart's spline draws it, a little inside its points */
const DRAWN_IN = WAY_IN.map(([x, z], k): Spot => {
  const [before, after] = [WAY_IN[k - 1], WAY_IN[k + 1]];
  return before && after ? [(before[0] + 4 * x + after[0]) / 6, (before[1] + 4 * z + after[1]) / 6] : [x, z];
});
/** the pass road: over the bridge, then off to the south down the slope and away through the valley */
const PASS_ROAD: readonly Spot[] = [[7, 27], [7, 34], [7, 44], DRAWN_IN[4], DRAWN_IN[3], [10.6, 62], [13, 69], [20, 76], [31, 80.5], [44, 82], [57, 86], [67, 94], [70, 107], [64, 119], [53, 129], [46, 141], [47, 155],
  [57, 167], [70, 177], [77, 190], [74, 206]];
/** the north road, from the far crest to where the pass road leaves it (that way on, what lies between the two is on the left
 *  of both) */
const NORTH_ROAD: readonly Spot[] = [[30, -224], [36, -208], [52, -197], [66, -188], [58, -178], [40, -174], [24, -168], [30, -156], [48, -151], [66, -147], [72, -137],
  [62, -128], [55, -117], [58, -104], [68, -90], [82, -74], [93, -56], [97, -34], [95, -10], [88, 14], [76, 36], [63, 51], [49, 60], [36, 62.4], ...DRAWN_IN.slice(0, 4)];
/** the stream, from the falls in the north-east round the crag's foot and out by the south-west */
const STREAM: readonly Spot[] = [[152, -136], [138, -122], [120, -116], [104, -104], [88, -102], [74, -100], [62, -98], [46, -100], [28, -97], [8, -96], [-12, -96], [-32, -90],
  [-50, -78], [-62, -62], [-70, -44], [-76, -26], [-79, -6], [-77, 14], [-70, 34], [-66, 54], [-68, 74], [-78, 94], [-86, 114], [-84, 136], [-92, 158], [-108, 180], [-122, 204]];
/** the tarn the stream fills under the west walls: its middle, how far it reaches (m) */
export const TARN = { x: -92, z: -18, wide: 21, long: 34 };

/** the ways through the mountains: how high the ground between them has come by the land's edge (m), and how far from the
 *  road's middle its floor goes and the mountains stand at their full height again. The stream leaves by a valley of its own:
 *  by its banks alone it was a slot 100 m deep, a strip of sky between two flat walls. */
const PASSES = [{ road: PASS_ROAD, up: 5 }, { road: NORTH_ROAD, up: 46 }, { road: STREAM.slice(-9), up: 2 }];
const THROUGH = { floor: 7, sides: 46 };
/** what came down on the pass road this spring: its middle, and how far it lies along the road, across it, and how high (m) */
export const SLIDE = { x: 66.5, z: 95, along: 10, across: 15, high: 3.6 };

/** the diggers' camp: how far down the pass road its bar is (m), and what stands by the road past it, straight on from the gate,
 *  where its roof and the walls' walk see them. Nothing grows within `clear` m of one. */
export const DIGGERS = {
  bar: 43, clear: 4.4,
  tent: { x: 8.8, z: 75.4 }, stone: { x: 18.8, z: 70 }, cart: { x: 14, z: 78.4 }, earth: { x: 20.4, z: 82.4 }, timber: { x: 6.4, z: 68.4 },
};

/** the ground levelled for what's built on it: its middle, how high it's levelled, how far out it's level, and how far on it's
 *  graded to the land (m) */
export const FARM = { x: 170, z: -5, high: 5, level: 14, graded: 20 };
export const WATCH = { x: 106, z: -159, high: 28, level: 4.5, graded: 9 };

/** how far each of them is asked about (m) */
const REACH = 16;
/** half how wide each road's made ground is, and how far on from it the ground is cut or banked to it (m) */
export const ROAD = { half: 2.1, bank: 11 };
/** half how wide the stream's bed is, how far its banks go on from it, and how deep it lies in the valley (m) */
export const BED = { half: 2.2, bank: 7, deep: 1.5 };

/** how far past the top's edge a spot is, wandering a little (m) */
const pastTop = (x: number, z: number): number => -depthIn(TOP, x, z) + (valueNoise3(x * 0.16, 3.7, z * 0.16, 23) - 0.5) * 4;

/** how sheer the crag is at a spot: 1 on the north and the west, 0 down the roads' slope */
const sheerAt = (x: number, z: number): number => {
  // (sheer from the south-west corner round by the north to the garden's far end)
  const way = Math.atan2(x - LAND.x, -(z - LAND.z));
  return eased((0.98 - way) / 0.3) * eased((way + 2.5) / 0.3);
};

/** How far down the crag a spot is: 0 on its top to 1 on the valley's floor. */
export function fallenAt(x: number, z: number): number {
  const past = pastTop(x, z);
  if (past <= 0) return 0;
  const sheer = sheerAt(x, z);
  const steep = 1 - (1 - Math.min(1, past / FALL.sheer)) ** 2.4;
  return sheer * steep + (1 - sheer) * eased(past / FALL.slope);
}

/** The tarn at a spot: 1 in its middle, 0 at its shore, less than 0 outside. */
export const inTarn = (x: number, z: number): number => 1 - Math.hypot((x - TARN.x) / TARN.wide, (z - TARN.z) / TARN.long)
  + noiseAt(x * 0.045, z * 0.045, 71) * 0.22;

/** the ways through, a point every few metres, for how far from one a spot is */
const WAYS = PASSES.map(({ road, up }) => ({ up, line: smoothed(road).filter(([x, z], k) => k % 3 === 0 && Math.hypot(x - LAND.x, z - LAND.z) > 84) }));

/** The way through nearest a spot: how much of the mountains stands there, 0 to 1, and how high its floor has come. */
function throughAt(x: number, z: number): { stands: number; up: number } {
  let [near, up] = [Infinity, 0];
  for (const way of WAYS) {
    for (const [wayX, wayZ] of way.line) {
      const off = (x - wayX) ** 2 + (z - wayZ) ** 2;
      if (off < near) [near, up] = [off, way.up];
    }
  }
  return { stands: eased((Math.sqrt(near) - THROUGH.floor) / THROUGH.sides), up };
}

/** How high the land would lie with no road and no stream on it. */
function rawHigh(x: number, z: number): number {
  const out = Math.hypot(x - LAND.x, z - LAND.z);
  const share = eased((out - LEVEL) / ROLLS);
  const level = COURT * eased((7 - z) / 8) - 0.03;
  const roll = share * ((valueNoise3(x * 0.045, 2.2, z * 0.045, 21) - 0.42) * 6 + (valueNoise3(x * 0.13, 5.1, z * 0.13, 22) - 0.5) * 1.3);
  let high = level + roll + knollAt(x, z) - fallenAt(x, z) * FALL.deep;
  if (out > RISE.from - 20) {
    const [warpX, warpZ] = [noiseAt(x * 0.011, z * 0.011, 51) * 26, noiseAt(x * 0.011, z * 0.011, 52) * 26];
    const from = RISE.from + noiseAt(x * 0.017, z * 0.017, 53) * 22;
    const up = Math.min(1, Math.max(0, (out - from) / (EDGE - from)));
    const ridges = ridgesAt((x + warpX) / RISE.wide, (z + warpZ) / RISE.wide, 60, 5);
    const through = throughAt(x, z);
    const stands = RISE.high * up ** 1.55 * (RISE.least + (1 - RISE.least) * ridges * 1.5);
    const floor = through.up * up ** 1.3;
    // (its faces broken into buttresses and gullies: smooth, its peaks were meringues)
    const broken = (ridgesAt((x + warpZ * 0.3) / 27, (z + warpX * 0.3) / 27, 90, 3) - 0.42) * eased((up - 0.08) / 0.4) * 21;
    high += floor + (stands + broken - floor) * through.stands + up * noiseAt(x * 0.06, z * 0.06, 57) * 3;
  }
  return high;
}

/** the least of the two heights with their join eased over `by` m */
const lesser = (a: number, b: number, by: number): number => {
  const share = Math.max(0, by - Math.abs(a - b)) / by;
  return Math.min(a, b) - share * share * by * 0.25;
};

/** the stream, its water falling the whole way */
export const stream = ((): Course => {
  const course = new Course(STREAM, REACH, rawHigh, 26, 9);
  const highs = course.highs;
  for (let k = 1; k < highs.length; k++) highs[k] = Math.min(highs[k], highs[k - 1] - 0.004);
  return course;
})();
/** how high the tarn's water stands (m) */
export const TARN_WATER = stream.beside(TARN.x + TARN.wide * 0.75, TARN.z).high - BED.deep + 0.55;
/** the road is level from the gate to past the ridge, as far as the cart goes on it: its wheels are at the ward's own height */
const CARTED: readonly Spot[] = [[31, 62.2], ...DRAWN_IN, [7, 27]];
const underCart = (x: number, z: number): number | undefined => (alongLine(CARTED, x, z).off < 2.5 ? 0 : undefined);
export const passRoad = new Course(PASS_ROAD, REACH, rawHigh, 14, 0.2, underCart);
export const northRoad = new Course(NORTH_ROAD, REACH, rawHigh, 16, 0.24, underCart);

const _stream: Beside = { off: 0, along: 0, high: 0 }, _pass: Beside = { off: 0, along: 0, high: 0 }, _north: Beside = { off: 0, along: 0, high: 0 };

/** Where the north road crosses the stream: the bridge's middle, the way the road goes over it, how high its deck lies there
 *  and how high the water under it (m). */
export const CROSSING = ((): { x: number; z: number; turn: number; deck: number; water: number } => {
  let [least, along] = [Infinity, 0];
  for (let k = 0; k < northRoad.long; k += 0.5) {
    const { x, z } = northRoad.at(k), off = Math.abs(stream.beside(x, z).off);
    if (off < least) [least, along] = [off, k];
  }
  const { x, z, high, dx, dz } = northRoad.at(along);
  return { x, z, turn: Math.atan2(dx, dz), deck: high + 1.75, water: stream.beside(x, z).high - BED.deep + 0.6 };
})();
/** how far each way the road climbs to its bridge (m) */
const CLIMBS = 21;

/** The road nearest a spot, `off` its own way (both roads have what lies between them on their left). */
export function roadBy(x: number, z: number, into: Beside = { off: Infinity, along: 0, high: 0 }): Beside {
  passRoad.beside(x, z, _pass);
  northRoad.beside(x, z, _north);
  return Object.assign(into, Math.abs(_pass.off) <= Math.abs(_north.off) ? _pass : _north);
}
const _road: Beside = { off: 0, along: 0, high: 0 };

/** How deep the slide lies at a spot, 0 to 1: its long side across the road. */
export function slidAt(x: number, z: number): number {
  const [dx, dz] = [x - SLIDE.x, z - SLIDE.z];
  if (Math.abs(dx) + Math.abs(dz) > 40) return 0;
  // (the road goes south-east there: along it, and up the slope it came down)
  const [along, across] = [(dx * 0.42 + dz * 0.9) / SLIDE.along, (dx * 0.9 - dz * 0.42 - 3) / SLIDE.across];
  return eased(1.12 - Math.hypot(along, across) + noiseAt(x * 0.2, z * 0.2, 77) * 0.22);
}

/** How near the ditch's dug banks a spot is, 0 to 1: bare earth and turf, no rock. */
export const dugAt = (x: number, z: number): number => 1 - eased((alongLine(DITCH.line, x, z).off - DITCH.half) / 2.5);

/** How high the land lies at a spot (m): the court's height by the garden and the north, the gate's in the south. */
export function landHigh(x: number, z: number): number {
  let high = rawHigh(x, z);
  stream.beside(x, z, _stream);
  const wet = Math.abs(_stream.off);
  if (wet < REACH) {
    const bed = _stream.high - BED.deep * (1 - eased((wet - BED.half * 0.4) / (BED.half * 1.5)));
    high += (Math.min(bed, high + 1) - high) * (1 - eased((wet - BED.half) / BED.bank));
  }
  const tarn = inTarn(x, z);
  if (tarn > -0.5) {
    const shore = TARN_WATER + 0.5 - Math.max(-0.35, tarn) * 7;
    high = high + (lesser(high, shore, 1.5) - high) * eased((tarn + 0.5) / 0.35);
  }
  for (const { x: midX, z: midZ, high: levelled, level: r, graded } of [FARM, WATCH]) {
    const out = Math.hypot(x - midX, z - midZ);
    if (out < r + graded) high += (levelled - high) * (1 - eased((out - r) / graded));
  }
  roadBy(x, z, _road);
  _road.high += 1.75 * eased(1.35 - Math.hypot(x - CROSSING.x, z - CROSSING.z) / (CLIMBS * 0.8));
  const off = Math.abs(_road.off);
  if (off < REACH) {
    // (cut into the ridge's foot: graded as gently as elsewhere, it took the ridge's height away from before the cart)
    const made = 1 - eased((off - ROAD.half) / (ROAD.bank - 6 * Math.min(1, knollAt(x, z) / 3)));
    // (over the stream on its bridge: the bed goes on under it)
    const overWater = eased((wet - BED.half - 1.5) / 3);
    high += (_road.high - high) * made * overWater;
  }
  high += SLIDE.high * slidAt(x, z);
  const { off: fromDitch } = alongLine(DITCH.line, x, z);
  if (fromDitch < DITCH.half) high -= DITCH.deep * eased(1.25 - (1.25 * fromDitch) / DITCH.half);
  return high;
}
