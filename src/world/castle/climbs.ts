// The ways up to the walls' walk (data/castlePlan.ts): two turrets with a spiral stair in each, in by a door on the yard's
// side and out by one over it onto the walk, and two steep flights of timber steps up the wall's inner face.
import {
  byWall, FLIGHT, FLIGHTS, flightLong, SPIRALS, spiralHeight, STEP, TURRET, WALLS, type Flight, type Frame, type Spiral,
} from '../../data/castlePlan';
import { Attribute, Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { TAU } from '../../util';
import { RAIL, railing } from './curtain';
import { cage } from './fittings';
import { board, fine, framed, stud } from './joinery';
import { cuttable, kept, meetBox, ringWall, rounded, STUMP, type Raising } from './raising';
import { archLine, moulded } from './stonework';
import { cone } from './towers';
import { band, block, loop, put, roundCorbels, TEXEL } from './wallwork';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const { walk } = WALLS;
/** a turret's doors: half the angle of their opening (rad) and their height, and how high its drum goes over the walk (m) */
const DOOR = { half: 0.42, high: 2.12, over: 2.75 };
/** the way round from a turret's foot to its head (rad) */
const HEAD = Math.PI * 3;
/** the lengths its round is met in */
const MET = 14;

/** A turret's stair, its two turns apart (the upper one is left out with him under it), its shell, and whether that's open:
 *  he's on the stair and seen from outside himself. */
export interface Winding { spiral: Spiral; upper: Node; shell: Node; open: boolean }

/** One step of a spiral, a wedge from the newel to the shell, its top at y: `light` of its stone's colour, darker under the next one's
 *  riser and down its faces. In one tone the flight was a pale dish from above, with him stood on a sundial. */
function wedge(from: number, to: number, y: number, thick: number, light: number): Geometry {
  const made = ringWall(TURRET.newel - 0.03, TURRET.room + 0.04, y - thick, y, from, to);
  const { position, normal } = made.attributes;
  const colours = new Float32Array(position.count * 3);
  for (let k = 0; k < position.count; k++) {
    const way = Math.atan2(position.getX(k), position.getZ(k));
    const on = ((way - from) % TAU + TAU) % TAU / (to - from);
    const shade = normal.getY(k) > 0.9 ? 1 - 0.5 * Math.min(1, Math.max(0, on)) ** 2 : 0.5;
    colours.fill(light * shade, k * 3, k * 3 + 3);
  }
  made.setAttribute('color', new Attribute(colours, 3));
  return made;
}

/** A door's case in the drum's face at `way` round, its sill at y. */
function doorway(node: Node, raising: Raising, y: number, way: number, leafed = true): void {
  const { mats } = raising;
  const half = Math.sin(DOOR.half) * TURRET.r;
  const face = framed(node, 0, y, 0, way);
  const spring = DOOR.high - half * 0.45;
  put(framed(face, 0, 0, TURRET.r * Math.cos(DOOR.half)), moulded(archLine(half, spring, half * 0.45), [[-0.02, -0.16], [-0.02, 0.1], [0.06, 0.16], [0.16, 0.13], [0.2, -0.16]], 14),
    mats.trim, 0, 0, 0.02);
  for (const side of [-1, 1]) {
    board(face, 0.2, spring, 0.34, side * (half + 0.07), 0, TURRET.r * Math.cos(DOOR.half) - 0.02, mats.trim, { ease: 0.025, texel: TEXEL });
  }
  // (its leaf folded back along the drum outside, clear of whoever goes by; none on the walk, where it stood out over it)
  if (!leafed) return;
  const leaf = framed(face, half + 0.1, 0, TURRET.r * Math.cos(DOOR.half) + 0.2, 0.2);
  for (let k = 0; k < 4; k++) board(leaf, half / 2 - 0.012, spring + 0.1, 0.045, half * (0.25 + k * 0.5), 0.03, 0, mats.planks, { ease: 0.008 });
  for (const at of [0.3, spring - 0.3]) {
    fine(board(leaf, half * 1.8, 0.06, 0.014, half, at, 0.028, mats.iron, { ease: 0.003 }));
    for (let k = 0; k < 4; k++) stud(leaf, half * (0.25 + k * 0.5), at + 0.03, 0.036, 0.013, mats.iron);
  }
}

/** A spiral stair in its turret. */
function winding(raising: Raising, spiral: Spiral, obstacles: Obstacle[]): Winding {
  const { mats } = raising;
  const { at, foot, nth } = spiral;
  const name = `castle turret ${nth}`;
  const { r, room, newel, landing } = TURRET;
  const top = walk + DOOR.over;
  const shell = cuttable(raising, name, at, rounded(r + 0.1), top + 3);
  const base = kept(raising, `${name} stair`, at);
  const upper = kept(raising, `${name} stair over`, at);
  const made: Winding = { spiral, upper, shell, open: false };
  // --- the drum: open at its foot's door and at its head's ---
  const wall = (node: Node, y0: number, y1: number, open?: number): void => {
    const geometry = open === undefined ? ringWall(room, r, y0, y1) : ringWall(room, r, y0, y1, open + DOOR.half, open + TAU - DOOR.half);
    put(node, geometry, mats.wall, 0, 0, 0);
  };
  // (parted a hair over the wall's own stump and a hair under its walk, whose stones lie across it)
  const [low, sill] = [foot + STUMP + 0.003, walk - 0.003];
  wall(base, 0, low, 0);
  wall(shell, low, foot + DOOR.high, 0);
  wall(shell, foot + DOOR.high, sill);
  wall(shell, sill, walk + DOOR.high, Math.PI);
  wall(shell, walk + DOOR.high, top);
  doorway(shell, raising, foot, 0);
  doorway(shell, raising, walk, Math.PI, false);
  band(shell, mats, r, foot + DOOR.high + 0.55, 0.07, 0.17);
  roundCorbels(shell, mats, r, top + 0.02, 0.2);
  put(shell, ringWall(room, r + 0.22, top, top + 0.3), mats.wall, 0, 0, 0);
  cone(shell, r + 0.02, top + 0.3, 3.1, mats);
  // (lit by loops up its round, and a lantern by its door)
  for (const [way, y] of [[1.25, foot + 1.5], [-1.0, foot + 3.0], [0.35, walk - 0.9], [1.4, walk + 0.8]]) loop(framed(shell, 0, 0, 0, way), mats, 0, y, r - 0.008, false);
  cage(framed(shell, 0, 0, 0, -DOOR.half - 0.28), mats, 0, foot + 1.75, r + 0.2);
  // --- the stair: its newel, a wedge a step, the landing at its head ---
  const post = (node: Node, y0: number, y1: number): void => {
    put(node, shapes.cylinder(newel, newel, y1 - y0, 12), mats.trim, 0, (y0 + y1) / 2, 0);
    band(node, mats, newel, y1 - 0.12, 0.04, 0.1);
  };
  const steps = Math.round((walk - foot) / STEP.rise);
  const going = (HEAD - landing * 2) / (steps - 1);
  // (the first turn is the foot's, the rest over it)
  const over = Math.PI * 2 - landing;
  const parted = Math.min(steps - 1, Math.round((over - landing) / going));
  // (no taller at its head than a rail: as high as the door it hid whoever climbed the last turn from the camera)
  post(base, 0, spiralHeight(spiral, landing + parted * going) + 0.9);
  post(upper, spiralHeight(spiral, landing + parted * going) + 0.9, walk + 0.6);
  for (let k = 0; k < steps - 1; k++) {
    const [from, to] = [landing + k * going, landing + (k + 1) * going];
    const y = foot + STEP.rise * (k + 1);
    // (the first turn solid to the ground: from above, the yard's grass showed under it)
    put(k < parted ? base : upper, wedge(from - 0.05, to, y + (k % 2) * 0.001, k < parted ? y : Math.min(STEP.rise + 0.09, y), 0.72 + 0.4 * (k / steps) + (k % 2) * 0.06),
      mats.recess, 0, 0, 0);
  }
  put(base, wedge(-landing, landing, foot + 0.012, 0.012, 0.62), mats.recess, 0, 0, 0);
  put(upper, wedge(HEAD - landing, HEAD + landing, walk + 0.002, 0.24, 1.1), mats.recess, 0, 0, 0);
  // (a rope down the shell for the hand, seen through with it: left by itself, it hung in the air across whoever climbed)
  {
    const [from, to] = [0.5, HEAD - landing];
    const count = Math.ceil((to - from) / 0.3);
    for (let k = 0; k < count; k++) {
      const [a, b] = [from + ((to - from) * k) / count, from + ((to - from) * (k + 1)) / count];
      const on = (way: number): Vec3 => V(Math.sin(way) * (room - 0.06), foot + ((way - landing) / going) * STEP.rise + 1.05, Math.cos(way) * (room - 0.06));
      const line = put(shell, shapes.cylinder(0.018, 0.018, on(a).distanceTo(on(b)), 6), mats.sack, 0, 0, 0);
      line.position.copy(on(a)).add(on(b)).multiplyScalar(0.5);
      line.quaternion.setFromUnitVectors(V(0, 1, 0), on(b).sub(on(a)).normalize());
      fine(line);
    }
  }
  // --- what's met: the drum, open at the one door or the other; where a turn ends over the other's start; the newel ---
  // (a doorway is met a hand wider than it's drawn, and the last step's stop ends short of the shell by less than a body: a
  // door's width less his own left 16 cm either side, none by that step, and at a run he caught there)
  const [mid, thick] = [(room + r) / 2 + 0.05, r - room + 0.12];
  const clear = DOOR.half + 0.1;
  for (const aloft of [false, true]) {
    const door = aloft ? Math.PI : 0;
    const [from, long] = [door + clear, TAU - clear * 2];
    for (let k = 0; k < MET; k++) {
      const way = from + (long * (k + 0.5)) / MET;
      const half = mid * Math.tan(long / MET / 2) + 0.02;
      meetBox(raising, { ...at, turn: at.turn + way }, name, { x: [-half, half], y: [0, top], z: [mid - thick / 2, mid + thick / 2] }, { aloft, line: aloft, turret: nth });
    }
    const stop = aloft ? Math.PI + landing - 0.16 : 0.16 - landing;
    meetBox(raising, { ...at, turn: at.turn + stop }, `${name} step`, { x: [-0.03, 0.03], y: [0, top], z: [0, room - 0.4] }, { aloft, line: true });
  }
  // (over its lower door, which the camera went in or out by)
  const across = Math.sin(DOOR.half) * r + 0.1;
  meetBox(raising, at, name, { x: [-across, across], y: [foot + DOOR.high, top], z: [mid * Math.cos(DOOR.half) - thick / 2, r] }, { aloft: false, turret: nth });
  obstacles.push({ x: at.x, z: at.z, r: newel, h: top });
  return made;
}

/** A flight of timber steps up the wall. */
function flightOf(raising: Raising, flight: Flight): void {
  const { mats } = raising;
  const { nth, along, foot, risers } = flight;
  // (its frame: up the wall along +x... turned so its steps go up toward -x, the wall behind it)
  const frame: Frame = byWall(nth, along, FLIGHT.off);
  const node = kept(raising, `castle steps ${nth}`, frame);
  const long = flightLong(flight), { half, going, landing } = FLIGHT;
  const rise = (gone: number): number => foot + (gone / going) * STEP.rise;
  for (let k = 0; k < risers; k++) {
    const last = k === risers - 1;
    const [x, wide] = last ? [-(long + landing / 2), landing + 0.02] : [-(k + 0.5) * going, going + 0.05];
    board(node, wide, 0.055, half * 2 - 0.05, x, foot + STEP.rise * (k + 1) - 0.055, 0, mats.planks, { ease: 0.012 });
  }
  for (const side of [-1, 1]) {
    const z = side * (half - 0.035);
    const string = framed(node, 0, foot, z);
    const slope = Math.atan2(STEP.rise, going);
    const tilt = framed(string, 0, 0, 0);
    tilt.rotation.z = -slope;
    const run = Math.hypot(long, long * (STEP.rise / going)) + 0.24;
    board(tilt, run, 0.27, 0.07, -run / 2 + 0.12, -0.14, 0, mats.timber, { ease: 0.012 });
    // (what bears it)
    for (const share of [0.42, 0.98]) {
      const high = rise(long * share) - foot - 0.14;
      board(node, 0.15, high + 0.14, 0.15, -long * share, foot, z, mats.timber, { ease: 0.016 });
      board(node, 0.28, 0.1, 0.28, -long * share, foot, z, mats.trim, { ease: 0.03 });
    }
  }
  for (const share of [0.12, 0.88]) block(node, 0.16, 0.14, half * 2 - 0.02, -(long + landing * share), walk - 0.2, 0, mats.timber);
  board(node, 0.15, walk - foot - 0.2, 0.15, -(long + landing * 0.88), foot, half - 0.12, mats.timber, { ease: 0.016 });
  board(node, 0.28, 0.1, 0.28, -(long + landing * 0.88), foot, half - 0.12, mats.trim, { ease: 0.03 });
  // --- a rail on the yard's side, and across the head ---
  const z = half - 0.03;
  // (to the post the walk's own rail ends in)
  const post = V(-(long + landing + 0.04), walk, WALLS.thick / 2 + RAIL - FLIGHT.off);
  node.userData.posts = [post];
  railing(node, mats, V(-0.05, foot + STEP.rise * 0.6, z), V(-long, walk, z));
  railing(node, mats, V(-long, walk, z), V(-(long + landing), walk, z));
  railing(node, mats, V(-(long + landing), walk, z), post);
  for (const aloft of [false, true]) {
    meetBox(raising, frame, `castle steps ${nth}`, { x: [-(long + landing + 0.15), 0.05], y: [0, walk + 1.2], z: [half - 0.06, half + 0.1] }, { aloft, line: true });
    meetBox(raising, frame, `castle steps ${nth}`, { x: [-(long + landing + 0.18), -(long + landing)], y: [0, walk + 1.2], z: [-half - 0.1, half] }, { aloft, line: true });
  }
}

/** The ways up, all of them. */
export function* buildClimbs(raising: Raising, obstacles: Obstacle[]): Generator<void, Winding[], undefined> {
  const windings: Winding[] = [];
  for (const spiral of SPIRALS) {
    windings.push(winding(raising, spiral, obstacles));
    yield;
  }
  for (const flight of FLIGHTS) flightOf(raising, flight);
  yield;
  return windings;
}
