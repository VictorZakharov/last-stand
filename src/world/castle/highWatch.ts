// The keep's second floor, who watches and who serves (data/castleHigh.ts): the watch's room by the stair to the roof, their
// bows and their two beds; the Marshal's guard at the head of her own stair, whom everyone passes who goes on to her; and
// the maids' room over the linen, their three beds and what's to be pressed and mended.
//
// The frame of these and of every room of the floor: the keep's, its own floor at y = 0; what's on a wall is hung on the
// wall itself (place.ts `hungOn`), so it's cut away with it.
import { HIGH_CEILING, HIGH_ROOMS, ROOF_STAIR } from '../../data/castleHigh';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { arrowCask, brazier, crossbow, openHelm, spearRack, swordRack } from './armouryPieces';
import { bowRack, poleArms } from './armouryWalls';
import { bookPile, openBook } from './bound';
import { rack } from './casework';
import { washing } from './chamberPieces';
import { boots, cloakPegs } from './clothing';
import { mirror, wallShelf } from './comforts';
import { banner } from './fittings';
import { cheese, crock, loaf } from './food';
import { chair, chest, cot, press, roundTable, settle, stool, table } from './furniture';
import { hallBench } from './hallPieces';
import { tapestry } from './hangings';
import { breast, fireplace } from './keepFire';
import { board, fine, framed, turned } from './joinery';
import type { FloorShell } from './keep';
import { add, drum, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { overhead } from './overhead';
import { hungOn, passed, stood } from './place';
import { rest } from './rest';
import { unlit } from './ridersRooms';
import { spinningWheel } from './roomPieces';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { suit } from './suits';
import { basket, bent, candelabrum, chamberstick, jug, logs, mug, sheetOf, shield, vessel } from './wares';
import { foldedUp, HUNG_LINEN, overARail } from './woollens';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The watch's horn on its two pegs, bound in brass, its strap hung under it. */
function horn(node: Node, mats: CastleMats, y: number): void {
  const line = [V(-0.34, y + 0.1, 0.09), V(-0.2, y, 0.1), V(0, y - 0.05, 0.1), V(0.2, y, 0.1), V(0.33, y + 0.11, 0.1)];
  line.slice(1).forEach((to, k) => {
    const from = line[k], [thin, wide] = [0.014 + k * 0.012, 0.026 + k * 0.012];
    const piece = add(node, shapes.cylinder(wide, thin, from.distanceTo(to) + 0.012, 12), mats.lime);
    piece.position.copy(from.clone().lerp(to, 0.5));
    piece.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
    fine(add(piece, shapes.torus(wide + 0.002, 0.006, 5, 14).rotateX(Math.PI / 2), mats.gold, 0, from.distanceTo(to) / 2, 0));
  });
  fine(bent(node, [V(-0.28, y + 0.05, 0.1), V(-0.16, y - 0.3, 0.07), V(0.12, y - 0.32, 0.07), V(0.28, y + 0.04, 0.1)], 0.008, mats.leather, 14, 5));
  for (const x of [-0.16, 0.16]) turned(node, 'short', 0.016, 0.13, x, y - 0.07, 0.03, mats.timber, 7).rotation.x = Math.PI / 2;
}

/** The watch's hours on the wall: a painted board, a peg for each of the ring's posts, a tally hung on it. */
function watchBoard(node: Node, mats: CastleMats): void {
  const [wide, high, y] = [0.94, 0.72, 1.36];
  board(node, wide, high, 0.026, 0, y, 0.013, mats.paintBlue);
  for (const up of [y - 0.05, y + high]) board(node, wide + 0.06, 0.055, 0.05, 0, up, 0.025, mats.timber);
  for (const side of [-1, 1]) board(node, 0.05, high, 0.046, side * (wide / 2 + 0.005), y, 0.023, mats.timber);
  for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) {
    const [x, up] = [(k - 1.5) * 0.21, y + high - 0.13 - row * 0.22];
    turned(node, 'short', 0.009, 0.05, x, up, 0.026, mats.gold, 6).rotation.x = Math.PI / 2;
    const tally = framed(node, x, up - 0.115, 0.05);
    tally.rotation.z = ((k * 5 + row * 3) % 5 - 2) * 0.05;
    fine(board(tally, 0.075, 0.11, 0.008, 0, 0, 0, (k + row) % 3 ? mats.page : mats.paintRed, { ease: 0.003 }));
  }
}

/** how far out of the wall the stair to the roof stands at its foot, and how broad it is (m) */
const CLIMB = { out: 1.25, wide: 0.72 };
/** The steep stair up to the roof: two strings, a tread every step of it, a rope to hold; and the trap over its head. */
function roofStair(node: Node, mats: CastleMats): void {
  const [foot, head] = [V(0, 0, CLIMB.out), V(0, HIGH_CEILING - 0.3, 0.32)];
  const slope = head.clone().sub(foot);
  for (const side of [-1, 1]) {
    const string = board(node, 0.05, slope.length() + 0.1, 0.17, 0, 0, 0, mats.timber);
    string.position.copy(foot.clone().lerp(head, 0.5)).setX((side * CLIMB.wide) / 2);
    string.quaternion.setFromUnitVectors(V(0, 1, 0), slope.clone().normalize());
    // (a rope through two eyes, slack between)
    const rail = (share: number, off: number): Vec3 => foot.clone().addScaledVector(slope, share).add(V((side * CLIMB.wide) / 2, 0.1 + off, 0.3));
    fine(bent(node, [rail(0.18, 0.02), rail(0.36, -0.1), rail(0.55, -0.12), rail(0.74, -0.06), rail(0.9, 0.02)], 0.014, mats.sack, 18, 6));
    for (const share of [0.18, 0.9]) {
      const eye = rail(share, 0.02);
      pole(node, foot.clone().addScaledVector(slope, share).setX((side * CLIMB.wide) / 2), eye, 0.012, mats.iron, 6);
      fine(add(node, shapes.sphere(0.022, 8, 6), mats.iron, eye.x, eye.y, eye.z));
    }
  }
  const treads = 13;
  for (let k = 1; k <= treads; k++) {
    const at = foot.clone().addScaledVector(slope, k / (treads + 1));
    board(node, CLIMB.wide - 0.04, 0.035, 0.19, 0, at.y - 0.0175, at.z, mats.planks);
  }
}
/** The trap in the ceiling the stair goes up to: its curb hung between the joists, its leaf of boards strapped with iron. */
function roofTrap(node: Node, mats: CastleMats): void {
  const [wide, deep, y] = [1.0, 1.05, HIGH_CEILING - 0.3];
  for (const side of [-1, 1]) {
    board(node, 0.07, 0.24, deep + 0.14, side * (wide / 2 + 0.035), y, 0, mats.timber);
    board(node, wide, 0.24, 0.07, 0, y, side * (deep / 2 + 0.035), mats.timber);
  }
  for (let k = 0; k < 5; k++) board(node, wide / 5 - 0.006, 0.05, deep - 0.01, (k - 2) * (wide / 5), y + 0.1, 0, mats.planks);
  for (const z of [-0.3, 0.3]) fine(board(node, wide - 0.06, 0.014, 0.06, 0, y + 0.087, z, mats.iron));
  fine(add(node, shapes.torus(0.055, 0.009, 6, 16), mats.iron, 0.32, y + 0.05, 0));
}

/** The watch's room. */
export function watchRoom(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { east, north, south } = HIGH_ROOMS.watch;
  // --- their fire, a bench drawn up to it ---
  fireplace(yard, "the watch's hearth", -11.9, north, SOUTH, 1.5, unlit(), 0, 'crocks');
  breast(shell.sides.north, -11.9, 1.5, HIGH_CEILING, mats);
  passed(yard, 'hearth mat', -11.9, north + 1.6, 0, (node) => rushMat(node, mats, 2.0, 0.9));
  stood(yard, 'log basket', -10.6, north + 0.42, 0, (node) => logs(node, mats, 0.6, 3));
  // --- what they eat and play at between turns ---
  stood(yard, "the watch's table", -9.3, -9.0, 0, (node) => {
    table(node, mats, 1.7, 0.85, 0.78);
    loaf(node, mats, -0.5, 0.78, 0.08, 0.4, 1);
    cheese(node, mats, 0.12, 0.09, -0.22, 0.78, -0.16, 0.9);
    jug(node, 0.16, 0.78, -0.22, mats.clay, 0.5, 1.1);
    for (const [k, x] of [-0.1, 0.42, 0.66].entries()) mug(node, x, 0.78, 0.2 - k * 0.12, k % 2 ? mats.pewter : mats.clay, k * 1.3);
    sheetOf(node, mats, 'letter', 0.22, 0.3, 0.24, 0.782, 0.1, 0.3);
    chamberstick(node, mats, 0.72, 0.78, -0.24, 0.12);
    // (a set of bones and a cup to throw them from)
    for (let k = 0; k < 3; k++) board(node, 0.017, 0.017, 0.017, 0.02 + k * 0.032, 0.78, 0.27 + (k % 2) * 0.03, mats.page, { ease: 0.002 });
    vessel(node, [[0, 0], [0.032, 0], [0.036, 0.07], [0.032, 0.07], [0.028, 0.01], [0, 0.01]], -0.02, 0.78, 0.22, mats.leather, 12);
  });
  for (const x of [-9.7, -8.85]) for (const side of [-1, 1]) passed(yard, "the watch's stool", x, -9.0 + side * 0.74, 0, (node) => stool(node, mats, 0, 0));
  // --- the way up to the roof, in the corner by the window ---
  stood(yard, 'the roof stair', ROOF_STAIR[0], north, SOUTH, (node) => roofStair(node, mats));
  roofTrap(framed(shell.ceiling, ROOF_STAIR[0], 0, north + 0.6), mats);
  // --- their bows on the wall, shafts by them; their two beds, for who's called at midnight ---
  hungOn(shell.inner.between, 'the bows', east, -8.6, WEST, 0, mats, (node) => bowRack(node, mats, 5, 0.5));
  stood(yard, 'the shafts', east - 0.4, -7.35, 0, (node) => arrowCask(node, mats, 0, 0, 14), { one: true });
  for (const [k, x] of [-15.43, -13.2].entries()) {
    stood(yard, "the watch's bed", x, south - 1.06, NORTH, (node) => cot(node, mats, k ? 'blue' : 'red'));
  }
  stood(yard, "the watch's chest", -15.43, south - 2.42, NORTH, (node) => chest(node, mats, 0, 0, 0.8));
  hungOn(shell.inner.between, 'the horn', -14.3, south, NORTH, 0, mats, (node) => horn(node, mats, 2.1));
  hungOn(shell.inner.between, 'the hours', -9.15, south, NORTH, 0, mats, watchBoard);
  hungOn(shell.inner.between, "the watch's cloaks", -7.6, south, NORTH, 0, mats, (node) => cloakPegs(node, mats, 1.5, 1.9, [mats.leather, mats.blue, null]));
  stood(yard, "the watch's bench", -9.0, south - 0.24, NORTH, (node) => {
    table(node, mats, 1.5, 0.36, 0.44);
    openHelm(node, mats, -0.42, 0.44, 0, 0.3);
    boots(node, mats, 0.36, 0, 0.26);
  });
}

/** The room of the Marshal's guard. */
export function guardOfHers(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = HIGH_ROOMS.herGuard;
  // --- who's come and gone, in a book by the way in ---
  stood(yard, "the guard's desk", west + 0.45, -11.0, EAST, (node) => {
    table(node, mats, 1.35, 0.62, 0.8);
    openBook(node, mats, 0.42, 0.3, 0, 0.8, 0.04, 0);
    chamberstick(node, mats, 0.5, 0.8, -0.12, 0.13);
    bookPile(node, mats, -0.5, 0.8, -0.06, 2, 17);
  });
  passed(yard, "the guard's stool", west + 1.2, -11.0, 0, (node) => stool(node, mats, 0, 0));
  // --- their arms along the north wall, either side of its window ---
  stood(yard, 'spear rack', 9.05, north, SOUTH, (node) => spearRack(node, mats, 1.7, 6));
  hungOn(shell.sides.north, 'her shields', 9.05, north, SOUTH, 0, mats, (node) => {
    for (const [k, x] of [-0.62, 0, 0.62].entries()) shield(node, mats, x, 2.86, 0.05, 0.27, k === 1 ? 'star' : 'bars');
  });
  stood(yard, 'sword rack', 12.95, north, SOUTH, (node) => swordRack(node, mats, 1.6, 4));
  // --- coals in the middle, benches to sit to them ---
  passed(yard, 'the mat', 13.2, -9.1, 0, (node) => rushMat(node, mats, 3.0, 1.9));
  stood(yard, 'brazier', 13.2, -9.1, 0, brazier, { one: true });
  for (const [x, turn] of [[11.6, EAST], [14.8, WEST]] as const) stood(yard, "the guard's bench", x, -9.1, 0, (node) => {
    hallBench(node, mats, 1.5);
    rest(node, { kind: 'bench', height: 0.48, span: 0.36, yaw: turn });
  });
  // --- her door between two harnesses, a settle past it ---
  for (const [x, which] of [[9.05, 'plate'], [12.75, 'mail']] as const) stood(yard, 'harness', x, south - 0.5, NORTH, (node) => suit(node, mats, which), { one: true });
  stood(yard, "the callers' settle", 14.35, south, NORTH, (node) => settle(node, mats, 1.8, mats.crimson));
  hungOn(shell.inner.between, 'the tapestry of the star', 14.35, south, NORTH, 0, mats, (node) => tapestry(node, mats, 0, 3.4, 1.7, 1.55, 'star'));
  hungOn(shell.inner.between, 'pole arms', 7.75, south, NORTH, 0, mats, (node) => poleArms(node, mats, 1.35, ['halberd', 'partisan']));
  hungOn(shell.inner.between, 'her banner', west, -6.98, EAST, 0, mats, (node) => banner(node, 0, 3.5, 0.12, 0.95, 2.0, mats, yard.updaters));
  hungOn(shell.sides.east, 'crossbows', east, -7.35, WEST, 0, mats, (node) => {
    board(node, 1.15, 0.12, 0.03, 0, 1.72, 0.015, mats.timber);
    for (const x of [-0.3, 0.3]) crossbow(node, mats, x, 1.75, 0.06);
  });
}

/** the maids' beds along the wall to the star room, heads to it (x) */
const BEDS = [-15.3, -13.35, -11.4] as const;

/** A board on trestles, a sheet half pressed on it, two irons on their stand. */
function pressing(node: Node, mats: CastleMats): void {
  table(node, mats, 1.9, 0.72, 0.84);
  foldedUp(node, mats, 'linen', 1.86, 0.66, 0.012, 1, 0, 0.842, 0);
  const sheet = framed(node, -0.35, 0.855, 0);
  foldedUp(sheet, mats, 'linen', 0.9, 0.5, 0.008, 1, 0, 0, 0, 0.06);
  for (const [x, z, turn] of [[0.34, 0.08, 0.3], [0.7, -0.14, -0.5]] as const) {
    const iron = framed(node, x, 0.857, z, turn);
    const sole = add(iron, shapes.cylinder(0.062, 0.07, 0.034, 14), mats.cast, 0, 0.017, 0);
    sole.scale.set(0.8, 1, 1.5);
    for (const end of [-1, 1]) board(iron, 0.012, 0.07, 0.012, 0, 0.03, end * 0.05, mats.iron, { ease: 0.003 });
    fine(add(iron, shapes.cylinder(0.014, 0.014, 0.12, 9).rotateX(Math.PI / 2), mats.planks, 0, 0.105, 0));
  }
  for (let k = 0; k < 3; k++) foldedUp(node, mats, k === 1 ? 'blue' : 'linen', 0.36, 0.3, 0.05, 3, 0.68, 0.857 + k * 0.052, 0.17, k * 0.03);
}

/** A round glass on the wall in a turned frame. */
function wallGlass(node: Node, mats: CastleMats, y: number): void {
  mirror(node, mats, shapes.ring(0, 0.15, 26, 7), 0, y, 0.022);
  add(node, shapes.torus(0.158, 0.02, 7, 28), mats.timber, 0, y, 0.02);
  fine(add(node, shapes.torus(0.143, 0.006, 5, 28), mats.gold, 0, y, 0.028));
}

/** The maids' room. */
export function maidsRoom(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = HIGH_ROOMS.maids;
  for (const [k, x] of BEDS.entries()) {
    stood(yard, "a maid's bed", x, north + 1.06, SOUTH, (node) => cot(node, mats, k % 2 ? 'blue' : 'red', true));
    stood(yard, "a maid's chest", x, north + 2.42, NORTH, (node) => chest(node, mats, 0, 0, 0.86));
    stood(yard, "a maid's table", x + 0.97, north + 0.3, 0, (node) => {
      // (on a node of its own, or it's one to sit on)
      stool(framed(node, 0, 0, 0), mats, 0, 0);
      if (k === 0) bookPile(node, mats, 0, 0.46, 0, 1, 12);
      else if (k === 1) vessel(node, [[0, 0], [0.05, 0], [0.058, 0.05], [0.03, 0.1], [0.036, 0.12], [0.03, 0.12], [0, 0.04]], 0, 0.46, 0, mats.glazed, 14);
      else chamberstick(node, mats, 0, 0.46, 0, 0.1);
    }, { one: true });
    passed(yard, "a maid's mat", x + 0.97, north + 1.3, EAST, (node) => rug(node, mats, 0, 0, 1.15, 0.6, k % 2 ? 'madder' : 'indigo'));
  }
  hungOn(shell.inner.between, 'a wreath of flowers', BEDS[1], north, SOUTH, 0, mats, (node) => {
    add(node, shapes.torus(0.2, 0.03, 6, 26), mats.withy, 0, 2.15, 0.04);
    for (let k = 0; k < 16; k++) {
      const angle = (k / 16) * Math.PI * 2, r = 0.2 + (k % 3 - 1) * 0.018;
      fine(add(node, shapes.sphere(0.021 + (k % 2) * 0.007, 7, 5), k % 4 === 0 ? mats.madder : k % 4 === 2 ? mats.ochre : mats.leaf,
        Math.cos(angle) * r, 2.15 + Math.sin(angle) * r, 0.074));
    }
  });
  // --- what's to be pressed, in the light of the south window, and what's to be mended ---
  stood(yard, 'the pressing table', -10.2, 9.5, 0, (node) => pressing(node, mats));
  stood(yard, 'the irons', -8.45, 9.55, 0.2, (slabbed) => {
    // (on a slab let into the boards: a stove with fire in it stands on no wood)
    board(slabbed, 0.86, 0.04, 0.86, 0, 0, 0, mats.rubble, { ease: 0.012 });
    const node = framed(slabbed, 0, 0.04, 0);
    drum(node, 0.19, 0.22, 0.5, 0, 0.1, 0, mats.cast, 16);
    for (let k = 0; k < 3; k++) drum(node, 0.022, 0.028, 0.12, Math.cos(k * 2.1) * 0.15, 0, Math.sin(k * 2.1) * 0.15, mats.iron, 7);
    fine(add(node, shapes.torus(0.195, 0.012, 5, 20).rotateX(Math.PI / 2), mats.iron, 0, 0.6, 0));
    for (const turn of [2.85, -0.4]) {
      const front = framed(node, Math.sin(turn) * 0.203, 0.22, Math.cos(turn) * 0.203, turn);
      fine(board(front, 0.21, 0.2, 0.026, 0, 0, 0, mats.iron, { ease: 0.006 }));
      fine(board(front, 0.15, 0.12, 0.006, 0, 0.04, 0.0125, mats.ember, { ease: 0 }));
      for (let k = 0; k < 4; k++) fine(board(front, 0.012, 0.14, 0.012, (k - 1.5) * 0.042, 0.03, 0.02, mats.cast, { ease: 0 }));
    }
    fine(add(node, shapes.torus(0.215, 0.01, 5, 20).rotateX(Math.PI / 2), mats.gold, 0, 0.13, 0));
    for (const [x, z] of [[-0.07, 0.03], [0.08, -0.04]] as const) {
      board(node, 0.09, 0.03, 0.14, x, 0.605, z, mats.iron, { ease: 0.01 });
      fine(add(node, shapes.torus(0.045, 0.008, 5, 12, Math.PI), mats.iron, x, 0.635, z));
    }
    // (its smoke goes out by the roof, in a pipe from its back)
    const back = framed(node, 0, 0, 0, 1.35);
    const pipe = overhead(back);
    bent(back, [V(0, 0.44, 0.18), V(0, 0.45, 0.27), V(0, 0.52, 0.32), V(0, 0.66, 0.32), V(0, 1.0, 0.32)], 0.05, mats.cast, 12, 12);
    drum(pipe, 0.05, 0.05, HIGH_CEILING - 1.04, 0, 1.0, 0.32, mats.cast, 12);
    for (const y of [1.0, 2.1]) drum(pipe, 0.058, 0.058, 0.035, 0, y, 0.32, mats.iron, 12);
    drum(pipe, 0.12, 0.1, 0.03, 0, HIGH_CEILING - 0.072, 0.32, mats.iron, 16);
  }, { one: true });
  passed(yard, "the maids' rug", -10.2, 7.35, 0, (node) => rug(node, mats, 0, 0, 3.4, 1.7, 'madder'));
  // --- on it, where they sit of an evening: their round table, the wool that's to be spun ---
  stood(yard, "the maids' table", -10.0, 7.58, 0, (node) => {
    roundTable(node, mats, 0.45, 0.74);
    foldedUp(node, mats, 'red', 0.4, 0.3, 0.05, 2, -0.12, 0.74, 0.16, 0.3);
    basket(node, mats, 0.22, 0.74, 0.12, mats.madder, 0.6);
    chamberstick(node, mats, 0.02, 0.74, -0.2, 0.13);
    mug(node, -0.28, 0.74, -0.12, mats.clay, 0.5);
    mug(node, 0.24, 0.74, -0.2, mats.clay, 2.1);
  }, { one: true });
  for (const [x, z] of [[-10.8, 7.35], [-9.2, 7.75], [-10.05, 8.36]]) passed(yard, "a maid's stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'the spinning wheel', west + 0.42, 8.25, EAST, (node) => spinningWheel(node, mats));
  hungOn(shell.inner.between, "the maids' shelf", -10.2, north, SOUTH, 0, mats, (node) => wallShelf(node, mats, 1.5, 1.72, (shelf) => {
    for (const [k, x] of [-0.55, -0.3, -0.05].entries()) crock(shelf, mats, x, 0, 0, 0.075, 0.16 + (k % 2) * 0.05, k % 2 ? mats.glazed : mats.clay);
    bookPile(shelf, mats, 0.42, 0, 0, 2, 18);
  }));
  stood(yard, 'mending', -12.55, 9.0, 0.5, (node) => {
    basket(node, mats, 0, 0, 0, mats.blue, 1.25);
    basket(node, mats, 0.55, 0, 0.12, mats.canvas, 1.05);
  });
  stood(yard, "the mender's chair", -13.15, 8.0, Math.PI - 2.3, (node) => chair(node, mats, 0, 0, 0, mats.crimson), { one: true });
  // --- along the hall's wall: where they wash, what they wear ---
  stood(yard, 'washstand', east - 0.34, 5.6, WEST, (node) => {
    table(node, mats, 1.5, 0.55, 0.8);
    washing(node, mats, 0.8);
  });
  hungOn(shell.inner.between, 'a glass', east, 5.6, WEST, 0, mats, (node) => wallGlass(node, mats, 1.75));
  hungOn(shell.inner.between, "the maids' aprons", east, 8.0, WEST, 0, mats, (node) => cloakPegs(node, mats, 1.9, 1.9, [mats.canvas, mats.blue, null, mats.canvas]));
  stood(yard, "the maids' press", east, 10.75, WEST, (node) => press(node, mats, 1.7, 2.25));
  // --- linen brought up, on its shelves by the south wall; more drying from the joists ---
  stood(yard, 'linen shelves', -12.4, south, NORTH, (node) => rack(node, mats, 1.9, 0.46, [0.34, 0.86, 1.38], (y, shelf) => {
    for (let k = 0; k < 4; k++) foldedUp(node, mats, shelf ? 'linen' : k % 2 ? 'red' : 'blue', 0.38, 0.34, 0.1 + ((k + shelf) % 3) * 0.045, 3, (k - 1.5) * 0.45, y, 0.24, 0);
  }));
  // (over the stove's warmth, end on to the door: before the stair it hung across its arch)
  const airer = framed(shell.ceiling, -8.75, 0, 7.75, EAST);
  airer.name = 'the airer';
  for (const z of [-0.24, 0.24]) {
    pole(airer, V(-1.1, 3.0, z), V(1.1, 3.0, z), 0.016, mats.planks, 8);
    for (const side of [-1, 1]) pole(airer, V(side, 3.0, z), V(side, HIGH_CEILING, 0), 0.005, mats.sack, 4);
  }
  for (const [x, z, wide, long, seed] of [[-0.55, -0.24, 0.8, 0.6, 4], [0.5, -0.24, 0.66, 0.5, 7], [0.1, 0.24, 1.2, 0.7, 2]] as const) {
    overARail(framed(airer, x, 0, 0), mats.hungLinen, 3.0, z, 0.018, { wide, front: long, back: long * 0.8, folds: Math.round(wide * 4), deep: 0.1, limp: 0.07, seed, shaded: true, patch: HUNG_LINEN });
  }
  stood(yard, 'candelabrum', west + 0.5, 6.9, 0.4, candelabrum, { one: true });
}
