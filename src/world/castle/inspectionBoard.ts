// The leather loops on the merchant's belt carry one thin writing board.
// Offer it by the upper edge. The clerk takes the other end with his left
// hand so the right is free for the quill once the board is on the table.
import { COURT } from '../../data/castlePlan';
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { pinch, type Hand } from '../../entities/models/hands';
import { reachArm } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import { keepApart, mergeRoom } from '../rooms';
import type { Body } from './folk';
import { palm } from './handwork';
import { handover, WRITING } from './inspection';
import { board, framed } from './joinery';
import { drum } from './kit';
import type { CastleMats } from './mats';
import { waybill } from './waybill';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const up = V(0, 1, 0);
const midpoint = V(-21.80, COURT + 1.096, -27.666);
const offered = new Quat().setFromAxisAngle(up, -0.332);
const writing = new Quat().setFromAxisAngle(up, -Math.PI / 2);
const feet = 0.052;
const desk = V(WRITING.x, COURT + WRITING.top + feet, WRITING.z);
const ease = (t: number) => smooth(clamp(t, 0, 1));

function edge(tablet: Node, body: Body, hand: Hand) {
  const { j } = body, { s } = hand;
  const shoulder = s > 0 ? j.shoulderL : j.shoulderR;
  const elbow = s > 0 ? j.elbowL : j.elbowR;
  const upper = new Quat(), lower = new Quat();
  const pole = V(s * 0.1, -0.55, -1);
  const wrist = new Vec3(), fingers = new Vec3(), normal = new Vec3();
  const digits = [...hand.f, hand.thumb].flatMap(f => f.j.map(bone => ({ bone, start: new Quat() })));
  return (amount: number, rest = 0) => {
    if (amount <= 0) return;
    const reach = ease(amount / 0.86), press = ease((amount - 0.53) / 0.47);
    const depth = 0.026 * j.root.scale.x;
    const end = 0.068 * j.root.scale.x;
    // Slide the fingers under the board from outside its edge; keep the
    // thumb above the writing until the other hand has taken the weight.
    const tilt = 0.36 * rest;
    fingers.set(Math.sin(tilt), 0, -s * Math.cos(tilt));
    // When setting it down reach diagonally across the table. Pivot
    // about the thumb web, keeping the same purchase on the edge.
    wrist.set(-0.038 + 0.03 * (Math.cos(tilt) - 1), -depth, s * (0.111 + 0.03 * Math.sin(tilt)));
    tablet.localToWorld(wrist.addScaledVector(fingers, -end - 0.115 * (1 - press)));
    j.chest.worldToLocal(wrist);
    upper.copy(shoulder.quaternion);
    lower.copy(elbow.quaternion);
    reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wrist, pole);
    shoulder.quaternion.slerp(upper, 1 - reach);
    elbow.quaternion.slerp(lower, 1 - reach);
    fingers.transformDirection(tablet.matrixWorld);
    normal.set(0, -1, 0).transformDirection(tablet.matrixWorld);
    for (const d of digits) d.start.copy(d.bone.quaternion);
    pinch(hand, depth / j.root.scale.x, (0.019 + 0.01 * (1 - press)) / j.root.scale.x, end / j.root.scale.x);
    // Roll thumb-up beside the forearm before turning the palm over.
    // The direct idle-to-palm-up turn crosses 180° as the elbow bends,
    // flipping a halfway-open wrist to the other side on release.
    hand.vis.quaternion.setFromAxisAngle(up, s * Math.PI / 2 * ease(amount / 0.48));
    palm(hand, fingers, normal, ease((amount - 0.27) / 0.5));
    for (const d of digits) d.bone.quaternion.slerp(d.start, 1 - ease(amount / 0.62));
  };
}

export function inspectionBoard(ward: Node, mats: CastleMats, clerk: Body, merchant: Body) {
  const tablet = framed(ward, 0, 0, 0);
  tablet.name = 'waybill';
  // A writing board on four small turned feet. The fingers can slide
  // clear between them after the board has settled on the desk.
  const stands = framed(tablet, 0, 0, 0);
  for (const x of [-0.12, 0.12]) for (const z of [-0.077, 0.057]) {
    drum(stands, 0.012, 0.008, feet - 0.006, x, 0.006 - feet, z, mats.timber, 10);
    drum(stands, 0.01, 0.012, 0.006, x, -feet, z, mats.copper, 10);
  }
  mergeRoom(stands);
  keepApart(tablet);
  const paper = waybill(ward, mats, tablet, clerk);
  const scale = merchant.root.scale.x;
  const mount = framed(merchant.j.hips, -0.185 / scale, 0.938 / scale - merchant.j.P.hipY, 0.26 / scale);
  mount.rotation.set(0.73, -0.1, 0, 'YXZ');
  mount.scale.setScalar(1 / scale);
  const catchBar = framed(mount, 0, 0, 0);
  // Back both hooks with one leather band fixed to the hip. The outer
  // hook reaches beyond the coat so his wrist can pass beside the belt.
  board(catchBar, 0.25, 0.042, 0.025, 0, -0.138, -0.1, mats.leather);
  for (const x of [-0.12, 0.12]) {
    board(catchBar, 0.029, 0.11, 0.026, x, -0.162, -0.1, mats.leather);
    board(catchBar, 0.024, 0.012, 0.175, x, -feet - 0.012, -0.011, mats.leather);
    board(catchBar, 0.024, 0.024, 0.009, x, -feet - 0.012, 0.074, mats.copper);
  }
  mergeRoom(catchBar);
  const give = edge(tablet, merchant, merchant.hands.R);
  const take = edge(tablet, clerk, clerk.hands.L);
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
      tablet.position.y += 0.058 * arc;
      tablet.position.x -= 0.135 * arc;
      mount.getWorldQuaternion(tablet.quaternion).slerp(offered, offer);
    }
    if (walk) {
      clerk.root.localToWorld(home.set(0.066, 1.142, 0.516));
      facing.setFromAxisAngle(up, clerk.root.rotation.y - Math.PI);
      tablet.position.lerp(home, walk).lerp(desk, rest);
      tablet.quaternion.slerp(facing, walk).slerp(writing, rest);
    }
    give(hold);
  }
  function brace(t: number) {
    const { clerk: hold, rest } = handover(t);
    take(hold, rest);
  }
  return { tablet, move, brace, paper };
}
