// The watch raises the receiving bar by the short crank on its axle.
// The pin passes through the fist at both stops and all the way between.
import { visitor } from './visitor';
import { COURT } from '../../data/castlePlan';
import { type Node, Vec3 } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { clamp } from '../../util';
import { keepApart, mergeRoom } from '../rooms';
import type { Seating } from './company';
import { folkSteps, type Doing } from './folk';
import { staffBlock } from './freightTraffic';
import { board, fine, framed, stud } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { HANDLE_RADIUS } from './porterCargo';
import { porterGrip } from './porterGrip';
import { BAY } from './unload';
import { postTalk } from './postTalk';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const reach = 1.345, level = 1.13, half = 0.063;
export const WEST_POST = BAY.x - reach;
export const EAST_POST = BAY.x + reach;
const pin = 0.184;
const point = new Vec3();

/** Only the part below a visitor's head can block passage. Derive the
 * reach from the crank angle, including the last few inches as it rises. */
export function barStops(obstacles: Obstacle[]) {
  const stops = Array.from({ length: 8 }, () => staffBlock(obstacles, 0.173, level + half));
  const at = { x: WEST_POST, z: BAY.bar };
  return (gate: number) => {
    const angle = gate * Math.PI / 2;
    const length = Math.min(2 * reach * Math.cos(angle), (1.85 + half - level) / Math.tan(angle));
    for (let i = 0; i < stops.length; i++) {
      const offset = (i + 0.5) * 2 * reach / stops.length;
      at.x = WEST_POST + Math.min(offset, length);
      stops[i](at, length > offset - 0.16);
    }
  };
}

/** Grounded shoes, a fork for the rotating axle, and a cradle at the far end. */
function supports(frame: Node, mats: CastleMats): void {
  const parts = framed(frame, 0, 0, 0);
  for (const x of [0, 2 * reach]) {
    board(parts, 0.236, 0.128, 0.386, x, 0, 0, mats.trim, { ease: 0.015 });
    board(parts, 0.182, 0.056, 0.311, x, 0.128, 0, mats.beams);
    for (const s of [-1, 1]) {
      const z = s * 0.11;
      board(parts, 0.146, level - 0.097, 0.06, x, 0.184, z, mats.planks);
      for (const y of [0.239, level - 0.143]) {
        board(parts, 0.154, 0.04, 0.073, x, y, z, mats.iron);
        if (s > 0) stud(parts, x, y + 0.02, z + 0.036, 0.01, mats.copper);
      }
      board(parts, 0.158, 0.025, 0.076, x, level + 0.087, z, mats.copper);
    }
    if (x) board(parts, 0.148, 0.053, 0.184, x, level - half - 0.053, 0, mats.iron);
  }
  fine(pole(parts, V(0, level, -0.17), V(0, level, 0.192), 0.043, mats.iron, 12));
  mergeRoom(parts);
}

/** One balanced beam, the iron counterweight and the crank on the guard's side. */
function barrier(frame: Node, mats: CastleMats) {
  const arm = framed(frame, 0, level, 0);
  arm.name = 'receiving barrier';
  const parts = framed(arm, 0, 0, 0);
  const length = 2 * reach + 0.082;
  board(parts, length + 0.345, 2 * half, 0.105, (length - 0.345) / 2, -half, 0, mats.beams);
  board(parts, 0.233, 0.226, 0.144, -0.235, -0.113, 0, mats.cast, { ease: 0.021 });
  for (const x of [0.18, reach, 2 * reach - 0.18]) {
    board(parts, 0.115, 0.136, 0.115, x, -0.068, 0, mats.paintBlue);
    for (const s of [-1, 1]) {
      board(parts, 0.015, 0.14, 0.119, x + s * 0.063, -0.07, 0, mats.copper);
    }
    stud(parts, x, 0, 0.058, 0.016, mats.copper);
  }
  const lever = board(parts, Math.SQRT2 * pin + 0.052, 0.048, 0.039,
    -pin / 2, pin / 2 - 0.024, 0.18, mats.iron, { ease: 0.007 });
  lever.rotation.z = -Math.PI / 4;
  stud(parts, 0, 0, 0.199, 0.026, mats.copper);
  fine(pole(parts, V(-pin, pin, 0.176), V(-pin, pin, 0.218), 0.018, mats.iron));
  fine(pole(parts, V(-pin, pin, 0.347), V(-pin, pin, 0.363), 0.023, mats.copper));
  mergeRoom(parts);
  const grip = fine(pole(arm, V(-pin, pin, 0.348), V(-pin, pin, 0.217), HANDLE_RADIUS, mats.leather, 12));
  grip.name = 'receiving crank';
  return { arm, grip };
}

/** The barrier and its watchman. Gate runs from zero at the shoe to one upright. */
export function* bayWatch(parent: Node, mats: CastleMats): Seating<{
  update(dt: number, t: number, gate: number, crank: number): void;
}> {
  const frame = framed(parent, WEST_POST, COURT, BAY.bar);
  frame.name = 'receiving posts';
  supports(frame, mats);
  yield;
  const { arm, grip } = barrier(frame, mats);
  keepApart(frame);
  yield;
  const body = yield* folkSteps('guard', undefined, 3);
  const chat = postTalk(body, 'receiving');
  body.root.name = 'receiving watch';
  body.root.position.set(WEST_POST - 0.632, COURT, BAY.bar + 0.532);
  body.root.rotation.y = Math.PI / 2;
  keepApart(body.root);
  parent.add(body.root);
  const hands = porterGrip(body);
  const handle = { L: grip };
  const doing: Doing = { left: null, right: null, goal: null, speed: 0, look: point,
    lean: 0, turn: 0, sink: -0.004 };
  return {
    update(dt, t, gate, crank) {
      const fraction = clamp(gate, 0, 1);
      arm.rotation.z = fraction * Math.PI / 2;
      // Watch the path, then look through the opening to the receiving scale.
      point.set(BAY.x, COURT + 1.49, BAY.bar + 2.6 - 3.7 * fraction);
      const watching = !crank && !fraction && visitor(body.root, point);
      doing.glance = watching ? 0 : 0.085 * Math.sin(0.66 * t) * Math.max(0, Math.cos(t * 0.49));
      doing.lean = 0.035 * crank + 0.144 * fraction;
      chat.step(dt, !crank && !fraction);
      chat.pose(dt, t, doing, false);
      hands.pose(crank ? handle : undefined, crank, 1, false);
    },
  };
}
