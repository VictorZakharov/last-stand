// Highwarden's walls (data/castle.ts: its plan): the ward's ground, its curtain walls with their wall-walk and
// battlements, a round tower at each corner, the gatehouse with its lowered portcullis, and the keep's front along the
// north, its door, its windows and its turrets. Each side is a group of its own, so the one the camera stands outside
// of is left out (`cutAway` in room.ts), its lowest courses staying as a stump.
import { DoubleSide, Geometry, LitMaterial, Mat4, Material, Mesh, Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { POSTERN } from '../../data/castleGarden';
import { KEEP, PLACES, SAND_R, TOWERS, WARD, WAY_BACK } from '../../data/castle';
import { mulberry, TAU } from '../../util';
import { boxWithUV } from '../propKit';
import type { CastleMats } from './mats';

/** a side of the ward */
export type Side = 'north' | 'south' | 'west' | 'east';
export const SIDES: readonly Side[] = ['north', 'south', 'west', 'east'];

/** how high the courses left of a cut wall stand (m) */
const STUMP = 0.45;
/** a battlement: how high and long each merlon is, the gap between two, its thickness, and the parapet it stands on (m) */
const MERLON = { high: 0.8, long: 0.95, gap: 0.65, thick: 0.42, foot: 0.45 };
/** the gate passage: its half width and its height to the arch's spring (m) */
const PASSAGE = { half: 1.9, spring: 2.5 };
/** the keep's door: its half width and its height to the spring (m) */
const DOOR = { half: 1.25, spring: 2.3 };
/** metres of wall a repeat of its stones covers, as `boxWithUV` lays them (its texel) */
const TEXEL = 0.5;

/** The ward as built: its sides, their towers, and what's cut with which side. */
export interface Ward {
  sides: Record<Side, Node>;
  /** each corner's tower, cut away with either side it stands on */
  corners: { node: Node; sides: readonly [Side, Side] }[];
  /** what a body and an arrow meet: a plain box or drum for each part of the walls */
  solids: { geometry: Geometry; at: Mat4; name: string }[];
}

/** A round wall's geometry with its stones the same size as a flat one's. */
function drumStones(top: number, foot: number, high: number, sides = 28, open = false): Geometry {
  const geometry = shapes.cylinder(top, foot, high, sides, 1, open);
  const uv = geometry.attributes.uv;
  const around = Math.max(1, Math.round(TAU * foot * TEXEL));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * high * TEXEL);
  return geometry;
}

/** A mesh that casts and takes shadows, its middle at (x, y, z). */
function put(parent: Node, geometry: Geometry, material: Material, x: number, y: number, z: number, turn = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A box standing on y0. */
const block = (parent: Node, w: number, h: number, d: number, x: number, y0: number, z: number, material: Material,
  turn = 0): Mesh => put(parent, boxWithUV(w, h, d, TEXEL), material, x, y0 + h / 2, z, turn);

/** A row of merlons along x from `from` to `to`, on their parapet, at depth z and height y. */
function battlement(parent: Node, from: number, to: number, y: number, z: number, mats: CastleMats, stone: Material): void {
  block(parent, to - from, MERLON.foot, MERLON.thick, (from + to) / 2, y, z, stone);
  const pitch = MERLON.long + MERLON.gap;
  const count = Math.max(1, Math.floor((to - from + MERLON.gap) / pitch));
  const first = (from + to) / 2 - ((count - 1) * pitch) / 2;
  for (let k = 0; k < count; k++) {
    const x = first + k * pitch;
    block(parent, MERLON.long, MERLON.high, MERLON.thick, x, y + MERLON.foot, z, stone);
    block(parent, MERLON.long + 0.1, 0.1, MERLON.thick + 0.12, x, y + MERLON.foot + MERLON.high, z, mats.trim);
  }
}

/** A round tower: its battered foot, its shaft, a corbelled crown with its merlons, and a slate cone where `roofed`. */
function tower(parent: Node, r: number, high: number, mats: CastleMats, roofed: boolean): void {
  put(parent, drumStones(r + 0.02, r + 0.35, 1.3), mats.wall, 0, 0.65, 0);
  put(parent, drumStones(r, r, high - 1.3), mats.wall, 0, 1.3 + (high - 1.3) / 2, 0);
  put(parent, drumStones(r + 0.32, r, 0.55), mats.trim, 0, high + 0.275, 0);
  put(parent, drumStones(r + 0.32, r + 0.32, 0.5), mats.wall, 0, high + 0.8, 0);
  const merlons = Math.round((TAU * (r + 0.2)) / (MERLON.long + MERLON.gap));
  for (let k = 0; k < merlons; k++) {
    const angle = (TAU * k) / merlons;
    const out = r + 0.12;
    put(parent, boxWithUV(MERLON.long, MERLON.high, 0.4, TEXEL), mats.wall,
      Math.sin(angle) * out, high + 1.05 + MERLON.high / 2, Math.cos(angle) * out, angle);
  }
  if (roofed) roof(parent, r - 0.25, high + 1.05, r * 1.75, mats);
  // (loops to shoot from, dark in its shaft)
  for (let k = 0; k < 4; k++) {
    const angle = (TAU * k) / 4 + Math.PI / 4;
    put(parent, shapes.box(0.14, 1.1, 0.1), mats.dark, Math.sin(angle) * r, high * 0.58, Math.cos(angle) * r, angle);
  }
}

/** A cone of slates on a drum, its eaves out over it, a ball and a spike at its top. */
function roof(parent: Node, r: number, y: number, high: number, mats: CastleMats): void {
  put(parent, drumStones(r, r, 1.1), mats.keep, 0, y + 0.55, 0);
  const cone = shapes.cone(r + 0.4, high, 28, 1);
  const uv = cone.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(r * 5), uv.getY(i) * high * 0.6);
  put(parent, cone, mats.slate, 0, y + 1.1 + high / 2, 0);
  put(parent, shapes.sphere(0.13, 10, 8), mats.iron, 0, y + 1.1 + high, 0);
  put(parent, shapes.cylinder(0.02, 0.04, 1.6, 6), mats.iron, 0, y + 1.9 + high, 0);
}

/** A round-topped opening's surround (x across, y up, its face to +z): blocks up its sides and round its head. */
export function surround(parent: Node, half: number, spring: number, z: number, mats: CastleMats): void {
  // (its stones stand a little into the opening, past the wall's own edge)
  const thick = 0.42, deep = 0.34, lip = 0.02;
  for (const side of [-1, 1]) {
    for (let k = 0; k * 0.5 < spring - 0.05; k++) {
      const high = Math.min(0.5, spring - k * 0.5);
      block(parent, thick + (k % 2) * 0.12, high, deep + (k % 2) * 0.02, side * (half - lip + thick / 2), k * 0.5, z, mats.trim);
    }
  }
  const stones = 11;
  for (let k = 0; k < stones; k++) {
    const angle = (Math.PI * (k + 0.5)) / stones;
    const out = half - lip + thick / 2 + (k === (stones - 1) / 2 ? 0.07 : 0);
    const stone = put(parent, boxWithUV(thick, (Math.PI * (half + thick / 2)) / stones - 0.02, deep + 0.01 + (k % 2) * 0.02, TEXEL), mats.trim,
      Math.cos(angle) * out, spring + Math.sin(angle) * out, z);
    stone.rotation.z = angle;
  }
}

/** The dark of a round-topped opening, a sheet just before the wall's face. */
export function opening(half: number, spring: number): Geometry {
  const path = new shapes.Outline();
  path.moveTo(-half, 0);
  path.lineTo(half, 0);
  path.lineTo(half, spring);
  path.absarc(0, spring, half, 0, Math.PI, false);
  path.lineTo(-half, 0);
  return shapes.flat(path, 20);
}

/** how many buttressed bays a curtain wall `long` from end to end has */
const baysOf = (long: number): number => Math.round(long / 6.4);
/** How far along such a wall from its middle it's bare between two buttresses, about `bays` of them out (m). */
export const betweenBays = (long: number, bays: number): number =>
  (Math.round(bays - (baysOf(long) % 2) / 2) + (baysOf(long) % 2) / 2) * (long / baysOf(long));

/** A wall `long` by `high` and `thick` about z = 0, standing on the stump's courses, with the postern's round-topped way
 *  through it at x = `POSTERN.z` (the east wall's own x). */
function pierced(long: number, high: number, thick: number): Geometry {
  const { z: at, half, spring } = POSTERN;
  const outline = new shapes.Outline();
  outline.moveTo(-long / 2, STUMP);
  outline.lineTo(at - half, STUMP);
  outline.lineTo(at - half, spring);
  outline.absarc(at, spring, half, Math.PI, 0, true);
  outline.lineTo(at + half, STUMP);
  outline.lineTo(long / 2, STUMP);
  outline.lineTo(long / 2, high);
  outline.lineTo(-long / 2, high);
  const geometry = shapes.extrude(outline, { depth: thick, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -thick / 2);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return geometry;
}

/** The postern's dressed stones on both faces of the east wall, and its iron gate stood open into the garden. */
function postern(parent: Node, mats: CastleMats): void {
  const { half, spring, z } = POSTERN;
  for (const [face, turn] of [[0.02, 0], [-WARD.thick - 0.02, Math.PI]]) {
    const frame = new Node();
    frame.position.set(z, 0, face);
    frame.rotation.y = turn;
    parent.add(frame);
    surround(frame, half, spring, 0.05, mats);
  }
  for (const side of [-1, 1]) {
    const leaf = new Node();
    leaf.position.set(z + side * (half + 0.03), 0, -WARD.thick - 0.26);
    leaf.rotation.y = Math.PI / 2 - side * 0.35;
    parent.add(leaf);
    for (let k = 0; k <= 6; k++) {
      const x = 0.05 + k * 0.17;
      block(leaf, 0.026, spring + 0.1 + 0.55 * Math.sqrt(1 - (k / 6.5) ** 2), 0.026, x, 0.06, 0, mats.iron);
    }
    for (const y of [0.2, 1.0, spring]) block(leaf, 1.1, 0.045, 0.034, 0.55, y, 0, mats.iron);
    put(leaf, shapes.torus(0.17, 0.014, 6, 20), mats.gold, 0.55, 1.42, 0.02).castShadow = false;
  }
}

/** A curtain wall along x, its inner face at z = 0 and its outside to -z, `long` from end to end. */
function curtain(parent: Node, long: number, mats: CastleMats, open = false): void {
  const { high, thick } = WARD;
  if (open) put(parent, pierced(long, high, thick), mats.wall, 0, 0, -thick / 2);
  else block(parent, long, high - STUMP, thick, 0, STUMP, -thick / 2, mats.wall);
  // (a string course under the walk, the walk's flags, its kerb and the battlement outside)
  block(parent, long - 0.28, 0.18, 0.14, 0, high - 0.5, 0.07, mats.trim);
  block(parent, long - 0.12, 0.1, thick + 0.1, 0, high - 0.02, -thick / 2, mats.trim);
  battlement(parent, -long / 2, long / 2, high, -thick + MERLON.thick / 2, mats, mats.wall);
  // (buttresses, so a long wall isn't a sheet)
  const bays = baysOf(long);
  for (let k = 0; k < bays; k++) {
    const x = ((k + 0.5) / bays - 0.5) * long;
    block(parent, 0.9, high - 1.5, 0.34, x, 0, 0.17, mats.wall);
    const cap = put(parent, boxWithUV(0.98, 0.14, 0.52, TEXEL), mats.trim, x, high - 1.42, 0.16);
    cap.rotation.x = 0.55;
  }
}

/** The ground: the ward's trodden earth, a cobbled way from the gate to the keep and round the fire, the training
 *  ground's sand, and the grass of the hill outside running off into the haze, with its ridges. */
function ground(parent: Node, mats: CastleMats): void {
  const lay = (geometry: Geometry, material: Material, x: number, y: number, z: number, metres: number): Mesh => {
    const flat = geometry.rotateX(-Math.PI / 2);
    const { position, uv } = flat.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + x) / metres, -(position.getZ(i) + z) / metres);
    const mesh = put(parent, flat, material, x, y, z);
    mesh.castShadow = false;
    return mesh;
  };
  const inner = WARD.half * 2 + 0.4;
  lay(shapes.plane(inner, inner), mats.earth, 0, 0, 0, 3.2);
  lay(wandering(1.75, 34, 0.16), mats.cobbles, 0, 0.012, 0.6, 2.4);
  lay(ragged(4.3, 0.22, 5), mats.cobbles, PLACES.fire[0], 0.02, PLACES.fire[1], 2.4);
  lay(ragged(2.5, 0.2, 9), mats.cobbles, PLACES.well[0], 0.016, PLACES.well[1], 2.4);
  // (and a way from the arch to the well)
  lay(wandering(0.95, 9.6, 0.12).rotateZ(Math.PI / 2), mats.cobbles, -11.9, 0.008, WAY_BACK.z, 2.4);
  // (and one from the road to the postern)
  lay(wandering(0.95, 18.6, 0.12).rotateZ(Math.PI / 2 + 0.035), mats.cobbles, 10.4, 0.006, POSTERN.z + 0.3, 2.4);
  lay(ragged(SAND_R + 0.5, 0.12, 3), mats.sand, PLACES.sand[0], 0.014, PLACES.sand[1], 3);
  const hill = put(parent, shapes.ring(WARD.half, 420, 72, 6).rotateX(-Math.PI / 2), mats.grass, 0, -0.03, 0);
  hill.castShadow = false;
  ridges(parent, mats);
}

/** A strip along z, `half` wide each way and `long`, its edges wandering by `by`. */
function wandering(half: number, long: number, by: number): Geometry {
  const path = new shapes.Outline();
  const steps = 26;
  const edge = (k: number, side: number): [number, number] => [
    side * (half + by * Math.sin(k * 1.9 + side * 2) + by * 0.6 * Math.sin(k * 4.3 + side)), (k / steps - 0.5) * long,
  ];
  path.moveTo(...edge(0, -1));
  for (let k = 0; k <= steps; k++) path.lineTo(...edge(k, 1));
  for (let k = steps; k >= 0; k--) path.lineTo(...edge(k, -1));
  return shapes.flat(path, 1);
}

/** A disc of radius `r`, its edge ragged by a share `by`. */
function ragged(r: number, by: number, seed: number): Geometry {
  const path = new shapes.Outline();
  const steps = 48;
  for (let k = 0; k <= steps; k++) {
    const angle = (TAU * k) / steps;
    const out = r * (1 + by * 0.25 * (Math.sin(angle * 5 + seed) + Math.sin(angle * 9 + seed * 2.3) * 0.6));
    if (k) path.lineTo(Math.cos(angle) * out, Math.sin(angle) * out);
    else path.moveTo(out, 0);
  }
  return shapes.flat(path, 1);
}

/** the middle of the castle's land, the ward and its garden (m): the hills stand round it */
export const LAND = { x: 13 };

/** The hills round the pass, two rings of ridges fading into the haze. */
function ridges(parent: Node, mats: CastleMats): void {
  const rng = mulberry(77);
  const far = new LitMaterial({ color: 0x5d7a63, roughness: 1, side: DoubleSide });
  for (const [r, high, material] of [[96, 13, mats.grass], [142, 34, far]] as const) {
    const peaks = 72;
    const tops = Array.from({ length: peaks }, () => 0.45 + rng() * 0.55);
    const profile = shapes.lathe([new Vec2(r - 26, -0.4), new Vec2(r - 9, high * 0.42), new Vec2(r, high), new Vec2(r + 8, 0)],
      peaks);
    const { position } = profile.attributes;
    for (let i = 0; i < position.count; i++) {
      const around = Math.round((Math.atan2(position.getZ(i), position.getX(i)) / TAU + 1) * peaks) % peaks;
      const share = (tops[around] + tops[(around + 1) % peaks] + tops[(around + 2) % peaks]) / 3;
      position.setY(i, position.getY(i) * share);
    }
    profile.computeVertexNormals();
    const ridge = put(parent, profile, material, LAND.x, 0, 0);
    ridge.castShadow = ridge.receiveShadow = false;
  }
}

/** The gatehouse's foot, `wide` and `deep` about z = 0, the round-topped passage through it. */
function passage(wide: number, deep: number): Geometry {
  const { half, spring } = PASSAGE;
  const outline = new shapes.Outline();
  outline.moveTo(-wide / 2, 0);
  outline.lineTo(-half, 0);
  outline.lineTo(-half, spring);
  outline.absarc(0, spring, half, Math.PI, 0, true);
  outline.lineTo(half, 0);
  outline.lineTo(wide / 2, 0);
  outline.lineTo(wide / 2, spring + half);
  outline.lineTo(-wide / 2, spring + half);
  const geometry = shapes.extrude(outline, { depth: deep, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -deep / 2);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return geometry;
}

/** The gatehouse in the south wall (its frame: x across, its inner face at z = 0, outside to -z). */
function gatehouse(parent: Node, mats: CastleMats): void {
  const { gateR, gateHigh, gateApart } = TOWERS;
  for (const side of [-1, 1]) {
    const flank = new Node();
    flank.position.set(side * gateApart, 0, -WARD.thick / 2);
    parent.add(flank);
    tower(flank, gateR, gateHigh, mats, false);
  }
  const over = WARD.high + 1.5;
  const wide = (gateApart - gateR) * 2 + 0.9;
  block(parent, wide, over - PASSAGE.spring - PASSAGE.half, 1.9, 0, PASSAGE.spring + PASSAGE.half, -0.75, mats.wall);
  battlement(parent, -wide / 2, wide / 2, over, 0.02, mats, mats.wall);
  // (the passage through it, open to the slide outside)
  put(parent, passage(wide, 1.9), mats.wall, 0, 0, -0.75);
  surround(parent, PASSAGE.half, PASSAGE.spring, 0.1, mats);
  // (the portcullis, down: the road's under the hillside beyond it)
  const top = PASSAGE.spring + PASSAGE.half;
  for (let k = -4; k <= 4; k++) {
    const x = k * 0.43;
    const high = PASSAGE.spring + Math.sqrt(Math.max(0.05, PASSAGE.half ** 2 - x * x));
    block(parent, 0.11, high, 0.11, x, 0, -0.42, mats.timber);
  }
  for (let y = 0.5; y < top - 0.4; y += 0.55) {
    const half = y < PASSAGE.spring ? PASSAGE.half : Math.sqrt(PASSAGE.half ** 2 - (y - PASSAGE.spring) ** 2);
    block(parent, half * 2, 0.09, 0.07, 0, y, -0.36, mats.iron);
  }
}

/** A lancet window lit from inside, on a wall's face (z = 0 facing +z). */
function lancet(parent: Node, x: number, y: number, half: number, high: number, mats: CastleMats): void {
  put(parent, opening(half, high), mats.window, x, y, 0.05).castShadow = false;
  block(parent, half * 2 + 0.3, 0.14, 0.24, x, y - 0.14, 0.1, mats.trim);
  for (const side of [-1, 1]) block(parent, 0.14, high, 0.16, x + side * (half + 0.07), y, 0.07, mats.trim);
  const arch = put(parent, shapes.torus(half + 0.07, 0.08, 6, 14, Math.PI), mats.trim, x, y + high, 0.07);
  arch.castShadow = false;
  block(parent, 0.05, high + half, 0.04, x, y, 0.08, mats.iron);
  for (let bar = 0.39; bar < high; bar += 0.39) {
    block(parent, half * 2, 0.032, 0.024, x, y + bar, 0.079, mats.iron);
  }
  put(parent, shapes.torus(half * 0.52, 0.022, 5, 16), mats.gold, x, y + high, 0.105);
  put(parent, shapes.box(0.16, 0.16, 0.035).rotateZ(Math.PI / 4), mats.blue, x, y + high, 0.113);
  for (const sign of [-1, 1]) {
    block(parent, 0.21, 0.093, 0.202, x + sign * (half + 0.07), y + high - 0.065, 0.076, mats.trim);
    block(parent, 0.085, 0.206, 0.174, x + sign * (half + 0.02), y - 0.32, 0.087, mats.trim);
  }
}

/** The keep's front (its frame: x across, its face at z = 0, the ward to +z). */
function keepFront(parent: Node, mats: CastleMats): void {
  const { half, high, out } = KEEP;
  const deep = out + 4;
  block(parent, half * 2, 1.1, deep + 0.5, 0, 0, -deep / 2 + 0.25, mats.wall);
  block(parent, half * 2 + 0.12, 0.16, deep + 0.62, 0, 1.1, -deep / 2 + 0.25, mats.trim);
  block(parent, half * 2, high - 1.1, deep, 0, 1.1, -deep / 2, mats.keep);
  block(parent, half * 2 + 0.3, 0.22, 0.2, 0, 5.1, 0.02, mats.trim);
  // (corbels under the crown)
  for (let k = 0; k <= 16; k++) {
    block(parent, 0.3, 0.42, 0.4, (k / 16 - 0.5) * (half * 2 - 0.6), high - 0.42, 0.16, mats.trim);
  }
  block(parent, half * 2 + 0.1, 0.5, deep + 0.4, 0, high, -deep / 2 + 0.16, mats.keep);
  battlement(parent, -half, half, high + 0.5, 0.16, mats, mats.keep);
  // (a great tower rising behind)
  block(parent, 7, 7.5, 5, 0, high, -4.6, mats.keep);
  block(parent, 7.4, 0.3, 5.4, 0, high + 7.5, -4.6, mats.trim);
  battlement(parent, -3.6, 3.6, high + 7.8, -2.2, mats, mats.keep);
  for (const x of [-1.7, 0, 1.7]) {
    const face = new Node();
    face.position.set(x, high + 2.6, -2.1);
    parent.add(face);
    lancet(face, 0, 0, 0.32, 1.7, mats);
  }
  // --- its door, and the porch's steps' two pillars ---
  const face = new Node();
  face.position.z = 0.54;
  parent.add(face);
  put(face, opening(DOOR.half, DOOR.spring), mats.planks, 0, 0.02, 0.06);
  surround(face, DOOR.half, DOOR.spring, 0.12, mats);
  block(face, 0.05, DOOR.spring + DOOR.half, 0.05, 0, 0, 0.08, mats.dark);
  for (const y of [0.54, 1.45, 2.35]) block(face, DOOR.half * 2 - 0.05, 0.12, 0.05, 0, y, 0.09, mats.iron);
  for (const side of [-1, 1]) {
    const ring = put(face, shapes.torus(0.12, 0.022, 6, 16), mats.iron, side * 0.26, 1.2, 0.15);
    ring.castShadow = false;
    block(face, 0.62, 3.9, 0.5, side * 2.25, 0, 0.16, mats.trim);
    put(face, shapes.sphere(0.3, 14, 10), mats.trim, side * 2.25, 4.15, 0.16);
  }
  for (const x of [-6.1, -4.2, 4.2, 6.1]) lancet(parent, x, 2.4 + 0.2, 0.34, 1.35, mats);
  for (const x of [-6.1, -3.2, 0, 3.2, 6.1]) lancet(parent, x, 6.6, 0.42, 2.1, mats);
  // --- a turret at each of its front corners ---
  for (const side of [-1, 1]) {
    const turret = new Node();
    turret.position.set(side * (half + 0.2), 0, -0.7);
    parent.add(turret);
    tower(turret, 1.75, high + 1.2, mats, true);
  }
}

/** A wedge of the hillside come down against the gate from outside, seen through the portcullis and over it. */
function slide(parent: Node, mats: CastleMats): void {
  const rng = mulberry(19);
  // (the hillside itself, which the boulders lie on)
  const bank = put(parent, shapes.icosahedron(6, 3), mats.earth, 0.6, -0.6, -9.5);
  bank.scale.set(1.5, 1.05, 0.95);
  for (let k = 0; k < 44; k++) {
    const size = 0.5 + rng() * 1.5;
    const rock = put(parent, shapes.icosahedron(size, 1), mats.stone, (rng() - 0.5) * 12, size * 0.3 + rng() * 1.4,
      -3.4 - rng() * 7, rng() * TAU);
    rock.scale.set(1, 0.65 + rng() * 0.4, 0.8 + rng() * 0.4);
  }
}

/** Highwarden's walls and ground built under `group`. */
export function buildWard(group: Node, mats: CastleMats): Ward {
  const { half, thick, high } = WARD;
  ground(group, mats);
  const solids: Ward['solids'] = [];
  const side = (name: Side, x: number, z: number, turn: number): Node => {
    const node = new Node();
    node.name = `castle ${name}`;
    node.position.set(x, 0, z);
    node.rotation.y = turn;
    group.add(node);
    // (the courses left of it when it's cut away)
    const stump = new Node();
    stump.position.copy(node.position);
    stump.rotation.y = turn;
    group.add(stump);
    if (name === 'south') {
      // (open at the gate)
      const open = PASSAGE.half + 0.05;
      for (const s of [-1, 1]) block(stump, half - open, STUMP, thick, s * (open + half) / 2, 0, -thick / 2, mats.wall);
    } else if (name === 'east') {
      // (and at the postern)
      for (const [from, to] of [[-half, POSTERN.z - POSTERN.half], [POSTERN.z + POSTERN.half, half]]) {
        block(stump, to - from, STUMP, thick, (from + to) / 2, 0, -thick / 2, mats.wall);
      }
    } else block(stump, half * 2, STUMP, thick, 0, 0, -thick / 2, mats.wall);
    const at = new Mat4().makeRotationY(turn).setPosition(x, 0, z);
    // (a box each side of the postern in the east wall, and one over it)
    const out = half + thick, { z: way, half: wide, spring } = POSTERN;
    const parts = name === 'east' ? [[-out, way - wide, 0], [way + wide, out, 0], [way - wide, way + wide, spring + wide]] : [[-out, out, 0]];
    for (const [from, to, foot] of parts) {
      solids.push({
        geometry: shapes.box(to - from, high - foot, thick).translate((from + to) / 2, (high + foot) / 2, -thick / 2), at, name: `castle ${name}`,
      });
    }
    return node;
  };
  const sides: Ward['sides'] = {
    north: side('north', 0, -half, 0),
    south: side('south', 0, half, Math.PI),
    west: side('west', -half, 0, Math.PI / 2),
    east: side('east', half, 0, -Math.PI / 2),
  };
  curtain(sides.west, half * 2, mats);
  curtain(sides.east, half * 2, mats, true);
  postern(sides.east, mats);
  for (const s of [-1, 1]) {
    // (the gate's wall and the keep's: a length either side of what stands in their middle)
    const gateSide = new Node();
    const gateLong = half - TOWERS.gateApart;
    gateSide.position.x = s * (TOWERS.gateApart + gateLong / 2);
    sides.south.add(gateSide);
    curtain(gateSide, gateLong, mats);
    const keepSide = new Node();
    const keepLong = half - KEEP.half;
    keepSide.position.x = s * (KEEP.half + keepLong / 2);
    sides.north.add(keepSide);
    curtain(keepSide, keepLong, mats);
  }
  gatehouse(sides.south, mats);
  slide(sides.south, mats);
  const keep = new Node();
  keep.position.z = KEEP.out;
  sides.north.add(keep);
  keepFront(keep, mats);
  // (its foot, its door's pillars and its turrets as a body meets them)
  const keepAt = new Mat4().makeTranslation(0, 0, -half);
  solids.push({ geometry: shapes.box(KEEP.half * 2, 6, KEEP.out + 0.5).translate(0, 3, (KEEP.out + 0.5) / 2), at: keepAt, name: 'keep' });
  for (const s of [-1, 1]) {
    solids.push(
      { geometry: shapes.cylinder(2, 2.1, 6, 20).translate(s * (KEEP.half + 0.2), 3, KEEP.out - 0.7), at: keepAt, name: 'keep turret' },
      { geometry: shapes.box(0.62, 4, 0.9).translate(s * 2.25, 2, KEEP.out + 0.6), at: keepAt, name: 'keep pillar' },
      { geometry: shapes.cylinder(TOWERS.gateR, TOWERS.gateR + 0.35, 6, 20)
        .translate(s * TOWERS.gateApart, 3, half + thick / 2), at: new Mat4(), name: 'gate tower' },
    );
  }
  const corners = ([['north', 'west', -1, -1], ['north', 'east', 1, -1], ['south', 'west', -1, 1], ['south', 'east', 1, 1]] as const)
    .map(([a, b, x, z]) => {
      const node = new Node();
      node.name = `castle tower ${a} ${b}`;
      node.position.set(x * (half + 0.5), 0, z * (half + 0.5));
      group.add(node);
      tower(node, TOWERS.r, TOWERS.high, mats, a === 'north');
      solids.push({ geometry: shapes.cylinder(TOWERS.r, TOWERS.r + 0.35, 6, 24).translate(node.position.x, 3, node.position.z),
        at: new Mat4(), name: 'castle tower' });
      return { node, sides: [a, b] as const };
    });
  return { sides, corners, solids };
}
