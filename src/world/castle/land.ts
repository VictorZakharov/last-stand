// The land the castle stands on, seen from its walls' walk and over its garden's balustrade: a crag that falls away on the
// north and the west, a ditch before the gate and the road over it, pasture in every green rolling off to the ridges, bare
// where the rock comes through, and the rough grass, thistles and stones nearest the garden.
import { valueNoise3 } from '../../core/patterns';
import { byFountain, RAIL_LINE } from '../../data/castleGarden';
import { alongLine, byWall, COURT, fromWalls, GATE, insideRing, POSTERN_AT, RING, STRETCHES, WALLS, type Spot } from '../../data/castlePlan';
import { Attribute, Vec3, type Node } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { boulderGeo } from '../rockGeo';
import { PASS_ROAD } from './freightRoute';
import { Laid } from './eased';
import type { Planting } from './greenery';
import type { CastleMats } from './mats';
import { BRIDGE, passage } from './gate';
import { framed } from './joinery';
import { depthIn, within } from './plots';
import { block, put, surround } from './wallwork';

/** the middle of the castle's land, the ring and its garden (m): the hills stand round it */
export const LAND = { x: 13, z: -14 };
/** the rounds of the land's sheet, from its middle out (m), and how many corners each has */
const ROUNDS = [16, 22, 27, 31, 34, 37, 40, 43, 46, 49, 52, 55, 58, 61, 64, 66, 68, 70, 72, 74, 76, 78, 80, 83, 90, 98, 110, 130, 175, 420], AROUND = 240;
/** how far out the land is level, for what stands on it, and how far on from there it's rolling in full (m) */
const LEVEL = 50, ROLLS = 26;
/** the ditch's middle line, how far each side of it its banks go, and how deep it's dug (m) */
const DITCH = { line: [[-33, 23], [-16, 31.6], [-2, 38], [7, 39.6], [16, 38], [27, 31], [38, 14], [50, 6], [61, 2.6], [74, -10]] as readonly Spot[], half: 5.2, deep: 3.4 };
/** the road over it, out from the gate and down the pass */
const ROAD: readonly Spot[] = [[7, 27], ...PASS_ROAD.slice().reverse(), [53, 62], [70, 92]];
/** the level ground on top of the crag: past its edge it falls away, on the north and on the west */
const TOP: readonly Spot[] = [[-41, -8], [-42.5, -41], [-31, -60], [-12, -63], [8, -64], [30, -60.5], [40, -49], [54, -44.5], [66, -37], [90, -36], [200, -60], [200, 200],
  [-60, 200], [-40, 60], [-31.5, 29], [-38, 12]];
/** how far down the crag goes, and how far out from its edge it's all the way (m) */
const FALL = { deep: 15, over: 19 };

const eased = (share: number): number => { const at = Math.min(1, Math.max(0, share)); return at * at * (3 - 2 * at); };
/** how far down the crag a spot is, 0 on its top to 1 */
const fallen = (x: number, z: number): number => {
  const past = -depthIn(TOP, x, z) + (valueNoise3(x * 0.16, 3.7, z * 0.16, 23) - 0.5) * 4;
  return past <= 0 ? 0 : 1 - (1 - Math.min(1, past / FALL.over)) ** 2.4;
};

/** How high the land lies at a spot (m): the court's height by the garden and the north, the gate's in the south. */
export function landHigh(x: number, z: number): number {
  const share = eased((Math.hypot(x - LAND.x, z - LAND.z) - LEVEL) / ROLLS);
  const level = COURT * eased((7 - z) / 8) - 0.03;
  const roll = share * ((valueNoise3(x * 0.045, 2.2, z * 0.045, 21) - 0.42) * 6 + (valueNoise3(x * 0.13, 5.1, z * 0.13, 22) - 0.5) * 1.3);
  const { off } = alongLine(DITCH.line, x, z);
  const dug = off < DITCH.half ? DITCH.deep * eased(1.25 - (1.25 * off) / DITCH.half) : 0;
  const offRoad = alongLine(ROAD, x, z).off;
  const onRoad = 1 - eased((offRoad - 3.7) / 2.5);
  // An unbroken ridge screens the far bend from the battlements.
  const spur = 10 * eased((19 - Math.hypot(x - 25, (z - 50) * 1.26)) / 12) * eased((z - 42) / 9);
  return level + (roll + spur) * (1 - onRoad) + onRoad * 0.03 - dug - fallen(x, z) * FALL.deep;
}

/** Whether there's land a wood can stand on at a spot: off the road and the ditch, clear of the walls and the garden. */
export const onLand = (x: number, z: number): boolean => fromWalls(x, z) < -10 && alongLine(ROAD, x, z).off > 6 && alongLine(DITCH.line, x, z).off > DITCH.half + 1
  && !within(RAIL_LINE.map(([east, south]) => byFountain(east * 1.4, south * 1.4)), x, z) && Math.hypot(x - byFountain(0, 0)[0], z - byFountain(0, 0)[1]) > 25;

/** How far out of the land's middle the ring's walls are, the way `way` (m): their middle line. */
function underWall(way: number): number {
  let [inside, outside] = [0, 80];
  while (outside - inside > 0.02) {
    const r = (inside + outside) / 2;
    if (insideRing(LAND.x + Math.sin(way) * r, LAND.z + Math.cos(way) * r)) inside = r;
    else outside = r;
  }
  return inside;
}

/** The pasture. */
export function land(parent: Node, mats: CastleMats): void {
  const laid = new Laid();
  const colours: number[] = [];
  const spots: Vec3[] = [];
  const steep = (x: number, z: number, y: number): number => Math.max(Math.abs(landHigh(x + 0.8, z) - y), Math.abs(landHigh(x, z + 0.8) - y)) / 0.8;
  // (none of it inside the walls: it lies higher outside them than the lower ward does within)
  const nearest = Array.from({ length: AROUND + 1 }, (_, k) => underWall((TAU * k) / AROUND));
  const rows = ROUNDS.map((round) => Array.from({ length: AROUND + 1 }, (_, k) => {
    const way = (TAU * k) / AROUND, r = Math.max(round, nearest[k]);
    const [x, z] = [LAND.x + Math.sin(way) * r, LAND.z + Math.cos(way) * r];
    const at = new Vec3(x, landHigh(x, z), z);
    const [broad, near] = [valueNoise3(x * 0.07, 8.3, z * 0.07, 31), valueNoise3(x * 0.31, 4.9, z * 0.31, 32)];
    // (hay-coloured where it's dry, dark where it lies wet, worn to earth along the walls' feet)
    const dry = Math.min(1, Math.max(0, (broad - 0.5) * 3.2)), wet = Math.min(1, Math.max(0, (0.42 - broad) * 3.4));
    const light = 0.7 + 0.22 * (near - 0.5);
    const foot = Math.max(0, 1 - Math.abs(-fromWalls(x, z) - WALLS.thick) / 2.4);
    const green = [light * (0.93 + 0.36 * dry - 0.22 * wet + 0.1 * foot), light * (0.87 + 0.04 * dry - 0.12 * wet - 0.1 * foot), light * (0.76 - 0.08 * dry - 0.12 * wet)];
    // (the rock where it's steep, the road's ruts and its verge)
    const bare = eased((steep(x, z, at.y) - 0.62 + (near - 0.5) * 0.5) * 2.2), road = 1 - eased((alongLine(ROAD, x, z).off - 1.4 + (near - 0.5)) / 1.1);
    const rock = [0.74, 0.62, 0.72].map((part) => part * (0.78 + 0.5 * near)), earth = [1.16, 0.86, 0.72].map((part) => part * (0.72 + 0.2 * near));
    colours.push(...green.map((part, c) => { const stony = part + (rock[c] - part) * bare; return stony + (earth[c] - stony) * road; }));
    spots.push(at);
    return laid.corner(at, new Vec3(0, 1, 0), x / 5, -z / 5);
  }));
  const covered = (k: number): boolean => insideRing(spots[k].x, spots[k].z, -0.05);
  for (let row = 1; row < rows.length; row++) {
    for (let k = 1; k <= AROUND; k++) {
      const corners = [rows[row - 1][k - 1], rows[row - 1][k], rows[row][k], rows[row][k - 1]] as const;
      if (!corners.every(covered)) laid.quad(...corners, new Vec3(0, 1, 0));
    }
  }
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  made.computeVertexNormals();
  put(parent, made, mats.pasture, 0, 0, 0).castShadow = false;
  crag(parent, mats);
  bridge(parent, mats);
}

/** The rock that stands out of the crag's edge and lies down its face. */
function crag(parent: Node, mats: CastleMats): void {
  const rng = mulberry(3107);
  // (its open side alone: the pass road's comes level)
  const line = TOP.slice(0, 10).concat(TOP.slice(-2));
  for (let k = 0; k < 74; k++) {
    const nth = Math.floor(rng() * (line.length - 1)), share = rng();
    const [ax, az] = line[nth], [bx, bz] = line[(nth + 1) % line.length];
    if (Math.hypot(bx - ax, bz - az) > 40) continue;
    const [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
    const [out, long] = [(rng() - 0.12) * 9, Math.hypot(x - LAND.x, z - LAND.z)];
    const [px, pz] = [x + ((x - LAND.x) / long) * out, z + ((z - LAND.z) / long) * out];
    if (fromWalls(px, pz) > -WALLS.thick - 1.6) continue;
    const size = 0.5 + rng() ** 2 * 2.2;
    const rock = put(parent, boulderGeo(1300 + (k % 9), 1, 1), mats.rubble, px, landHigh(px, pz) - size * 0.12, pz, rng() * TAU);
    rock.scale.set(size, size * (0.7 + rng() * 0.5), size * (0.8 + rng() * 0.4));
    rock.castShadow = false;
  }
}

/** A segmental arch across the ditch. Keep the paving level with the
 * gate passage and the pass road so the axle doesn't jump at either end. */
function bridge(parent: Node, mats: CastleMats): void {
  const deck = framed(parent, GATE.x, 0, BRIDGE.centre, Math.PI / 2);
  const { span, width } = BRIDGE;
  const vault = framed(deck, 0, -3.91, 0);
  vault.scale.y = 0.72;
  put(vault, passage(span, width, { half: 3.8, spring: 0.8 }, 0.6), mats.wall, 0, 0, 0);
  // Project the flag course past the vault and bury the parapet ends
  // in the terminal piers. No two courses share an exposed face.
  block(deck, span + 0.04, 0.196, width + 0.04, 0, -0.192, 0, mats.flags);
  for (const side of [-1, 1]) {
    surround(vault, 3.8, 0.8, side * (width / 2 + 0.025), mats);
    const edge = side * (width / 2 - 0.21);
    block(deck, span + 0.08, 0.17, 0.68, 0, -0.18, edge, mats.trim);
    block(deck, span - 0.6, 0.79, 0.42, 0, 0, edge, mats.wall);
    // Individual coping stones between the four larger pier caps.
    const pitch = (span - 0.6) / 3;
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * pitch;
      block(deck, 0.6, 1.03, 0.58, x, -0.06, edge, mats.wall);
      block(deck, 0.72, 0.13, 0.71, x, 0.97, edge, mats.trim);
      block(deck, 0.54, 0.08, 0.53, x, 1.1, edge, mats.trim);
      if (i === 3) break;
      const step = (pitch - 0.6) / 5;
      for (let k = 0; k < 5; k++) {
        block(deck, step - 0.008, 0.13, 0.54, x + 0.3 + (k + 0.5) * step, 0.785, edge, mats.trim);
      }
    }
  }
}

/** The rough grass along the walls' feet outside, thick against the stone, where nobody scythes. */
export function wallFeet(planting: Planting): void {
  const rng = mulberry(808);
  RING.forEach((_, nth) => {
    const many = Math.round(STRETCHES[nth] * 5);
    for (let k = 0; k < many; k++) {
      const off = 0.1 + rng() ** 2 * 2.6;
      const { x, z } = byWall(nth, ((k + rng()) / many) * STRETCHES[nth], -WALLS.thick / 2 - off);
      if (alongLine(ROAD, x, z).off < 3.4 || Math.hypot(x - POSTERN_AT.x, z - POSTERN_AT.z) < 5) continue;
      const y = landHigh(x, z);
      planting.grass(x, y - 0.02, z, 0.52 + rng() * 0.3 - off * 0.09, [0x9db75c, 0x86a34c, 0xb0b267, 0x7c9a48][k % 4]);
      // (a dock or a nettle here and there)
      if (k % 9 === 0) planting.tuft(x, y + 0.1, z, 0.3 + rng() * 0.2, k % 2 ? 0x8ba35a : 0x7c9450);
    }
  });
}

/** What grows rough and lies about just past the garden's balustrade. */
export function roughGround(parent: Node, planting: Planting, mats: CastleMats): void {
  const rng = mulberry(5150);
  const line = RAIL_LINE.map(([x, z]) => byFountain(x, z));
  const [mx, mz] = byFountain(0, 0);
  for (let k = 0; k < 330; k++) {
    const nth = Math.min(line.length - 2, Math.floor(rng() * (line.length - 1))), share = rng();
    const [ax, az] = line[nth], [bx, bz] = line[nth + 1];
    const [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
    const long = Math.hypot(x - mx, z - mz), off = 1.1 + rng() * rng() * 15;
    const [px, pz] = [x + ((x - mx) / long) * off, z + ((z - mz) / long) * off];
    const y = landHigh(px, pz);
    if (k % 22 === 0) {
      const size = 0.24 + rng() * 0.5;
      put(parent, boulderGeo(900 + k, size, 1), mats.rubble, px, y + size * 0.1, pz, rng() * TAU).castShadow = false;
    } else if (k % 7 === 0) for (let n = 0; n < 5; n++) planting.tuft(px + (rng() - 0.5) * 0.7, y + 0.15 + n * 0.1, pz + (rng() - 0.5) * 0.7, 0.75, n % 2 ? 0x55703a : 0x6d8a46);
    else planting.tuft(px, y + 0.1, pz, 0.34 + rng() * 0.3, [0x7d8f45, 0x65823c, 0x8f9450, 0x587338][k % 4]);
  }
}
