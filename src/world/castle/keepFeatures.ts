// What breaks the keep's long walls (each in a face's own frame: x across, the wall at z = 0, out to +z, heights over the
// court): turrets carried out on corbels, a stepped gable, an oriel, an open gallery, a chimney's breast, buttresses.
import { KEEP } from '../../data/castlePlan';
import type { LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { arms } from './arms';
import { newOutline, sawnOut } from './eased';
import { leadedWindow } from './glazing';
import { board, fine, framed, relief, SECTIONS, trim, turned } from './joinery';
import type { CastleMats } from './mats';
import { slates } from './roofing';
import { archLine, moulded } from './stonework';
import { cone } from './towers';
import { band, block, corbelTable, drumStones, loop, opening, put, TEXEL } from './wallwork';
import { vessel } from './wares';

/** how high the roof's walk is over the court (m) */
const HIGH = KEEP.floor + KEEP.roof;

/** A round turret `r` across its half, carried out of the wall on courses of corbels from y = 5.2 and risen past the crown
 *  under a cone of slates. */
export function tourelle(node: Node, mats: CastleMats, x: number): void {
  const r = 0.82;
  const one = framed(node, x, 0, 0.12);
  const courses = [[0.2, 0.34], [0.36, 0.3], [0.54, 0.28], [0.7, 0.26]] as const;
  let foot = 5.3;
  put(one, shapes.sphere(0.17, 12, 8), mats.trim, 0, foot, 0);
  for (const [out, high] of courses) {
    put(one, drumStones(out + 0.12, out, high, 20), mats.trim, 0, foot + high / 2, 0);
    foot += high;
  }
  const head = HIGH + 0.5, top = HIGH + 2.35;
  put(one, drumStones(r, r, head - foot, 24), mats.wall, 0, (foot + head) / 2, 0);
  for (const y of [foot + 0.06, 10.75, 13.4]) band(one, mats, r, y, 0.08, 0.18);
  put(one, drumStones(r + 0.16, r, 0.36, 24), mats.trim, 0, head + 0.18, 0);
  put(one, drumStones(r + 0.16, r + 0.16, top - head - 0.36, 24), mats.wall, 0, (head + 0.36 + top) / 2, 0);
  band(one, mats, r + 0.16, top - 0.06, 0.08, 0.16);
  cone(one, r + 0.16, top, 3.1, mats);
  for (const [y, out] of [[7.7, 0], [11.5, 0], [HIGH + 0.98, 0.16]]) loop(one, mats, 0, y, r + out - 0.008, y < HIGH);
}

/** A gable in steps over the great window, before the parapet, her arms in it. */
export function steppedGable(node: Node, mats: CastleMats, half: number): void {
  const wall = framed(node, 0, 0, 0.17);
  const foot = 13.35, steps = 5;
  // (borne on corbels of its own over the window's head)
  corbelTable(node, mats, half * 2 - 0.2, foot + 0.02, 0, 0.3);
  const base = HIGH + 0.85;
  block(wall, half * 2, base - foot, 0.5, 0, foot, 0, mats.keep);
  for (let k = 0; k < steps; k++) {
    const wide = (1 - k / steps) * half * 2, next = (1 - (k + 1) / steps) * half * 2;
    const y = base + k * 0.56;
    if (k) block(wall, wide, 0.56, 0.5 - k * 0.003, 0, y - 0.56, 0, mats.keep);
    if (k === steps - 1) board(wall, wide + 0.16, 0.13, 0.66, 0, y, 0, mats.trim, { ease: 0.035, texel: TEXEL });
    else for (const side of [-1, 1]) board(wall, (wide - next) / 2 + 0.12, 0.13, 0.66, side * ((wide + next) / 4 + 0.02), y, 0, mats.trim, { ease: 0.035, texel: TEXEL });
  }
  turned(wall, 'finial', 0.2, 0.75, 0, base + (steps - 1) * 0.56 + 0.12, 0, mats.trim, 10);
  // --- her arms in a round of dressed stone, a panel of tracery either side ---
  const y = HIGH + 0.55;
  put(wall, shapes.cylinder(1.02, 1.06, 0.1, 32).rotateX(Math.PI / 2), mats.trim, 0, y, 0.28);
  fine(put(wall, shapes.torus(0.98, 0.06, 6, 40), mats.trim, 0, y, 0.33));
  arms(wall, mats, 0, y + 0.04, 0.3, 0.66);
  for (const side of [-1, 1]) {
    board(wall, 0.94, 1.32, 0.06, side * 2.1, y - 0.78, 0.27, mats.trim, { ease: 0.02, texel: TEXEL });
    relief(wall, mats, 'tracery', 0.76, 1.12, side * 2.1, y - 0.12, 0.304, { material: mats.carvedStone });
  }
}

/** A window built out over the court on corbels: five sides of an octagon, three of them glazed, under a roof of its own. */
export function oriel(node: Node, mats: CastleMats, x: number, y: number, glass: LitMaterial, emblems: readonly number[]): void {
  const out = 1.5, facet = Math.PI / 4;
  const flat = out * Math.cos(facet / 2), side = 2 * out * Math.sin(facet / 2);
  const one = framed(node, x, 0, -0.12);
  const eight = (top: number, foot: number, high: number) => drumStones(top, foot, high, 8).rotateY(facet / 2);
  const high = 3.0;
  // --- what bears it: courses each a little further out ---
  let under = y;
  for (const [k, course] of [0.24, 0.26, 0.28, 0.32, 0.4].entries()) {
    const at = out - 0.05 - k * 0.27;
    put(one, eight(at, at - 0.16, course), k % 2 ? mats.keep : mats.trim, 0, under - course / 2, 0);
    under -= course;
  }
  put(one, shapes.sphere(0.2, 12, 8), mats.trim, 0, under, 0.04);
  put(one, eight(out, out, high), mats.keep, 0, y + high / 2, 0);
  for (const [at, more, thick] of [[y + 0.06, 0.09, 0.14], [y + 0.72, 0.06, 0.1], [y + high - 0.06, 0.12, 0.18]]) {
    put(one, eight(out + more, out + more, thick), mats.trim, 0, at, 0);
  }
  for (let k = -1; k <= 1; k++) {
    const face = framed(one, Math.sin(k * facet) * flat, 0, Math.cos(k * facet) * flat, k * facet);
    leadedWindow(face, mats, 0, y + 0.92, 0.33, 1.38, glass, emblems[k + 1]);
    relief(face, mats, 'arcade', side - 0.16, 0.44, 0, y + 0.4, 0.012, { material: mats.carvedStone });
  }
  // (a shaft up each of its corners)
  for (let k = -2; k < 2; k++) {
    const angle = (k + 0.5) * facet;
    const shaft = framed(one, Math.sin(angle) * (out + 0.004), 0, Math.cos(angle) * (out + 0.004), angle);
    fine(put(shaft, shapes.cylinder(0.046, 0.046, high - 0.3, 8), mats.trim, 0, y + high / 2, 0));
  }
  cone(one, out - 0.12, y + high + 0.03, 1.75, mats);
}

/** An open gallery built out from the wall, `long` about x, its floor at y: arches on slender shafts over a parapet, a
 *  lean-to of slates. */
export function gallery(node: Node, mats: CastleMats, x: number, y: number, long: number, bays: number): void {
  const deep = 0.95, pitch = long / bays;
  const one = framed(node, x, 0, 0);
  corbelTable(one, mats, long, y - 0.12, 0, deep - 0.05);
  board(one, long + 0.12, 0.13, deep + 0.07, 0, y - 0.12, deep / 2, mats.trim, { ease: 0.03, texel: TEXEL });
  const [rail, spring, top] = [0.82, 1.42, 2.06];
  const front = framed(one, 0, y, deep - 0.11);
  board(front, long, rail - 0.1, 0.18, 0, 0, 0, mats.keep, { ease: 0.012, texel: TEXEL });
  board(front, long + 0.08, 0.11, 0.3, 0, rail - 0.1, 0, mats.trim, { ease: 0.03, texel: TEXEL });
  for (let k = 0; k < bays; k++) relief(front, mats, 'rosette', 0.42, 0.42, (k + 0.5) * pitch - long / 2, rail / 2 - 0.05, 0.096, { material: mats.carvedStone });
  // --- its arches, one plate cut through ---
  const half = pitch / 2 - 0.1;
  const plate = newOutline();
  plate.moveTo(-long / 2, spring);
  for (let k = 0; k < bays; k++) {
    const mid = (k + 0.5) * pitch - long / 2;
    plate.lineTo(mid - half, spring);
    plate.absarc(mid, spring, half, Math.PI, 0, true);
  }
  plate.lineTo(long / 2, spring);
  plate.lineTo(long / 2, top);
  plate.lineTo(-long / 2, top);
  plate.lineTo(-long / 2, spring);
  put(front, sawnOut(plate, 0.2, 9, 0.006), mats.keep, 0, 0, 0);
  for (let k = 0; k < bays; k++) fine(put(front, moulded(archLine(half, spring), [[0, 0.09], [0, 0.13], [0.05, 0.14], [0.09, 0.1]], 12), mats.trim, (k + 0.5) * pitch - long / 2, 0, 0));
  for (let k = 0; k <= bays; k++) {
    const at = Math.min(long / 2 - 0.1, Math.max(-long / 2 + 0.1, k * pitch - long / 2));
    turned(front, 'post', 0.085, spring - rail - 0.09, at, rail, 0, mats.trim, 9);
    board(front, 0.25, 0.1, 0.25, at, spring - 0.1, 0, mats.trim, { ease: 0.02, texel: TEXEL });
  }
  for (const side of [-1, 1]) {
    const end = framed(one, side * (long / 2 - 0.1), y, deep / 2 - 0.1, Math.PI / 2);
    board(end, deep - 0.2, rail, 0.18, 0, 0, 0, mats.keep, { ease: 0.012, texel: TEXEL });
    board(end, deep - 0.2, 0.3, 0.17, 0, top - 0.3, 0, mats.keep, { ease: 0.012, texel: TEXEL });
  }
  // --- the doors onto it, and its roof ---
  const doors = bays % 2 ? [0] : [-pitch / 2];
  for (const at of doors) {
    fine(put(one, opening(0.42, 1.3), mats.dark, at, y, 0.012));
    // (shut: open, all that showed of it over the parapet was a black hole in the wall)
    fine(put(one, opening(0.42, 1.3), mats.planks, at, y, 0.03));
    for (const high of [0.34, 1.12]) fine(board(one, 0.7, 0.07, 0.016, at, y + high, 0.04, mats.iron, { ease: 0.003 }));
    put(one, moulded(archLine(0.44, 1.3), [[0, 0], [0, 0.08], [0.12, 0.1], [0.15, 0]], 12), mats.trim, at, y, 0);
  }
  trim(front, SECTIONS.cornice, long, 0.1, 0.08, 0.14, 0, top, -0.05, mats.trim);
  const rise = 0.62, run = deep + 0.28, slope = framed(one, 0, y + top + 0.14 + rise, 0.02);
  slope.rotation.x = Math.atan2(rise, run);
  const down = Math.hypot(rise, run);
  board(slope, long + 0.26, 0.07, down, 0, -0.085, down / 2, mats.boards, { ease: 0 });
  slates(slope, mats, long + 0.3, down + 0.06, 61, { wide: 0.4, shows: 0.27, thick: 0.02 });
}

/** A chimney's breast built out of the wall from y up, drawn in at the crown and risen past it, pots on it. */
export function chimneyBreast(node: Node, mats: CastleMats, x: number, y: number, wide: number, risen: number): void {
  const one = framed(node, x, 0, 0);
  // (borne on three courses)
  for (let k = 0; k < 3; k++) board(one, wide - k * 0.12, 0.24, 0.5 - k * 0.15, 0, y - (k + 1) * 0.24, (0.5 - k * 0.15) / 2 - 0.02, mats.trim, { ease: 0.04, texel: TEXEL });
  const shoulder = HIGH - 2.1, top = HIGH + risen;
  block(one, wide, shoulder - y, 0.54, 0, y, 0.25, mats.wall);
  board(one, wide + 0.12, 0.13, 0.68, 0, shoulder, 0.27, mats.trim, { ease: 0.045, texel: TEXEL });
  const neck = wide * 0.74;
  block(one, neck, top - shoulder - 0.1, 0.62, 0, shoulder + 0.1, 0.24, mats.wall);
  for (const [at, by] of [[top - 0.62, 0.14], [top, 0.26]]) board(one, neck + by, 0.15, 0.62 + by, 0, at, 0.24, mats.trim, { ease: 0.04, texel: TEXEL });
  for (const side of [-1, 1]) {
    vessel(one, [[0.17, 0], [0.19, 0.06], [0.15, 0.13], [0.135, 0.52], [0.175, 0.6], [0.165, 0.66], [0.11, 0.66], [0.1, 0.3]], side * neck * 0.24, top + 0.14, 0.24, mats.clay, 12);
  }
}

/** A buttress to y = `top` in two lifts, each under a weathered slope; its foot is the plinth's (`from`). */
export function buttress(node: Node, mats: CastleMats, x: number, from: number, top: number): void {
  const lift = from + (top - from) * 0.55;
  for (const [low, high, deep, wide] of [[from, lift, 0.72, 0.86], [lift, top, 0.42, 0.74]]) {
    block(framed(node, x, 0, 0), wide, high - low, deep, 0, low, deep / 2 - 0.02, mats.wall);
    const cap = framed(node, x, high + 0.02, deep + 0.05);
    cap.rotation.x = 0.72;
    board(cap, wide + 0.1, 0.11, 0.62, 0, 0, -0.3, mats.trim, { ease: 0.03, texel: TEXEL });
  }
}
