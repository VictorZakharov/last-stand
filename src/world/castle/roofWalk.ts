// What stands on the keep's roof (data/castleRoof.ts), all round the slates (keepRoof.ts): the hatch over the watch room's
// stair, the steps up to the two open turrets and the archers' arrows there, the beacon's wood under the eaves, a bench by
// coals out of the wind, the glass the Marshal's guests are shown the stars by, a slater's work left half done; and what a
// body meets up there. In the keep's own frame, the walk's flags at y = 0.
import { KEEP, KEEP_ROOF, STEP, type Frame } from '../../data/castlePlan';
import { HATCH, OPEN_TOPS, ROOF_LANTERNS, SLATED, TOP_STEPS, topGap, topOver, topSteps, type OpenTop } from '../../data/castleRoof';
import { Vec3, type Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { standing, walkedPast, type Standing } from '../solids';
import { arrowCask, brazier } from './armouryPieces';
import { railing } from './curtain';
import { lampPost } from './fittings';
import { stool } from './furniture';
import { hallBench } from './hallPieces';
import { board, fine, framed } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { BEACON } from './keepRoof';
import { meetBox, meetDrum, type Raising } from './raising';
import { telescope } from './starPieces';
import { barrel, bucket } from './stores';
import { TEXEL } from './wallwork';
import { jug, mug } from './wares';
import { woodpile } from './stalls';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, NORTH = Math.PI;
const KEEP_AT: Frame = { x: KEEP.x, z: KEEP.z, turn: 0 };
/** the parapet's inner face, in from the walls' outside (m) */
const INNER = 0.05;
/** where the eaves and the gables come to (the keep's frame) */
const EAVES = { north: SLATED.z - SLATED.deep - SLATED.over, south: SLATED.z + SLATED.deep + SLATED.over, gable: SLATED.half + 0.36 };

/** The hatch: a curb of oak over the stair's head, its leaf thrown back on a chain, the strings of the stair for the hands. */
function hatch(node: Node, mats: CastleMats): void {
  const { half, deep } = HATCH, high = 0.4;
  board(node, half * 2 + 0.34, 0.09, deep * 2 + 0.34, 0, 0.003, 0, mats.lead, { ease: 0.02 });
  for (const side of [-1, 1]) {
    board(node, 0.1, high, deep * 2 + 0.2, side * (half + 0.05), 0.06, 0, mats.timber, { ease: 0.012 });
    board(node, half * 2, high - 0.004, 0.1, 0, 0.06, side * (deep + 0.05), mats.timber, { ease: 0.012 });
  }
  // (what's seen down it: the light of the room under, and the last treads coming up out of it)
  board(node, half * 2, 0.01, deep * 2, 0, 0.095, 0, mats.dark, { ease: 0 });
  board(node, half * 2 - 0.5, 0.012, 0.36, 0, 0.106, deep - 0.3, mats.window, { ease: 0 });
  for (const [k, z] of [0.12, -0.12, -0.36].entries()) board(node, 0.66, 0.035, 0.19, 0, 0.13 + k * 0.105, z, mats.planks, { ease: 0.008 });
  for (const side of [-1, 1]) {
    const [foot, head] = [V(side * 0.37, 0.12, 0.2), V(side * 0.37, 1.24, -0.5)];
    pole(node, foot, head, 0.032, mats.timber, 9);
    fine(pole(node, head, V(side * 0.37, 0.4, -0.56), 0.024, mats.timber, 8));
  }
  // --- its leaf, back against a prop ---
  const leaf = framed(node, -half - 0.12, 0.46, 0);
  leaf.rotation.z = 1.86;
  for (let k = 0; k < 5; k++) board(leaf, (half * 2 + 0.14) / 5 - 0.006, 0.045, deep * 2 + 0.16, ((k + 0.5) * (half * 2 + 0.14)) / 5, 0, 0, mats.planks, { ease: 0.008 });
  for (const z of [-0.36, 0.36]) {
    board(leaf, half * 2, 0.05, 0.1, half + 0.07, -0.05, z, mats.timber, { ease: 0.01 });
    fine(board(leaf, half * 2 - 0.1, 0.012, 0.055, half + 0.05, 0.046, z, mats.iron, { ease: 0.003 }));
  }
}

/** The steps up to an open turret, solid stone against the parapet, a rail on the walk's side, a pier either side of the gap
 *  they come in by. */
function stepsUp(node: Node, mats: CastleMats, top: OpenTop): void {
  const { x, head, foot } = topSteps(top);
  const { sx, sz, risers } = top;
  const going = STEP.going;
  for (let k = 1; k < risers; k++) {
    const high = topOver(top) - k * STEP.rise;
    board(node, TOP_STEPS.half * 2 - (k % 2) * 0.004, high - 0.03, going + 0.02, x, 0, head - sz * (k - 0.5) * going, mats.wall, { ease: 0.008, texel: TEXEL });
    board(node, TOP_STEPS.half * 2 + 0.03 - (k % 2) * 0.004, 0.07, going + 0.05, x, high - 0.07, head - sz * (k - 0.5) * going, mats.trim, { ease: 0.02, texel: TEXEL });
  }
  const rail = x - sx * (TOP_STEPS.half - 0.06);
  railing(node, mats, V(rail, topOver(top), head + sz * 0.16), V(rail, STEP.rise * 0.4, foot));
  for (const [aside, out] of topGap(top).piers) {
    const pier = framed(node, sx * KEEP.turret.x + aside, topOver(top), sz * KEEP.turret.z + out);
    board(pier, 0.5, 1.28, 0.46, 0, 0, 0, mats.wall, { ease: 0.02, texel: TEXEL });
    board(pier, 0.62, 0.11, 0.58, 0, 1.28, 0, mats.trim, { ease: 0.035, texel: TEXEL });
  }
}

/** Work a slater left: a ladder laid up the back slope and hooked over the ridge, slates stacked by its foot, his bucket. */
function slatersWork(node: Node, mats: CastleMats): void {
  const { deep, eaves, rise, z } = SLATED;
  const pitch = Math.atan2(rise, deep), long = Math.hypot(rise, deep) - 0.2;
  const slope = framed(framed(node, 8.4, eaves + rise + 0.2, z, NORTH), 0, 0, 0);
  slope.rotation.x = pitch;
  for (const side of [-1, 1]) board(slope, 0.06, 0.08, long, side * 0.21, 0, long / 2, mats.timber, { ease: 0.012 });
  for (let k = 0; k < 24; k++) fine(board(slope, 0.4, 0.035, 0.05, 0, 0.05, 0.2 + (k * (long - 0.4)) / 23, mats.planks, { ease: 0.006 }));
}
/** the slates he left, on edge in a cradle and a few laid flat, a hammer on them */
function slatesLeft(node: Node, mats: CastleMats): void {
  for (const z of [-0.2, 0.2]) board(node, 1.0, 0.07, 0.08, 0, 0, z, mats.timber, { ease: 0.01 });
  for (let k = 0; k < 13; k++) {
    const slate = framed(node, k * 0.058 - 0.36, 0.07, 0);
    slate.rotation.z = -0.13;
    board(slate, 0.024, 0.5 - (k % 3) * 0.015, 0.42, 0, 0, (k % 2) * 0.012, mats.slate, { ease: 0.003 });
  }
  for (let k = 0; k < 4; k++) board(node, 0.4, 0.024, 0.34, 0.78, k * 0.026, (k % 2) * 0.03, mats.slate, { ease: 0.003 });
  fine(board(node, 0.34, 0.022, 0.026, 0.78, 0.106, 0.02, mats.planks, { ease: 0.005 }));
  fine(board(node, 0.036, 0.045, 0.15, 0.93, 0.108, 0.02, mats.iron, { ease: 0.006 }));
}

/** All that stands on the roof's walk, under `node`, and what a body meets of it; what lies on the slates goes with them. */
export function roofWalk(raising: Raising, node: Node, slates: Node, obstacles: Obstacle[]): void {
  const { mats, group } = raising;
  const stood = (name: string, x: number, z: number, turn: number, build: (one: Node) => void, how: Standing = {}): void => {
    const one = framed(node, x, 0, z, turn);
    one.name = name;
    build(one);
    for (const circle of standing(one, group, obstacles, { floor: KEEP_ROOF, ...how })) circle.aloft = true;
  };
  hatch(framed(node, HATCH.x, 0, HATCH.z), mats);
  for (const top of OPEN_TOPS) stepsUp(node, mats, top);
  for (const [x, z] of ROOF_LANTERNS) {
    stood('roof lantern', x - KEEP.x, z - KEEP.z, 0, (one) => lampPost(one, mats), { one: true, h: 2.4 });
  }
  // (lead laid along the slates' foot, to carry the rain to the spouts)
  for (const side of [-1, 1]) {
    const z = SLATED.z + side * (SLATED.deep + 0.02);
    board(node, SLATED.half * 2 - 0.1, 0.05, 0.4, 0, 0.003, z, mats.lead, { ease: 0.02 });
    for (let k = 0; k <= 16; k++) fine(board(node, 0.05, 0.022, 0.38, (k - 8) * 1.56, 0.05, z, mats.lead, { ease: 0.01 }));
  }
  // --- by the beacon: what's burned on it, dry under the eaves, and pitch to start it with ---
  for (const x of [3.4, 5.3]) stood("the beacon's wood", x, EAVES.north - 0.42, NORTH, (one) => woodpile(one, mats));
  stood('the pitch', 1.75, EAVES.north - 0.5, 0, (one) => barrel(one, mats, 0, 0, 0.82), { one: true });
  // --- out of the wind by the west gable: a bench, coals, something hot ---
  stood("the roof watch's bench", -EAVES.gable - 0.26, 5.0, 0, (one) => hallBench(one, mats, 1.7));
  stood('roof brazier', -EAVES.gable - 1.55, 5.0, 0, (one) => brazier(one, mats), { one: true });
  stood("the roof watch's cask", -EAVES.gable - 0.36, 3.7, 0, (one) => {
    barrel(one, mats, 0, 0, 0.7);
    jug(one, -0.05, 0.593, 0.06, mats.clay, 0.4, 0.95);
    for (const [k, z] of [-0.12, -0.02].entries()) mug(one, 0.09 - k * 0.2, 0.593, z - 0.06, mats.pewter, k * 2);
  }, { one: true });
  // --- to the garden's side: the glass, a stool to it ---
  stood('roof glass', 15.7, 3.4, EAST + 0.2, (one) => telescope(one, mats), { one: true });
  const seat = framed(node, 14.6, 0, 3.0);
  stool(seat, mats, 0, 0);
  walkedPast(seat, group);
  // --- the slater's ---
  slatersWork(slates, mats);
  stood('slates', 9.9, EAVES.north - 0.42, 0, (one) => slatesLeft(one, mats));
  stood("the slater's bucket", 11.3, EAVES.north - 0.34, 0, (one) => { bucket(one, mats, 0, 0, 0); }, { one: true });
  // --- arrows for the archers, by where each stands ---
  for (const top of OPEN_TOPS) {
    const cask = framed(node, top.sx * (KEEP.turret.x - 1.75), topOver(top), top.sz * (KEEP.turret.z + 0.35));
    cask.name = 'roof arrows';
    barrel(cask, mats, 0, 0, 0.8);
    arrowCask(cask, mats, 0, 0, 13);
    for (const circle of standing(cask, group, obstacles, { floor: KEEP_ROOF + topOver(top), one: true })) circle.aloft = true;
  }
}

/** What a body and the camera meet of the roof as they're on it: its parapet and the slates in its middle. The steps' rails and
 *  the gap in each open turret's crown are its own (`crown`, towers.ts). */
export function meetRoof(raising: Raising): void {
  const high = KEEP_ROOF + 1.3;
  const line = { aloft: true, line: true } as const;
  const [across, down] = [KEEP.half - INNER, KEEP.deep - INNER];
  // --- the parapet, each side up to where an open turret's own takes over ---
  const beyond = 0.7;
  /** how far along a side goes to the corner at (sx, sz), from the keep's middle */
  const ends = (sx: number, sz: number, side: 'x' | 'z'): number => {
    const { turret: { x, z, r } } = KEEP;
    if (!OPEN_TOPS.some((top) => top.sx === sx && top.sz === sz)) return (side === 'x' ? across : down) + beyond;
    const [middle, off] = side === 'x' ? [x, down - z] : [z, across - x];
    return middle - Math.sqrt((r + 0.13) ** 2 - off ** 2);
  };
  for (const sz of [-1, 1]) {
    meetBox(raising, KEEP_AT, 'castle keep parapet', {
      x: [-ends(-1, sz, 'x'), ends(1, sz, 'x')], y: [0, high], z: sz > 0 ? [down, down + beyond] : [-down - beyond, -down],
    }, line);
  }
  for (const sx of [-1, 1]) {
    meetBox(raising, KEEP_AT, 'castle keep parapet', {
      x: sx > 0 ? [across, across + beyond] : [-across - beyond, -across], y: [0, high], z: [-ends(sx, -1, 'z'), ends(sx, 1, 'z')],
    }, line);
  }
  for (const top of OPEN_TOPS) {
    const { x, head, foot } = topSteps(top);
    const rail = x - top.sx * TOP_STEPS.half;
    const [from, to] = [Math.min(head, foot), Math.max(head, foot)];
    meetBox(raising, KEEP_AT, 'castle keep steps rail', { x: [rail - 0.06, rail + 0.06], y: [0, high + 1], z: [from - 0.05, to + 0.05] }, line);
  }
  // --- the slates, in steps as high as they rise ---
  const { deep, eaves, rise, z, over } = SLATED;
  for (const [out, inner] of [[deep + over, 6], [6, 3.6], [3.6, 1.4], [1.4, 0]]) {
    const top = KEEP_ROOF + eaves + rise * (1 - inner / deep) + 0.1;
    meetBox(raising, KEEP_AT, 'castle keep slates', { x: [-EAVES.gable, EAVES.gable], y: [0, top], z: [z - out, z + out] }, { aloft: true });
  }
  meetBox(raising, KEEP_AT, 'castle keep chimney', { x: [-15.52, -13.68], y: [0, KEEP_ROOF + 4.7], z: [z - 5.06, z - 3.74] }, { aloft: true });
  meetBox(raising, KEEP_AT, 'castle keep hatch', {
    x: [HATCH.x - HATCH.half - 0.45, HATCH.x + HATCH.half + 0.12], y: [0, KEEP_ROOF + 1.2], z: [HATCH.z - HATCH.deep - 0.12, HATCH.z + HATCH.deep + 0.12],
  }, line);
  meetDrum(raising, 'castle keep beacon', KEEP.x, KEEP.z + BEACON, 1.58, KEEP_ROOF + 2.7, true);
}
