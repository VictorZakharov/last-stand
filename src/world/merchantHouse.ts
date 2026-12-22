// Odo's Wares from outside, a shop at a glance and from above (from Kenneth: "also remake houses for Odo, and Hollis"):
// lapped boards painted a deep teal between cream corners, a roof of split cedar shingles, honey where the others are
// slate, clay or blue, broad shop windows under striped awnings, and a hoist over the hatch in the end that faces the
// road, a crate on its rope over the cart. Its footprint, door and roof's slopes are the cottage's. What stands before
// it is `merchantYard.ts`.
import type { Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { Blocks, casement, doorLanterns, shaded, type HouseMats, type Outside, type OutsideMats, type Tiling } from './houseKit';
import { gableEnds, tiledRoof } from './houseRoof';
import { layBlock } from './stonework';
import { COTTAGE } from './villagePlan';

const TEAL = 0x2c6a6c, TEAL_DARK = 0x1d4547, CREAM = 0xcfc09c, BOARD = 0x5e4027;
const CEDAR = [0xb27e46, 0xa2703c, 0xbd8a52, 0x94663a, 0xc2945c, 0x8a6240];
const TILING: Tiling = { wide: 0.27, course: 0.25, thick: 0.035, tones: CEDAR };
const CLOTH = [0xa93a30, 0xe2d3b2];
/** the lapped boards: how much of one shows, its thickness and how far its foot stands out (rad) */
const LAP = { shows: 0.205, high: 0.225, thick: 0.03, lean: 0.075 };
/** how far a window stands out of the wall, its glass clear of the lapped boards (m) */
const PROUD = 0.045;
/** an awning: its middle along the front (either side), how wide, its strips, where it's hung and where it ends */
export const AWNING = { x: 1.98, wide: 2.1, strips: 7, top: 2.72, foot: 2.2, out: 1.25 };
/** the hoist in the gable's end: how far its beam stands out, and the crate on its rope, its foot and side */
export const HOIST = { out: 0.95, crate: 1.45, side: 0.5 };

/** Odo's shop built into `g`; its door is its caller's. */
export function merchantHouse(g: Node, M: OutsideMats, h: number, rise: number): Outside {
  const b = new Blocks(g), H = M.house, { w, d, eave } = COTTAGE, atWall = rise * eave / (d / 2 + eave);
  layBlock(b, { w: w + 0.2, d: d + 0.2, x: 0, y: 0, z: 0, courses: [0.5], least: 0.62, most: 1.15, sides: ['front', 'back', 'left', 'right'], quoins: 1.3, splash: 0.6 }, H.render, 411);
  b.trim(w + 0.16, 0.03, d + 0.16, 0, 0.485, 0, H.render, 0x9c8f7c);
  const body = b.box(w, h - 0.5 + atWall, d, 0, 0.5, 0, H.render, TEAL_DARK);
  const faces = [
    { wall: b.at(0, 0, d / 2), half: w / 2 }, { wall: b.at(0, 0, -d / 2, Math.PI), half: w / 2 },
    { wall: b.at(w / 2, 0, 0, Math.PI / 2), half: d / 2 }, { wall: b.at(-w / 2, 0, 0, -Math.PI / 2), half: d / 2 },
  ];
  for (const { wall, half } of faces) lapped(wall, H, half, h);
  for (const s of [-1, 1]) {
    casement(faces[0].wall.at(0, 0, PROUD), H, { x: s * AWNING.x, y: 1.14, lights: 3, wide: 0.44, high: 1.0 });
    casement(faces[1].wall.at(0, 0, PROUD), H, { x: s * 1.5, y: 1.35, lights: 2, wide: 0.42, high: 0.8, shutters: CREAM });
    awning(b.at(s * AWNING.x, 0, d / 2), M);
  }
  casement(faces[3].wall.at(0, 0, PROUD), H, { x: 0, y: 1.35, lights: 2, wide: 0.46, high: 0.84, shutters: CREAM, flowers: 23 });
  doorLanterns(b, M, d / 2);
  const roof = tiledRoof(b, H, h, rise, { tiling: TILING, board: CREAM, under: 0x4a3420, seed: 431 });
  gableEnds(b, H, h, rise, TEAL_DARK, (end, side) => {
    upright(end, H, h, rise);
    if (side > 0) hoist(end, M, h);
    else roundVent(end, H, h + rise * 0.42);
  });
  return { walls: [body], roof };
}

/** A face `half` wide either way in lapped boards from the footing to the plate `h` up, a cream board up each corner. */
function lapped(wall: Blocks, H: HouseMats, half: number, h: number): void {
  const rows = Math.ceil((h - 0.5) / LAP.shows);
  for (let k = 0; k < rows; k++) {
    const tone = shaded(TEAL, -LAP.high / 2, LAP.high / 2, k ? 0.12 : 0.35), shift = (k * 7 % 5) * 0.004;
    const board = wall.trim(half * 2 - 0.1, LAP.high, LAP.thick, 0, 0.5 + k * LAP.shows, 0.018 + shift * 0.4, H.render, tone);
    board.rotation.x = -LAP.lean;
  }
  for (const s of [-1, 1]) wall.trim(0.17, h - 0.5, 0.075, s * (half - 0.065), 0.5, 0.03, H.render, CREAM);
  wall.trim(half * 2 + 0.02, 0.15, 0.085, 0, h - 0.14, 0.03, H.render, CREAM);
}

/** A gable's end in upright boards, a strip over each joint, cut to the slopes over it. */
function upright(end: Blocks, H: HouseMats, h: number, rise: number): void {
  const run = COTTAGE.d / 2 + COTTAGE.eave;
  for (let k = -7; k <= 7; k++) {
    const x = k * 0.3, tall = rise * (1 - (Math.abs(x) + 0.13) / run) - 0.1;
    end.trim(0.285, tall, 0.03, x, h, 0.006 + (k & 1) * 0.004, H.gable, k % 3 ? TEAL : 0x33767a);
  }
  // (a board up each slope over the uprights' stepped tops)
  const pitch = Math.atan2(rise, run), long = Math.hypot(run, rise) - 0.3, drop = 0.2;
  for (const s of [-1, 1]) {
    const rake = end.trim(long, 0.3, 0.04, 0, 0, 0, H.gable, CREAM);
    rake.position.set(s * (long / 2) * Math.cos(pitch), h + rise - (long / 2) * Math.sin(pitch) - drop, 0.035 + s * 0.002);
    rake.rotation.z = -s * pitch;
  }
}

/** A round louvred vent up the end nothing is hoisted into, its middle `y` up. */
function roundVent(end: Blocks, H: HouseMats, y: number): void {
  const ring = end.mesh(shapes.cylinder(0.3, 0.3, 0.09, 16).rotateX(Math.PI / 2), H.gable, CREAM);
  ring.position.set(0, y, 0.043);
  const dark = end.mesh(shapes.circle(0.23, 16), H.gable, 0x1a1410);
  dark.position.set(0, y, 0.088);
  for (const mesh of [ring, dark]) mesh.castShadow = false;
  for (const at of [-0.12, 0, 0.12]) end.trim(Math.sqrt(0.23 * 0.23 - at * at) * 2, 0.05, 0.02, 0, y + at - 0.025, 0.095, H.gable, CREAM);
}

/** The hatch up in the end, the beam over it with its wheel, and a crate hanging on its rope. */
function hoist(end: Blocks, M: OutsideMats, h: number): void {
  const H = M.house, y = h + 0.2, wide = 0.86, high = 0.95, top = y + high + 0.3;
  end.trim(wide + 0.2, high + 0.16, 0.05, 0, y - 0.08, 0.035, H.gable, CREAM);
  for (const s of [-1, 1]) {
    end.trim(wide / 2 - 0.01, high, 0.05, s * wide / 4, y, 0.055, H.gable, BOARD);
    const brace = end.trim(0.07, high * 1.02, 0.03, s * wide / 4, y, 0.085, H.gable, CREAM);
    brace.position.y = y + high / 2;
    brace.rotation.z = s * 0.4;
  }
  end.box(0.14, 0.16, HOIST.out + 0.35, 0, top, HOIST.out / 2, H.gable, BOARD);
  const strut = end.trim(0.09, 0.09, 0.6, 0, 0, 0, H.gable, BOARD);
  strut.position.set(0, top - 0.17, 0.24);
  strut.rotation.x = -0.75;
  const wheel = end.mesh(shapes.cylinder(0.11, 0.11, 0.06, 12).rotateZ(Math.PI / 2), M.doorIron);
  wheel.position.set(0, top - 0.09, HOIST.out);
  const rope = HOIST.crate + HOIST.side + 0.28;
  end.trim(0.03, top - 0.12 - rope, 0.03, 0, rope, HOIST.out, H.dressed, 0xb79a68);
  crate(end.at(0, HOIST.crate, HOIST.out, 0.3), H, HOIST.side, HOIST.side);
  for (const s of [-1, 1]) {
    const sling = end.trim(0.025, 0.4, 0.025, 0, 0, 0, H.dressed, 0xb79a68);
    sling.position.set(s * 0.12, HOIST.crate + HOIST.side + 0.14, HOIST.out);
    sling.rotation.z = s * 0.72;
  }
}

/** A crate of slats on a dark core, `wide` across and `high` tall, standing at `b`'s origin. */
export function crate(b: Blocks, H: HouseMats, wide: number, high: number): Mesh {
  const core = b.box(wide - 0.05, high - 0.03, wide - 0.05, 0, 0.015, 0, H.dressed, 0x3a2818);
  const slats = Math.max(2, Math.round(high / 0.16)), each = high / slats;
  for (let turn = 0; turn < 4; turn++) {
    const side = b.at(0, 0, 0, turn * Math.PI / 2);
    for (let k = 0; k < slats; k++) side.trim(wide, each - 0.018, 0.025, 0, k * each + 0.009, wide / 2 - 0.02, H.dressed, [0xa5794a, 0x94693e, 0xb08656][(k + turn) % 3]);
    for (const s of [-1, 1]) side.trim(0.06, high + 0.004, 0.03, s * (wide / 2 - 0.035), 0, wide / 2, H.dressed, 0x7d5632);
  }
  b.trim(wide, 0.02, wide, 0, high - 0.02, 0, H.dressed, 0xa5794a);
  return core;
}

/** A striped awning out from the wall, its middle at `b`'s: strips of cloth over a frame, each with its rounded flap. */
function awning(b: Blocks, M: OutsideMats): void {
  const { wide, strips, top, foot, out } = AWNING, H = M.house, each = wide / strips, drop = top - foot;
  const long = Math.hypot(out, drop), lean = Math.atan2(drop, out);
  for (let k = 0; k < strips; k++) {
    const x = (k - (strips - 1) / 2) * each, tone = CLOTH[k % 2];
    // (every strip casts: the shade under an awning is what it's for)
    const strip = b.box(each, 0.025, long, 0, 0, 0, H.dressed, tone);
    strip.position.set(x, (top + foot) / 2, out / 2);
    strip.rotation.x = lean;
    b.trim(each, 0.12, 0.022, x, foot - 0.12, out - 0.005, H.dressed, tone);
    const flap = b.mesh(shapes.cylinder(each / 2, each / 2, 0.022, 14).rotateX(Math.PI / 2), H.dressed, tone);
    flap.position.set(x, foot - 0.12, out - 0.0052);
    flap.castShadow = false;
  }
  b.trim(wide + 0.04, 0.05, 0.05, 0, foot - 0.045, out - 0.05, H.dressed, BOARD);
  b.trim(wide + 0.04, 0.07, 0.06, 0, top - 0.03, 0.05, H.dressed, BOARD);
}
