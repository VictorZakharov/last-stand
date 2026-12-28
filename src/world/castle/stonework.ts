// The keep's dressed stone: mouldings run along an arch, the cases round its doorways, its windows' frames, the corbels
// its roof stands on. An arch is a line (`Line`), so a doorway's round head, a window's and the galleries' flat arches
// are all run with the one plane.
import { RUNNING, type Carved } from '../../core/carving';
import { Geometry, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { Laid } from './eased';
import { board, boss, fine, patchOf, SECTIONS, trim } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** metres of stone a repeat of its picture covers, as keep.ts' */
const TEXEL = 0.5;

/** A line a moulding is run along: the point at a share of it, 0 its left foot, 1 its right. */
export type Line = (share: number) => readonly [x: number, y: number];
/** An arch's line `half` wide each side of the middle, sprung at `spring`, its crown `rise` over that. */
export const archLine = (half: number, spring: number, rise = half): Line => (share) => {
  const angle = Math.PI * (1 - share);
  return [Math.cos(angle) * half, spring + Math.sin(angle) * rise];
};
/** which way is out of an arch at a share of its line */
function outOf(line: Line, share: number): Vec2 {
  const [ax, ay] = line(Math.max(0, share - 0.01)), [bx, by] = line(Math.min(1, share + 0.01));
  return new Vec2(ay - by, bx - ax).normalize();
}

/** What's cut on an arch: how far from its line and how far off the wall, from its inner edge round to its outer. */
export type Profile = readonly (readonly [out: number, off: number])[];
/** the masons' templates (m) */
export const MOULDED = {
  /** a doorway's: a roll, a hollow, a flat for its carving, a hood over it all */
  door: [[0, 0], [0, 0.06], [0.03, 0.1], [0.07, 0.115], [0.11, 0.1], [0.13, 0.06], [0.15, 0.06], [0.17, 0.085], [0.32, 0.085], [0.33, 0.13], [0.37, 0.16],
    [0.41, 0.13], [0.42, 0]],
  /** a window's */
  window: [[0, 0.02], [0, 0.07], [0.03, 0.105], [0.07, 0.105], [0.09, 0.07], [0.12, 0.07], [0.14, 0.13], [0.18, 0.13], [0.2, 0]],
  /** a gallery's arch, on both its faces */
  arcade: [[-0.012, -0.03], [-0.012, 0.03], [0.02, 0.055], [0.06, 0.055], [0.08, 0.025], [0.13, 0.025], [0.15, 0.06], [0.19, 0.06], [0.2, 0]],
} as const satisfies Record<string, Profile>;

/** A moulding run along an arch: flat across each of its facets, round along them. */
export function moulded(line: Line, profile: Profile, sides = 18): Geometry {
  const laid = new Laid();
  let across = 0;
  for (let k = 0; k + 1 < profile.length; k++) {
    const [out0, off0] = profile[k], [out1, off1] = profile[k + 1];
    const deep = Math.hypot(out1 - out0, off1 - off0);
    const [outward, forward] = [-(off1 - off0) / deep, (out1 - out0) / deep];
    let before: [number, number] | null = null;
    let run = 0, last = line(0);
    for (let step = 0; step <= sides; step++) {
      const share = step / sides;
      const at = line(share), out = outOf(line, share);
      run += Math.hypot(at[0] - last[0], at[1] - last[1]);
      last = at;
      const way = new Vec3(out.x * outward, out.y * outward, forward);
      const one = laid.corner(new Vec3(at[0] + out.x * out0, at[1] + out.y * out0, off0), way, run * TEXEL, across * TEXEL);
      const other = laid.corner(new Vec3(at[0] + out.x * out1, at[1] + out.y * out1, off1), way, run * TEXEL, (across + deep) * TEXEL);
      if (before) laid.quad(before[0], one, other, before[1], way);
      before = [one, other];
    }
    across += deep;
  }
  return laid.geometry();
}

/** A running carving along an arch, from `from` to `to` out of its line, `off` the wall. */
function carvedAlong(line: Line, name: Carved, from: number, to: number, off: number, pieces: number, sides = 18): Geometry {
  const laid = new Laid();
  const most = RUNNING[name] ?? 1;
  const each = Math.ceil(sides / pieces);
  const facing = new Vec3(0, 0, 1);
  for (let piece = 0; piece < pieces; piece++) {
    const { u0, u1, v0, v1 } = patchOf(name, (piece % most) / most, ((piece % most) + 1) / most);
    let before: [number, number] | null = null;
    for (let step = 0; step <= each; step++) {
      const share = (piece + step / each) / pieces;
      const [x, y] = line(share), out = outOf(line, share);
      const u = u0 + (u1 - u0) * (step / each);
      const low = laid.corner(new Vec3(x + out.x * from, y + out.y * from, off), facing, u, v0);
      const high = laid.corner(new Vec3(x + out.x * to, y + out.y * to, off), facing, u, v1);
      if (before) laid.quad(before[0], low, high, before[1], facing);
      before = [low, high];
    }
  }
  return laid.geometry();
}

/** A small round shaft against a wall on y0, with its base and its bell of a capital. */
function shaft(node: Node, mats: CastleMats, r: number, high: number, x: number, y0: number, z: number, sides = 10): Mesh {
  const [foot, bell] = [0.1, 0.15];
  const profile = [[r * 1.55, 0], [r * 1.6, 0.03], [r * 1.15, 0.055], [r * 1.3, 0.075], [r, foot], [r, high - bell - 0.03], [r * 1.25, high - bell - 0.015],
    [r, high - bell], [r * 1.12, high - bell * 0.5], [r * 1.75, high - 0.015], [r * 1.75, high]];
  return add(node, shapes.lathe(profile.map(([out, up]) => new Vec2(out, up)), sides), mats.trim, x, y0, z);
}

/** The case round a round-headed doorway in a wall's face: a shaft and a pier either side of it on their plinth, a carved
 *  arch from one to the other, the Marshal's star on its keystone. */
export function doorCase(node: Node, mats: CastleMats, half: number, spring: number): void {
  for (const side of [-1, 1]) {
    board(node, 0.46, 0.2, 0.19, side * (half + 0.2), 0, 0.095, mats.trim);
    shaft(node, mats, 0.06, spring - 0.3, side * (half + 0.065), 0.2, 0.08);
    board(node, 0.2, spring - 0.3, 0.085, side * (half + 0.245), 0.2, 0.0425, mats.trim);
    board(node, 0.09, spring - 0.3, 0.13, side * (half + 0.37), 0.2, 0.065, mats.trim);
    trim(node, SECTIONS.rail, 0.42, 0.15, 0.03, 0.1, side * (half + 0.21), spring - 0.1, 0, mats.trim);
  }
  const line = archLine(half, spring);
  add(node, moulded(line, MOULDED.door), mats.trim);
  fine(add(node, carvedAlong(line, 'vine', 0.18, 0.31, 0.089, Math.round((half + 0.245) * 12)), mats.carvedStone));
  board(node, 0.24, 0.46, 0.19, 0, spring + half - 0.02, 0.095, mats.trim);
  boss(node, mats, 'star', 0.1, 0, spring + half + 0.21, 0.19, { material: mats.carvedStone });
}

// Repeated lancets share their carved geometry, never the glass, wall or
// transforms. Keep an unattached template so merging a wall can't change it.
const windowFrames = new WeakMap<CastleMats, Map<string, Node>>();

/** A window's frame in a wall's face, its light `half` wide each side of x and `high` to its spring from its sill at y. */
export function windowCase(node: Node, mats: CastleMats, x: number, y: number, half: number, high: number): void {
  let frames = windowFrames.get(mats);
  if (!frames) windowFrames.set(mats, frames = new Map());
  const key = half + '/' + high;
  let model = frames.get(key);
  if (!model) {
    model = new Node();
    carveWindow(model, mats, half, high);
    frames.set(key, model);
  }
  const frame = model.clone();
  frame.position.set(x, y, 0);
  node.add(frame);
}

function carveWindow(frame: Node, mats: CastleMats, half: number, high: number): void {
  add(frame, moulded(archLine(half, high), MOULDED.window, 14), mats.trim);
  for (const side of [-1, 1]) {
    board(frame, 0.05, high, 0.11, side * (half + 0.105), 0, 0.055, mats.trim);
    board(frame, 0.05, high, 0.125, side * (half + 0.16), 0, 0.0625, mats.trim);
    fine(shaft(frame, mats, 0.034, high + 0.02, side * (half + 0.042), 0, 0.062, 8));
  }
  // (the sill, and what bears it)
  trim(frame, SECTIONS.rail, half * 2 + 0.36, 0.14, 0.05, 0.12, 0, -0.12, 0, mats.trim);
  for (const side of [-1, 1]) corbel(frame, mats, side * half, -0.12, 0.05, 0.12);
}

/** A corbel out of a wall's face, its top at y: a bell, a round and a drop under it. */
export function corbel(node: Node, mats: CastleMats, x: number, y: number, r = 0.15, high = 0.34): Mesh {
  const profile = [[0, 0], [r * 0.32, 0.06], [r * 0.2, 0.14], [r * 0.5, 0.26], [r * 0.62, 0.5], [r * 0.95, 0.72], [r * 0.95, 0.8], [r * 1.12, 0.84], [r * 1.12, 1]];
  return add(node, shapes.lathe(profile.map(([out, up]) => new Vec2(out, up * high)), 9), mats.trim, x, y - high, 0);
}

/** A rose cut in the round on a face at z = 0, `r` across its ring: a sunk ground, eight petals and their veins, a heart. */
export function carvedRose(node: Node, mats: CastleMats, r: number, x: number, y: number): void {
  const one = new Node();
  one.position.set(x, y, 0);
  node.add(one);
  fine(add(one, shapes.circle(r * 0.95, 24), mats.stoneShade, 0, 0, 0.004));
  fine(add(one, shapes.torus(r * 0.94, r * 0.1, 6, 26), mats.trim, 0, 0, 0.004));
  for (let k = 0; k < 8; k++) {
    const angle = (Math.PI * k) / 4;
    const petal = fine(add(one, shapes.sphere(1, 8, 5).scale(r * 0.17, r * 0.29, r * 0.13), mats.trim, Math.sin(angle) * r * 0.53, Math.cos(angle) * r * 0.53, 0.006));
    petal.rotation.z = -angle;
  }
  fine(add(one, shapes.sphere(1, 10, 6).scale(r * 0.2, r * 0.2, r * 0.17), mats.trim, 0, 0, 0.008));
}
