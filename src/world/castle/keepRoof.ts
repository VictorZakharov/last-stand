// The keep's roof within its walk: two slopes of slates between crow-stepped gables, dormers in the front one, three stacks of
// chimneys, and the beacon behind it that's lit when the road is lost. (Its frame: the walk's flags at y = 0.)
import { SLATED } from '../../data/castleRoof';
import { Node, Vec3, type LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { Laid } from './eased';
import { board, fine, framed, SECTIONS, trim, turned } from './joinery';
import { leadedWindow } from './glazing';
import { loft, rafters } from './loft';
import type { CastleMats } from './mats';
import { roofFlags } from './roofFlags';
import { slates } from './roofing';
import { block, drumStones, put, TEXEL } from './wallwork';
import { bent, logs, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** its slates: broader than a shed's, as it's seen from the ward at the nearest */
const BROAD = { wide: 0.62, shows: 0.44, thick: 0.022 };

/** A gable's wall, its slopes stepped, `side` of the middle. */
function gable(node: Node, mats: CastleMats, side: number): void {
  const { half, deep, eaves, rise } = SLATED;
  const wall = framed(node, side * half, 0, 0, (side * Math.PI) / 2);
  const steps = 7;
  for (let k = 0; k < steps; k++) {
    const wide = (1 - k / steps) * (deep * 2 + 0.7);
    const [from, to] = [k ? eaves + 0.5 + (rise * k) / steps : 0, eaves + 0.5 + (rise * (k + 1)) / steps];
    block(wall, wide, to - from, 0.62, 0, from, -0.02 - k * 0.0018, mats.keep);
    const next = (1 - (k + 1) / steps) * (deep * 2 + 0.7);
    for (const s of [-1, 1]) board(wall, (wide - next) / 2 + 0.12, 0.12, 0.78, s * ((wide + next) / 4 + 0.02), to, -0.02, mats.trim, { ease: 0.03, texel: TEXEL });
  }
  turned(wall, 'finial', 0.2, 0.7, 0, eaves + rise + 0.6, -0.02, mats.trim, 10);
}

/** A dormer in the front slope at x: its cheeks hung in slate, its small gable slated, a leaded light in its face. */
function dormer(node: Node, mats: CastleMats, x: number, glass: LitMaterial): void {
  const { deep, eaves, rise } = SLATED;
  const one = framed(node, x, eaves, deep - 1.5);
  const back = (y: number): number => (y / rise) * deep;
  block(one, 1.9, 2.0, 0.24, 0, 0.4, 0, mats.keep);
  for (const side of [-1, 1]) block(one, 0.16, 1.985, back(2.4) - 0.6, side * 0.866, 0.405, -(back(2.4) - 0.6) / 2, mats.slate);
  leadedWindow(framed(one, 0, 0, 0.12), mats, 0, 1.52, 0.34, 0.74, glass, 8);
  // (dressed down over the slates before it, and up its foot)
  const apron = framed(one, 0, (rise * (1.5 - 0.13)) / deep + 0.1, 0.13);
  apron.rotation.x = Math.atan2(rise, deep);
  board(apron, 2.06, 0.022, 0.34, 0, 0.055, 0.17, mats.lead, { ease: 0.006 });
  // (its sheets' rolled seams: whole, it was a grey plank)
  for (const seam of [-0.68, 0, 0.68]) fine(board(apron, 0.035, 0.022, 0.335, seam, 0.076, 0.17, mats.lead, { ease: 0.01 }));
  board(one, 1.98, 0.2, 0.02, 0, (rise * 1.5) / deep, 0.128, mats.lead, { ease: 0.005 });
  const long = 3.4;
  for (const side of [-1, 1]) {
    const slope = framed(framed(one, 0, 3.3, 0.25, (side * Math.PI) / 2), 0, 0, 0);
    slope.rotation.x = 0.82;
    const over = framed(slope, (side * long) / 2, 0, 0);
    board(over, long, 0.05, 1.5, 0, -0.06, 0.74, mats.boards, { ease: 0 });
    slates(over, mats, long, 1.52, 90 + side, { wide: 0.42, shows: 0.3, thick: 0.02 });
  }
  const laid = new Laid();
  const front = V(0, 0, 1);
  const corners = [[-0.95, 2.4], [0.95, 2.4], [0, 3.32]].map(([px, py]) => laid.corner(V(px, py, 0.12), front, px * TEXEL, py * TEXEL));
  laid.triangle(corners[0], corners[1], corners[2], front);
  put(one, laid.geometry(), mats.keep, 0, 0, 0);
  turned(one, 'finial', 0.09, 0.4, 0, 3.28, 0.2, mats.iron, 8);
}

/** how high a stack's foot is, which stays as the rest of it is seen through (m) */
const STUB = 2.3;
/** A stack of chimneys at (x, z), its pots a row; its foot under `foot`, dark in its flues where it's cut. */
function stack(node: Node, foot: Node, mats: CastleMats, x: number, z: number, high: number, pots: number): void {
  const one = framed(node, x, 0, z);
  const wide = pots * 0.62 + 0.3;
  const stub = framed(foot, x, 0, z);
  block(stub, wide - 0.02, STUB, 0.98, 0, 0, 0, mats.wall);
  for (let k = 0; k < pots; k++) board(stub, 0.36, 0.012, 0.5, (k - (pots - 1) / 2) * 0.62, STUB, 0, mats.dark, { ease: 0 });
  block(one, wide, high, 1.0, 0, 0, 0, mats.wall);
  for (const [y, by] of [[high - 0.9, 0.16], [high, 0.3]]) board(one, wide + by, 0.16, 1.0 + by, 0, y, 0, mats.trim, { ease: 0.04, texel: TEXEL });
  for (let k = 0; k < pots; k++) {
    vessel(one, [[0.2, 0], [0.22, 0.06], [0.17, 0.14], [0.155, 0.6], [0.2, 0.68], [0.19, 0.74], [0.13, 0.74], [0.12, 0.3]], (k - (pots - 1) / 2) * 0.62, high + 0.15, 0, mats.clay, 12);
  }
}

/** where the beacon stands on the north walk (z) */
export const BEACON = -10.8;
/** The beacon: a stepped drum, and an iron basket of dry wood on it, laid and never lit. */
function beacon(node: Node, mats: CastleMats, z: number): void {
  const one = framed(node, 0, 0, z);
  put(one, drumStones(1.5, 1.55, 0.4), mats.trim, 0, 0.2, 0);
  put(one, drumStones(1.0, 1.1, 0.8), mats.wall, 0, 0.8, 0);
  put(one, drumStones(1.12, 1.12, 0.14), mats.trim, 0, 1.27, 0);
  for (let k = 0; k < 10; k++) {
    const way = (TAU * k) / 10;
    const on = (r: number, y: number): Vec3 => V(Math.sin(way) * r, y, Math.cos(way) * r);
    bent(one, [on(0.42, 1.34), on(0.62, 1.6), on(0.8, 2.1), on(0.86, 2.7)], 0.03, mats.iron, 8, 6);
  }
  for (const [r, y] of [[0.63, 1.62], [0.8, 2.12], [0.86, 2.66]]) fine(put(one, shapes.torus(r, 0.028, 6, 30).rotateX(Math.PI / 2), mats.iron, 0, y, 0));
  for (const turn of [0, Math.PI / 2]) logs(framed(one, 0, 1.4 + turn * 0.28, 0, turn), mats, 1.05, 3);
}

/** Whether a slate stays as the rest are left out: the lowest course whole, the two over it broken, and a ragged edge up either end.
 *  With none, the opened loft was a crate with no lid: what it had been the roof of couldn't be told. */
const stays = (row: number, k: number, rows: number, count: number): boolean => {
  const up = rows - 1 - row, inward = Math.min(k, count - 1 - k), chance = Math.abs(Math.sin(row * 12.9898 + k * 78.233) * 43758.5453) % 1;
  return up === 0 || (up === 1 && chance < 0.66) || (up === 2 && chance < 0.24) || inward < 1 || (inward < 2 && chance < 0.5);
};

/** The roof, all of it: its walk's flags and the beacon under `parent`, the slates under `over`, the
 *  gables and stacks among them under `among`. */
export function keepRoof(parent: Node, over: Node, among: Node, mats: CastleMats, glass: LitMaterial): void {
  const { half, deep, eaves, rise, z } = SLATED;
  roofFlags(parent, mats);
  const node = framed(over, 0, 0, z);
  // (its walls stay on the walk when the slates are left out from above: he sees what he walks round)
  block(framed(parent, 0, 0, z), half * 2, eaves, deep * 2 - 0.3, 0, 0, 0, mats.keep);
  loft(framed(parent, 0, eaves, z), mats);
  const pitch = Math.atan2(rise, deep), long = Math.hypot(rise, deep) + 0.45;
  const under = framed(parent, 0, 0, z);
  rafters((turn) => {
    const slope = framed(framed(under, 0, eaves + rise + 0.1, 0, turn), 0, 0, 0);
    slope.rotation.x = pitch;
    return slope;
  }, mats, long);
  for (const turn of [0, Math.PI]) {
    const side = framed(node, 0, eaves + rise + 0.1, 0, turn);
    // (tucked in under the slates' foot: at the walls' own top it came up through them, a pale strip along the roof)
    trim(framed(under, 0, 0, 0, turn), SECTIONS.cornice, half * 2 - 0.7, 0.08, 0.14, 0.2, 0, eaves - 0.36, deep - 0.15, mats.trim);
    const slope = framed(side, 0, 0, 0);
    slope.rotation.x = pitch;
    board(slope, half * 2 - 0.5, 0.1, long, 0, -0.13, long / 2, mats.boards, { ease: 0 });
    slates(slope, mats, half * 2 - 0.55, long, turn ? 21 : 20, BROAD, { which: (...at) => !stays(...at), under: true });
    const edge = framed(framed(under, 0, eaves + rise + 0.1, 0, turn), 0, 0, 0);
    edge.rotation.x = pitch;
    slates(edge, mats, half * 2 - 0.55, long, turn ? 21 : 20, BROAD, { which: stays, under: false });
  }
  // (the lead along its ridge)
  const ridge = put(node, shapes.cylinder(0.16, 0.16, half * 2 - 0.5, 10).rotateZ(Math.PI / 2), mats.lead, 0, eaves + rise + 0.13, 0);
  ridge.castShadow = false;
  const pale = framed(among, 0, 0, z);
  for (const side of [-1, 1]) gable(pale, mats, side);
  for (const x of [-7.6, 0, 7.6]) dormer(node, mats, x, glass);
  for (const [x, at, high, pots] of [[-5.2, -3.4, 7.8, 3], [5.6, -3.4, 7.8, 2], [-14.6, -4.4, 4.6, 2]]) stack(pale, under, mats, x, at, high, pots);
  beacon(parent, mats, BEACON);
}
