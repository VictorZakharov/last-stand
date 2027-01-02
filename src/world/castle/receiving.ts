// Scale and counterweighted cellar lift by the kitchen stair. Its shutter
// closes across the well before the cage can move and opens only on its return.
import { COURT } from '../../data/castlePlan';
import { Node, Vec3 } from '../../engine/api/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import type { Seating } from './company';
import { folkSteps, type Body, type Doing } from './folk';
import { DELIVERY } from './freightRoute';
import { CLERK, DESK, grossWeight, inspectorAt, MASS, millVisit } from './inspection';
import { inspectionBoard } from './inspectionBoard';
import { board, framed, stud } from './joinery';
import { drum, pole } from './kit';
import type { CastleMats } from './mats';
import { SUPPLY_POST } from './outfit';
import type { PorterMark } from './porter';
import { HANDLE_RADIUS } from './porterCargo';
import { porterGrip, type Contact } from './porterGrip';
import { cradle, receivingShaft, tackle } from './receivingShaft';
import { Treads } from './treads';
import { receiptRule } from './scaleTally';
import { BAY, easeIn, PIT, type unloading } from './unload';
import { wardTalk } from './wardTalk';
import { vessel } from './wares';
import { graduations } from './waybill';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
type Unloading = ReturnType<typeof unloading>;
export { CLERK, DESK } from './inspection';

/** The left hand balances the beam. The other moves the tally down
 * the ruled board, keeping the rejected oil out of the accepted column. */
export function* clerkAtScale(base: Node, mats: CastleMats, merchant: Body): Seating<{
  root: Node;
  update(dt: number, t: number, index: number, job: Unloading, time: number, mark?: PorterMark): void;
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
  graduations(rod, weight, mats);
  const rule = receiptRule(frame, stand, mats);
  const R = rule.grip;
  for (const one of [stand, rod, weight]) mergeRoom(one);
  yield;
  const body = yield* folkSteps('chronicler', undefined, SUPPLY_POST);
  const chat = wardTalk(body, 'chronicler', { room: 'castle', role: 'inspector', post: 'scale' });
  body.head?.setHair([0.49, 0.46, 0.43]);
  body.root.name = 'supply clerk';
  body.root.position.set(CLERK.x, COURT, CLERK.z);
  body.root.rotation.y = Math.PI / 2;
  base.parent!.add(body.root);
  keepApart(body.root);
  const grip = porterGrip(body);
  const bill = inspectionBoard(base.parent!, mats, body, merchant);
  const pins = { L, R };
  const gaze = new Vec3(), dial = new Vec3(), road = V(BAY.x, COURT + 1, BAY.bar + 1);
  const doing: Doing = { left: null, right: null, goal: null, speed: 0, lean: 0, turn: 0, look: gaze };
  const goal = { x: 0, z: 0 };
  let stairs: Treads | undefined;
  return {
    root: body.root,
    contacts: out => grip.read(out),
    update(dt, t, index, job, time, mark) {
      const { u, action, scale } = job;
      // The bowl stays on the pan. The receipt shows the short ration
      // while the beam still weighs the whole load.
      const kg = grossWeight(index, action.load);
      const read = easeIn(u, 25.4, 27.6) * easeIn(u, 32, 30.3);
      weight.position.x = -0.086 - 0.014 * kg * read;
      beam.rotation.z = -0.085 * kg / MASS.chest * (scale - read);
      plunger.rotation.z = -beam.rotation.z;
      rule.update(index, job);
      const root = body.root;
      const here = !mark && time >= DELIVERY.begins && time < DELIVERY.gone;
      doing.left = doing.right = null;
      doing.gripped = false;
      doing.nod = doing.glance = 0;
      if (!here) bill.move(time, false);
      if (mark?.absent) {
        root.visible = false;
        chat.step(dt, false);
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
        chat.step(dt, !mark.stairs && doing.speed < 0.03);
        chat.pose(dt, t, doing);
        grip.pose(undefined, 0, 0, false);
        return;
      }
      const at = inspectorAt(time);
      const distance = Math.hypot(at.x - root.position.x, at.z - root.position.z);
      const reset = !root.visible || !dt || distance > 1.95 * dt;
      if (reset) body.gait.place();
      goal.x = reset ? 0 : (at.x - root.position.x) / dt;
      goal.z = reset ? 0 : (at.z - root.position.z) / dt;
      root.visible = true;
      root.position.set(at.x, COURT, at.z);
      root.rotation.y = at.yaw;
      doing.speed = Math.hypot(goal.x, goal.z);
      doing.goal = doing.speed ? goal : null;
      doing.stair = undefined;
      doing.look = doing.speed ? null : gaze;
      const grab = easeIn(u, 24, 25.32) * easeIn(u, 33.36, 32.07);
      const ledger = easeIn(u, 27.4, 28.05) * easeIn(u, 31.2, 30.15);
      L.getWorldPosition(gaze).lerp(R.getWorldPosition(dial), ledger).lerp(road, 1 - grab);
      doing.lean = 0.034 + 0.148 * grab;
      doing.turn = -0.055 * ledger;
      const mill = millVisit(time);
      if (mill && at.x < -24) {
        const glance = Math.max(0, Math.sin(mill * 0.8));
        gaze.set(at.x, COURT + 0.98 + 0.62 * glance, -26.42 + 0.54 * glance);
        doing.lean = 0.16 * (1 - glance);
        doing.nod = 0.09 * glance * Math.sin(4.25 * mill);
      }
      if (here) {
        bill.move(time, true);
        if (at.z > -28) {
          merchant.j.head.getWorldPosition(gaze);
          if (time > 54.5 && time < 58 || time > 308 && time < 311.7) bill.tablet.getWorldPosition(gaze);
        } else if (time > 56 && time < 311 && at.z > -32.85) bill.tablet.getWorldPosition(gaze);
        const check = easeIn(u, 28, 29.1) * easeIn(u, 32.1, 30.7);
        if (check) {
          gaze.lerp(dial.set(action.x, COURT + 0.98, action.z), check);
          if (job.rejected) doing.glance = 0.43 * check * Math.sin((u - 28) * 5.7);
          else doing.nod = 0.135 * check * Math.sin((u - 28) * 3);
        }
        if (time > 305 && time < 308.1) {
          const show = easeIn(time, 305.1, 306.3) * easeIn(time, 308, 307.5);
          if (job.brokenSeal) doing.glance = 0.38 * show * Math.sin((time - 305) * 6.1);
          else doing.nod = 0.159 * show * Math.sin((time - 305) * 4.9);
        }
        bill.paper.reach(index, time, doing);
        if (time > 59.9 && time < 62.7) {
          doing.look = bill.tablet.localToWorld(gaze.set(0.099, 0.023, -0.081));
        }
      }
      // The clerk must keep sight of the scales and the two-handed
      // exchange. Only address him between consignments.
      chat.step(dt, !here && !mill && !grab && doing.speed < 0.03);
      chat.pose(dt, t, doing);
      grip.pose(grab ? pins : undefined, grab, 1, false);
      if (here) {
        bill.brace(time);
        bill.paper.hands();
      }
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
  receivingShaft(side, mats);
  const gear = tackle(base, side, mats);
  const sled = cradle(platform, mats);
  const catches = framed(sled, 0, 0, 0.14);
  catches.name = 'spill bowl';
  for (const s of [-1, 1]) {
    board(side, 0.11, 2.62, 0.13, 0.545 * s, 0, -0.5, mats.beams);
    // Stop the sliding wings ahead of the fixed posts. Keep their bands
    // behind the front slats so only the flat heads pass the sill.
    for (let k = 0; k < 8; k++) {
      const guide = k === 0 || k === 7 ? 0.18 : 0;
      board(shutter, 0.039, 1.55 + guide, 0.047, 0.56 * s, -guide, -0.39 + 0.132 * k, mats.darkWood);
    }
    for (const h of [0.08, 0.78, 1.47]) {
      board(shutter, 0.055, 0.058, 0.982, 0.56 * s, h, 0.066, mats.iron);
      if (s > 0) board(side, 1.18, 0.064, 0.016, 0, h, -0.517, mats.iron);
    }
    board(side, 0.115, 0.123, 0.32, 0.55 * s, 2.54, -0.522, mats.beams);
    board(shutter, 0.063, 1.46, 0.009, 0.43 * s, 0.065, 0.565, mats.iron);
    for (let k = 0; k < 8; k++) stud(shutter, s * 0.43, k * 0.2 + 0.091, 0.569, 0.006, mats.copper);
  }
  board(side, 1.18, 2.211, 0.046, 0, 0, -0.49, mats.darkWood);
  board(side, 1.235, 0.09, 0.33, 0, 2.62, -0.524, mats.planks);
  board(side, 1.17, 0.26, 0.015, 0, 0, 0.585, mats.iron);
  // A barred screen keeps hands out while leaving the sinking platform in view.
  for (const y of [0, 0.765, 1.412]) board(shutter, 1.13, 0.135, 0.014, 0, y, 0.555, mats.planks);
  for (let k = -4; k <= 4; k++) board(shutter, 0.031, 1.46, 0.012, k * 0.121, 0.045, 0.555, mats.iron);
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
  for (const part of [side, shutter]) mergeRoom(part);
  const move = (job: Unloading) => {
    const { u, scale, rejected, down, up, action, caught } = job;
    const stroke = rejected ? 0 : down - up;
    // On grain runs the other man passes the side panel as he steps out.
    const cover = rejected ? 0 : (action.load === 'sack' ? easeIn(u, 32.82, 33.99) : easeIn(u, 31.5, 33.5))
      * easeIn(u, 60, 58);
    shutter.position.y = -1.28 + 1.28 * cover;
    platform.position.y = BAY.floor - 0.012 * scale - PIT.drop * stroke;
    sled.position.x = job.slide;
    gear.wind(platform.position.y);
    catches.visible = action.load === 'chest' && u >= 43 || action.load === 'sack' && u < 43;
    catches.position.x = job.panX;
    grain.visible = caught > 0;
    // A small mound spreads out as it grows. The whole top ring at the
    // very first grain would project through the tapered wall of the pan.
    const spread = Math.sqrt(caught);
    grain.scale.set(spread, caught, spread);
    grain.position.y = 0.014 + 0.023 * caught;
  };
  return { base, move, platform, shutter, handle, sled, ...gear, side };
}
