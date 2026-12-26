// The garden's ground (garden.ts): its lawn with the grass and daisies standing in it, its gravel walks between kerbs of
// dressed stone.
import { valueNoise3 } from '../../core/patterns';
import type { WardSpot } from '../../data/castle';
import { POSTERN, POSTERN_AT } from '../../data/castlePlan';
import { BEDS, byFountain, GARDEN, HEDGE_LINE, RAIL_LINE, RING, ROTUNDA } from '../../data/castleGarden';
import { Outline, Vec2, type Geometry, type LitMaterial, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import { piece } from '../solids';
import { TILE } from './earthworks';
import type { GreenMats, Planting } from './greenery';
import { add, type Yard } from './kit';
import type { CastleMats } from './mats';
import { framed } from './joinery';
import { kerbs, onPaving, tintedRows, type Paved, type Row } from './paving';
import { standingOn, within } from './plots';
import { turf } from './turf';
import { clump } from './verges';

const mid = { x: GARDEN.x, z: GARDEN.z };
const LAWN = [0x6d9a3a, 0x7fa545, 0x5f8c34, 0x8dac52];

/** A flat of `geometry` (made across x and y) laid on the ground, its picture `metres` a repeat. */
export function lay(node: Node, geometry: Geometry, material: LitMaterial, x: number, y: number, z: number, metres: number): void {
  const flat = geometry.rotateX(-Math.PI / 2);
  const { position, uv } = flat.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + x) / metres, -(position.getZ(i) + z) / metres);
  add(node, flat, material, x, y, z).castShadow = false;
}

/** `line` (from the fountain) as an outline to lay flat with `lay`. */
export const outlineOf = (line: readonly WardSpot[]): Outline => new Outline(line.map(([x, z]) => new Vec2(x, -z)));

/** A round of `r` about a spot from the fountain, closed. */
const roundOf = (r: number, east = 0, south = 0): WardSpot[] => {
  const steps = Math.round(r * 14);
  return Array.from({ length: steps + 1 }, (_, k) => byFountain(east + Math.sin((TAU * k) / steps) * r, south + Math.cos((TAU * k) / steps) * r));
};
/** A straight walk between two spots from the fountain, `half` wide each side: its two sides take a kerb. */
const walk = (from: WardSpot, to: WardSpot, half: number): Paved => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [nx, nz] = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
  const side = (s: number): WardSpot[] => [from, to].map(([x, z]) => byFountain(x + nx * half * s, z + nz * half * s));
  const [left, right] = [side(-1), side(1)];
  return { outline: [...left, ...right.slice().reverse()], kerbs: [left, right] };
};
const whole = (line: readonly WardSpot[], kerbed = true): Paved => ({ outline: line, kerbs: kerbed ? [line] : [] });

/** the long walk, the cross walk, the circle at each of its ends and round the fountain, the ring walk round the beds */
const WALKS: readonly Paved[] = [
  walk([POSTERN_AT.x + POSTERN.deep + 0.05 - GARDEN.x, 0], [ROTUNDA.east, 0], 1.3), walk([0, -14.2], [0, 14.2], 1.3),
  whole(roundOf(2.35, 0, -14.2)), whole(roundOf(2.35, 0, 14.2)), whole(roundOf(5.1)),
  { outline: roundOf(RING.to), hole: roundOf(RING.from), kerbs: [roundOf(RING.to), roundOf(RING.from)] },
  whole(roundOf(ROTUNDA.r + 0.42, ROTUNDA.east), false),
];

/** how much of the gravel one repeat of its picture covers, and how far apart the corners it's tinted by are (m) */
const GRAVEL = 1.7, CORNERS_APART = 0.42;

/** A straight walk's rows, `half` wide each side of its middle. */
function strip(from: WardSpot, to: WardSpot, half: number): Row[] {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]], long = Math.hypot(dx, dz);
  const steps = Math.round(long / CORNERS_APART), across = Math.round((half * 2) / CORNERS_APART) + 1;
  return Array.from({ length: steps + 1 }, (_, k) => Array.from({ length: across + 1 }, (_corner, column) => {
    const [share, off] = [k / steps, ((column / across) * 2 - 1) * half];
    return { at: [from[0] + dx * share - (dz / long) * off, from[1] + dz * share + (dx / long) * off] as const, edge: Math.abs(off) / half };
  }));
}

/** A round's rows about the cross walk's line at `z`, from one radius out to another. */
function rounds(from: number, to: number, z: number): Row[] {
  const steps = Math.round((to - from) / CORNERS_APART), around = Math.max(40, Math.round((TAU * to) / CORNERS_APART));
  return Array.from({ length: steps + 1 }, (_, k) => Array.from({ length: around + 1 }, (_corner, column) => {
    const [r, way] = [from + ((to - from) * k) / steps, (TAU * column) / around];
    return { at: [mid.x + Math.sin(way) * r, z + Math.cos(way) * r] as const, edge: from ? Math.abs((k / steps) * 2 - 1) : k / steps };
  }));
}

/** The walks' tint: pale where they're walked, dark and a little green under their kerbs, damp in patches and wet round the
 *  fountain. */
function gravelTint(x: number, z: number): readonly number[] {
  const [broad, near] = [valueNoise3(x * 0.4, 5.1, z * 0.4, 71), valueNoise3(x * 1.4, 2.2, z * 1.4, 72)];
  const kerb = WALKS.some((one) => onPaving(one, x + 0.3, z) !== onPaving(one, x - 0.3, z) || onPaving(one, x, z + 0.3) !== onPaving(one, x, z - 0.3))
    && WALKS.filter((one) => onPaving(one, x, z)).length < 2;
  const damp = Math.min(1, Math.max(0, (broad - 0.56) * 3.4)), splashed = Math.min(1, Math.max(0, 3.75 - Math.hypot(x - mid.x, z - mid.z) + (near - 0.5)));
  const light = (0.96 + 0.22 * (near - 0.5)) * (1 - 0.24 * damp) * (kerb ? 0.76 : 1) * (1 - 0.34 * splashed);
  return [light, light * (kerb ? 1.0 : 0.985), light * (kerb ? 0.86 : 0.95)];
}

/** The lawn and its gravel walks: the long one from the postern to the rotunda, the cross walk between the alcoves, the
 *  circle round the fountain and the ring walk round the beds. */
export function* gardenGround({ group, mats }: Yard): Generator<void> {
  const node = piece(group, 'garden ground');
  // (a little out under its hedge and its rail)
  const out = ([x, z]: WardSpot): WardSpot => {
    const far = Math.hypot(x, z), by = 1 + 0.9 / far;
    return [Math.max(GARDEN.x0 - GARDEN.x - 0.1, x * by), z * by];
  };
  lay(node, shapes.flat(outlineOf([...HEDGE_LINE, ...RAIL_LINE.slice(1)].map(out))), mats.lawn, mid.x, 0, mid.z, 2.6);
  const walked = (rows: readonly Row[], y: number): void => { add(node, tintedRows(rows, GRAVEL, gravelTint), mats.gravel, 0, y, 0).castShadow = false; };
  const west = POSTERN_AT.x + POSTERN.deep - 0.1, east = GARDEN.x + ROTUNDA.east;
  walked(strip([west, mid.z], [east, mid.z], 1.3), 0.012);
  yield;
  threshold(node, mats);
  yield;
  walked(strip([mid.x, mid.z - 14.2], [mid.x, mid.z + 14.2], 1.3), 0.014);
  for (const s of [-1, 1]) walked(rounds(0, 2.35, mid.z + s * 14.2), 0.015);
  walked(rounds(0, 5.1, mid.z), 0.016);
  walked(rounds(RING.from, RING.to, mid.z), 0.018);
  yield;
  kerbs(node, mats, WALKS, 61);
}

/** The cobbles stop at a sill before the deep doorway; through it lie jointed flags in packed earth, which break up into
 *  stepping stones, gravel and fallen rose petals at the garden end. */
function threshold(parent: Node, mats: CastleMats): void {
  const random = mulberry(3216);
  // (its frame: the passage's middle, +x out to the garden)
  const node = framed(parent, POSTERN_AT.x, 0, POSTERN_AT.z, POSTERN_AT.turn + Math.PI / 2);
  const { deep } = POSTERN;
  const [bed, sill] = [{ from: -deep - 0.32, to: deep + 0.5 }, -deep - 0.4];
  lay(node, shapes.plane(bed.to - bed.from, 2.3), mats.earth, (bed.from + bed.to) / 2, 0.0225, 0, TILE);
  for (const [k, long] of [0.62, 0.74, 0.66].entries()) {
    const z = [-0.7, -0.01, 0.7][k];
    const stone = add(node, shapes.roundedBox(0.3, 0.09, long, 1, 0.018), mats.trim, sill, -0.012 + k * 0.002, z);
    stone.castShadow = false;
  }
  for (let i = 0; i <= 22; i++) {
    // (from the sill on, with no earth between)
    const x = sill + 0.385 + 0.459 * i;
    const wear = Math.min(1, Math.max(0, (x - 1.8) / 4.6));
    for (let k = -2; k <= 2; k++) {
      if (random() < wear ** 2 * 0.95) continue;
      const z = k * 0.413;
      const width = 0.44 - wear * random() * 0.15, depth = 0.396 - wear * random() * 0.14;
      const stone = add(node, shapes.roundedBox(width, 0.051, depth, 1, 0.016),
        (k + i) % 3 ? mats.trim : mats.marble, x, 0.006 + random() * 0.006, z);
      stone.rotation.y = wear * (random() - 0.5) * 0.28;
      stone.castShadow = false;
    }
  }
  for (const side of [-1, 1]) for (let i = 0; i < 74; i++) {
    const x = deep + 4.2 * random();
    const z = side * (0.8 + random() ** 0.52 * 0.69);
    const rose = i % 3 === 0;
    const piece = add(node, shapes.icosahedron(1, 0), rose ? mats.red : mats.rubble,
      x, 0.026, z);
    piece.scale.set(rose ? 0.041 : 0.018 + random() * 0.044, 0.009, rose ? 0.02 : 0.031);
    piece.rotation.y = random() * TAU;
    piece.castShadow = false;
  }
}

/** Grass standing in the lawn, thickest where the shears don't reach (along the kerbs, the beds, what stands on it), with
 *  daisies in drifts. */
export function* lawnGrass(parent: Node, planting: Planting, green: GreenMats, obstacles: readonly Obstacle[]): Generator<void> {
  const rng = mulberry(907);
  const edge = [...HEDGE_LINE, ...RAIL_LINE.slice(1)].map(([x, z]) => byFountain(x, z));
  const beds = BEDS.map((line) => line.map(([x, z]) => byFountain(x * 1.03, z * 1.03)));
  const kerbs = standingOn([...beds, ...WALKS.flatMap((one) => one.kerbs)].flat().map(([x, z]) => ({ x, z, r: 0, h: 0 })));
  const stood = standingOn(obstacles);
  for (let tries = 0; tries < 5200; tries++) {
    if (tries % 512 === 0) yield;
    const [x, z] = [GARDEN.x0 + rng() * (GARDEN.x1 - GARDEN.x0), GARDEN.z0 + rng() * (GARDEN.z1 - GARDEN.z0)];
    if (!within(edge, x, z) || WALKS.some((paved) => onPaving(paved, x, z)) || beds.some((line) => within(line, x, z))) continue;
    if (stood.on(x, z, 0.02)) continue;
    const kerb = kerbs.nearest(x, z);
    if (rng() > 0.05 + 0.5 * Math.exp(-Math.max(0, kerb - 0.1) / 0.16)) continue;
    clump(planting, x, z, rng, 0.13, LAWN);
    const drift = 0.5 + 0.5 * Math.sin(x * 0.8) * Math.sin(z * 0.9 + 1);
    if (rng() < drift * 0.6) for (let k = 0; k < 2; k++) planting.flower(x + (rng() - 0.5) * 0.35, 0.1 + rng() * 0.03, z + (rng() - 0.5) * 0.35, 0.045,
      k ? 0xc9c4b2 : 0xd9b23a);
  }
  yield* turf(parent, green.turf, [GARDEN.x0, GARDEN.x1, GARDEN.z0, GARDEN.z1], (x, z) => {
    if (!within(edge, x, z) || WALKS.some((paved) => onPaving(paved, x, z)) || beds.some((line) => within(line, x, z))) return null;
    if (stood.on(x, z, 0)) return null;
    const dry = valueNoise3(x * 0.4, 7.2, z * 0.4, 53), light = 0.86 + 0.34 * valueNoise3(x * 1.7, 1.3, z * 1.7, 54);
    return { thick: 0.55 + 0.35 * dry, tint: [light * (0.66 + 0.34 * dry), light * (0.94 + 0.1 * dry), light * 0.62] };
  }, 882);
}
