// The arch across a room's corner into the turret behind it (data/castleStairs.ts), and what's seen through it: the
// winding stair, going up or down round its newel, lit by a candle on its wall; or a privy's plank door, shut. The stair
// is a door for the hero. The household staff walk the visible steps.
import { ARCHWAY, CUT, archOf, signsOf, TURRETS, type TurretDoor } from '../../data/castleStairs';
import { INSIDE } from '../../data/castleKeep';
import { Mat4, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { LEFT, pierced, put, type Solid } from './innerWalls';
import { board, framed, pull, strap } from './joinery';
import type { CastleMats } from './mats';
import { ringWall } from './raising';
import { doorCase } from './stonework';
import { band, opening } from './wallwork';
import { sconce } from './wares';

/** the arch's wall: how wide it is across the corner, and how deep its way through (m) */
const WIDE = CUT * Math.SQRT2;
const DEEP = 1.15;
/** the turret's middle from the arch's face, in its frame (m) */
const MIDDLE = -Math.hypot(TURRETS.x - INSIDE.x + CUT / 2, TURRETS.z - INSIDE.z + CUT / 2);
/** half the angle of the landing before the arch (rad), a step's rise (m), how many there are to be seen, and the shell's thickness (m) */
const LANDING = 0.42, RISE = 0.19, STEPS = 22, SHELL = 0.25;
/** how far down a stair going down is seen (m) */
const DOWN = 3.4;

/** A corner's arch and its turret, on the floor at `floor` under a ceiling `high` over it. `node` goes with the walls it
 *  stands across; `stump` keeps its lowest course. */
export function turretArch({ corner, way }: TurretDoor, floor: number, high: number, parents: { node: Node; stump: Node }, mats: CastleMats,
  solids: Solid[], aloft?: boolean): void {
  const { x, z, turn } = archOf(corner);
  const { half, spring } = ARCHWAY;
  const frame = framed(parents.node, x, floor, z, turn);
  put(frame, pierced(-WIDE / 2, WIDE / 2, 0, high, DEEP, [0], 0, ARCHWAY), mats.plaster, 0, 0, -DEEP / 2);
  doorCase(frame, mats, half, spring);
  const left = framed(parents.stump, x, floor, z, turn);
  for (const side of [-1, 1]) {
    put(left, shapes.box(WIDE / 2 - half - 0.004, LEFT.outer, 0.3).translate(side * (WIDE / 2 + half + 0.004) / 2, LEFT.outer / 2, -0.16), mats.plaster);
  }
  // (what's met: the whole corner, from the ground up as an inner wall is)
  const { sx, sz } = signsOf(corner);
  const outline = new shapes.Outline();
  outline.moveTo(-WIDE / 2, 0);
  outline.lineTo(WIDE / 2, 0);
  outline.lineTo(0, WIDE / 2);
  const prism = shapes.extrude(outline, { depth: floor + high, bevelEnabled: false }).rotateX(-Math.PI / 2);
  solids.push({ geometry: prism, at: new Mat4().makeRotationY(Math.atan2(-sx, -sz)).setPosition(x, 0, z), name: `keep ${corner} turret`, inner: true, aloft });
  if (way === 'privy') {
    put(frame, opening(half, spring), mats.planks, 0, 0.02, -0.1);
    for (const y of [0.45, 1.5]) strap(frame, half * 1.7, half - 0.03, y, -0.084, -1, mats.iron);
    for (const at of [-0.3, 0, 0.3]) board(frame, 0.02, spring + half * 0.8, 0.012, at, 0.02, -0.098, mats.timber);
    pull(frame, mats, -half + 0.16, 1.05, -0.08, 0.05);
    return;
  }
  // --- the turret: its shell, its newel, its steps round it from the landing at the arch ---
  const { room, newel } = TURRETS;
  const turret = framed(frame, 0, 0, MIDDLE);
  const [foot, head] = way === 'up' ? [0, high] : [-DOWN, high];
  const wayIn = Math.asin(WIDE / 2 / room) * 0.72;
  put(turret, ringWall(room, room + SHELL, foot, head, wayIn, TAU - wayIn), mats.plaster);
  if (way === 'down') put(turret, ringWall(room, room + SHELL, foot, -0.002, -wayIn, wayIn), mats.plaster);
  put(turret, shapes.cylinder(newel, newel, head - foot, 14).translate(0, (head + foot) / 2, 0), mats.trim);
  for (const y of [0.9, 2.6]) band(turret, mats, newel, y, 0.03, 0.09);
  const going = (TAU - LANDING * 2) / STEPS;
  // The square floor ends in a point under the round landing. Bridge
  // both open corners under the jambs, just below the landing surface.
  const sill = -MIDDLE - Math.sqrt(room * room - half * half) + 0.06;
  put(frame, shapes.box(half * 2 + 0.02, 0.16, sill), mats.trim, 0, -0.077, -sill / 2);
  put(turret, ringWall(newel - 0.02, room + 0.02, -0.16, 0.004, -LANDING, LANDING), mats.trim);
  if (way === 'up') put(turret, shapes.circle(room + 0.05, 28).rotateX(-Math.PI / 2), mats.flags, 0, 0.002, 0);
  for (let k = 0; k < STEPS; k++) {
    // (up goes to the left of who comes in, down to the right, so the two are told apart from the room)
    const [from, to] = way === 'up' ? [LANDING + k * going - 0.04, LANDING + (k + 1) * going] : [-LANDING - (k + 1) * going, -LANDING - k * going + 0.04];
    const top = way === 'up' ? RISE * (k + 1) : -RISE * (k + 1);
    if (top > high - 0.2 || top < foot + 0.1) break;
    put(turret, ringWall(newel - 0.02, room + 0.02, Math.max(foot + 0.003, top - RISE - 0.09), top, from, to), mats.trim);
  }
  // (dark past the last step)
  if (way === 'down') put(turret, shapes.circle(room + 0.05, 28).rotateX(-Math.PI / 2), mats.dark, 0, foot + 0.02, 0);
  // The wall is open here. Saddle the bracket on the newel, facing the
  // arch, clear of anyone coming down the stair or crossing its landing.
  const lamp = framed(turret, 0, way === 'up' ? 2.35 : 1.5, newel + 0.012);
  board(lamp, 0.125, 0.214, 0.038, 0, -0.107, -0.019, mats.iron);
  sconce(lamp, mats, 0, 0);
}
