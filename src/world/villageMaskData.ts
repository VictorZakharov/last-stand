// Pure, worker-safe village tree spots and meadow mask painting (shared by `world/village.ts` and
// `world/villagePrebuild.worker.ts` so `treeSpots`, `meadowMask`, its blur, and `bakeSwardPixels` run off-thread).
import { Color } from '../engine/api/index.ts';
import {
  CAMPFIRE, COTTAGES, ENTRANCES, GAP_HALF, HALL, NOTICE, WELL, portalPlace, RACK, TERRACE, YARD, YARD_DUMMIES,
  yardToWorld, type Spot,
} from '../data/village';
import { VILLAGE_ARCH } from '../data/castle';
import { FLOOR, FORGE, forgeToWorld } from '../data/forge';
import { WORN as CART_TRACKS } from '../data/swordPickup';
import { YARD_DRESSING } from '../data/yardDressing';
import { grown } from '../data/villageGrown';
import type { BiomeId } from '../data/biomes';
import { PARCHMENTS } from '../data/quests/hollis';
import { alongPath, BACK_PATHS, RUINS_BARE, stairHole } from '../data/sunkenTrials';
import { SIGNPOSTS } from '../data/signposts';
import { onRange, RANGE } from '../data/practiceRange';
import { WORN } from '../data/villageAnimals';
import { GARDEN } from '../data/garden';
import { SIGHT, VISTAS, VISTA_TREES, inSight, inVista } from '../data/vistas';
import { TOWERS } from '../data/watchtowers';
import { FARM_WAYS, LITTLE_WOOD, WOOD_CLEARING, WOOD_WAYS } from '../data/littleWood';
import { RIVER, inRiver, riverBend, riverComes, riverGoes, riverLine, windingLine } from './villageLand';
import { TAU } from '../util';
import {
  builtAt, COTTAGE, footpathOf, fromGap, groveTrees, insidePalisade, inWay, palisadeCurve, palisadePolygon, PODIUM,
  roadLines, TOMB, toPolyline,
} from './villagePlan';
import { CURB, curbLines, roadEdges, squareOutline } from './villageCurbs';
import { MeadowMask } from './meadowMask';

export const VILLAGE_MEADOW_HALF = 60;
export const VILLAGE_MEADOW_SIZE = 644;
export const CAMPFIRE_BARE = 3.3;
export const VILLAGE_LAMPS = { x: 3.5, z: -8.7, high: 3.1, color: 0xffb46a };
export const VILLAGE_KINDS = [0, 1, 2] as const;
export const LEAVES_NEAR = { keep: 0.7, grow: 1.15 };
export const LEAVES_FAR = { keep: 0.5, grow: 1.35 };

const GROVES: readonly [number, number, number][] = ([
  [-9.9, -8.3, 1], [-7.4, 24.2, 2], [-1.5, 28.4, 2], [9.3, 28.7, 2], [23.4, 11.6, 2],
  [-7, -24.5, 2], [6, -24.5, 2], [12.5, -23, 1],
  // (the farm's: between the hens and the garden, and by the river past the goats)
  [-39.39,-15.22, 1], [-29.57,-26.95, 1],
] as const).map(([x, z, n]) => [...grown([x, z]), n]);
/** trees set one by one where the village wanted them (x, z, how high, m): round the library, by its low wall, along its
 *  river side and between the yard's fence and the south tower (from Kenneth's marks on a picture: "add some trees around
 *  library", "maybe some other parts too"), behind the farmer's house, by the farm's footbridge and at the well */
const PLANTED: readonly [number, number, number][] = [
  [-12.1, 11.9, 5.4], [-17.6, 14.7, 7.2], [-20.4, 18.6, 8.4], [4.6, 34.2, 7.6], [7.4, 38.4, 8.6],
  [-30.5, -30.8, 7.8], [-22.3, -31.4, 7.0], [-29.8, -10.6, 6.6], [16.6, -14.6, 6.4],
];
/** the wood round the palisade: how many trees, from how far past it to how far, and how tall (m) */
const WOOD = { n: 130, near: 2.4, far: 30, low: 9, high: 20 };

export interface TreeSpot { x: number; z: number; kind: number; height: number; turn: number; colour: Color }

const WAY_CLEAR = 1.55;

/** Where the trees stand: groves in the village wherever nothing's built (`GROVES`), the Thornwood's grove round its way
 *  out, and the wood round the palisade, clear of the ways out. */
export function villageTreeSpots(rng: () => number): TreeSpot[] {
  const r = (a: number, b: number): number => a + rng() * (b - a);
  // spring greens, a little apart tree to tree
  const crown = (): Color => new Color().setRGB(r(0.13, 0.22), r(0.3, 0.42), r(0.06, 0.12)).multiplyScalar(2.1);
  const spots: TreeSpot[] = [];
  const clear = (x: number, z: number, apart: number): boolean => spots.every((s) => Math.hypot(s.x - x, s.z - z) >= apart);
  const add = (x: number, z: number, height: number): void => {
    spots.push({ x, z, kind: Math.floor(r(0, VILLAGE_KINDS.length)), height, turn: r(0, TAU), colour: crown() });
  };
  for (const [cx, cz, n] of GROVES) {
    for (let placed = 0, tries = 0; placed < n && tries < 40; tries++) {
      const a = r(0, TAU), d = placed === 0 ? r(0, 1) : r(1.5, 3.4);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (builtAt(x, z, 1.2) || !insidePalisade(x, z, 1.4) || !clear(x, z, 3.2)) continue;
      add(x, z, r(6.5, 9.5));
      placed++;
    }
  }
  // (the little forest in the south-east corner, close set, clear of its ways)
  for (let placed = 0, tries = 0; placed < LITTLE_WOOD.n && tries < LITTLE_WOOD.n * 40; tries++) {
    const a = r(0, TAU), d = Math.sqrt(r(0, 1)), { at, reach, apart } = LITTLE_WOOD;
    const x = at[0] + Math.cos(a) * d * reach[0], z = at[1] + Math.sin(a) * d * reach[1];
    if (builtAt(x, z, 0.8) || !insidePalisade(x, z, 1.2) || !clear(x, z, apart)) continue;
    if (WOOD_WAYS.some((way) => toPolyline(x, z, way) < 1.3) || Math.hypot(x - WOOD_CLEARING.x, z - WOOD_CLEARING.z) < WOOD_CLEARING.r) continue;
    add(x, z, r(6.5, 11));
    placed++;
  }
  // (a grove's spot not grown is rolled and kept among the spots a wood tree keeps clear of all the same, so every
  // tree after it stands where it stood)
  const notGrown = new Set<TreeSpot>();
  for (const [x, z, grows] of groveTrees()) {
    add(x, z, r(9, 13));
    if (!grows) notGrown.add(spots[spots.length - 1]);
  }
  const line = palisadeCurve.getSpacedPoints(400);
  for (let tries = 0, n = 0; n < WOOD.n && tries < WOOD.n * 40; tries++) {
    const p = line[Math.floor(r(0, line.length))], len = Math.hypot(p.x, p.z);
    const past = WOOD.near + Math.pow(r(0, 1), 1.3) * (WOOD.far - WOOD.near);
    const x = p.x * (1 + past / len), z = p.z * (1 + past / len);
    // (a way out's own ground and its sight out kept open, and no two trunks within 3.5 m)
    if (insidePalisade(x, z) || inRiver(x, z, 0.8) || inWay(x, z, 2.5) || fromGap(x, z) < 8 || !clear(x, z, 3.5)) continue;
    add(x, z, Math.min(WOOD.high, WOOD.low + past * 0.5) * r(0.85, 1.15));
    n++;
  }
  const overTower = (s: TreeSpot): boolean => TOWERS.some((t) => Math.hypot(s.x - t.x, s.z - t.z) < SIGHT.near);
  // (nor one over a watchtower's platform or in what it looks out on, `data/vistas.ts`: left out once every spot is
  // drawn, so the rest stand where they stood)
  // (nor one on a way through the wood, as it's trodden: its line winds off the straight one between its points, and a
  // tree clear of that one stood in the middle of the path)
  const ways = WOOD_WAYS.map((way) => windingLine(way));
  const onWay = (s: TreeSpot): boolean => ways.some((way) => way.some(([x, z]) => Math.hypot(s.x - x, s.z - z) < WAY_CLEAR));
  const grown = spots.filter((spot) => !notGrown.has(spot) && !onWay(spot) && !(inSight(spot.x, spot.z) && (!insidePalisade(spot.x, spot.z) || overTower(spot))));
  // (what stands out there has trees of its own)
  const own = TOWERS.flatMap((tower) => VISTA_TREES[VISTAS[tower.id].what].map(([ox, oz, height], k): TreeSpot => {
    const [x, z] = inVista(tower, [ox, oz]);
    return { x, z, kind: k % VILLAGE_KINDS.length, height, turn: ox + oz, colour: new Color(0.17, 0.36 - (k % 3) * 0.03, 0.09).multiplyScalar(2.1) };
  }));
  const planted = PLANTED.map(([x, z, height], k): TreeSpot =>
    ({ x, z, kind: k % VILLAGE_KINDS.length, height, turn: k * 2.4, colour: new Color(0.15 + (k % 4) * 0.02, 0.33 + (k % 3) * 0.03, 0.08).multiplyScalar(2.1) }));
  return [...grown, ...own, ...planted];
}

function wearYard(mask: MeadowMask): void {
  const { halfX, halfZ, turn, gateAt } = YARD, { butts, pell, quintain, table } = YARD_DRESSING;
  const over = (inset: number, left: number): void => mask.clearRect(
    YARD.x - halfX + inset, YARD.z - halfZ + inset, YARD.x + halfX - inset, YARD.z + halfZ - inset, left, turn);
  over(0, 0.8);
  over(0.4, 0.5);
  const worn = (x: number, z: number, r: number, left: number): void => mask.clearCircle(...yardToWorld(x, z), r, left);
  const way = (points: readonly Spot[], width: number, left: number): void =>
    mask.clearPath(points.map(([x, z]) => yardToWorld(x, z)), width, left);
  way([[YARD.backGate, halfZ + 1.9], [YARD.backGate, halfZ], [-2.2, 3.2], [0.4, 1.6]], 1.65, 0.54);
  way([[gateAt, -halfZ], [gateAt + 0.6, -5], [-0.6, -1.2], [0.4, 1.6]], 1.7, 0.45);
  way([[-0.6, -1.2], [2.6, -2.1], [7.6, -1.8]], 1.2, 0.55);
  way([[gateAt, -5.6], [table.at[0], -5.9]], 1.0, 0.6);
  for (const [x, z] of YARD_DUMMIES) {
    mask.clearCircle(x, z, 1.5, 0.55);
    mask.clearCircle(x, z, 0.95, 0.3);
  }
  for (const { at } of butts) worn(at[0] - 0.5, at[1], 1.0, 0.45);
  worn(pell.at[0], pell.at[1] - 0.6, 1.0, 0.35);
  worn(quintain.at[0] + 0.6, quintain.at[1] - 0.6, 1.2, 0.35);
}

function wayPoint(id: BiomeId, across: number, out: number): Spot {
  const { gap, out: dir } = ENTRANCES[id];
  return [gap[0] + dir[0] * out - dir[1] * across, gap[1] + dir[1] * out + dir[0] * across];
}

/** Paint the village's meadow mask from `trees` (worker-safe). */
export function buildVillageMeadowMask(trees: readonly TreeSpot[], yards: readonly [number, number, number, number][]): MeadowMask {
  const mask = new MeadowMask(VILLAGE_MEADOW_HALF, VILLAGE_MEADOW_SIZE);
  for (const { along, wide, left } of CART_TRACKS) mask.clearPath(along, wide, left);
  // (the forge's paving, wider than the house whose plot it has, and the ground before it trodden by who comes to look)
  const [fx, fz] = forgeToWorld((FLOOR.x0 + FLOOR.x1) / 2, (FLOOR.z0 + FLOOR.z1) / 2);
  const fw = (FLOOR.x1 - FLOOR.x0) / 2, fd = (FLOOR.z1 - FLOOR.z0) / 2;
  mask.clearRect(fx - fw - 0.5, fz - fd - 0.5, fx + fw + 0.5, fz + fd + 0.5, 0.45, FORGE.facing);
  mask.clearRect(fx - fw - 0.12, fz - fd - 0.12, fx + fw + 0.12, fz + fd + 0.12, 0, FORGE.facing);
  mask.clearCircle(...forgeToWorld(0, FLOOR.z1 + 0.6), 1.9, 0.5);
  mask.clearPolygon(squareOutline());
  roadLines.forEach((road) => {
    const [left, right] = roadEdges(road.line, road.width);
    mask.clearPolygon([...left, ...right.reverse()]);
  });
  for (const { line } of curbLines()) mask.clearPath(line, CURB.w * 2 + 0.1);
  for (const c of COTTAGES) {
    const path = footpathOf(c);
    if (!path) continue;
    mask.clearPath(path, 2.05, 0.81);
    mask.clearPath(path, 1.54, 0.64);
    mask.clearPath(path, 1.12, 0.56);
    mask.clearPath(path, 0.69, 0.23);
  }
  const X = TERRACE.x;
  mask.clearRect(X - TERRACE.half - 0.6, TERRACE.back - 0.6, X + TERRACE.half + 0.6, TERRACE.front + 0.5);
  mask.clearRect(X - HALL.half - 0.6, HALL.wall - HALL.half + HALL.inHalf - 0.6, X + HALL.half + 0.6, TERRACE.back);
  mask.clearRect(X - TERRACE.stairHalf - 0.3, TERRACE.front, X + TERRACE.stairHalf + 0.3, TERRACE.stairFoot + 0.4);
  wearYard(mask);
  // (where the animals go about: soft at the edge)
  for (const { x, z, r, left } of WORN) {
    mask.clearCircle(x, z, r, (1 + left) / 2);
    mask.clearCircle(x, z, r * 0.78, left);
  }
  // (the archers' lane, trodden short up to the butt; bare where they stand to shoot and where they pull their arrows)
  const lane = [-0.6, RANGE.long * 0.35, RANGE.long * 0.7, RANGE.long + 1.4].map((on, k) => onRange((k % 2 - 0.5) * 0.14, on));
  mask.clearPath(lane, 3.1, 0.62);
  mask.clearPath(lane, 2.2, 0.4);
  for (const [side, on, r] of [[0, 0.7, 0.95], [0.25, 1.5, 0.6], [0, RANGE.long + 0.75, 0.9], [1, RANGE.long + 0.6, 0.7]]) mask.clearCircle(...onRange(side, on), r, 0.08);
  mask.clearPath([onRange(-1.7, -1.3), onRange(1.7, -1.3)], 1.1, 0.12);
  // (the kitchen garden's beds and paths, inside its fence)
  mask.clearRect(GARDEN.x - GARDEN.halfX, GARDEN.z - GARDEN.halfZ, GARDEN.x + GARDEN.halfX, GARDEN.z + GARDEN.halfZ);
  for (const [x, z, r, left] of yards) mask.clearCircle(x, z, r, left);
  for (const c of COTTAGES) {
    const w = (COTTAGE.w / 2 + 0.5) * c.size, d = (COTTAGE.d / 2 + 0.5) * c.size;
    mask.clearRect(c.x - w, c.z - d, c.x + w, c.z + d, 0, c.facing);
  }
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE);
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE + 0.88, 0.82);
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE + 0.57, 0.71);
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE + 0.26, 0.51);
  mask.clearCircle(WELL.x, WELL.z, 1.55, 0.48);
  mask.clearCircle(WELL.x, WELL.z + 2, 1.07, 0.53);
  mask.clearCircle(NOTICE.x, NOTICE.z, 1.3, 0.4);
  // (the ground before the castle's arch trodden, its foot bare)
  const { x: archX, z: archZ, facing } = VILLAGE_ARCH;
  mask.clearCircle(archX, archZ, 1.7, 0.3);
  mask.clearCircle(archX + Math.sin(facing) * 1.5, archZ + Math.cos(facing) * 1.5, 1.4, 0.45);
  for (const [x0, z0, x1, z1, keep] of RUINS_BARE) mask.clearRect(x0, z0, x1, z1, keep, 0);
  for (const way of BACK_PATHS) for (const [x, z] of alongPath(way, 0.5)) mask.clearCircle(x, z, 0.75, 0.3);
  for (const line of [riverLine, riverComes, riverGoes]) {
    mask.clearPath(line, RIVER.half * 2 + 1.7, 0.45);
    mask.clearPath(line, RIVER.half * 2 + 1);
  }
  riverLine.forEach(([x, z], k) => {
    const bend = riverBend(k), [ax, az] = riverLine[Math.max(0, k - 1)], [bx, bz] = riverLine[Math.min(riverLine.length - 1, k + 1)];
    const long = Math.hypot(bx - ax, bz - az), side = Math.sign(bend) * 1.75 / long;
    if (Math.abs(bend) > 0.25) mask.clearCircle(x - (bz - az) * side, z + (bx - ax) * side, 0.85 * Math.abs(bend), 0.12);
  });
  for (const way of [...WOOD_WAYS, ...FARM_WAYS]) {
    mask.clearPath(windingLine(way), 1.5, 0.6);
    mask.clearPath(windingLine(way), 0.8, 0.3);
  }
  const [hx0, hz0, hx1, hz1] = stairHole();
  mask.clearRect(hx0 - 0.3, hz0 - 0.3, hx1 + 0.3, hz1 + 0.2, 0, 0);
  for (const spot of PARCHMENTS.filter((s) => s.bare)) mask.clearCircle(spot.at[0], spot.at[1], 0.4, 0);
  mask.clearRect(RACK.x - RACK.half - 0.2, RACK.z - 0.7, RACK.x + RACK.half + 0.2, RACK.z + 0.7, 0.3, RACK.facing);
  mask.clearCircle(RACK.x + Math.sin(RACK.facing) * 1.2, RACK.z + Math.cos(RACK.facing) * 1.2, 1.3, 0.45);
  for (const s of [-1, 1]) mask.clearCircle(TERRACE.x + s * VILLAGE_LAMPS.x, VILLAGE_LAMPS.z, 0.5);
  for (const post of SIGNPOSTS) mask.clearCircle(post.at[0], post.at[1], 0.6, 0.4);
  for (const t of trees) mask.clearCircle(t.x, t.z, 0.9, 0.4);
  const line = palisadePolygon();
  mask.clearPath([...line, line[0]], 0.9);
  const court = (across: number, out: number): Spot => wayPoint('crypt', across, out);
  mask.clearPolygon([court(-GAP_HALF, -1), court(GAP_HALF, -1), court(GAP_HALF + 0.4, PODIUM.front + 0.3),
    court(TOMB.w / 2 + 1.2, PODIUM.front), court(TOMB.w / 2 + 1.2, TOMB.back + 1.2), court(-TOMB.w / 2 - 1.2, TOMB.back + 1.2),
    court(-TOMB.w / 2 - 1.2, PODIUM.front), court(-GAP_HALF - 0.4, PODIUM.front + 0.3)]);
  const forest = portalPlace('forest');
  const pathIn: Spot[] = [roadLines[1].line[roadLines[1].line.length - 1], wayPoint('forest', 0.4, 2.5), [forest.x, forest.z]];
  mask.clearPath(pathIn, 1.8, 0.35);
  mask.clearPath(pathIn, 0.9, 0.1);
  return mask;
}
