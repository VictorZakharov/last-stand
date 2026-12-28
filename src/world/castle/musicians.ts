// The musicians' gallery over the hall's lower end, under the rose: a small organ pumped by hand, the harp, the lute left
// on its stool, the garrison's drum, and the stands they read from, set to play to the hall. Nobody's played since the
// autumn before last. The way along its front and up either side is Nell's, the watch's and the page's.
// (The frame is ridersRooms.ts'.)
import { HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { windowSeat } from './chamberPieces';
import { chest, settle, stool } from './furniture';
import { tapestry } from './hangings';
import { board, boss, crest, fine, framed, frieze, panel, pull, SECTIONS, trim, turned } from './joinery';
import type { Shell } from './keep';
import { add, pole, type Yard } from './kit';
import { lute } from './lute';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { warDrum } from './roomPieces';
import { roundRug, rug, runnerRug } from './rugs';
import { harp } from './solarPieces';
import { musicStand } from './solarWork';
import { suit } from './suits';
import { candelabrum, sconce, sheetOf, shield } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI;
const { top } = UPPER;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A chamber organ (its player at +z): its case on a carved foot, two rows of keys' worth of naturals and sharps, its pipes in
 *  three towers over them, a pair of bellows behind with a bar to each. */
function organ(node: Node, mats: CastleMats): void {
  const [wide, deep, sill] = [1.5, 0.66, 0.84];
  board(node, wide, sill - 0.1, deep, 0, 0.1, 0, mats.timber);
  trim(node, SECTIONS.foot, wide, deep, 0.035, 0.13, 0, 0, -deep / 2, mats.timber, false);
  for (const x of [-1, 0, 1]) panel(node, mats, x ? 'linen' : 'tracery', wide / 3 - 0.02, sill - 0.26, x * wide / 3, 0.15, deep / 2, { wide: 0.05 });
  for (const side of [-1, 1]) panel(framed(node, side * wide / 2, 0, 0, side * Math.PI / 2), mats, 'linen', deep - 0.04, sill - 0.26, 0, 0.15, 0, { wide: 0.05 });
  board(node, wide + 0.05, 0.05, deep + 0.2, 0, sill, 0.1, mats.planks);
  // --- its keys ---
  const keys = 21, each = 0.05;
  for (let k = 0; k < keys; k++) {
    const x = (k - (keys - 1) / 2) * each;
    fine(board(node, each - 0.004, 0.022, 0.17, x, sill + 0.05, 0.31, mats.lime, { ease: 0.003 }));
    if (k % 7 !== 2 && k % 7 !== 6 && k < keys - 1) fine(board(node, 0.021, 0.018, 0.1, x + each / 2, sill + 0.072, 0.275, mats.dark, { ease: 0.003 }));
  }
  for (const side of [-1, 1]) board(node, 0.16, 0.1, 0.22, side * (wide / 2 - 0.12), sill + 0.05, 0.3, mats.timber, { ease: 0.01 });
  board(node, wide - 0.01, 0.236, 0.04, 0, sill + 0.05, 0.2, mats.timber);
  for (const side of [-1, 1]) for (const k of [0, 1]) turned(framed(node, side * (0.6 + k * 0.08), sill + 0.2, 0.22), 'knob', 0.018, 0.045, 0, 0, 0, mats.gold, 9);
  // --- its pipes: a tower either side and one between, the tallest to its middle ---
  const chestTop = sill + 0.29;
  board(node, wide, 0.06, 0.42, 0, chestTop - 0.06, 0, mats.timber);
  frieze(node, mats, 'arcade', wide - 0.06, 0.12, 0, chestTop - 0.1, 0.221);
  for (const [middle, count, tall] of [[-0.52, 5, 0.86], [0, 7, 1.06], [0.52, 5, 0.86]] as const) {
    for (let k = 0; k < count; k++) {
      const off = k - (count - 1) / 2;
      const [r, high] = [0.03 - Math.abs(off) * 0.0028, tall - Math.abs(off) * 0.1];
      const [x, z] = [middle + off * 0.066, 0.1 - Math.abs(off) * 0.028];
      add(node, shapes.cone(r, 0.12, 12).rotateX(Math.PI), mats.pewter, x, chestTop + 0.06, z);
      add(node, shapes.cylinder(r, r, high, 14, 1, true), mats.pewter, x, chestTop + 0.12 + high / 2, z);
      fine(add(node, shapes.circle(r, 12).rotateX(-Math.PI / 2), mats.dark, x, chestTop + 0.12 + high - 0.012, z));
      fine(board(node, r * 1.2, 0.022, 0.008, x, chestTop + 0.15, z + r * 0.94, mats.dark, { ease: 0.001 }));
    }
    const half = count * 0.034 + 0.02;
    board(node, half * 2, 0.05, 0.05, middle, chestTop + tall * 0.52, 0.16, mats.timber, { ease: 0.01 });
    boss(node, mats, 'rosette', 0.034, middle, chestTop + tall * 0.52 + 0.025, 0.186);
  }
  for (const x of [-0.755, -0.27, 0.27, 0.755]) {
    board(node, 0.05, 1.02, 0.3, x, chestTop, 0, mats.timber);
    turned(node, 'finial', 0.036, 0.13, x, chestTop + 1.02, 0.06, mats.gold, 10);
  }
  board(node, wide, 1.0, 0.03, 0, chestTop, -0.16, mats.timber);
  crest(node, 0.62, 0.18, 0.04, 0, chestTop + 1.27, -0.05, mats.timber);
  board(node, 0.6, 0.27, 0.03, 0, chestTop + 1.0, -0.05, mats.timber);
  // --- its bellows, and the bars they're worked by ---
  for (const side of [-1, 1]) {
    const x = side * 0.36;
    board(node, 0.5, 0.05, 0.62, x, 0.5, -0.66, mats.planks);
    for (let k = 0; k < 4; k++) board(node, 0.46 - (k % 2) * 0.05, 0.035, 0.56 - (k % 2) * 0.05, x, 0.55 + k * 0.035, -0.66, mats.leather, { ease: 0.012 });
    board(node, 0.5, 0.04, 0.62, x, 0.69, -0.66, mats.planks);
    pole(node, V(x, 0.75, -0.42), V(x, 0.86 + side * 0.05, -1.12), 0.017, mats.timber, 8);
    for (const z of [-0.4, -0.93]) pole(node, V(x + side * 0.2, 0, z), V(x + side * 0.2, 0.5, z), 0.022, mats.timber, 8);
  }
  for (const side of [-1, 1]) sheetOf(framed(node, side * 0.13, sill + 0.075, 0.225), mats, 'music', 0.2, 0.28, 0, 0.16, 0).rotation.x = 1.42;
  pull(node, mats, 0, 0.62, deep / 2 + 0.03);
}

/** The musicians' gallery. */
export function* musicians(yard: Yard): Generator<void> {
  const { mats } = yard;
  passed(yard, "the musicians' carpet", 0, 8.5, 0, (node) => roundRug(node, mats, 2.1, 'madder'));
  // (and a runner along the rail, from gallery to gallery: the way there was bare boards the room's width)
  passed(yard, "the rail's runner", 0, 5.15, EAST, (node) => runnerRug(node, mats, 0, -3.55, 3.55, 1.25));
  stood(yard, 'the organ', -2.35, 8.9, 2.1, organ);
  yield;
  passed(yard, "the organist's stool", -1.65, 8.49, 0, (node) => stool(node, mats, 0, 0, 0.5));
  stood(yard, 'the harp', 2.5, 8.35, NORTH - 0.5, harp);
  yield;
  passed(yard, "the harper's stool", 2.75, 9.35, 0, (node) => stool(node, mats, 0, 0, 0.5));
  for (const [x, turn] of [[-0.55, NORTH + 0.15], [0.75, NORTH - 0.15]] as const) stood(yard, 'music stand', x, 6.95, NORTH - turn, musicStand, { one: true });
  yield;
  passed(yard, "the lute's stool", 0.8, 7.85, 0, (node) => {
    // (in a frame of its own: a stool with something on it is no seat)
    stool(framed(node, 0, 0, 0), mats, 0, 0, 0.48);
    lute(framed(node, 0.02, 0.48, 0, 0.6), mats);
  });
  passed(yard, "a player's stool", -0.5, 7.85, 0, (node) => stool(node, mats, 0, 0, 0.48));
  stood(yard, 'the drum', 1.35, 10.3, 0.4, warDrum, { one: true });
  yield;
  for (const side of [-1, 1]) stood(yard, 'window seat', side * 3.6, INSIDE.z, NORTH, (node) => windowSeat(node, mats, mats.crimson));
  // (nothing tall under the rose)
  stood(yard, "the players' chest", 0, INSIDE.z - 0.4, NORTH, (node) => chest(node, mats, 0, 0, 1.15));
  stood(yard, "the players' settle", -1.95, INSIDE.z, NORTH, (node) => settle(node, mats, 1.35));
  stood(yard, 'candelabrum', 1.75, INSIDE.z - 0.45, 0.3, candelabrum, { one: true });
}

/** The galleries along the hall: sconces between their doors, a settle and a harness either side. */
export function* galleries(yard: Yard, shell: Pick<Shell, 'above'>): Generator<void> {
  const { mats } = yard;
  const along = {
    west: { sconces: [-6.05, -2.95, 1.7, 5.4, 8.95], settle: -1.9, harness: 0.3, shield: -1.9 },
    east: { sconces: [-6.05, -2.95, 1.75, 5.3, 6.95], settle: -1.0, harness: 0.95, shield: 6.15 },
  };
  for (const [which, side] of [['west', -1], ['east', 1]] as const) {
    const [wall, out, x] = [shell.above[which], side < 0 ? EAST : WEST, side * HALL.half];
    const { sconces, settle: seat, harness, shield: hung } = along[which];
    for (const z of sconces) hungOn(wall, 'gallery sconce', x, z, out, top, mats, (node) => sconce(node, mats, 0, 1.95));
    stood(yard, 'gallery settle', x, seat, out, (node) => settle(node, mats, 1.2, mats.crimson));
    yield;
    stood(yard, 'gallery harness', side * 5.5, harness, out, (node) => suit(node, mats, side < 0 ? 'plate' : 'brigandine'), { one: true });
    yield;
    hungOn(wall, "the garrison's shield", x, hung, out, top, mats, (node) => shield(node, mats, 0, 2.2, 0.04, 0.34, side < 0 ? 'bars' : 'star'));
  }
  hungOn(shell.above.east, 'gallery tapestry', HALL.half, -1.0, WEST, top, mats, (node) => tapestry(node, mats, 0, 3.4, 1.3, 1.3, 'star'));
  passed(yard, "the west gallery's rug", -4.9, 8.2, EAST, (node) => rug(node, mats, 0, 0, 5.2, 1.2, 'indigo'));
  passed(yard, "the east gallery's rug", 4.9, 8.2, EAST, (node) => rug(node, mats, 0, 0, 5.2, 1.2, 'indigo'));
}
