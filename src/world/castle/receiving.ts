// Scale and counterweighted cellar lift by the kitchen stair. Its shutter
// closes across the well before the cage can move and opens only on its return.
import { COURT } from '../../data/castlePlan';
import { Node, Vec3 } from '../../engine/api/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import type { Seating } from './company';
import { folkSteps, type Doing } from './folk';
import { board, framed, stud } from './joinery';
import { drum, pole } from './kit';
import type { CastleMats } from './mats';
import { SUPPLY_POST } from './outfit';
import type { PorterMark } from './porter';
import { HANDLE_RADIUS } from './porterCargo';
import { porterGrip, type Contact } from './porterGrip';
import { Treads } from './treads';
import { receiptRule } from './scaleTally';
import { BAY, easeIn, type unloading } from './unload';
import { vessel } from './wares';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
type Unloading = ReturnType<typeof unloading>;
const mass = { chest: 24, sack: 13, barrel: 17, basket: 9 };

// Leave space for the trailing palm when the near man releases the chest.
export const DESK = { x: BAY.x - 1.54, z: BAY.z - 0.03, wide: 1.26, deep: 0.44 };
export const CLERK = { x: DESK.x - 0.485, z: DESK.z + 0.155 };

/** The left hand balances the beam. The other moves the tally down
 * the ruled board, keeping the rejected oil out of the accepted column. */
export function* clerkAtScale(base: Node, mats: CastleMats): Seating<{
  update(dt: number, t: number, index: number, job: Unloading, mark?: PorterMark): void;
  contacts(out: Contact[]): void;
}> {
  const frame = framed(base, DESK.x - BAY.x, 0, DESK.z - BAY.z, Math.PI / 2);
  const stand = framed(frame, 0, 0, 0);
  board(stand, DESK.wide, 0.075, DESK.deep, 0, 0.81, 0.03, mats.planks);
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) board(stand, 0.072, 0.81, 0.072, s * 0.55, 0, 0.03 + d * 0.15, mats.beams);
    board(stand, 0.07, 0.41, 0.08, 0.36 + 0.076 * s, 0.88, 0.118, mats.timber);
  }
  // The beam's axle sits in a bearing spanning both uprights. Keep the
  // rotating arm in front of the bearing, with room for the poise at zero.
  board(stand, 0.176, 0.096, 0.064, 0.36, 1.062, 0.115, mats.iron);
  const beam = framed(frame, 0.36, 1.11, 0);
  const rod = framed(beam, 0, 0, 0);
  board(rod, 0.87, 0.041, 0.044, -0.21, -0.02, 0, mats.iron);
  for (let i = 0; i <= 24; i++) {
    board(rod, 0.004, i % 4 ? 0.011 : 0.025, 0.003, -0.086 - 0.014 * i, -0.013, -0.023, mats.gold);
  }
  pole(stand, V(0.36, 1.11, -0.048), V(0.36, 1.11, 0.165), 0.026, mats.copper);
  // A guided plunger bears on the short end of the beam. Its sleeve runs
  // below the desk to the balance linkage under the loading platform.
  drum(stand, 0.028, 0.042, 0.084, 0.54, 0.885, 0, mats.iron);
  drum(stand, 0.031, 0.031, 0.016, 0.54, 0.969, 0, mats.copper);
  drum(stand, 0.028, 0.028, 0.81, 0.54, 0, 0, mats.iron);
  board(stand, 0.086, 0.062, 1.14, 0.54, 0, 0.569, mats.darkWood);
  pole(rod, V(0.18, 0, -0.035), V(0.18, 0, 0.035), 0.013, mats.copper);
  const plunger = framed(beam, 0.18, 0, 0);
  drum(plunger, 0.012, 0.012, 0.144, 0, -0.164, 0, mats.iron).name = 'scale plunger';
  const weight = framed(beam, 0, 0, 0);
  weight.name = 'scale poise';
  board(weight, 0.066, 0.082, 0.074, 0, -0.041, 0, mats.copper);
  drum(weight, 0.044, 0.065, 0.088, 0, -0.126, 0, mats.iron);
  pole(weight, V(0, 0, -0.035), V(0, 0.07, -0.13), 0.014, mats.copper);
  const L = pole(weight, V(-0.072, 0.07, -0.13), V(0.072, 0.07, -0.13), 0.016, mats.beams);
  L.name = 'scale pin';
  keepApart(L);
  const rule = receiptRule(frame, stand, mats);
  const R = rule.grip;
  for (const one of [stand, rod, weight]) mergeRoom(one);
  yield;
  const body = yield* folkSteps('chronicler', undefined, SUPPLY_POST);
  body.head?.setHair([0.49, 0.46, 0.43]);
  body.root.name = 'supply clerk';
  body.root.position.set(CLERK.x, COURT, CLERK.z);
  body.root.rotation.y = Math.PI / 2;
  base.parent!.add(body.root);
  keepApart(body.root);
  const grip = porterGrip(body);
  const pins = { L, R };
  const gaze = new Vec3(), dial = new Vec3(), road = V(BAY.x, COURT + 1, BAY.bar + 1);
  const doing: Doing = { left: null, right: null, goal: null, speed: 0, lean: 0, turn: 0, look: gaze };
  const goal = { x: 0, z: 0 };
  let stairs: Treads | undefined;
  return {
    contacts: out => grip.read(out),
    update(dt, t, index, job, mark) {
      const { u, action, scale } = job;
      // The bowl stays on the pan. The receipt shows the short ration
      // while the beam still weighs the whole load.
      const kg = mass[action.load];
      const read = easeIn(u, 25.4, 27.6) * easeIn(u, 32, 30.3);
      weight.position.x = -0.086 - 0.014 * kg * read;
      beam.rotation.z = -0.085 * kg / mass.chest * (scale - read);
      plunger.rotation.z = -beam.rotation.z;
      rule.update(index, job);
      const root = body.root;
      if (mark?.absent) {
        root.visible = false;
        return;
      }
      if (mark) {
        if (!root.visible) body.gait.place();
        goal.x = root.visible && dt ? (mark.x - root.position.x) / dt : 0;
        goal.z = root.visible && dt ? (mark.z - root.position.z) / dt : 0;
        root.visible = true;
        root.position.set(mark.x, mark.floor, mark.z);
        root.rotation.y = mark.yaw;
        if (!mark.stairs) stairs = undefined;
        doing.stair = mark.stairs ? (stairs ??= new Treads(body.gait.legs.measureFeet())) : undefined;
        doing.goal = goal;
        doing.speed = Math.hypot(goal.x, goal.z);
        doing.look = null;
        doing.lean = doing.turn = 0;
        body.pose(dt, t, doing);
        grip.pose(undefined, 0, 0, false);
        return;
      }
      root.visible = true;
      root.position.set(CLERK.x, COURT, CLERK.z);
      root.rotation.y = Math.PI / 2;
      doing.goal = null;
      doing.stair = undefined;
      doing.speed = 0;
      doing.look = gaze;
      const grab = easeIn(u, 24, 25.32) * easeIn(u, 33.36, 32.07);
      const ledger = easeIn(u, 27.4, 28.05) * easeIn(u, 31.2, 30.15);
      L.getWorldPosition(gaze).lerp(R.getWorldPosition(dial), ledger).lerp(road, 1 - grab);
      doing.lean = 0.034 + 0.148 * grab;
      doing.turn = -0.055 * ledger;
      body.pose(dt, t, doing, false);
      grip.pose(grab ? pins : undefined, grab, 1, false);
    },
  };
}

/** Set the height from the same seat as the load, even for the small
 * travel of the spring under weight. */
export function receiving(parent: Node, mats: CastleMats) {
  const base = framed(parent, BAY.x, COURT, BAY.z);
  base.name = 'cellar hoist';
  keepApart(base);
  const side = framed(base, 0, 0, 0);
  const platform = framed(base, 0, BAY.floor, 0);
  platform.name = 'scale platform';
  // The chest is wider at its handles. Slide a complete three-sided guard up
  // from its slot after release. Fixed walls here ran right through both arms.
  const shutter = framed(base, 0, -1.28, 0);
  const winch = framed(base, 0, 2.41, -0.44);
  const catches = framed(platform, 0, 0, 0.14);
  catches.name = 'spill bowl';
  for (const s of [-1, 1]) {
    board(side, 0.11, 2.62, 0.13, 0.545 * s, 0, -0.5, mats.beams);
    // Stop the sliding wings ahead of the fixed posts. Keep their bands
    // behind the front slats so only the flat heads pass the sill.
    board(shutter, 0.046, 1.55, 0.968, 0.56 * s, 0, 0.069, mats.darkWood);
    for (const h of [0.08, 0.78, 1.47]) {
      board(shutter, 0.055, 0.058, 0.982, 0.56 * s, h, 0.066, mats.iron);
      if (s > 0) board(side, 1.18, 0.064, 0.057, 0, h, -0.532, mats.iron);
    }
    board(side, 0.075, 0.14, 1.15, 0.55 * s, 2.46, 0, mats.beams);
    board(shutter, 0.063, 1.46, 0.009, 0.43 * s, 0.065, 0.565, mats.iron);
    for (let k = 0; k < 8; k++) stud(shutter, s * 0.43, k * 0.2 + 0.091, 0.569, 0.006, mats.copper);
    board(platform, 0.055, 0.081, 0.95, 0.34 * s, -0.133, 0.017, mats.beams);
    // Leave a smooth winding surface between the cheeks and keep the
    // drum clear of the posts. Only the through axle enters the bearings.
    pole(winch, V(0.385 * s, 0, 0), V(0.475 * s, 0, 0), 0.123, mats.timber, 24);
    for (let k = 0; k < 4; k++) {
      board(winch, 0.014, 0.026, 0.26, 0.476 * s, -0.013, 0, mats.iron).rotation.x = k * Math.PI / 4;
    }
  }
  board(side, 1.18, 2.265, 0.046, 0, 0, -0.49, mats.darkWood);
  board(side, 1.21, 0.091, 1.16, 0, 2.59, 0, mats.planks);
  board(side, 1.17, 0.26, 0.015, 0, 0, 0.585, mats.iron);
  pole(winch, V(-0.655, 0, 0), V(0.655, 0, 0), 0.058, mats.iron, 12);
  for (let k = 0; k < 8; k++) {
    board(platform, 0.12, 0.055, 0.98, (k - 3.5) * 0.12, -0.055, 0.04, mats.planks);
    // Even the widest rolling hoop projects to z=0.54 when seated.
    board(shutter, 1.13, 0.19, 0.014, 0, 0.195 * k, 0.555, mats.planks);
  }
  const ropes = [-1, 1].map(s => drum(base, 0.014, 0.014, 1, s * 0.451, 0, -0.304, mats.sack));
  // The cellar sends up a shallow metal bowl with the empty grain tray.
  vessel(catches, [[0, 0], [0.064, 0], [0.091, 0.073], [0.087, 0.078], [0.057, 0.014], [0, 0.014]],
    0, 0, 0, mats.pewter, 16);
  // A short cranked handle lets the palm clear the pan and sack.
  // Keep the return on the far end so it cannot bisect the fist.
  pole(catches, V(0.083, 0.058, 0), V(0.34, 0.058, -0.09), 0.011, mats.iron);
  pole(catches, V(0.34, 0.058, -0.09), V(0.34, 0.285, -0.09), 0.011, mats.iron);
  const handle = pole(catches, V(0.34, 0.285, -0.098), V(0.34, 0.285, 0.098), HANDLE_RADIUS, mats.beams);
  handle.name = 'spill handle';
  const grain = drum(catches, 0.073, 0.054, 0.046, 0, 0.014, 0, mats.crumb);
  grain.name = 'caught grain';
  platform.position.y = BAY.floor;
  catches.visible = false;
  for (const part of [side, shutter, winch]) mergeRoom(part);
  const move = (job: Unloading) => {
    const { u, scale, rejected, down, up, action, caught } = job;
    const stroke = rejected ? 0 : down - up;
    // On grain runs the other man passes the side panel as he steps out.
    const cover = rejected ? 0 : (action.load === 'sack' ? easeIn(u, 32.82, 33.99) : easeIn(u, 31.5, 33.5))
      * easeIn(u, 60, 58);
    shutter.position.y = -1.28 + 1.28 * cover;
    platform.position.y = BAY.floor - 0.012 * scale - 2.88 * stroke;
    platform.visible = platform.position.y > -0.26;
    for (const rope of ropes) {
      rope.scale.y = 2.41 - platform.position.y;
      rope.position.y = 2.41 - rope.scale.y / 2;
    }
    winch.rotation.x = (BAY.floor - platform.position.y) / 0.123;
    catches.visible = action.load === 'chest' && u >= 47 || action.load === 'sack' && u < 47;
    catches.position.x = job.panX;
    grain.visible = caught > 0;
    // A small mound spreads out as it grows. The whole top ring at the
    // very first grain would project through the tapered wall of the pan.
    const spread = Math.sqrt(caught);
    grain.scale.set(spread, caught, spread);
    grain.position.y = 0.014 + 0.023 * caught;
  };
  return { base, move, platform, shutter, handle, winch, ropes, side };
}
