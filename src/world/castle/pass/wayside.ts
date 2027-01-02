// What people have built in the pass: the stone bridge the north road crosses the stream by, dry-stone walls along both roads, the
// fingerpost where they part, a farm on the far side of the valley and the old watchtower over the north road, its top
// fallen in. None is come nearer than some 30 m, so a thing is its shape and its big stones. Plain geometry, for a worker.
import type { Spot } from '../../../data/castlePlan';
import { Attribute, type Geometry, type Material, type Node, Vec3 } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../../util';
import { boulderGeo } from '../../rockGeo';
import { piece } from '../../solids';
import { Laid } from '../eased';
import { board, framed } from '../joinery';
import type { CastleMats } from '../mats';
import { archLine, moulded, MOULDED } from '../stonework';
import { block, put, TEXEL } from '../wallwork';
import { diggings } from './diggings';
import { CROSSING, FARM, landHigh, northRoad, passRoad, WATCH } from './lie';
import type { Course } from './lines';
import { noiseAt } from './noise';

/** a place of its own, its still parts merged among themselves and left out of a view it isn't in */
function apart(parent: Node, name: string): Node {
  const node = piece(parent, name);
  node.userData.mergeApart = true;
  return node;
}

/** `geometry` all of one colour, for a material that takes its corners'. */
function tinted(geometry: Geometry, [red, green, blue]: readonly number[]): Geometry {
  const count = geometry.attributes.position.count;
  geometry.setAttribute('color', new Attribute(Float32Array.from({ length: count * 3 }, (_, k) => [red, green, blue][k % 3]), 3));
  return geometry;
}

/** half how long the bridge is, half how wide, how high its parapets stand, and its arch's half width (m) */
const BRIDGE = { long: 8.6, half: 2.35, parapet: 0.85, arch: 4, thick: 0.38 };

/** The bridge: one arch, humped over it, a parapet each side. */
function bridge(parent: Node, mats: CastleMats): void {
  const { x, z, turn, deck, water } = CROSSING;
  const node = framed(parent, x, deck, z, turn);
  const { long, half, parapet, arch, thick } = BRIDGE;
  const hump = (along: number): number => 0.42 * (1 - (along / long) ** 2) - 0.05;
  const spring = water - deck + 0.35, rise = -0.38 - spring;
  const under = (along: number): number => (Math.abs(along) < arch ? spring + rise * Math.sqrt(1 - (along / arch) ** 2) : -5);
  const stops = Array.from({ length: 41 }, (_, k) => (k / 20 - 1) * long);
  for (const edge of [-arch, arch]) stops.push(edge - 0.001, edge + 0.001);
  stops.sort((a, b) => a - b);
  const [faces, deckTop] = [new Laid(), new Laid()];
  /** a run of quads between two lines over the stops, facing `out` */
  const run = (laid: Laid, one: (along: number) => Vec3, other: (along: number) => Vec3, out: Vec3, uvAcross: number | null): void => {
    let before: [number, number] | null = null;
    for (const along of stops) {
      const [near, far] = [one(along), other(along)];
      const [a, b] = [laid.corner(near, out, along * TEXEL, (uvAcross === null ? near.y : 0) * TEXEL), laid.corner(far, out, along * TEXEL, (uvAcross ?? far.y) * TEXEL)];
      if (before) laid.quad(before[0], a, b, before[1], out);
      before = [a, b];
    }
  };
  for (const side of [-1, 1]) {
    const [outer, inner] = [side * half, side * (half - thick)];
    run(faces, (along) => new Vec3(outer, under(along), along), (along) => new Vec3(outer, hump(along) + parapet, along), new Vec3(side, 0, 0), null);
    run(faces, (along) => new Vec3(inner, hump(along) - 0.1, along), (along) => new Vec3(inner, hump(along) + parapet, along), new Vec3(-side, 0, 0), null);
  }
  put(node, faces.geometry(), mats.wall, 0, 0, 0);
  // (its underside, from bank to bank)
  const soffit = new Laid();
  let before: [number, number] | null = null;
  for (let k = 0; k <= 16; k++) {
    const angle = Math.PI * (1 - k / 16), [along, y] = [Math.cos(angle) * arch, spring + Math.sin(angle) * rise];
    const way = new Vec3(0, -Math.sin(angle), -Math.cos(angle));
    const pair = [-half, half].map((across) => soffit.corner(new Vec3(across, y, along), way, across * TEXEL, k * 0.3)) as [number, number];
    if (before) soffit.quad(before[0], before[1], pair[1], pair[0], way);
    before = pair;
  }
  put(node, soffit.geometry(), mats.wall, 0, 0, 0);
  run(deckTop, (along) => new Vec3(-half, hump(along), along), (along) => new Vec3(half, hump(along), along), new Vec3(0, 1, 0), half * 2);
  put(node, tinted(deckTop.geometry(), [0.82, 0.74, 0.62]), mats.cobbles, 0, 0, 0);
  for (const side of [-1, 1]) {
    // (its arch's ring, and the coping laid along each parapet)
    const face = framed(node, side * half, 0, 0, (side * Math.PI) / 2);
    put(face, moulded(archLine(arch, spring, rise), MOULDED.arcade, 20), mats.trim, 0, 0, 0.012);
    for (let k = 0; k < 14; k++) {
      const along = ((k + 0.5) / 14 - 0.5) * long * 2;
      const slab = framed(node, side * (half - thick / 2), hump(along) + parapet, along);
      slab.rotation.x = Math.atan((0.84 * along) / long ** 2);
      block(slab, thick + 0.16, 0.16, (long * 2) / 14 - 0.02, 0, 0, 0, mats.trim);
    }
    for (const end of [-1, 1]) {
      block(node, 0.8, parapet + 1.3, 0.8, side * (half - 0.1), -1, end * (long - 0.1), mats.wall);
      block(node, 0.94, 0.2, 0.94, side * (half - 0.1), parapet + 0.3, end * (long - 0.1), mats.trim);
    }
  }
}

/** A dry-stone wall along `line`: its courses a rough batter, its cope stones on edge along the top, and here and there a
 *  stretch come down. */
function drystone(parent: Node, line: readonly Spot[], mats: CastleMats, seed: number): void {
  const rng = mulberry(seed);
  const laid = new Laid();
  const section: readonly [across: number, up: number][] = [[-0.42, -0.4], [-0.36, 0.35], [-0.25, 0.92], [0.25, 0.92], [0.36, 0.35], [0.42, -0.4]];
  let [before, run]: [number[] | null, number] = [null, 0];
  for (let k = 1; k < line.length; k++) {
    const [[ax, az], [bx, bz]] = [line[k - 1], line[k]];
    const long = Math.hypot(bx - ax, bz - az), [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    const steps = Math.max(1, Math.round(long / 0.8));
    for (let step = k === 1 ? 0 : 1; step <= steps; step++) {
      const share = step / steps, [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
      const y = landHigh(x, z);
      // (where frost or a sheep has had it down)
      const stands = Math.min(1, Math.max(0.22, 1.5 + noiseAt(x * 0.16, z * 0.16, seed) * 2.4));
      run += step ? long / steps : 0;
      const ring = section.map(([across, up], n) => {
        const off = across * (1 + (1 - stands) * 0.7) + (rng() - 0.5) * 0.09, high = (up > 0 ? up * stands : up) + (rng() - 0.5) * 0.08;
        const way = new Vec3(-dz * Math.sign(across), n === 2 || n === 3 ? 1.1 : 0.15, dx * Math.sign(across)).normalize();
        return laid.corner(new Vec3(x - dz * off, y + high, z + dx * off), way, run * 0.9, n * 0.5);
      });
      if (before) {
        for (let n = 1; n < ring.length; n++) {
          const side = n < 3 ? -1 : n > 3 ? 1 : 0;
          laid.quad(before[n - 1], ring[n - 1], ring[n], before[n], new Vec3(-dz * side, side ? 0.2 : 1, dx * side));
        }
      }
      before = ring;
      if (stands < 0.6) {
        if (rng() < 0.5) put(parent, boulderGeo(seed * 31 + run, 0.13 + rng() * 0.12, 0), mats.rubble, x - dz * (rng() - 0.5) * 2.2, y + 0.05, z + dx * (rng() - 0.5) * 2.2, rng() * TAU);
        continue;
      }
      for (const along of [0, 0.4]) {
        const cope = put(parent, boulderGeo(seed + Math.floor(rng() * 40), 0.25, 0), mats.rubble, x + dx * along, y + 0.98 * stands, z + dz * along, Math.atan2(dx, dz) + (rng() - 0.5) * 0.3);
        cope.scale.set(1, 0.7 + rng() * 0.45, 0.62 + rng() * 0.2);
      }
    }
  }
  put(parent, laid.geometry(), mats.rubble, 0, 0, 0);
}

/** The line `off` to one side of a road, between two places along it. */
function besideRoad(road: Course, from: number, to: number, off: number): Spot[] {
  const count = Math.round((to - from) / 4);
  return Array.from({ length: count + 1 }, (_, k): Spot => {
    const spot = road.at(from + ((to - from) * k) / count);
    return [spot.x - spot.dz * off, spot.z + spot.dx * off];
  });
}

/** The post where the roads part: a finger down each. */
function fingerpost(parent: Node, mats: CastleMats): void {
  const [x, z] = [14.8, 65];
  const node = framed(parent, x, landHigh(x, z), z);
  board(node, 0.17, 2.75, 0.17, 0, -0.3, 0, mats.weathered);
  for (const [turn, high] of [[-1.12, 1.98], [0.12, 1.6]]) {
    const finger = framed(node, 0, high, 0, turn);
    board(finger, 1.35, 0.27, 0.05, 0.62, 0, 0.11, mats.weathered);
    // (its point, on from the board's end)
    put(finger, shapes.cylinder(0.156, 0.156, 0.05, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), mats.weathered, 1.373, 0.135, 0.11, 0);
  }
  for (let k = 0; k < 6; k++) put(node, boulderGeo(5200 + k, 0.2, 1), mats.rubble, Math.sin(k * 1.05) * 0.26, 0.02, Math.cos(k * 1.05) * 0.26, k);
}

/** A roof's two slopes on walls `wide` by `deep`, its ridge along the width. */
function gabled(node: Node, wide: number, deep: number, eaves: number, rise: number, tone: readonly number[] | null, material: Material): void {
  const [over, half] = [0.45, deep / 2 + 0.42], drop = (rise * 0.42) / (deep / 2);
  const long = Math.hypot(half, rise + drop), lean = Math.atan2(rise + drop, half);
  for (const side of [-1, 1]) {
    const slope = framed(node, 0, eaves + rise, 0, side > 0 ? 0 : Math.PI);
    slope.rotation.order = 'YXZ';
    slope.rotation.x = lean;
    const geometry = shapes.box(wide + over * 2, tone ? 0.34 : 0.16, long + 0.08, tone ? 6 : 1, 1, tone ? 5 : 1).translate(0, 0.04, long / 2);
    put(slope, tone ? tinted(geometry, tone) : geometry, material, 0, 0, 0);
  }
}

/** A house: its walls limed, its gables with them, a door and small windows to its front, its chimney. */
function cottage(node: Node, mats: CastleMats, wide: number, deep: number, roof: 'thatch' | 'slate', walls: Material): void {
  const [eaves, rise] = [2.35, deep * 0.52];
  block(node, wide, eaves + 0.8, deep, 0, -0.8, 0, walls);
  for (const side of [-1, 1]) {
    const gable = new Laid(), out = new Vec3(side, 0, 0);
    const corners = [[-deep / 2, eaves], [deep / 2, eaves], [0, eaves + rise]].map(([across, y]) => gable.corner(new Vec3((side * wide) / 2, y, across), out, across * TEXEL, y * TEXEL));
    gable.triangle(corners[0], corners[1], corners[2], out);
    put(node, gable.geometry(), walls, 0, 0, 0);
  }
  gabled(node, wide, deep, eaves, rise, roof === 'thatch' ? [0.47, 0.45, 0.4] : null, roof === 'thatch' ? mats.thatch : mats.slate);
  block(node, 0.95, eaves + rise + 1.25, 0.8, wide / 2 - 0.55, 0, 0, mats.rubble);
  block(node, 1.1, 0.14, 0.95, wide / 2 - 0.55, eaves + rise + 1.25, 0, mats.trim);
  const front = framed(node, 0, 0, deep / 2);
  block(front, 1.05, 2, 0.1, -wide * 0.12, 0, 0, mats.darkWood);
  for (const x of [-wide * 0.34, wide * 0.14, wide * 0.36]) {
    block(front, 0.86, 0.82, 0.06, x, 1, 0, mats.trim);
    block(front, 0.66, 0.62, 0.1, x, 1.1, 0, mats.cast);
  }
}

/** The farm across the valley: a house, a cot, a byre, a stack of hay, and its fields walled. */
function farm(parent: Node, mats: CastleMats): void {
  const node = framed(parent, FARM.x, FARM.high, FARM.z);
  // (all of it looks to the castle, west over the valley)
  const west = -Math.PI / 2;
  cottage(framed(node, 1, 0, -6, west + 0.16), mats, 10.5, 6, 'thatch', mats.limewash);
  cottage(framed(node, -1.5, 0, 6.5, west - 0.22), mats, 7.4, 5, 'thatch', mats.limewash);
  cottage(framed(node, 8, 0, 3.5, west + 1.3), mats, 11, 5.6, 'slate', mats.rubble);
  for (const [x, z, r] of [[-7, -1.2, 1.7], [-8.2, 2.6, 1.35]]) {
    put(node, tinted(shapes.cylinder(r * 0.94, r * 0.8, 1.7, 12), [0.62, 0.55, 0.4]), mats.thatch, x, 0.8, z);
    put(node, tinted(shapes.cone(r * 1.06, 1.7, 12), [0.52, 0.47, 0.36]), mats.thatch, x, 2.45, z);
  }
  const at = (east: number, south: number): Spot => [FARM.x + east, FARM.z + south];
  drystone(parent, [at(-12, -19), at(-14, -8), at(-13, 3), at(-14, 15), at(-4, 20), at(9, 18)], mats, 61);
  drystone(parent, [at(-14, -8), at(-24, -10), at(-33, -14), at(-34, -2), at(-32, 12), at(-23, 17), at(-14, 15)], mats, 62);
  drystone(parent, [at(-23, 17), at(-25, 4), at(-24, -10)], mats, 63);
}

/** The old watchtower: a drum its top has fallen from, higher on one side, its stones about its foot. */
function watchtower(parent: Node, mats: CastleMats): void {
  const node = framed(parent, WATCH.x, WATCH.high - 0.6, WATCH.z, 0.7);
  const [sides, r, thick] = [30, 4.1, 0.95];
  const topAt = (k: number): number => {
    const way = (TAU * (k % sides)) / sides;
    const broken = 8.6 + Math.cos(way - 1.9) * 4.4 + noiseAt(Math.sin(way) * 2.3, Math.cos(way) * 2.3, 33) * 2.2;
    // (its courses: it comes down in steps, not a slope)
    return Math.round(broken / 0.45) * 0.45;
  };
  const drum = new Laid();
  for (let k = 0; k < sides; k++) {
    const [a, b] = [(TAU * k) / sides, (TAU * (k + 1)) / sides], top = topAt(k);
    const spot = (way: number, radius: number, y: number): Vec3 => new Vec3(Math.sin(way) * radius, y, Math.cos(way) * radius);
    const quad = (corners: readonly Vec3[], ways: readonly Vec3[], us: readonly number[], vs: readonly number[]): void => {
      const [c0, c1, c2, c3] = corners.map((at, n) => drum.corner(at, ways[n], us[n] * TEXEL, vs[n] * TEXEL));
      drum.quad(c0, c1, c2, c3, ways[0]);
    };
    const [wayA, wayB] = [spot(a, 1, 0), spot(b, 1, 0)];
    const batter = 1.09;
    quad([spot(a, r * batter, 0), spot(b, r * batter, 0), spot(b, r, top), spot(a, r, top)], [wayA, wayB, wayB, wayA], [a * r, b * r, b * r, a * r], [0, 0, top, top]);
    const [inA, inB] = [wayA.clone().negate(), wayB.clone().negate()];
    quad([spot(a, r - thick, 0), spot(b, r - thick, 0), spot(b, r - thick, top), spot(a, r - thick, top)], [inA, inB, inB, inA], [a * r, b * r, b * r, a * r], [0, 0, top, top]);
    const up = new Vec3(0, 1, 0);
    quad([spot(a, r, top), spot(b, r, top), spot(b, r - thick, top), spot(a, r - thick, top)], [up, up, up, up], [a * r, b * r, b * r, a * r], [0, 0, thick, thick]);
    const next = topAt(k + 1);
    if (Math.abs(next - top) > 0.01) {
      const way = new Vec3(Math.cos(b), 0, -Math.sin(b)).multiplyScalar(top > next ? 1 : -1);
      quad([spot(b, r, Math.min(top, next)), spot(b, r - thick, Math.min(top, next)), spot(b, r - thick, Math.max(top, next)), spot(b, r, Math.max(top, next))], [way, way, way, way], [0, thick, thick, 0],
        [next, next, top, top]);
    }
  }
  put(node, drum.geometry(), mats.wall, 0, 0, 0);
  const hole = (way: number, y: number, wide: number, high: number): void => {
    const face = framed(node, Math.sin(way) * r, y, Math.cos(way) * r, way);
    block(face, wide + 0.5, high + 0.4, 0.3, 0, -0.1, 0.05, mats.trim);
    block(face, wide, high, 0.34, 0, 0, 0.06, mats.cast);
  };
  hole(3.6, 0.7, 1.2, 2.2);
  for (const [way, y] of [[2.9, 5.6], [1.6, 7.8], [4.6, 5.2]]) hole(way, y, 0.34, 1.35);
  const rng = mulberry(415);
  for (let k = 0; k < 34; k++) {
    const way = 4.7 + (rng() - 0.5) * 2.6, out = r + 0.4 + rng() ** 1.6 * 6, size = 0.28 + rng() ** 2 * 0.6;
    const [x, z] = [WATCH.x + Math.sin(way + 0.7) * out, WATCH.z + Math.cos(way + 0.7) * out];
    put(parent, boulderGeo(4300 + k, size, 1), mats.rubble, x, landHigh(x, z) + size * 0.2, z, rng() * TAU).castShadow = false;
  }
}

/** All of it built. */
export function* wayside(parent: Node, mats: CastleMats): Generator<void> {
  bridge(apart(parent, 'pass bridge'), mats);
  yield;
  const lower = apart(parent, 'pass road walls');
  lower.userData.roadPart = false;
  // (between the two, and down the far side of the pass road as far as its bar)
  drystone(lower, besideRoad(northRoad, northRoad.long - 34, northRoad.long - 15, -3.9), mats, 51);
  drystone(lower, besideRoad(passRoad, 23, 38, 3.9), mats, 52);
  drystone(lower, besideRoad(passRoad, 66, 86, 3.9), mats, 53);
  fingerpost(lower, mats);
  yield;
  const camp = apart(parent, "diggers' camp");
  camp.userData.roadPart = false;
  diggings(camp, mats);
  yield;
  const upper = apart(parent, 'north road walls');
  const { long } = northRoad;
  drystone(upper, besideRoad(northRoad, long - 158, long - 96, 3.9), mats, 54);
  drystone(upper, besideRoad(northRoad, long - 88, long - 40, 3.9), mats, 55);
  drystone(upper, besideRoad(northRoad, long - 150, long - 118, -3.9), mats, 56);
  yield;
  farm(apart(parent, 'pass farm'), mats);
  yield;
  watchtower(apart(parent, 'pass watchtower'), mats);
}
