// The garden's ground (garden.ts): its lawn with the grass and daisies standing in it, its gravel walks between kerbs of
// dressed stone.
import { Outline, Vec2, type Geometry, type LitMaterial, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { WARD, type WardSpot } from '../../data/castle';
import { BEDS, byFountain, GARDEN, HEDGE_LINE, POSTERN, RAIL_LINE, RING, ROTUNDA } from '../../data/castleGarden';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import { piece } from '../solids';
import type { Planting } from './greenery';
import { clump, kerbs, onPaving, within, type Paved } from './groundwork';
import { add, type Yard } from './kit';
import type { CastleMats } from './mats';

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
  walk([WARD.half + WARD.thick + 0.05 - GARDEN.x, 0], [ROTUNDA.east, 0], 1.3), walk([0, -14.2], [0, 14.2], 1.3),
  whole(roundOf(2.35, 0, -14.2)), whole(roundOf(2.35, 0, 14.2)), whole(roundOf(5.1)),
  { outline: roundOf(RING.to), hole: roundOf(RING.from), kerbs: [roundOf(RING.to), roundOf(RING.from)] },
  whole(roundOf(ROTUNDA.r + 0.42, ROTUNDA.east), false),
];

/** The lawn and its gravel walks: the long one from the postern to the rotunda, the cross walk between the alcoves, the
 *  circle round the fountain and the ring walk round the beds. */
export function gardenGround({ group, mats }: Yard): void {
  const node = piece(group, 'garden ground');
  // (a little out under its hedge and its rail)
  const out = ([x, z]: WardSpot): WardSpot => {
    const far = Math.hypot(x, z), by = 1 + 0.9 / far;
    return [Math.max(GARDEN.x0 - GARDEN.x - 0.1, x * by), z * by];
  };
  lay(node, shapes.flat(outlineOf([...HEDGE_LINE, ...RAIL_LINE.slice(1)].map(out))), mats.lawn, mid.x, 0, mid.z, 2.6);
  const gravel = (w: number, d: number, x: number, z: number, y: number): void => lay(node, shapes.plane(w, d), mats.gravel, x, y, z, 1.7);
  const west = WARD.half - 0.1, east = GARDEN.x + ROTUNDA.east;
  gravel(east - west, 2.6, (east + west) / 2, mid.z, 0.012);
  threshold(node, mats);
  gravel(2.6, 28.4, mid.x, mid.z, 0.014);
  for (const s of [-1, 1]) lay(node, shapes.circle(2.35, 40), mats.gravel, mid.x, 0.015, mid.z + s * 14.2, 1.7);
  lay(node, shapes.circle(5.1, 56), mats.gravel, mid.x, 0.016, mid.z, 1.7);
  lay(node, shapes.ring(RING.from, RING.to, 80), mats.gravel, mid.x, 0.018, mid.z, 1.7);
  kerbs(node, mats, WALKS, 61);
}

/** The cobbled approach turns into jointed stone through the deep doorway, then
 *  breaks up into stepping stones, gravel and fallen rose petals at the garden end. */
function threshold(node: Node, mats: CastleMats): void {
  const random = mulberry(3216);
  const centre = WARD.half + WARD.thick / 2;
  for (let i = -8; i <= 10; i++) {
    const x = centre + 0.459 * i;
    const wear = Math.min(1, Math.max(0, (Math.abs(i) - 3) / 7));
    for (let k = -2; k <= 2; k++) {
      if (random() < wear ** 2 * 0.95) continue;
      const z = POSTERN.z + k * 0.413;
      const width = 0.44 - wear * random() * 0.15, depth = 0.396 - wear * random() * 0.14;
      const stone = add(node, shapes.roundedBox(width, 0.051, depth, 1, 0.016),
        (k + i) % 3 ? mats.trim : mats.marble, x, -0.003 + random() * 0.006, z);
      stone.rotation.y = wear * (random() - 0.5) * 0.28;
      stone.castShadow = false;
    }
  }
  for (const side of [-1, 1]) for (let i = 0; i < 108; i++) {
    const x = centre - 3.3 + 8.4 * random();
    if (Math.abs(x - centre) < 0.86) continue;
    const z = POSTERN.z + side * (0.8 + random() ** 0.52 * 0.69);
    const rose = x > centre + 0.9 && i % 3 === 0;
    const piece = add(node, shapes.icosahedron(1, 0), rose ? mats.red : i % 2 ? mats.trim : mats.stone,
      x, 0.026, z);
    piece.scale.set(rose ? 0.041 : 0.018 + random() * 0.044, 0.009, rose ? 0.02 : 0.031);
    piece.rotation.y = random() * TAU;
    piece.castShadow = false;
  }
}

/** Grass standing in the lawn, thickest where the shears don't reach (along the kerbs, the beds, what stands on it), with
 *  daisies in drifts. */
export function lawnGrass(planting: Planting, obstacles: readonly Obstacle[]): void {
  const rng = mulberry(907);
  const edge = [...HEDGE_LINE, ...RAIL_LINE.slice(1)].map(([x, z]) => byFountain(x, z));
  const beds = BEDS.map((line) => line.map(([x, z]) => byFountain(x * 1.03, z * 1.03)));
  const near = [...beds, ...WALKS.flatMap((one) => one.kerbs)].flat();
  for (let tries = 0; tries < 5200; tries++) {
    const [x, z] = [GARDEN.x0 + rng() * (GARDEN.x1 - GARDEN.x0), GARDEN.z0 + rng() * (GARDEN.z1 - GARDEN.z0)];
    if (!within(edge, x, z) || WALKS.some((paved) => onPaving(paved, x, z)) || beds.some((line) => within(line, x, z))) continue;
    if (obstacles.some((one) => Math.hypot(x - one.x, z - one.z) < one.r + 0.02)) continue;
    const kerb = near.reduce((least, [kx, kz]) => Math.min(least, Math.hypot(x - kx, z - kz)), Infinity);
    if (rng() > 0.22 + 0.5 * Math.exp(-Math.max(0, kerb - 0.1) / 0.16)) continue;
    clump(planting, x, z, rng, 0.13, LAWN);
    const drift = 0.5 + 0.5 * Math.sin(x * 0.8) * Math.sin(z * 0.9 + 1);
    if (rng() < drift * 0.6) for (let k = 0; k < 2; k++) planting.flower(x + (rng() - 0.5) * 0.35, 0.1 + rng() * 0.03, z + (rng() - 0.5) * 0.35, 0.045, k ? 0xc9c4b2 : 0xd9b23a);
  }
}
