// Highwarden's royal garden (data/castleGarden.ts: its plan): a terrace east of the ward, through the postern. Gravel
// walks cross at a fountain (the village's own, world/fountain.ts, in the castle's stone) under four rose arches; round it a
// parterre of clipped hedges and flowers, a colour a compartment, with a rotunda at the end of the long walk, blossom
// trees at the corners, climbing roses up the castle's wall, tall hedges with the wardens' statues before them, and a
// marble balustrade to the south over the hills. What it grows is greenery.ts', its butterflies butterflies.ts'.
import { LitMaterial, Mat4, Node, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { WARD, TOWERS } from '../../data/castle';
import { ARCHES, BEDS, byFountain, GARDEN, POSTERN, ROTUNDA, TREES } from '../../data/castleGarden';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import { buildFountain, type FountainLight } from '../fountain';
import { lumpy } from '../props';
import { keepApart } from '../rooms';
import { piece, standing, walkedPast } from '../solids';
import { balustrade, newel, RAIL } from './balustrade';
import { buildButterflies, type Butterflies } from './butterflies';
import { stoneKnight } from './greatStair';
import { clippedMesh, greenMats, hedge, hedgeRing, Planting, topiary, type GreenMats } from './greenery';
import { add, at, block, bucket, cage, drum, pole, type Yard } from './kit';
import { LAND, type Ward } from './ward';

/** the beds' low hedges and the garden's tall one: height and thickness (m) */
const EDGING = { high: 0.42, thick: 0.3 };
const TALL = { high: 2.3, thick: 1.15 };
/** the compartments' flowers: crimson, white, gold and violet, and the small beds' lavender */
const COLOURS = [0xb81f35, 0xcfc6b6, 0xe0a326, 0x7a4bb4], LAVENDER = 0x8b78cf, ROSE = 0xc22742, BLUSH = 0xf0a6b4;
const LEAF = 0x6d9150, DARK_LEAF = 0x55793f, BLOSSOM = 0xf4b6c6;

/** What the garden gives the ward: its lanterns' places by night, what follows the hour, its butterflies. */
export interface Garden {
  lanterns: readonly Vec3[];
  hour(day: number): void;
  butterflies: Butterflies;
}

const mid = { x: GARDEN.x, z: GARDEN.z };

/** A flat of `geometry` (made across x and y) laid on the ground, its picture `metres` a repeat. */
function lay(node: Node, geometry: Geometry, material: LitMaterial, x: number, y: number, z: number, metres: number): void {
  const flat = geometry.rotateX(-Math.PI / 2);
  const { position, uv } = flat.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + x) / metres, -(position.getZ(i) + z) / metres);
  add(node, flat, material, x, y, z).castShadow = false;
}

/** The lawn and its gravel walks: the long one from the postern to the rotunda, the cross walk, the ring round the
 *  fountain and the walk round the beds. */
function ground(group: Node, mats: Yard['mats']): void {
  const node = piece(group, 'garden ground');
  const { x0, x1, z0, z1 } = GARDEN;
  const wide = x1 - x0 + 1.2, deep = z1 - z0 + 1.6;
  lay(node, shapes.plane(wide, deep), mats.lawn, (x0 + x1) / 2 + 0.4, 0, mid.z, 2.6);
  const gravel = (w: number, d: number, x: number, z: number, y: number): void => lay(node, shapes.plane(w, d), mats.gravel, x, y, z, 1.7);
  gravel(x1 - WARD.half + 0.1, 2.6, (x1 + WARD.half) / 2, mid.z, 0.012);
  gravel(2.6, deep - 1.8, mid.x, mid.z, 0.014);
  lay(node, shapes.circle(5.2, 56), mats.gravel, mid.x, 0.016, mid.z, 1.7);
  for (const s of [-1, 1]) gravel(x1 - x0 - 0.2, 1.5, (x1 + x0) / 2, mid.z + s * 14.2, 0.018);
  for (const x of [mid.x - 10.9, mid.x + 10.8]) gravel(1.5, 28.2, x, mid.z, 0.02);
}

/** The parterre: each great bed quartered corner to corner round a ring with a clipped tree in it, a colour a quarter;
 *  each small one a standard rose over lavender. */
function parterre(yard: Yard, clipped: Geometry[], planting: Planting): void {
  const rng = mulberry(61);
  BEDS.forEach(({ east, south, half: [w, d], great }, bed) => {
    const [x, z] = byFountain(east, south);
    const soil = piece(yard.group, 'garden bed');
    soil.position.set(x, 0, z);
    block(soil, w * 2 - 0.1, 0.12, d * 2 - 0.1, 0, 0, 0, yard.mats.earth).castShadow = false;
    walkedPast(soil);
    const { high, thick } = EDGING;
    const inX = w - thick / 2, inZ = d - thick / 2;
    for (const s of [-1, 1]) {
      clipped.push(hedge(x - w, z + s * inZ, x + w, z + s * inZ, high, thick), hedge(x + s * inX, z - d + 0.04, x + s * inX, z + d - 0.04, high - 0.012, thick - 0.03));
      for (const t of [-1, 1]) if (great) clipped.push(topiary(x + s * (w - 0.24), z + t * (d - 0.24), 1.0, 'balls'));
    }
    const ring = great ? 1.05 : 0;
    if (great) {
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) {
          const long = Math.hypot(w, d);
          clipped.push(hedge(x + (s * w * ring) / long, z + (t * d * ring) / long, x + s * (w - 0.3), z + t * (d - 0.3), high * 0.86, 0.22));
        }
      }
      clipped.push(hedgeRing(x, z, ring, high * 0.9, 0.24), topiary(x, z, 2.1, 'cone'));
    }
    // --- its flowers ---
    const pitch = great ? 0.28 : 0.25;
    for (let px = -w + 0.45; px <= w - 0.44; px += pitch) {
      for (let pz = -d + 0.45; pz <= d - 0.44; pz += pitch) {
        const fx = px + (rng() - 0.5) * 0.14, fz = pz + (rng() - 0.5) * 0.14;
        const across = fx / w, along = fz / d;
        if (great && (Math.hypot(fx, fz) < ring + 0.26 || Math.abs(Math.abs(across) - Math.abs(along)) < 0.075)) continue;
        if (!great && Math.hypot(fx, fz) < 0.2) continue;
        const quarter = Math.abs(across) > Math.abs(along) ? (across > 0 ? 0 : 1) : along > 0 ? 2 : 3;
        const colour = great ? COLOURS[(quarter + bed) % 4] : LAVENDER;
        planting.tuft(x + fx, 0.21, z + fz, 0.44, LEAF);
        const tall = (great ? 0.34 : 0.4) + rng() * 0.09;
        planting.flower(x + fx, tall, z + fz, great ? 0.17 : 0.09, colour);
        if (!great) for (let k = 0; k < 2; k++) planting.flower(x + fx + (rng() - 0.5) * 0.2, tall - 0.07 * (k + 1), z + fz + (rng() - 0.5) * 0.2, 0.09, colour);
      }
    }
    if (!great) standardRose(yard, planting, x, z, rng);
  });
}

/** A ball of leaves with flowers all over it. */
function bush(planting: Planting, x: number, y: number, z: number, r: number, leaves: number, flowers: number, colour: number,
  rng: () => number, bloom = 0.17): void {
  for (let k = 0; k < leaves + flowers; k++) {
    const up = 1 - 2 * ((k + 0.5) / (leaves + flowers)), way = k * 2.39996;
    const flat = Math.sqrt(1 - up * up);
    const [dx, dz] = [Math.sin(way) * flat, Math.cos(way) * flat];
    if (k % Math.round((leaves + flowers) / flowers) === 0) {
      planting.flower(x + dx * r * 1.12, y + up * r * 1.05, z + dz * r * 1.12, bloom, colour, Math.acos(up), Math.atan2(dx, dz));
    } else planting.tuft(x + dx * r * 0.72, y + up * r * 0.7, z + dz * r * 0.72, r * (0.95 + rng() * 0.2), DARK_LEAF);
  }
}

/** A rose grown up a stake to a ball of flowers. */
function standardRose(yard: Yard, planting: Planting, x: number, z: number, rng: () => number): void {
  const stem = at(yard, 'standard rose', x, z);
  pole(stem, new Vec3(0, 0, 0), new Vec3(0.02, 1.35, 0), 0.028, yard.mats.timber, 6);
  walkedPast(stem);
  bush(planting, x, 1.62, z, 0.4, 30, 26, ROSE, rng);
}

/** A rose arch over a way, its opening along x (`turn` 0) or along z. */
function roseArch(yard: Yard, planting: Planting, x: number, z: number, turn: number, colour: number, rng: () => number): void {
  const { mats, obstacles } = yard;
  const node = at(yard, 'rose arch', x, z, turn);
  const { half } = ARCHES, spring = 1.75, deep = 0.34;
  for (const s of [-1, 1]) {
    for (const d of [-deep, deep]) {
      block(node, 0.06, spring, 0.06, s * half, 0, d, mats.timber);
      const foot = new Vec3(s * half, 0, d).applyAxisAngle(new Vec3(0, 1, 0), turn);
      obstacles.push({ x: x + foot.x, z: z + foot.z, r: 0.14, h: 2.2 });
    }
    for (let y = 0.35; y < spring; y += 0.36) block(node, 0.03, 0.03, deep * 2 - 0.07, s * half, y, 0, mats.timber);
  }
  for (const d of [-deep, deep]) add(node, shapes.torus(half, 0.035, 5, 22, Math.PI), mats.timber, 0, spring, d);
  for (let k = 1; k < 9; k++) {
    const angle = (Math.PI * k) / 9;
    pole(node, new Vec3(Math.cos(angle) * half, spring + Math.sin(angle) * half, -deep), new Vec3(Math.cos(angle) * half, spring + Math.sin(angle) * half, deep), 0.016, mats.timber, 5);
  }
  walkedPast(node);
  // --- what's grown over it, thinning down the posts ---
  const grown = 92, long = Math.PI * half + spring * 2;
  const out = new Vec3();
  for (let k = 0; k < grown * 2; k++) {
    const along = ((k * 0.61803) % 1) * long;
    const side = along < spring ? 1 : along > long - spring ? -1 : 0;
    const angle = side ? 0 : ((along - spring) / (Math.PI * half)) * Math.PI;
    const r = half + (rng() - 0.35) * 0.16;
    if (side) out.set(side * r, side > 0 ? along : long - along, 0);
    else out.set(Math.cos(angle) * r, spring + Math.sin(angle) * r, 0);
    if (side && rng() > 0.35 + 0.65 * (out.y / spring)) continue;
    out.z = (rng() - 0.5) * 2 * (deep + 0.08);
    const up = out.y;
    out.applyAxisAngle(new Vec3(0, 1, 0), turn);
    if (k % 2) planting.tuft(x + out.x, up, z + out.z, 0.42, DARK_LEAF);
    else {
      const face = k % 4 ? 1 : -1;
      const way = turn + (face > 0 ? 0 : Math.PI);
      planting.flower(x + out.x + Math.sin(way) * 0.16, up + (side ? 0 : 0.12), z + out.z + Math.cos(way) * 0.16, 0.18, colour, side ? 1.3 : 0.7, way);
    }
  }
}

/** The rotunda: a round of columns under a blue dome with a gilt ball, a bench in it looking down the long walk. */
function rotunda(yard: Yard): void {
  const { mats, group, obstacles } = yard;
  const [x, z] = byFountain(ROTUNDA.east, 0);
  const node = at(yard, 'rotunda', x, z);
  const { r, high, columns } = ROTUNDA;
  add(node, shapes.cylinder(r + 0.36, r + 0.4, 0.03, 40), mats.marble, 0, 0.02, 0);
  walkedPast(node);
  for (let k = 0; k < columns; k++) {
    // (open towards the walk)
    const angle = (TAU * (k + 0.5)) / columns + Math.PI / 2;
    const column = at(yard, 'rotunda column', x + Math.sin(angle) * r, z + Math.cos(angle) * r);
    add(column, shapes.lathe([[0.2, 0], [0.2, 0.1], [0.15, 0.16], [0.135, 0.22], [0.125, 1.3], [0.11, high - 0.24], [0.14, high - 0.18], [0.2, high - 0.08], [0.2, high]]
      .map(([out, y]) => new Vec2(out, y)), 18), mats.marble, 0, 0.034, 0);
    standing(column, group, obstacles, { one: true });
  }
  const top = high + 0.034;
  add(node, shapes.lathe([[r - 0.2, 0], [r + 0.24, 0], [r + 0.24, 0.16], [r + 0.3, 0.19], [r + 0.3, 0.27], [r + 0.38, 0.34], [r + 0.38, 0.4], [r + 0.1, 0.42]]
    .map(([out, y]) => new Vec2(out, y)), 48), mats.marble, 0, top, 0);
  const dome = shapes.sphere(r + 0.12, 40, 14, 0, TAU, 0, Math.PI / 2).scale(1, 0.72, 1);
  const { uv } = dome.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18, uv.getY(i) * 6);
  add(node, dome, mats.slate, 0, top + 0.4, 0);
  add(node, shapes.sphere(r - 0.06, 30, 10, 0, TAU, 0, Math.PI / 2).scale(-1, 0.7, 1), mats.lime, 0, top + 0.02, 0);
  add(node, shapes.sphere(0.13, 16, 12), mats.gold, 0, top + 0.4 + (r + 0.12) * 0.72 + 0.1, 0);
  add(node, shapes.cone(0.035, 0.4, 8), mats.gold, 0, top + 0.4 + (r + 0.12) * 0.72 + 0.4, 0);
  bench(yard, x + 0.85, z, -Math.PI / 2);
}

/** A marble bench at (x, z), looking `turn`. */
function bench(yard: Yard, x: number, z: number, turn: number): void {
  const { mats, group, obstacles } = yard;
  const node = at(yard, 'garden bench', x, z, turn);
  block(node, 1.6, 0.08, 0.46, 0, 0.4, 0, mats.marble);
  for (const s of [-1, 1]) {
    block(node, 0.14, 0.366, 0.38, s * 0.58, 0.036, 0, mats.marble);
    block(node, 0.09, 0.42, 0.09, s * 0.7, 0.482, -0.17, mats.marble);
  }
  block(node, 1.6, 0.13, 0.07, 0, 0.84, -0.17, mats.marble);
  standing(node, group, obstacles);
}

/** A blossom tree: a forked trunk under clouds of flowers. */
function blossomTree(yard: Yard, green: GreenMats, east: number, south: number, seed: number): void {
  const { mats, obstacles } = yard;
  const [x, z] = byFountain(east, south);
  const rng = mulberry(seed);
  const trunk = at(yard, 'blossom tree', x, z);
  const fork = new Vec3(0.12 * (rng() - 0.5), 1.55, 0.12 * (rng() - 0.5));
  add(trunk, shapes.cylinder(0.12, 0.2, 1.6, 9), mats.timber, 0, 0.8, 0);
  const crowns: [Vec3, number][] = [];
  for (let k = 0; k < 6; k++) {
    const way = (TAU * k) / 6 + rng() * 0.6, out = 0.9 + rng() * 0.55, up = 2.7 + rng() * 0.9;
    const tip = new Vec3(Math.sin(way) * out, up, Math.cos(way) * out);
    pole(trunk, fork, tip, 0.055, mats.timber, 6);
    crowns.push([tip, 0.95 + rng() * 0.3]);
  }
  crowns.push([new Vec3(0, 3.7, 0), 1.15]);
  walkedPast(trunk);
  obstacles.push({ x, z, r: 0.24, h: 3 });
  const planting = new Planting(seed);
  for (const [{ x: cx, y: cy, z: cz }, r] of crowns) {
    for (let k = 0; k < 44; k++) {
      const up = 1 - 2 * ((k + 0.5) / 44), way = k * 2.39996 + seed, flat = Math.sqrt(1 - up * up);
      planting.tuft(cx + Math.sin(way) * flat * r * 0.78, cy + up * r * 0.62, cz + Math.cos(way) * flat * r * 0.78, 0.86, k % 9 ? BLOSSOM : 0xfbe3ea);
    }
  }
  planting.build(trunk, { ...green, tuft: green.blossom });
}

/** Climbing roses up the castle's wall, either side of the postern. */
function climbers(planting: Planting, rng: () => number): void {
  const face = GARDEN.x0 + 0.05;
  for (const [z, wide, high] of [[GARDEN.z0 + 2.2, 1.7, 3.9], [POSTERN.z - 3.2, 1.25, 3.3], [POSTERN.z + 3.3, 1.25, 3.5], [POSTERN.z + 7.0, 1.5, 4.1]]) {
    for (let k = 0; k < 150; k++) {
      const up = rng() ** 0.8, spread = wide * (0.25 + 0.75 * Math.sin(Math.min(1, up * 1.35) * Math.PI * 0.62));
      const at: [number, number, number] = [face + 0.06 + rng() * 0.16, 0.15 + up * high, z + (rng() + rng() - 1) * spread];
      if (k % 3) planting.tuft(...at, 0.5, DARK_LEAF);
      else planting.flower(at[0] + 0.16, at[1], at[2], 0.17, k % 2 ? ROSE : BLUSH, 1.35, Math.PI / 2);
    }
  }
}

/** The garden's bounds: tall hedges north and east, the balustrade south, the wardens' statues before the hedge, urns. */
function bounds(yard: Yard, ward: Ward, clipped: Geometry[], planting: Planting, rng: () => number): void {
  const { group, mats, obstacles } = yard;
  const { x0, x1, z0, z1 } = GARDEN;
  const { high, thick } = TALL;
  clipped.push(hedge(x0 + 0.05, z0 - thick / 2, x1 + thick, z0 - thick / 2, high, thick), hedge(x1 + thick / 2, z0 - thick / 2, x1 + thick / 2, z1 + 0.4, high, thick));
  const from = WARD.half + 0.5 + TOWERS.r + 0.1;
  const rail = piece(group, 'garden balustrade');
  balustrade(rail, mats, new Vec3(from, 0, z1 + 0.16), new Vec3(x1 - 0.1, 0, z1 + 0.16));
  newel(rail, mats, x1 - 0.12, 0, z1 + 0.16);
  // (what bounds the floor, thick enough that nothing's stepped over)
  const box = (name: string, bx0: number, bx1: number, bz0: number, bz1: number, tall: number): void => {
    ward.solids.push({ name, at: new Mat4(), geometry: shapes.box(bx1 - bx0, tall, bz1 - bz0).translate((bx0 + bx1) / 2, tall / 2, (bz0 + bz1) / 2) });
  };
  box('garden hedge', x0 - 0.5, x1 + 2, z0 - 1.6, z0, high);
  box('garden hedge', x1, x1 + 1.6, z0 - 1.6, z1 + 1.6, high);
  box('garden balustrade', x0 - 1, x1 + 1.6, z1, z1 + 1.6, RAIL.high);
  for (const { east, south, half: [w, d] } of BEDS) {
    const [x, z] = byFountain(east, south);
    box('garden bed', x - w, x + w, z - d, z + d, EDGING.high);
  }
  // --- statues at the cross walk's north end and before the hedge, on plinths ---
  for (const [east, south, turn, tall] of [[0, -15.1, 0, 1.45], [-6, -15.35, 0, 1.05], [6, -15.35, 0, 1.05]]) {
    const [x, z] = byFountain(east, south);
    const node = at(yard, 'warden statue', x, z, turn);
    block(node, 0.86, 0.14, 0.86, 0, 0, 0, mats.trim);
    block(node, 0.68, 0.62, 0.68, 0, 0.14, 0, mats.trim);
    block(node, 0.8, 0.09, 0.8, 0, 0.76, 0, mats.trim);
    const figure = new Node();
    figure.position.y = 0.85;
    figure.scale.setScalar(tall);
    node.add(figure);
    stoneKnight(figure, mats);
    standing(node, group, obstacles, { one: true });
  }
  for (const [east, south, turn] of [[-3, -15.45, 0], [3, -15.45, 0], [-4.4, 15.35, Math.PI], [4.4, 15.35, Math.PI]]) {
    const [x, z] = byFountain(east, south);
    bench(yard, x, z, turn);
  }
  // --- urns of flowers by the postern, at the walks' ends and round the fountain ---
  for (const [east, south] of [[-12.2, -2.1], [-12.2, 2.1], [-1.75, 15.2], [1.75, 15.2], [12.2, -2.9], [12.2, 2.9]]) {
    const [x, z] = byFountain(east, south);
    const urn = at(yard, 'garden urn', x, z);
    block(urn, 0.5, 0.34, 0.5, 0, 0, 0, mats.trim);
    add(urn, shapes.lathe([[0.16, 0], [0.1, 0.06], [0.08, 0.14], [0.24, 0.3], [0.29, 0.46], [0.34, 0.5], [0.31, 0.52], [0.26, 0.48], [0, 0.47]]
      .map(([out, y]) => new Vec2(out, y)), 20), mats.marble, 0, 0.342, 0);
    standing(urn, group, obstacles, { one: true });
    bush(planting, x, 0.98, z, 0.26, 18, 16, BLUSH, rng, 0.15);
  }
}

/** Alder's barrow by the north bed, his can and a pail of cuttings; and the lanterns by the walks. */
function dressing(yard: Yard, planting: Planting): Vec3[] {
  const { mats, group, obstacles } = yard;
  const [bx, bz] = byFountain(-10.9, 6.2);
  const barrow = at(yard, 'gardener barrow', bx, bz, 2.5);
  block(barrow, 0.62, 0.05, 0.85, 0, 0.36, 0, mats.boards);
  for (const s of [-1, 1]) {
    block(barrow, 0.04, 0.28, 0.85, s * 0.3, 0.41, 0, mats.boards);
    pole(barrow, new Vec3(s * 0.26, 0.4, 0.75), new Vec3(s * 0.32, 0.56, -1.0), 0.026, mats.timber, 6);
    block(barrow, 0.05, 0.36, 0.05, s * 0.26, 0, -0.32, mats.timber);
    block(barrow, 0.56, 0.28, 0.04, 0, 0.41, s * 0.41, mats.boards);
  }
  add(barrow, shapes.torus(0.2, 0.035, 6, 20).rotateY(Math.PI / 2), mats.timber, 0, 0.235, 0.7);
  add(barrow, shapes.cylinder(0.03, 0.03, 0.5, 6).rotateZ(Math.PI / 2), mats.iron, 0, 0.235, 0.7);
  add(barrow, shapes.sphere(0.36, 14, 8, 0, TAU, 0, Math.PI / 2).scale(0.75, 0.55, 1), mats.earth, 0, 0.44, 0);
  standing(barrow, group, obstacles);
  for (let k = 0; k < 7; k++) planting.tuft(bx + Math.sin(k * 2.4) * 0.18, 0.66, bz + Math.cos(k * 2.4) * 0.2, 0.34, LEAF);
  const can = at(yard, 'watering can', bx + 1.0, bz + 0.7, 0.8);
  drum(can, 0.13, 0.15, 0.27, 0, 0, 0, mats.iron, 16);
  pole(can, new Vec3(0, 0.07, 0.13), new Vec3(0, 0.33, 0.42), 0.02, mats.iron, 8);
  add(can, shapes.cone(0.05, 0.07, 10).rotateX(-2.4), mats.iron, 0, 0.34, 0.43);
  add(can, shapes.torus(0.12, 0.011, 5, 14, Math.PI), mats.iron, 0, 0.26, 0).rotation.y = Math.PI / 2;
  bucket(can, mats, 0.45, 0, 0.1);
  standing(can, group, obstacles);
  // (four lanterns: the ward's lamps' lights come out to them with the hero, room.ts)
  return [[-2.2, 4.75], [2.2, -4.75], [-4.75, -2.2], [4.75, 2.2]].map(([east, south]) => {
    const [x, z] = byFountain(east, south);
    const post = at(yard, 'garden lantern', x, z);
    drum(post, 0.13, 0.18, 0.22, 0, 0, 0, mats.trim, 8);
    drum(post, 0.035, 0.05, 1.75, 0, 0.22, 0, mats.iron, 8);
    cage(post, mats, 0, 1.995, 0);
    obstacles.push({ x, z, r: 0.17, h: 2.2 });
    walkedPast(post);
    const toFountain = Math.hypot(east, south);
    return new Vec3(x - (east / toFountain) * 0.45, 1.55, z - (south / toFountain) * 0.45);
  });
}

/** Woods in clumps on the hillside round the walls, thinner towards the haze: crowns and trunks, each one mesh once merged. */
function woods(yard: Yard, green: GreenMats): void {
  const rng = mulberry(145);
  const parts: Geometry[] = [], stems: Geometry[] = [];
  for (let k = 0; k < 74; k++) {
    const way = rng() * TAU, out = 46 + rng() * 32;
    const x = LAND.x + Math.sin(way) * out, z = Math.cos(way) * out;
    const size = 1.7 + rng() * 2;
    parts.push(lumpy(shapes.icosahedron(1, 2), 0.09, k).scale(size, size * 1.15, size).translate(x, size * 1.5, z));
    stems.push(shapes.cylinder(0.2, 0.32, size * 1.2 + 3, 6).translate(x, size * 0.6 - 1.5, z));
  }
  const node = piece(yard.group, 'woods');
  const far = clippedMesh(parts, green);
  far.castShadow = false;
  node.add(far);
  for (const stem of stems) add(node, stem, yard.mats.timber).castShadow = false;
}

/** The garden built, a part a step. */
export function* buildGarden(yard: Yard, ward: Ward): Generator<void, Garden, undefined> {
  const { group, mats, obstacles, updaters } = yard;
  const green = greenMats();
  const planting = new Planting(311);
  const rng = mulberry(17);
  const clipped: Geometry[] = [];
  ground(group, mats);
  parterre(yard, clipped, planting);
  yield;
  const { out } = ARCHES;
  for (const [east, south, turn, colour] of [[-out, 0, Math.PI / 2, ROSE], [out, 0, Math.PI / 2, ROSE], [0, -out, 0, BLUSH], [0, out, 0, BLUSH]]) {
    roseArch(yard, planting, ...byFountain(east, south), turn, colour, rng);
  }
  rotunda(yard);
  yield;
  bounds(yard, ward, clipped, planting, rng);
  climbers(planting, rng);
  const lanterns = dressing(yard, planting);
  yield;
  TREES.forEach(([east, south], k) => blossomTree(yard, green, east, south, 71 + k * 13));
  woods(yard, green);
  yield;
  const hedges = piece(group, 'garden hedges');
  hedges.add(clippedMesh(clipped, green));
  const planted = piece(group, 'garden flowers');
  planting.build(planted, green);
  walkedPast(planted);
  yield;
  // --- the fountain, built about its own middle ---
  const basin = piece(group, 'garden fountain');
  basin.position.set(mid.x, 0, mid.z);
  const round: Obstacle[] = [];
  const light: FountainLight = buildFountain(basin, mats.trim, round, updaters);
  for (const one of round) obstacles.push({ ...one, x: one.x + mid.x, z: one.z + mid.z });
  yield;
  const flown = piece(group, 'garden butterflies');
  const butterflies = buildButterflies(flown, planting.spots());
  keepApart(flown);
  return {
    lanterns, butterflies,
    hour(day) {
      light(day);
      butterflies.hour(day);
    },
  };
}
