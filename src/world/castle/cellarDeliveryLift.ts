// The upper end of the covered west-wall chase in the kitchen. A load
// changes rooms behind closed shutters, never in an open doorway.
import { type Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import { cylinder, torus } from '../../engine/api/shapes/index.ts';
import { hourNow } from '../../game/clock';
import type { Obstacle } from '../../types';
import { keepApart, mergeRoom } from '../rooms';
import { closedFor, supplyRound } from './bayQueue';
import { LIFT, SERVE, serviceAt } from './cellarDeliveryService';
import { tackle } from './cellarDeliveryTackle';
import type { Seating } from './company';
import { GOODS, manifest, TRANSFER } from './dayBook';
import { staffBlock } from './freightTraffic';
import { indoorShift } from './indoorShift';
import { board, framed, stud } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { porters } from './porter';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

function chase(node: Node, mats: CastleMats) {
  const front = framed(node, 0.366, 0, 0, Math.PI / 2);
  for (const y of [0.024, 1.423, 2.171]) board(node, 0.823, 0.064, 1.283, 0, y, 0, mats.timber);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) board(node, 0.077, 2.18, 0.075, e * 0.343, 0, s * 0.554, mats.timber);
    for (let k = 0; k < 4; k++) {
      board(node, 0.162, 2.1, 0.025, (k - 1.5) * 0.164, 0.08, s * 0.555, mats.planks);
    }
    for (const y of [0.204, 0.665, 1.76]) {
      board(node, 0.762, 0.044, 0.016, 0, y, s * 0.594, mats.iron);
      for (const e of [-1, 1]) stud(node, e * 0.344, y + 0.022, s * 0.603, 0.01, mats.copper)
        .rotation.y = s < 0 ? Math.PI : 0;
    }
  }
  board(node, 0.03, 2.12, 1.08, -0.346, 0.054, 0, mats.darkWood);
  board(front, 1.071, 0.658, 0.049, 0, 0.02, 0, mats.planks);
  board(front, 1.106, 0.058, 0.097, 0, 0.644, 0, mats.timber);
  board(front, 1.081, 0.71, 0.038, 0, 1.461, 0, mats.darkWood);
  for (const side of [-1, 1]) {
    board(front, 0.051, 0.63, 0.022, side * 0.412, 0.078, 0.03, mats.iron);
    for (let k = 0; k < 4; k++) stud(front, side * 0.412, 0.157 + k * 0.16, 0.041, 0.013, mats.copper);
  }
  const shutter = framed(front, 0, 0.716, 0.081);
  shutter.name = 'kitchen lift shutter';
  for (let k = 0; k < 5; k++) board(shutter, 1.091, 0.143, 0.032, 0, k * 0.147, 0, mats.planks);
  for (const s of [-1, 1]) board(shutter, 0.044, 0.664, 0.017, s * 0.375, 0.01, 0.025, mats.iron);
  board(shutter, 1.132, 0.06, 0.053, 0, -0.036, 0, mats.timber);
  add(shutter, torus(0.05, 0.008, 6, 18), mats.copper, 0, 0.145, 0.024);
  board(shutter, 0.036, 0.044, 0.042, 0, 0.174, 0.026, mats.iron);
  mergeRoom(shutter);
  keepApart(shutter);
  return shutter;
}

/** The tray rides on a pair of box runners. One part of each stays on
 * the suspended cradle, two slide inside it and a fourth supports the tray. */
function cupboard(parent: Node, mats: CastleMats, obstacles: Obstacle[], west: boolean) {
  const { x, reach } = west ? LIFT : SERVE;
  const node = framed(parent, x, 0, LIFT.z, west ? 0 : Math.PI);
  node.name = west ? 'kitchen supply lift' : 'serving cupboard';
  const shutter = chase(node, mats);
  const cradle = framed(node, 0, 0, 0), tray = framed(cradle, 0, 0, 0);
  tray.name = 'kitchen lift pallet';
  for (let k = 0; k < 4; k++) board(tray, 0.124, 0.046, 0.946, (k - 1.5) * 0.126, -0.046, 0, mats.planks);
  const runners = [cradle, framed(cradle, 0, 0, 0), framed(cradle, 0, 0, 0), tray];
  const wind = tackle(node, tray, mats);
  const lines: Mesh[] = [];
  const stop = staffBlock(obstacles, 0.37, 1.18);
  for (const s of [-1, 1]) {
    obstacles.push({ x, z: LIFT.z + s * 0.3, r: 0.438, h: 2.24, aloft: false });
    for (const [i, runner] of runners.entries()) {
      board(runner, 0.548, 0.016, 0.054, 0, -0.11 + i * 0.016, s * 0.447, i % 2 ? mats.iron : mats.cast);
    }
    if (!west) {
      const foot = 0.088 - LIFT.top;
      board(cradle, 0.066, -0.11 - foot, 0.064, 0, foot, s * 0.45, mats.timber);
      continue;
    }
    pole(node, V(-0.308, 1.386, s * 0.486), V(0.308, 1.386, s * 0.486), 0.028, mats.timber);
    for (const side of [-1, 1]) {
      // Step out at the fixed runner, then rise clear of both sliding rails.
      board(cradle, 0.028, 0.016, 0.066, side * 0.23, -0.11, s * 0.472, mats.iron);
      board(cradle, 0.028, 0.034, 0.028, side * 0.23, -0.094, s * 0.492, mats.iron);
      const cord = add(node, cylinder(0.009, 0.009, 1, 6), mats.sack, side * 0.23, 1, s * 0.492);
      cord.name = 'kitchen lift line';
      keepApart(cord);
      lines.push(cord);
    }
  }
  for (let i = 3; i >= 0; i--) {
    mergeRoom(runners[i]);
    keepApart(runners[i]);
  }
  mergeRoom(node);
  keepApart(node);
  const point = V(x, 0, LIFT.z);
  function step(open: number, y: number, extension: number) {
    shutter.position.y = 0.716 + 0.752 * open;
    cradle.position.y = y;
    for (let i = 1; i <= 3; i++) runners[i].position.x = Math.abs(reach - x) * extension * i / 3;
    wind(tray.position.x);
    for (const rope of lines) {
      rope.scale.y = 1.386 - y + 0.062;
      rope.position.y = y - 0.062 + rope.scale.y / 2;
    }
    point.x = x + (reach - x) * extension;
    stop(point, extension > 0.2);
  }
  return { step, tray, shutter, lines, runners };
}

/** Hand the whole unbroken load from the raised tray into the pantry. */
export function* kitchenLift(parent: Node, mats: CastleMats, obstacles: Obstacle[]) {
  const lift = cupboard(parent, mats, obstacles, true);
  yield;
  const pantry = cupboard(parent, mats, obstacles, false);
  yield;
  const team = yield* porters(parent, mats, 'kitchen');
  const pose = indoorShift(parent, team, 'kitchen', serviceAt(-1).job.crew!);
  const men = team.crew.map(() => staffBlock(obstacles, 0.263, 1.8));
  const carried = staffBlock(obstacles, 0.28, 1.36);
  function step(dt: number, time: number, index: number, closed?: number, clock = time) {
    const at = serviceAt(time);
    const { job, active } = at;
    job.split = manifest(index, 'sack').split;
    lift.step(at.shutter, at.y, at.offer);
    pantry.step(at.door, LIFT.top, at.receive);
    pose(dt, clock, job, index, time, closed);
    for (const load of GOODS) {
      team.cargo[load].visible = active && job.load === load && at.t < TRANSFER.shut;
    }
    for (const [i, person] of team.crew.entries()) men[i](person.position, person.visible && !person.userData.householdStair);
    carried(team.cargo[job.load].position, job.lift > 0.01);
    return at;
  }
  return { step, team, lift, pantry };
}

/** Kitchen handovers land at ISSUE + 19, 39, 59 and 79 seconds. */
export function* kitchenDelivery(parent: Node, mats: CastleMats, obstacles: Obstacle[]):
  Seating<(dt: number, t: number) => void> {
  const lift = yield* kitchenLift(parent, mats, obstacles);
  const update = (dt: number, t: number, visiting = true) => {
    const round = supplyRound(hourNow(), visiting ? 'indoors' : undefined);
    lift.step(dt, round.open ? round.time : -1, round.index, closedFor(round), t);
  };
  update(0, 0, false);
  return update;
}
