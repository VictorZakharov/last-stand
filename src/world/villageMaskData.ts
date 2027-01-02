// Pure, worker-safe village tree spots and meadow mask painting (shared by `world/village.ts` and
// `world/villagePrebuild.worker.ts` so `treeSpots`, `meadowMask`, its blur, and `bakeSwardPixels` run off-thread).
import { Color } from '../engine/api/index.ts';
import {
  CAMPFIRE, COTTAGES, ENTRANCES, GAP_HALF, HALL, NOTICE, portalPlace, RACK, TERRACE, YARD, YARD_DUMMIES,
  yardToWorld, type Spot,
} from '../data/village';
import { FLOOR, FORGE, forgeToWorld } from '../data/forge';
import { WORN as CART_TRACKS } from '../data/swordPickup';
import { atGate, grown, VILLAGE_ARCH } from '../data/villageGrown';
import { EAST_SILL, roadCut, roadHalf, roadLimits, roadX } from '../data/wagon';
import { YARD_DRESSING } from '../data/yardDressing';
import type { BiomeId } from '../data/biomes';
import { PARCHMENTS } from '../data/quests/hollis';
import { alongPath, BACK_PATHS, RUINS_BARE, stairHole } from '../data/sunkenTrials';
import { SIGNPOSTS } from '../data/signposts';
import { inVillage, TAVERN_COTTAGE, TAVERN_WORN } from '../data/tavernYard';
import { TAU } from '../util';
import {
  builtAt, COTTAGE, footpathOf, fromGap, groveTrees, insidePalisade, inWay, palisadeCurve, palisadePolygon, PODIUM,
  roadLines, toPolyline, TOMB,
} from './villagePlan';
import { CURB, curbLines, roadEdges, squareOutline } from './villageCurbs';
import { MeadowMask } from './meadowMask';
import { homeCourierPath } from './homeCourierPath';

export const VILLAGE_MEADOW_HALF = 56;
export const VILLAGE_MEADOW_SIZE = 600;
export const CAMPFIRE_BARE = 3.3;
export const VILLAGE_LAMPS = { x: 3.5, z: -8.7, high: 3.1, color: 0xffb46a };
export const VILLAGE_KINDS = [0, 1, 2] as const;
export const LEAVES_NEAR = { keep: 0.7, grow: 1.15 };
export const LEAVES_FAR = { keep: 0.5, grow: 1.35 };

const GROVES: readonly [number, number, number][] = ([
  [-21.5, -13, 3], [-9.5, -8, 1], [-11, 21, 3], [3.0, 26.8, 2], [9.3, 28.7, 2], [24, -3.5, 2], [23.5, 16.5, 2],
  [-7, -24.5, 2], [6, -24.5, 2], [-25.5, 3, 2], [12.5, -23, 1], [19.4, 25.6, 1],
] as const).map(([x, z, n]) => [...grown([x, z]), n]);

const WOOD = { n: 130, near: 2.4, far: 30, low: 9, high: 20 };
const forestBend = [atGate(0, -9.8), atGate(5.5, -17), atGate(11, -22)];

// Same offset as game/highroad, without importing the game into the worker.
const townX = VILLAGE_ARCH.x - roadX(EAST_SILL), townZ = VILLAGE_ARCH.z - EAST_SILL;
/** The entire footprint of the neighbouring room, in village space. The
 * first three points follow the cut across the arch and out to the east. */
export function villageRoadCut(): Spot[] {
  const { left, right, near, far } = roadLimits;
  const corner = roadX(EAST_SILL) + (near - EAST_SILL) * 0.75;
  return [[left, roadCut(left)], [corner, near], [right, near], [right, far], [left, far]]
    .map(([x, z]): Spot => [x + townX, z + townZ]);
}

function inRidgeWood({ x, z }: TreeSpot) {
  const across = x - townX, along = z - townZ;
  if (across < roadLimits.left || across > roadLimits.right || along < roadLimits.far) return false;
  if (along <= roadCut(across) + 1) return true;
  // Keep the west bend clear right up to the palisade.
  return along <= roadLimits.near && Math.abs(across - roadX(along)) < roadHalf(along) + 2 && !insidePalisade(x, z);
}

export interface TreeSpot { x: number; z: number; kind: number; height: number; turn: number; colour: Color }

/** Where the village's trees stand (deterministic from `rng`). */
export function villageTreeSpots(rng: () => number): TreeSpot[] {
  const r = (a: number, b: number): number => a + rng() * (b - a);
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
    if (insidePalisade(x, z) || inWay(x, z, 2.5) || fromGap(x, z) < 8 || !clear(x, z, 3.5)) continue;
    if (toPolyline(x, z, roadLines[0].line) < 4 || toPolyline(x, z, forestBend) < 3.6) continue;
    add(x, z, Math.min(WOOD.high, WOOD.low + past * 0.5) * r(0.85, 1.15));
    n++;
  }
  // Beyond the last cobbles the road bends right. Bank the other side
  // with saplings under tall crowns so the gate frames woods to ground level.
  for (const [across, out] of [[-5, 6], [5.7, 7], [-4, 10], [7.8, 11], [-2.5, 14], [-7, 15],
    [0, 16], [-4.5, 18], [1.8, 20], [-9, 20], [-1.4, 21], [4, 23], [-6, 23], [0.3, 25]]) {
    const [x, z] = atGate(across, -out);
    if (!clear(x, z, 2.25) || toPolyline(x, z, forestBend) < 3.6) continue;
    add(x, z, r(7.5, 12.5));
    const [a, b] = atGate(across - 0.65, 1.4 - out);
    if (clear(a, b, 1.2) && toPolyline(a, b, forestBend) >= 3.6 && toPolyline(a, b, roadLines[0].line) >= 4) {
      add(a, b, r(2.2, 4.1));
    }
  }
  // Thin after planting. The palisade and cottage shutters continue the
  // same random stream, even when the ridge road replaces the backdrop.
  // The worker cannot read the player's switch. The same floor and clear
  // verge must work when they open the road without rebuilding the village.
  return spots.filter((spot) => !notGrown.has(spot) && !inRidgeWood(spot));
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
export function buildVillageMeadowMask(trees: readonly TreeSpot[]): MeadowMask {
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
  // The porter and the donkey walk abreast. Wear a single soft verge
  // between their feet, with less wear on the occasional return loop.
  for (const way of [homeCourierPath.outbound, homeCourierPath.returning]) {
    const line: [number, number][] = [];
    for (let d = 0; d <= way.length; d += .48) {
      const p = way.at(d);
      line.push([p.x + Math.cos(p.yaw) * .28, p.z - Math.sin(p.yaw) * .28]);
    }
    mask.clearPath(line, 2.12, .83);
    mask.clearPath(line, 1.48, .64);
    mask.clearPath(line, .94, .77);
  }
  const post = homeCourierPath.pack;
  mask.clearCircle(post.x, post.z, 1.54, .71);
  mask.clearCircle(post.x, post.z, 1.08, .32);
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
  for (const [x, z, radius] of TAVERN_WORN) {
    const [wx, wz] = inVillage(COTTAGES[TAVERN_COTTAGE], x, z);
    mask.clearCircle(wx, wz, radius + 0.75, 0.6);
    mask.clearCircle(wx, wz, radius + 0.35, 0.4);
    mask.clearCircle(wx, wz, radius, 0.08);
  }
  for (const c of COTTAGES) {
    const w = (COTTAGE.w / 2 + 0.5) * c.size, d = (COTTAGE.d / 2 + 0.5) * c.size;
    mask.clearRect(c.x - w, c.z - d, c.x + w, c.z + d, 0, c.facing);
  }
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE);
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE + 0.88, 0.82);
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE + 0.57, 0.71);
  mask.clearCircle(CAMPFIRE[0], CAMPFIRE[1], CAMPFIRE_BARE + 0.26, 0.51);
  mask.clearCircle(NOTICE.x, NOTICE.z, 1.3, 0.4);
  // Bare earth under the two gateposts and their open leaves.
  for (const side of [-1, 1]) mask.clearPath([atGate(side * 2.7, 0), atGate(side * 2.7, 3)], 0.6, 0.24);
  const cut = villageRoadCut();
  mask.clearPolygon(cut);
  // Allow for the soft mask edge and the shader's irregular verge.
  mask.clearPath(cut.slice(0, 3), 2.8);
  for (const [x0, z0, x1, z1, keep] of RUINS_BARE) mask.clearRect(x0, z0, x1, z1, keep, 0);
  for (const way of BACK_PATHS) for (const [x, z] of alongPath(way, 0.5)) mask.clearCircle(x, z, 0.75, 0.3);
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
