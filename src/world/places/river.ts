// The village's river (from Kenneth: "add river flowing through somewhere"; "river looks too basic", "more rocks, better
// textures, better ground under river"): its water down the bed the land has for it (`villageLand.ts`), the stones along
// its banks and bars and standing in it, what grows there (`riverLife.ts`), its fish
// (`river/fish.ts`) and what stirs its water (`river/water.ts`), the arched stone bridge the
// Thornwood's road crosses it by and the plank footbridge to the farm. A wade, knee deep: nothing keeps a body out of
// it but its great stones.
import { Color, Geometry, InstancedMesh, LitMaterial, Mesh, Node, Outline, Vec2, Vec3, floats } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { seeThrough } from '../../core/seeThrough';
import { rustLook } from '../../engine/custom';
import { riverLook, type Breaks } from '../../engine/looks/river';
import type { Obstacle } from '../../types';
import { valueNoise3 } from '../../core/patterns';
import { pbrMaterialMaps, rock } from '../../core/textures';
import { mulberry } from '../../util';
import { DRAW_STEP } from '../../data/farmWater';
import type { Spot } from '../../data/village';
import { rod } from '../cartKit';
import { skyOnWater } from '../fountain';
import { Blocks, tinted, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { setInstance } from '../props';
import { boulderGeo } from '../rockGeo';
import { GREYS, weatheredStone } from '../stoneProps';
import { riverLife, type River } from '../riverLife';
import { gatesDown, stock } from '../river/fish';
import { stirWater, stirred } from '../river/water';
import { BRIDGE, FOOTBRIDGE, RIVER, WATER_GATES, boardHeight, bridgeAt, deckRise, filled, landHeight, riverBend, riverComes, riverGoes, riverLine } from '../villageLand';

/** how the lamps are seen in it: broader and fainter than on the fountain's still basin, on whose terms each crease of
 *  running water held a white scrap of one */
const RIVER_LIT = { rough: 0.24, shine: 0.13, most: 0.5 };
/** how far out from its middle the river's edge is looked for, and how far its water runs in under the bank (m) */
const REACH = 2.9, UNDER = 0.16;
/** the stones: on its banks and bars, in its bed, and the pebbles between them; how many and how big (m) */
const STONES = { banks: 230, bed: 90, small: 0.07, big: 0.34 }, PEBBLES = { n: 620, small: 0.022, big: 0.07 };
/** the great stones that stand in it, which it breaks round: how far down it each is (a share), how far across, how big (m) */
const GREAT: readonly [number, number, number][] = [
  [0.14, 0.7, 0.42], [0.27, -0.75, 0.5], [0.31, 0.95, 0.3], [0.41, 0.65, 0.36], [0.565, -0.8, 0.52], [0.585, -0.25, 0.27], [0.78, 0.8, 0.45], [0.88, -0.6, 0.38],
];

/** The way the river runs at point `k` of its line, the village's own or one past it. */
function runAt(k: number, line = riverLine): Vec2 {
  const [ax, az] = line[Math.max(0, k - 1)], [bx, bz] = line[Math.min(line.length - 1, k + 1)];
  return new Vec2(bx - ax, bz - az).normalize();
}
const acrossAt = (k: number, off: number, line = riverLine): { x: number; z: number } => {
  const [x, z] = line[Math.min(line.length - 1, Math.max(0, k))], way = runAt(k, line);
  return { x: x - way.y * off, z: z + way.x * off };
};
/** How far out from its middle its water reaches at point `k`, on the side `side` (-1 or 1). */
function edgeAt(k: number, side: number, line = riverLine): number {
  for (let off = 0; off < REACH; off += 0.05) {
    const { x, z } = acrossAt(k, off * side, line);
    if (landHeight(x, z) > RIVER.water) return off;
  }
  return REACH;
}
/** Whether (x, z) is clear of both bridges and of the water gates, `pad` m off them. */
const clearOfBridges = (x: number, z: number, pad: number): boolean => filled(x, z) <= 0.01
  && WATER_GATES.every((gate) => Math.hypot(x - gate.x, z - gate.z) > 1.7 + pad)
  && Math.hypot(x - bridgeAt.x, z - bridgeAt.z) > BRIDGE.wide + 1 + pad && Math.hypot(x - FOOTBRIDGE.x, z - FOOTBRIDGE.z) > 2.1 + pad;
const RUN: River = {
  points: riverLine.length, at: (k, off) => acrossAt(k, off), way: (k) => runAt(k), edge: (k, side) => edgeAt(k, side),
  clear: (x, z, pad) => clearOfBridges(x, z, pad) && (x < DRAW_STEP.back - pad || x > DRAW_STEP.edge + pad
    || Math.abs(z - DRAW_STEP.z) > DRAW_STEP.half + pad),
};

const longOf = (line: readonly Spot[]): number => line.reduce((sum, [x, z], k) => (k ? sum + Math.hypot(x - line[k - 1][0], z - line[k - 1][1]) : 0), 0);

/** The water down `line`: a strip from bank to bank, its uv how far down it from `down` and how far across it (m), its colour
 *  the way it runs and how far off the nearer bank is (m / 4). */
function strip(line: readonly Spot[], down: number): Geometry {
  const at: number[] = [], uv: number[] = [], normal: number[] = [], colour: number[] = [], index: number[] = [];
  line.forEach(([x, z], k) => {
    // (at a line's end the way it runs is the village's own there, or a seam shows)
    const joins = line === riverComes && k === line.length - 1 ? 0 : line === riverGoes && !k ? riverLine.length - 1 : null;
    const [j, of] = joins === null ? [k, line] as const : [joins, riverLine] as const;
    const way = runAt(j, of), left = edgeAt(j, -1, of), right = edgeAt(j, 1, of), middle = (right - left) / 2;
    if (k) down += Math.hypot(x - line[k - 1][0], z - line[k - 1][1]);
    for (const [off, near] of [[-left - UNDER, 0], [-left, 0], [middle, (left + right) / 2], [right, 0], [right + UNDER, 0]]) {
      at.push(x - way.y * off, RIVER.water, z + way.x * off);
      uv.push(down, off);
      normal.push(0, 1, 0);
      colour.push(way.x * 0.5 + 0.5, way.y * 0.5 + 0.5, near / 4);
    }
    if (!k) return;
    const a = (k - 1) * 5;
    for (const o of [0, 1, 2, 3]) index.push(a + o, a + o + 1, a + o + 5, a + o + 1, a + o + 6, a + o + 5);
  });
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('normal', floats(normal, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('color', floats(colour, 3));
  g.setIndex(index);
  return g;
}

/** The river's water: the village's, and what comes down to it and goes on from it past the palisade, each drawn where
 *  it's in view, all in one skin and running as one. */
function water(stones: readonly Breaks[]): Mesh[] {
  const m = new LitMaterial({ color: 0x24473f, roughness: 0.1, metalness: 0.1, transparent: true, depthWrite: false, vertexColors: true });
  rustLook(m, riverLook(skyOnWater(), RIVER_LIT, stones, gatesDown(), stirred));
  m.userData.litMost = RIVER_LIT.most;
  const skin = seeThrough(m, 'prop');
  return ([[riverLine, 0], [riverComes, -longOf(riverComes)], [riverGoes, longOf(riverLine)]] as const).map(([line, down]) => {
    const mesh = new Mesh(strip(line, down), skin);
    mesh.name = line === riverLine ? 'river water' : 'river water past the wall';
    mesh.receiveShadow = true;
    mesh.userData.noMerge = mesh.userData.noBake = true;
    return mesh;
  });
}

/** The stones: great ones it breaks round, rounded ones along its banks and thick on its bars, pebbles between them. */
function stones(scene: Node, obstacles: Obstacle[]): Breaks[] {
  const rng = mulberry(7411), tone = new Color();
  const river = seeThrough(new LitMaterial({ ...pbrMaterialMaps(rock(17), 1.4, 1.6), color: 0xffffff, vertexColors: true, roughness: 0.9 }), 'prop');
  const lay = (name: string, geometry: Geometry[], count: number, casts: boolean, place: (n: number) => { x: number; z: number; size: number; sunk: number } | null): void => {
    const each = Math.ceil(count / geometry.length), meshes = geometry.map((g) => new InstancedMesh(g, river, each)), left = geometry.map(() => 0);
    for (let n = 0, tries = 0; n < count && tries < count * 6; tries++) {
      const spot = place(n);
      if (!spot) continue;
      const kind = n++ % meshes.length, { x, z, size, sunk } = spot;
      setInstance(meshes[kind], left[kind], x, landHeight(x, z) + size * sunk, z, (rng() - 0.5) * 0.3, rng() * 6.283, (rng() - 0.5) * 0.3, size * (0.95 + rng() * 0.5), size * (0.55 + rng() * 0.3), size);
      meshes[kind].setColorAt(left[kind]++, tone.set(ROCKS[Math.floor(rng() * ROCKS.length)]).multiplyScalar(0.8 + rng() * 0.45));
    }
    meshes.forEach((mesh, k) => {
      mesh.count = left[k];
      mesh.name = name;
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      scene.add(mesh);
    });
  };
  // (thicker and further out on the inside of a bend, where the river drops them)
  const byBank = (from: number, to: number): { x: number; z: number } | null => {
    const k = 5 + Math.floor(rng() * (riverLine.length - 10)), side = rng() < 0.5 ? -1 : 1, inside = riverBend(k) * side;
    if (rng() > 0.55 + 0.45 * inside) return null;
    const { x, z } = acrossAt(k, side * (edgeAt(k, side) + from + (to - from + Math.max(0, inside) * 0.5) * rng() * rng()));
    return clearOfBridges(x, z, 0) ? { x: x + (rng() - 0.5) * 0.3, z: z + (rng() - 0.5) * 0.3 } : null;
  };
  const inBed = (): { x: number; z: number } | null => {
    const { x, z } = acrossAt(5 + Math.floor(rng() * (riverLine.length - 10)), (rng() - 0.5) * 2.6);
    return clearOfBridges(x, z, -0.9) ? { x, z } : null;
  };
  const rounded = [31, 47, 59, 83].map((seed) => tinted(boulderGeo(seed, 1, 2), mossed(seed)));
  const size = (small: number, big: number, power: number): number => small + (big - small) * rng() ** power;
  lay('river stones', rounded, STONES.banks + STONES.bed, true, (n) => {
    const spot = n < STONES.banks ? byBank(-0.25, 1.05) : inBed();
    return spot && { ...spot, size: size(STONES.small, STONES.big, 3), sunk: 0.12 };
  });
  lay('river pebbles', [11, 23].map((seed) => tinted(boulderGeo(seed, 1, 1), mossed(seed))), PEBBLES.n, false, () => {
    const spot = byBank(-0.3, 0.9);
    return spot && { ...spot, size: size(PEBBLES.small, PEBBLES.big, 1.5), sunk: 0.2 };
  });
  const breaks = GREAT.map(([share, off, r]) => ({ ...acrossAt(Math.round(share * (riverLine.length - 1)), off), r })).filter(({ x, z }) => clearOfBridges(x, z, 0.5));
  let next = 0;
  lay('river boulders', [109, 131].map((seed) => tinted(boulderGeo(seed, 1, 3), mossed(seed))), breaks.length, true, () => {
    const { x, z, r } = breaks[next++ % breaks.length];
    return { x, z, size: r * 1.15, sunk: 0.8 };
  });
  for (const { x, z, r } of breaks) obstacles.push({ x, z, r, h: 0.3 });
  return breaks;
}

/** a river stone's colours: greys, a few warm or slate */
const ROCKS = [0x9a958a, 0x8b8a84, 0xa79d8b, 0x7c8180, 0xb0a793, 0x8f8272, 0x6f7678];
/** A stone's skin: blotched, moss on its top. */
const mossed = (seed: number) => (x: number, y: number, z: number, into: Color): Color => {
  const patch = valueNoise3(x * 2.1 + seed, y * 2.1, z * 2.1, seed), fine = valueNoise3(x * 9, y * 9, z * 9, seed + 1);
  const moss = Math.max(0, Math.min(1, (patch - 0.52) * 5)) * Math.max(0, Math.min(1, y * 1.6));
  return into.setScalar(0.72 + 0.3 * patch + 0.2 * fine).lerp(MOSS, moss * 0.8);
};
const MOSS = new Color(0x4d6428);

// --- the bridges ----------------------------------------------------------------------------------------------------

/** its arch's spring under the water, and how far its walls run on past its deck (m) */
const SPRING = -0.74, PAST = 0.25;
const archHigh = BRIDGE.rise - BRIDGE.crown - SPRING;
/** how long the arch's ring of stones is, out from its opening (m) */
const RING = 0.25;
const wallTop = (x: number): number => deckRise(x) + BRIDGE.parapet;

/** The arch's ring: wedges cut to its curve, as long round it as each other, a taller keystone at its crown. */
function archRing(b: Blocks, H: HouseMats, seed: number): void {
  const stones = 15, fine = 600, lengths = [0];
  const on = (a: number, out: number): Vec2 => {
    const nx = Math.cos(a) / BRIDGE.arch, ny = Math.sin(a) / archHigh, long = Math.hypot(nx, ny);
    return new Vec2(Math.cos(a) * BRIDGE.arch + nx / long * out, SPRING + Math.sin(a) * archHigh + ny / long * out);
  };
  for (let k = 1; k <= fine; k++) lengths.push(lengths[k - 1] + on(Math.PI * k / fine, 0).distanceTo(on(Math.PI * (k - 1) / fine, 0)));
  const angleAt = (share: number): number => Math.PI * lengths.findIndex((l) => l >= share * lengths[fine]) / fine;
  for (let k = 0; k < stones; k++) {
    const key = k === (stones - 1) / 2, a0 = angleAt((k + 0.025) / stones), a1 = angleAt((k + 0.975) / stones);
    const deep = BRIDGE.wall + (key ? 0.09 : 0.05), out = RING + (key ? 0.06 : 0), mid = (a0 + a1) / 2;
    const wedge = new Outline([on(a0, 0), on(a0, out), on(mid, out), on(a1, out), on(a1, 0), on(mid, 0)]);
    b.mesh(shapes.extrude(wedge, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), H.dressed, weatheredStone(0xa89f8c, seed + k, 0.5));
  }
}

/** A wall of the stone bridge, its face out to +z: a core with its arch open in it, courses of cut stone either side of
 *  it, the arch's ring of long stones and a coping over it. */
function bridgeWall(b: Blocks, H: HouseMats, seed: number): void {
  const rng = mulberry(seed), end = BRIDGE.half + PAST, n = 28, around = 20;
  const outline = [new Vec2(-end, -0.85)];
  for (let k = 0; k <= around; k++) {
    const a = Math.PI * (1 - k / around);
    outline.push(new Vec2(Math.cos(a) * BRIDGE.arch, SPRING + Math.sin(a) * archHigh));
  }
  outline.push(new Vec2(end, -0.85));
  for (let k = 0; k <= n; k++) { const x = end - 2 * end * k / n; outline.push(new Vec2(x, wallTop(x))); }
  const thick = BRIDGE.wall - 0.05;
  b.mesh(shapes.extrude(new Outline(outline), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2), H.dressed, 0x7d7566);
  const course = 0.2;
  for (let row = 0; row * course < BRIDGE.rise + BRIDGE.parapet + 0.4; row++) {
    const y0 = -0.4 + row * course, y1 = y0 + course;
    for (let x = -end - rng() * 0.3; x < end;) {
      const wide = 0.3 + rng() * 0.26, x0 = Math.max(-end, x), x1 = Math.min(end, x + wide);
      x += wide;
      if (x1 - x0 < 0.08 || Math.min(wallTop(x0), wallTop(x1)) < y1 - 0.07) continue;
      const high = Math.min(course, Math.min(wallTop(x0), wallTop(x1)) - y0), deep = BRIDGE.wall + rng() * 0.012;
      // (cut back to the arch's ring where it meets it)
      const up = (y0 - SPRING) / (archHigh + RING), ring = up < 1 ? (BRIDGE.arch + RING) * Math.sqrt(1 - up * up) : 0;
      const parts = ring && x1 > -ring && x0 < ring ? [[x0, -ring], [ring, x1]] : [[x0, x1]];
      for (const [from, to] of parts) if (to - from > 0.06) b.box(to - from - 0.016, high - 0.016, deep, (from + to) / 2, y0, 0, H.dressed, weatheredStone(GREYS[Math.floor(rng() * GREYS.length)], seed + row * 31 + x * 7, 0.7));
    }
  }
  archRing(b, H, seed);
  for (let k = 0; k < 14; k++) {
    const x0 = -end + 2 * end * k / 14, x1 = x0 + 2 * end / 14, y0 = wallTop(x0), y1 = wallTop(x1);
    const cap = b.at((x0 + x1) / 2, (y0 + y1) / 2, 0);
    cap.g.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    cap.box(Math.hypot(x1 - x0, y1 - y0) - 0.008, 0.1, BRIDGE.wall + 0.12, 0, -0.02, 0, H.dressed, weatheredStone(0xb0a794, seed + 90 + k, 0.4));
  }
  for (const s of [-1, 1]) {
    b.box(0.5, 1.5, 0.5, s * (end + 0.1), -0.45, 0, H.dressed, weatheredStone(0x9b9383, seed + 200 + s, 0.8));
    b.box(0.6, 0.12, 0.6, s * (end + 0.1), 1.05, 0, H.dressed, weatheredStone(0xb0a794, seed + 210 + s, 0.4));
  }
}

/** The arch's underside, from one wall to the other. */
function vault(b: Blocks, H: HouseMats): void {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], around = 18;
  for (let k = 0; k <= around; k++) {
    const a = Math.PI * k / around, x = Math.cos(a), y = Math.sin(a), n = new Vec2(-x / BRIDGE.arch, -y / archHigh).normalize();
    for (const s of [-1, 1]) {
      at.push(x * BRIDGE.arch, SPRING + y * archHigh, s * BRIDGE.wide);
      normal.push(n.x, n.y, 0);
      uv.push(k / around * 3, s * BRIDGE.wide);
    }
    if (k) { const o = (k - 1) * 2; index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('normal', floats(normal, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(index);
  b.mesh(g, H.dressed, weatheredStone(0x7f786a, 5, 0.8));
}

/** Circles a body is kept off along a bridge's side, `out` m off its middle line. */
function sides(at: { x: number; z: number; way: readonly [number, number] }, half: number, out: number, r: number, h: (x: number) => number, obstacles: Obstacle[]): void {
  const n = Math.ceil(half * 2 / (r * 1.3));
  for (const s of [-1, 1]) for (let k = 0; k <= n; k++) {
    const a = -half + 2 * half * k / n;
    obstacles.push({ x: at.x + at.way[0] * a - at.way[1] * out * s, z: at.z + at.way[1] * a + at.way[0] * out * s, r, h: h(a) });
  }
}

function stoneBridge(parent: Node, H: HouseMats, obstacles: Obstacle[]): void {
  const g = new Node();
  g.name = 'stone bridge';
  g.position.set(bridgeAt.x, 0, bridgeAt.z);
  g.rotation.y = -Math.atan2(bridgeAt.way[1], bridgeAt.way[0]);
  parent.add(g);
  const b = new Blocks(g), out = BRIDGE.wide + BRIDGE.wall / 2;
  for (const s of [-1, 1]) bridgeWall(b.at(0, 0, s * out), H, 820 + s);
  vault(b, H);
  sides(bridgeAt, BRIDGE.half + PAST + 0.25, out, BRIDGE.wall / 2 + 0.05, wallTop, obstacles);
}

const PLANKS = [0x8a6b48, 0x7b5e3e, 0x947452, 0x6f5436];
/** The gardener's water step. Pegs sit flush and the river end has no rail in the way of the pail. */
function waterStep(parent: Node, H: HouseMats): void {
  const { back, edge, half, z } = DRAW_STEP, boards = 11, span = (edge - back) / boards;
  const g = new Node(), rng = mulberry(547);
  g.name = 'garden water step';
  g.position.set(back, 0, z);
  parent.add(g);
  const b = new Blocks(g);
  for (let k = 0; k < boards; k++) {
    const d = (k + 0.5) * span, x = back + d;
    const board = b.at(d, boardHeight(x), 0, 0);
    board.g.rotation.z = Math.atan2(boardHeight(x + span / 2) - boardHeight(x - span / 2), span);
    board.box(span - 0.009, 0.055, half * 2 + rng() * 0.044, 0, -0.055, 0, H.dressed, PLANKS[k * 3 % PLANKS.length]);
    for (const side of [-1, 1]) {
      const v = side * (half - 0.135);
      board.box(0.027, 0.006, 0.027, 0, -0.003, v, H.dressed, 0x433326);
      if (k % 3 === 1) board.box(0.005, 0.002, 0.14, 0.032, 0, side * (half - 0.061), H.dressed, 0x463625);
      if (k === 4 || k === 10) board.box(0.12, 0.56, 0.12, 0, -0.615, v, H.dressed, 0x52402f);
      if (k > 0) rod(b, H, new Vec3(d - span, boardHeight(x - span) - 0.093, v),
        new Vec3(d, boardHeight(x) - 0.093, v), 0.055, 0x665038);
    }
  }
}

/** The plank footbridge: two trunks across the water, split boards over them, a handrail either side. */
function footbridge(parent: Node, H: HouseMats, obstacles: Obstacle[]): void {
  const { half, wide, low, rise } = FOOTBRIDGE, rng = mulberry(77), g = new Node();
  g.name = 'footbridge';
  g.position.set(FOOTBRIDGE.x, 0, FOOTBRIDGE.z);
  g.rotation.y = -Math.atan2(FOOTBRIDGE.way[1], FOOTBRIDGE.way[0]);
  parent.add(g);
  const b = new Blocks(g), top = (x: number): number => low + rise * Math.cos(x / half * Math.PI / 2);
  const boards = 25, step = half * 2 / boards;
  for (let k = 0; k < boards; k++) {
    const x = -half + (k + 0.5) * step, board = b.at(x, top(x) - 0.05, (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.03);
    board.g.rotation.z = Math.atan2(top(x + 0.1) - top(x - 0.1), 0.2);
    board.box(step - 0.018, 0.05, wide * 2 + rng() * 0.08, 0, 0, 0, H.dressed, PLANKS[Math.floor(rng() * PLANKS.length)]);
  }
  const spans = 6;
  for (const s of [-1, 1]) {
    for (let k = 0; k < spans; k++) {
      const x0 = -half + 2 * half * k / spans, x1 = x0 + 2 * half / spans;
      rod(b, H, new Vec3(x0, top(x0) - 0.14, s * (wide - 0.18)), new Vec3(x1, top(x1) - 0.14, s * (wide - 0.18)), 0.09, 0x5c4630);
      rod(b, H, new Vec3(x0, top(x0) + 0.82, s * wide), new Vec3(x1, top(x1) + 0.82, s * wide), 0.034, 0x86694a);
    }
    for (let k = 0; k <= 4; k++) {
      const x = -half + 0.12 + (2 * half - 0.24) * k / 4;
      rod(b, H, new Vec3(x, top(x) - 0.35, s * wide), new Vec3(x, top(x) + 0.9, s * wide), 0.045, 0x6d5238);
    }
  }
  sides(FOOTBRIDGE, half - 0.1, wide + 0.03, 0.09, (x) => top(x) + 0.9, obstacles);
}

export function build(kit: PlaceKit): void {
  const { M, scene, obstacles, updaters } = kit, all = new Node();
  all.name = 'river';
  all.userData.mergeApart = true;
  all.userData.mergeCell = 24;
  scene.add(all);
  const breaks = stones(scene, obstacles);
  scene.add(...water(breaks));
  riverLife(scene, RUN, M.house.dressed);
  const swim = stock(scene, RUN, breaks);
  updaters.push((dt) => { swim(dt); stirWater(dt); });
  stoneBridge(all, M.house, obstacles);
  footbridge(all, M.house, obstacles);
  waterStep(all, M.house);
}
