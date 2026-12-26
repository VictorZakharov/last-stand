// Highwarden's royal garden (data/castleGarden.ts: its plan): a terrace east of the ward, through the postern. An oval let out
// into alcoves, its tall hedge open to the south on a marble balustrade over the hills. Gravel walks cross at a fountain
// (the village's own, world/fountain.ts, in the castle's stone) under four rose arches; round it four beds curve, their
// flowers in ribbons of colour, and round those a ring walk. A rotunda stands in the eastern alcove and a warden's statue in
// the northern one, with blossom trees, and roses climbing the castle's wall. What it grows is greenery.ts', its
// butterflies butterflies.ts'.
import { LitMaterial, Mat4, Node, Outline, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { WARD, type WardSpot } from '../../data/castle';
import {
  ARCHES, BED, bedPieces, BEDS, byFountain, GARDEN, HEDGE_LINE, POSTERN, RAIL_LINE, RING, ROTUNDA, TREES,
} from '../../data/castleGarden';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import { buildFountain, type FountainLight } from '../fountain';
import { lumpy } from '../props';
import { keepApart } from '../rooms';
import { piece, standing, walkedPast } from '../solids';
import { balustrade, newel, RAIL } from './balustrade';
import { buildButterflies, type Butterflies } from './butterflies';
import { registerRest, rest } from './rest';
import { stoneKnight } from './warden';
import { clippedMesh, greenMats, hedgeAlong, hedgeRing, Planting, topiary, type GreenMats } from './greenery';
import { add, at, block, bucket, cage, drum, pole, type Yard } from './kit';
import { LAND, type Ward } from './ward';

/** the beds' low hedges and the garden's tall one: height and thickness (m) */
const EDGING = { high: 0.42, thick: 0.3 };
const TALL = { high: 2.3, thick: 1.15 };
/** the ribbons' flowers in turn: crimson, white, lavender, gold and violet */
const LAVENDER = 0x8b78cf, COLOURS = [0xb81f35, 0xb5ab9a, LAVENDER, 0xe0a326, 0x7a4bb4], ROSE = 0xc22742, BLUSH = 0xf0a6b4;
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

/** `line` (from the fountain) as an outline to lay flat with `lay`. */
const outlineOf = (line: readonly WardSpot[]): Outline => new Outline(line.map(([x, z]) => new Vec2(x, -z)));

/** The lawn and its gravel walks: the long one from the postern to the rotunda, the cross walk between the alcoves, the
 *  circle round the fountain and the ring walk round the beds. */
function ground(group: Node, mats: Yard['mats']): void {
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
}

/** The cobbled approach turns into jointed stone through the deep doorway, then
 *  breaks up into stepping stones, gravel and fallen rose petals at the garden end. */
function threshold(node: Node, mats: Yard['mats']): void {
  const random = mulberry(3216), centre = WARD.half + WARD.thick / 2;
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

/** how far inside `line` (x, z) is (m), or less than 0 outside it */
function inside(line: readonly WardSpot[], x: number, z: number): number {
  let within = false, near = Infinity;
  line.forEach(([ax, az], k) => {
    const [bx, bz] = line[(k + 1) % line.length];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) within = !within;
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t));
  });
  return within ? near : -near;
}

/** The parterre: each bed edged in clipped hedge, a ring with a clipped tree in its middle and a standard rose either
 *  side, and the rest flowers, in ribbons of colour that swirl out from the fountain. */
function parterre(yard: Yard, clipped: Geometry[], planting: Planting): void {
  const rng = mulberry(61);
  const { high, thick } = EDGING;
  const deep = (BED.from + BED.to) / 2;
  BEDS.forEach((line, bed) => {
    const soil = piece(yard.group, 'garden bed');
    lay(soil, shapes.flat(outlineOf(line)), yard.mats.earth, mid.x, 0.1, mid.z, 1.4);
    walkedPast(soil);
    clipped.push(hedgeAlong(line.map(([x, z]) => byFountain(x, z)), high, thick, true));
    const middle = Math.PI / 4 + (Math.PI / 2) * bed;
    const spot = (off: number): WardSpot => [Math.cos(middle + off) * deep, Math.sin(middle + off) * deep];
    const tree = spot(0), roses = [spot(-0.36), spot(0.36)];
    clipped.push(hedgeRing(...byFountain(...tree), 0.95, high * 0.9, 0.24), topiary(...byFountain(...tree), 2.1, 'cone'));
    for (const off of [-0.49, 0.49]) clipped.push(topiary(...byFountain(Math.cos(middle + off) * (BED.to - 0.8), Math.sin(middle + off) * (BED.to - 0.8)), 1.15, 'balls'));
    for (const rose of roses) standardRose(yard, planting, ...byFountain(...rose), rng);
    // --- its flowers ---
    const pitch = 0.28;
    for (let px = -BED.to; px <= BED.to; px += pitch) {
      for (let pz = -BED.to; pz <= BED.to; pz += pitch) {
        const x = px + (rng() - 0.5) * 0.14, z = pz + (rng() - 0.5) * 0.14;
        if (inside(line, x, z) < 0.3 || Math.hypot(x - tree[0], z - tree[1]) < 1.2) continue;
        if (roses.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 0.16)) continue;
        // (twelve ribbons to the turn, bent round as it goes out)
        const turn = Math.atan2(z, x) + Math.hypot(x, z) * 0.16;
        const ribbon = Math.floor((((turn / TAU) % 1) + 1) * 12) % COLOURS.length;
        const colour = COLOURS[ribbon], fine = colour === LAVENDER;
        const [wx, wz] = byFountain(x, z);
        planting.tuft(wx, 0.21, wz, 0.44, LEAF);
        const tall = (fine ? 0.4 : 0.34) + rng() * 0.09;
        planting.flower(wx, tall, wz, fine ? 0.11 : 0.2, colour);
        if (fine) for (let k = 1; k < 3; k++) planting.flower(wx + (rng() - 0.5) * 0.2, tall - 0.07 * k, wz + (rng() - 0.5) * 0.2, 0.09, colour);
      }
    }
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
  for (const s of [-1, 1]) {
    drum(node, 0.073, 0.073, 0.025, s * 0.7, 0.963, -0.17, mats.gold);
    add(node, shapes.sphere(0.065, 10, 8), mats.marble, s * 0.7, 1.038, -0.17);
    for (let k = 0; k < 3; k++) {
      const x = s * (0.102 + k * 0.211);
      block(node, 0.04, 0.37, 0.037, x, 0.477, -0.17, mats.marble);
      add(node, shapes.box(0.082, 0.082, 0.038).rotateZ(Math.PI / 4), mats.gold, x, 0.664, -0.16);
    }
  }
  rest(node, { kind: 'bench', span: 0.5, height: 0.48 });
  registerRest(yard, node, standing(node, group, obstacles));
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
  for (const [z, wide, high] of [[POSTERN.z - 7.4, 1.6, 3.9], [POSTERN.z - 3.2, 1.25, 3.3], [POSTERN.z + 3.3, 1.25, 3.5], [POSTERN.z + 7.6, 1.5, 4.1]]) {
    for (let k = 0; k < 150; k++) {
      const up = rng() ** 0.8, spread = wide * (0.25 + 0.75 * Math.sin(Math.min(1, up * 1.35) * Math.PI * 0.62));
      const at: [number, number, number] = [face + 0.06 + rng() * 0.16, 0.15 + up * high, z + (rng() + rng() - 1) * spread];
      if (k % 3) planting.tuft(...at, 0.5, DARK_LEAF);
      else planting.flower(at[0] + 0.16, at[1], at[2], 0.17, k % 2 ? ROSE : BLUSH, 1.35, Math.PI / 2);
    }
  }
}

/** The upright slab standing on `corners` (convex, in the ward's frame), `tall` (m): what keeps a body off. */
function slab(corners: readonly WardSpot[], tall: number): Geometry {
  return shapes.extrude(new Outline(corners.map(([x, z]) => new Vec2(x, -z))), { depth: tall, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

/** The garden's edge: the tall hedge, the balustrade, and what stands before them: the statue, benches and urns. */
function edges(yard: Yard, ward: Ward, clipped: Geometry[], planting: Planting, rng: () => number): void {
  const { group, mats, obstacles } = yard;
  // (each line's outward side, a corner's between its two stretches', so what's laid out from it has no gap)
  const outwards = (line: readonly WardSpot[], by: number): WardSpot[] => line.map(([x, z], k) => {
    const [ax, az] = line[Math.max(0, k - 1)], [bx, bz] = line[Math.min(line.length - 1, k + 1)];
    const long = Math.hypot(bx - ax, bz - az);
    return byFountain(x + ((bz - az) / long) * by, z - ((bx - ax) / long) * by);
  });
  const shut = (name: string, line: readonly WardSpot[], tall: number): void => {
    const inner = outwards(line, 0), outer = outwards(line, 1.6);
    for (let k = 1; k < line.length; k++) {
      ward.solids.push({ name, at: new Mat4(), geometry: slab([inner[k - 1], inner[k], outer[k], outer[k - 1]], tall) });
    }
  };
  const { high, thick } = TALL;
  clipped.push(hedgeAlong(outwards(HEDGE_LINE, thick / 2), high, thick));
  // (its south end stopped by a clipped cone)
  clipped.push(topiary(...outwards(HEDGE_LINE, thick / 2)[HEDGE_LINE.length - 1], high + 0.7, 'cone'));
  shut('garden hedge', HEDGE_LINE, high);
  const rail = piece(group, 'garden balustrade');
  const posts = outwards(RAIL_LINE, 0.16);
  posts.forEach(([x, z], k) => {
    newel(rail, mats, x, 0, z);
    if (k) balustrade(rail, mats, new Vec3(posts[k - 1][0], 0, posts[k - 1][1]), new Vec3(x, 0, z));
  });
  shut('garden balustrade', RAIL_LINE, RAIL.high);
  for (const corners of bedPieces()) ward.solids.push({ name: 'garden bed', at: new Mat4(), geometry: slab(corners, EDGING.high) });
  // --- the statues, on plinths ---
  for (const [east, south, tall] of [[0, -15.7, 1.45], [-6.6, -12.75, 1.05], [6.6, -12.55, 1.05]]) {
    const [x, z] = byFountain(east, south);
    const node = at(yard, 'warden statue', x, z, Math.atan2(-east, -south));
    block(node, 0.86, 0.14, 0.86, 0, 0, 0, mats.trim);
    block(node, 0.68, 0.62, 0.68, 0, 0.14, 0, mats.trim);
    block(node, 0.8, 0.09, 0.8, 0, 0.76, 0, mats.trim);
    const figure = new Node();
    figure.position.y = 0.85;
    figure.scale.setScalar(tall);
    node.add(figure);
    stoneKnight(figure, mats, east === 0 ? 'warden' : east > 0 ? 'shield' : 'lantern');
    for (const sign of [-1, 1]) {
      block(node, 0.058, 0.53, 0.054, sign * 0.27, 0.18, 0.343, mats.marble);
      for (const y of [0.204, 0.65]) block(node, 0.098, 0.048, 0.074, sign * 0.27, y, 0.349, mats.marble);
    }
    block(node, 0.387, 0.37, 0.029, 0, 0.259, 0.35, mats.stone);
    add(node, shapes.torus(0.139, 0.013, 6, 24), mats.gold, 0, 0.447, 0.374);
    for (let k = 0; k < 8; k++) {
      const a = TAU * k / 8;
      add(node, shapes.sphere(1, 7, 5).scale(0.025, 0.054, 0.017).rotateZ(-a), mats.marble,
        Math.sin(a) * 0.076, 0.447 + Math.cos(a) * 0.076, 0.38);
    }
    standing(node, group, obstacles, { one: true });
  }
  // (two by the statue, looking in at the fountain, and two over the hills)
  for (const [east, south, turn] of [[-2.2, -14.7, 0.7], [2.2, -14.7, -0.7], [-1.3, 15.2, -0.12], [1.3, 15.2, 0.12]]) {
    const [x, z] = byFountain(east, south);
    bench(yard, x, z, turn);
  }
  // --- urns of flowers, a pair at the postern and at each alcove ---
  for (const [east, south] of [[-12.4, -2.1], [-12.4, 2.1], [-3.5, 13.5], [3.5, 13.5], [-3.5, -13.4], [3.5, -13.4], [13, -3.4], [13, 3.4]]) {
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
  const [bx, bz] = byFountain(-10.6, 8.6);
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
export function* buildGarden(yard: Yard, ward: Ward, green = greenMats()): Generator<void, Garden, undefined> {
  const { group, mats, obstacles, updaters } = yard;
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
  edges(yard, ward, clipped, planting, rng);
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
