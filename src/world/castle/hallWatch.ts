// The south door is worked from a winding post just west of the opening.
// Its upright stays on the floor when the south wall and cross shaft are cut.
import { visitor } from './visitor';
import { INSIDE } from '../../data/castleKeep';
import { type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { reachArm } from '../../entities/models/rig';
import type { Obstacle } from '../../types';
import { clamp, smooth } from '../../util';
import { keepApart, mergeRoomSteps } from '../rooms';
import type { Seating } from './company';
import { folkSteps, type Doing } from './folk';
import { type HallDoor, TAKE_HANDLE, TURN_TO_POST } from './hallDoor';
import { board, fine, framed, stud } from './joinery';
import { pole } from './kit';
import { CASTLE_BOOT } from './limbwear';
import type { CastleMats } from './mats';
import { HALL_WATCH_POST } from './outfit';
import { HANDLE_RADIUS } from './porterCargo';
import { porterContact } from './porterContact';
import { porterGrip } from './porterGrip';
import { watchTurn } from './sentry';
import { postTalk } from './postTalk';

const x = -1.41, z = INSIDE.z - 0.53, level = 1.13, lintel = 2.72;
const pin = 0.184;
const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** The same throw, pin and leather sleeve as the receiving watch, turned to face south. */
function* windingPost(parent: Node, mats: CastleMats) {
  const frame = framed(parent, x, 0, z, -Math.PI / 2);
  const post = framed(frame, 0, 0, 0);
  board(post, 0.309, 0.118, 0.27, 0, 0, 0, mats.trim, { ease: 0.014 });
  board(post, 0.19, level - 0.093, 0.16, 0, 0.093, 0, mats.beams);
  for (const y of [0.123, 0.234, 0.888]) {
    board(post, 0.203, 0.044, 0.173, 0, y, 0, mats.iron, { ease: 0.003 });
    stud(post, 0, y + 0.022, 0.087, 0.011, mats.copper);
  }
  board(post, 0.237, 0.218, 0.213, 0, level - 0.109, 0, mats.steel, { ease: 0.013 });
  board(post, 0.179, 0.171, 0.167, 0, lintel - 0.085, 0, mats.steel, { ease: 0.011 });
  // A rigid backstay carries the upper bearing independently of the rotating shaft.
  board(post, 0.029, lintel - level - 0.16, 0.078, 0.077, level + 0.09, 0, mats.iron);
  fine(pole(post, V(0, level, 0.09), V(0, level, 0.19), 0.046, mats.copper, 12));
  yield* mergeRoomSteps(post, true);
  const spindle = framed(frame, 0, level, 0);
  spindle.name = 'hall spindle';
  const rise = lintel - level;
  fine(pole(spindle, V(0, 0, 0), V(0, rise, 0), 0.035, mats.iron, 10));
  board(spindle, 0.014, rise, 0.012, 0, 0, 0.035, mats.copper);
  for (const y of [0.13, rise - 0.143]) {
    fine(pole(spindle, V(0, y, 0), V(0, y + 0.038, 0), 0.048, mats.copper, 12));
  }
  yield* mergeRoomSteps(spindle, true);
  const arm = framed(frame, 0, level, 0);
  const parts = framed(arm, 0, 0, 0);
  const lever = board(parts, Math.SQRT2 * pin + 0.052, 0.048, 0.039,
    -pin / 2, pin / 2 - 0.024, 0.18, mats.iron, { ease: 0.007 });
  lever.rotation.z = -Math.PI / 4;
  stud(parts, 0, 0, 0.199, 0.026, mats.copper);
  fine(pole(parts, V(-pin, pin, 0.176), V(-pin, pin, 0.218), 0.018, mats.iron));
  fine(pole(parts, V(-pin, pin, 0.347), V(-pin, pin, 0.363), 0.023, mats.copper));
  yield* mergeRoomSteps(parts, true);
  const grip = fine(pole(arm, V(-pin, pin, 0.348), V(-pin, pin, 0.217), HANDLE_RADIUS, mats.leather, 12));
  grip.name = 'hall crank';
  keepApart(frame);
  return { spindle, arm, grip };
}

/** Enclosed gears drive the two top hinge pins in opposite directions.
 * Everything that spans the passage belongs to the south wall. */
function* overhead(south: Node, mats: CastleMats, west: Node, east: Node) {
  const frame = framed(south, -x, lintel, INSIDE.z - z, Math.PI);
  const cases = framed(frame, 0, 0, 0);
  for (const leaf of [west, east]) {
    const at = -leaf.position.x - x;
    const back = INSIDE.z - leaf.position.z - z;
    board(cases, 0.158, 0.16, back + 0.147, at, -0.08, back / 2, mats.steel, { ease: 0.014 });
    for (const y of [-0.058, 0.041]) {
      board(cases, 0.164, 0.017, back + 0.155, at, y, back / 2, mats.copper);
    }
    fine(pole(cases, V(at, -0.193, back), V(at, -0.077, back), 0.026, mats.iron));
    stud(cases, at, 0, -0.074, 0.028, mats.copper).rotation.y = Math.PI;
  }
  yield* mergeRoomSteps(cases, true);
  const shaft = framed(frame, 0, 0, 0);
  shaft.name = 'hall cross shaft';
  const length = -east.position.x - x;
  fine(pole(shaft, V(0, 0, 0), V(length, 0, 0), 0.029, mats.iron, 10));
  board(shaft, length, 0.012, 0.012, length / 2, -0.006, -0.029, mats.copper);
  for (const at of [-west.position.x - x + 0.1, length - 0.145]) {
    fine(pole(shaft, V(at, 0, 0), V(at + 0.045, 0, 0), 0.042, mats.copper, 12));
  }
  yield* mergeRoomSteps(shaft, true);
  keepApart(frame);
  return shaft;
}

/** Face the hall until called. Finish the turn before reaching for the
 * crank, then stay on the handle until the last leaf is fully shut. */
export function* hallWatch(parent: Node, mats: CastleMats, obstacles: Obstacle[],
  south: Node, door: HallDoor): Seating<(dt: number, t: number) => void> {
  const west = south.getObjectByName('hall west leaf')!;
  const east = south.getObjectByName('hall east leaf')!;
  const { spindle, arm, grip } = yield* windingPost(parent, mats);
  yield;
  const shaft = yield* overhead(south, mats, west, east);
  yield;
  const body = yield* folkSteps('guard', undefined, HALL_WATCH_POST);
  const chat = postTalk(body, 'hall');
  yield;
  body.root.name = 'hall door watch';
  const foot = body.root.position.set(x - 0.5, 0, z - 0.638);
  keepApart(body.root);
  parent.add(body.root);
  obstacles.push({ x: foot.x, z: foot.z, r: 0.305, h: 1.85, aloft: false },
    { x, z, r: 0.185, h: 2, aloft: false }, { x: x - 0.259, z: z - 0.16, r: 0.189, h: 1.4, aloft: false });
  const hands = porterGrip(body);
  // The kitchen crew shares this room but has its own independently culled patches.
  const floor = framed(parent, 0, 0, 0);
  const contact = porterContact(floor, [{ root: body.root, ankles: [body.j.ankleL, body.j.ankleR] }], false);
  floor.getObjectByName('porter sole contact')!.name = 'hall sole contact';
  const handle = { L: grip };
  const look = new Vec3();
  const { thighL, shinL, hipY } = body.j.P;
  const standing = thighL + shinL + CASTLE_BOOT.sole - hipY - body.j.thighL.position.y;
  const doing: Doing = { left: null, right: null, goal: null, speed: 0, look, lean: 0, turn: 0, sink: -standing };
  const ankleAt = new Vec3(), forward = new Vec3(), sole = new Quat(), up = new Vec3(0, 1, 0);
  const ease = (u: number) => smooth(clamp(u, 0, 1));
  // Two short pairs of steps. A planted boot keeps its exact place on
  // the flags as the hips turn and the other heel clears the floor.
  function footfall(left: boolean, yaw: number, lift: number) {
    const j = body.j;
    const thigh = left ? j.thighL : j.thighR, knee = left ? j.kneeL : j.kneeR;
    const ankle = left ? j.ankleL : j.ankleR;
    const turn = yaw - j.root.rotation.y;
    sole.setFromAxisAngle(up, turn);
    ankleAt.set(thigh.position.x, CASTLE_BOOT.sole + lift - j.body.position.y - hipY, 0).applyQuaternion(sole);
    forward.set(0, 0, 1).applyQuaternion(sole);
    reachArm(thigh, knee, thighL, shinL, ankleAt, forward, -1);
    ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(sole);
  }
  return (dt, t) => {
    const angle = -west.rotation.y;
    arm.rotation.z = angle;
    spindle.rotation.y = angle;
    shaft.rotation.x = -angle;
    const fraction = angle / 1.34;
    const steps = Math.min(4, 4 * door.attending / TURN_TO_POST);
    const left = 1.03 * (2 - ease(steps - 1) - ease(steps - 3));
    const right = 1.03 * (2 - ease(steps) - ease(steps - 2));
    const turning = steps > 0 && steps < 4;
    const hold = clamp((door.attending - TURN_TO_POST) / TAKE_HANDLE, 0, 1);
    body.root.rotation.y = (left + right) * 0.5;
    look.set(-0.65, 1.49, INSIDE.z + 1.15 * fraction);
    doing.look = steps ? look : visitor(body.root, look);
    doing.glance = doing.look ? 0 : watchTurn(t, 13.6);
    doing.lean = 0.035 * ease(hold) + 0.144 * fraction;
    chat.step(dt, !steps && !angle);
    chat.pose(dt, t, doing, false);
    // The ordinary sentry rests his right gauntlet on a spear. Here
    // both elbows hang a little clear of the sword belt and skirt.
    body.j.shoulderR.rotation.z -= 0.082;
    body.j.elbowR.rotation.x -= 0.06;
    // He stands with both knees straight. Let him breathe through the chest
    // without the idle pose lifting the entire figure off the flagstones.
    body.j.body.position.y = standing;
    if (turning) {
      const lift = 0.052 * Math.sin(Math.PI * steps) ** 2;
      body.j.body.position.y -= 0.012 * (left - right) ** 2 + 0.18 * lift;
      footfall(true, left, steps % 2 > 1 ? lift : 0);
      footfall(false, right, steps % 2 < 1 ? lift : 0);
    }
    hands.pose(handle, hold, 1, false);
    contact();
  };
}
