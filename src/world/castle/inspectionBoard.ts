// The leather loops on the merchant's belt carry one thin writing board.
// Offer it by the upper handle. The clerk takes the other end with his left
// hand so the right is free for the quill once the board is on the table.
import { COURT } from '../../data/castlePlan';
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import type { Body } from './folk';
import { handover, WRITING } from './inspection';
import { board, framed } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { HANDLE_RADIUS } from './porterCargo';
import { grasp } from './porterGrip';
import { waybill } from './waybill';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const up = V(0, 1, 0);
const midpoint = V(-21.80, COURT + 1.096, -27.666);
const offered = new Quat().setFromAxisAngle(up, -0.332);
const writing = new Quat().setFromAxisAngle(up, -Math.PI / 2);
const desk = V(WRITING.x, COURT + WRITING.top, WRITING.z);

function edge(tablet: Node, mats: CastleMats, side: number) {
  const at = (x: number) => V(x, 0.058, side * 0.158);
  const grip = pole(tablet, at(-0.007), at(-0.145), HANDLE_RADIUS, mats.leather, 12);
  grip.name = side === 1 ? 'clerk handle' : 'merchant handle';
  for (const x of [-0.007, -0.145]) {
    const lug = V(Math.max(x, -0.131), 0.011, 0.092 * side);
    pole(tablet, lug, at(x), 0.008, mats.copper);
  }
  keepApart(grip);
  return grip;
}

export function inspectionBoard(ward: Node, mats: CastleMats, clerk: Body, merchant: Body) {
  const tablet = framed(ward, 0, 0, 0);
  tablet.name = 'waybill';
  const upper = edge(tablet, mats, -1), lower = edge(tablet, mats, 1);
  keepApart(tablet);
  const paper = waybill(ward, mats, tablet, clerk);
  const scale = merchant.root.scale.x;
  const mount = framed(merchant.j.hips, -0.105 / scale, 0.938 / scale - merchant.j.P.hipY, 0.216 / scale);
  mount.rotation.set(1.32, -0.34, 0, 'YXZ');
  mount.scale.setScalar(1 / scale);
  const catchBar = framed(mount, 0, 0, 0);
  for (const x of [-0.059, 0.059]) {
    board(catchBar, 0.029, 0.096, 0.026, x, -0.096, -0.1, mats.leather);
    board(catchBar, 0.026, 0.021, 0.202, x, -0.021, 0.012, mats.leather);
    board(catchBar, 0.026, 0.044, 0.012, x, -0.021, 0.117, mats.copper);
  }
  mergeRoom(catchBar);
  const give = grasp(merchant, merchant.hands.R);
  const take = grasp(clerk, clerk.hands.L);
  const home = new Vec3(), facing = new Quat();
  function move(t: number, visible: boolean) {
    tablet.visible = visible;
    if (!visible) return;
    const { offer, walk, rest, merchant: hold } = handover(t);
    if (rest === 1) {
      tablet.position.copy(desk);
      tablet.quaternion.copy(writing);
      return;
    }
    if (walk < 1) {
      // Lift clear of the hooks, swing forward, then flatten the sheet.
      mount.localToWorld(tablet.position.set(0, 0, 0)).lerp(midpoint, offer);
      const arc = Math.sin(Math.PI * offer);
      tablet.position.y += 0.148 * arc;
      tablet.position.x -= 0.135 * arc;
      mount.getWorldQuaternion(tablet.quaternion).slerp(offered, offer);
    }
    if (walk) {
      clerk.root.localToWorld(home.set(0.066, 1.142, 0.516));
      facing.setFromAxisAngle(up, clerk.root.rotation.y - Math.PI);
      tablet.position.lerp(home, walk).lerp(desk, rest);
      tablet.quaternion.slerp(facing, walk).slerp(writing, rest);
    }
    if (hold > 0) give.take(upper, hold, false);
  }
  function brace(t: number) {
    const { clerk: hold } = handover(t);
    if (hold > 0) take.take(lower, hold, false);
  }
  return { tablet, move, brace, paper };
}
