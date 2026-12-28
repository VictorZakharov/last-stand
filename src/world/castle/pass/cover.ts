// What covers the land round the castle at a spot: woods in drifts up the valley's sides, thinning to the tree line, and
// meadow between them, clear of the roads, the stream and the ground before the walls, which any castle keeps bare. Plain
// numbers, for a worker.
import { byFountain, GARDEN_LINE, RAIL_LINE } from '../../../data/castleGarden.ts';
import { alongLine, fromWalls } from '../../../data/castlePlan.ts';
import { depthIn, within } from '../plots.ts';
import type { Beside } from './lines.ts';
import { DIGGERS, DITCH, FARM, inTarn, knollAt, LAND, landHigh, roadBy, stream, WATCH } from './lie.ts';
import { eased, noiseAt } from './noise.ts';

/** how far out from the land's middle the woods begin, and how far on they're as thick as they grow (m) */
const FROM = 58, THICK = 30;
/** the height trees stop growing at, and how far under it they begin to thin (m) */
const TREE_LINE = 74, THINS = 30;
/** the steepest a tree stands on (a rise over its run) */
const STEEPEST = 1.15;

const GARDEN_EDGE = RAIL_LINE.map(([east, south]) => byFountain(east * 1.4, south * 1.4));
const [FOUNTAIN_X, FOUNTAIN_Z] = byFountain(0, 0);
const CAMP = [DIGGERS.tent, DIGGERS.stone, DIGGERS.cart, DIGGERS.earth, DIGGERS.timber];
const _road: Beside = { off: 0, along: 0, high: 0 }, _stream: Beside = { off: 0, along: 0, high: 0 };

/** How steep the land is at a spot (a rise over its run). */
export function steepAt(x: number, z: number, high = landHigh(x, z)): number {
  return Math.hypot(landHigh(x + 0.8, z) - high, landHigh(x, z + 0.8) - high) / 0.8;
}

/** How open to the sky a spot of the meadow is, 0 to 1, as the ground's own sheet tells its look (`sheet.ts`): less in a hollow. */
export function openAt(x: number, z: number, high: number): number {
  let hollow = 0;
  for (const away of [2.2, 5.5]) hollow += ((landHigh(x + away, z) + landHigh(x - away, z) + landHigh(x, z + away) + landHigh(x, z - away)) / 4 - high) / away;
  return Math.min(1, Math.max(0, 0.72 - hollow * 0.8));
}

/** How wild the land is at a spot: 0 about the farm, its fields below it, and the watchtower's foot, 1 away from them. */
const farmed = (x: number, z: number): number => Math.min(eased((Math.hypot((x - FARM.x + 11) / 1.35, z - FARM.z) - 17) / 9),
  eased((Math.hypot(x - WATCH.x, z - WATCH.z) - 7) / 5));

/** Whether anything that grows tall can stand at a spot: off the roads, the stream, the tarn and the ditch, clear of the
 *  walls and the garden. `clear`: how far from a road's middle (m). */
export function onLand(x: number, z: number, clear = 4.6): boolean {
  if (fromWalls(x, z) > -10 || Math.hypot(x - FOUNTAIN_X, z - FOUNTAIN_Z) < 25 || within(GARDEN_EDGE, x, z)) return false;
  if (Math.abs(roadBy(x, z, _road).off) < clear || Math.abs(stream.beside(x, z, _stream).off) < 4.4 || inTarn(x, z) > -0.24) return false;
  if (CAMP.some((spot) => Math.hypot(x - spot.x, z - spot.z) < DIGGERS.clear)) return false;
  return farmed(x, z) > 0.5 && alongLine(DITCH.line, x, z).off > DITCH.half + 1;
}

/** how far from the garden's edge the meadow's own grass goes, and how far from the walls, whose walk is over it (m) */
const GRASS = { pastGarden: 21, pastWalls: 13 };
/** How thick the meadow's grass stands at a spot, 0 to 1: by him, outside the walls and the garden, thinning out from them to
 *  where the ground's own look carries it, and none on a road, in water or on what's dug. */
export function meadowAt(x: number, z: number): number {
  const pastWalls = -fromWalls(x, z) - 1.1, pastGarden = -depthIn(GARDEN_LINE, x, z) - 0.6;
  if (pastWalls < 0 || pastGarden < 0) return 0;
  if (Math.abs(roadBy(x, z, _road).off) < 2.5 || Math.abs(stream.beside(x, z, _stream).off) < 4 || inTarn(x, z) > -0.1) return 0;
  if (alongLine(DITCH.line, x, z).off < DITCH.half + 0.3) return 0;
  return Math.max(1 - eased((pastGarden - 9) / (GRASS.pastGarden - 9)), (1 - eased((pastWalls - 5) / (GRASS.pastWalls - 5))) * 0.62);
}

/** How thick the woods stand at a spot, 0 to 1: `high` its height and `steep` how steep it is. */
export function woodsAt(x: number, z: number, high: number, steep: number): number {
  const out = Math.hypot(x - LAND.x, z - LAND.z);
  if (out < FROM) return 0;
  const drift = noiseAt(x * 0.021, z * 0.021, 81) + noiseAt(x * 0.055, z * 0.055, 82) * 0.5;
  // (up the slopes: the valley's floor is meadow)
  const slope = eased((out - 88) / 40);
  // (and a copse on the ridge before the gate, between the walls and the road)
  const thick = Math.max(eased((drift + 0.18 + slope * 0.62) / 0.5) * eased((out - FROM) / THICK), eased((knollAt(x, z) - 2.6) / 2) * 0.8);
  return thick * farmed(x, z) * eased((TREE_LINE + noiseAt(x * 0.03, z * 0.03, 83) * 16 - high) / THINS) * eased((STEEPEST + 0.5 - steep) / 0.5);
}

/** How thick the scrub stands at a spot, 0 to 1: in drifts over the open ground, thinner under the trees, and none before the
 *  walls, where a guard has to see who comes. */
export function scrubAt(x: number, z: number): number {
  if (fromWalls(x, z) > -14 || !onLand(x, z, 3.6)) return 0;
  const drift = noiseAt(x * 0.047, z * 0.047, 84) + noiseAt(x * 0.15, z * 0.15, 85) * 0.7;
  const high = landHigh(x, z), steep = steepAt(x, z, high);
  return eased((drift - 0.06) / 0.42) * (1 - woodsAt(x, z, high, steep) * 0.7) * eased((1.1 - steep) / 0.4) * 0.72;
}
