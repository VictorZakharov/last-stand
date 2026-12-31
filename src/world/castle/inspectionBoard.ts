// The leather loops on the merchant's belt carry one thin writing board.
// Lift it from the belt by one edge, then steady it with both hands.
// The clerk takes the opposite edge and sets it down before reaching for ink.
import { COURT } from '../../data/castlePlan';
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { pinch, type Hand } from '../../entities/models/hands';
import { reachArm } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import { keepApart, mergeRoom } from '../rooms';
import type { Body } from './folk';
import { billCradles } from './freightHitch';
import { palm } from './handwork';
import { handover, SHOW_BILL, WRITING } from './inspection';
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
const seats = [-0.124, 0.124];
const rim = 0.15;
const desk = V(WRITING.x, COURT + WRITING.top + feet, WRITING.z);
const ease = (t: number) => smooth(clamp(t, 0, 1));

/** The right hand can reach the belt, the left joins as it clears the hooks. */
export function steadyBoard(t: number) {
  const u = t < 200 ? t : 368.6 - t;
  return ease((u - 54.08) / 1.18);
}

function edge(tablet: Node, body: Body, hand: Hand, end: -1 | 1) {
  const { j } = body, { s } = hand;
  const side = -end * s;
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
    const web = 0.079 * j.root.scale.x;
    // Slide the fingers under the board from outside its edge; keep the
    // thumb above the writing until the other hand has taken the weight.
    const tilt = -side * 0.1 * rest;
    fingers.set(Math.sin(tilt), 0, -end * Math.cos(tilt));
    // When setting it down reach diagonally across the table. Pivot
    // about the thumb web, keeping the same purchase on the edge.
    wrist.set(side * (0.06 + 0.03 * (1 - Math.cos(tilt))), -depth, end * (rim - side * 0.03 * Math.sin(tilt)));
    tablet.localToWorld(wrist.addScaledVector(fingers, -web - 0.115 * (1 - press)));
    j.chest.worldToLocal(wrist);
    upper.copy(shoulder.quaternion);
    lower.copy(elbow.quaternion);
    reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wrist, pole);
    shoulder.quaternion.slerp(upper, 1 - reach);
    elbow.quaternion.slerp(lower, 1 - reach);
    fingers.transformDirection(tablet.matrixWorld);
    normal.set(0, -1, 0).transformDirection(tablet.matrixWorld);
    for (const d of digits) d.start.copy(d.bone.quaternion);
    pinch(hand, depth / j.root.scale.x, (0.019 + 0.01 * (1 - press)) / j.root.scale.x, web / j.root.scale.x);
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
  // Keep the carry frame facing the hands. The entire wooden board turns
  // on the desk so both people lift by the opposite end on the way back.
  const boardFace = framed(tablet, 0, 0, 0);
  boardFace.name = 'receipt board';
  // A writing board on four small turned feet. The fingers can slide
  // clear between them after the board has settled on the desk.
  const stands = framed(boardFace, 0, 0, 0);
  // Leather-bound ends take the thumbs off the wet ink and leave a
  // finger's breadth between opposing hands underneath the board.
  for (const s of [-1, 1]) {
    board(stands, 0.278, 0.019, rim - 0.11, 0, 0, s * (rim + 0.11) / 2, mats.leather, { ease: 0.002 });
  }
  for (const x of seats) for (const z of [-0.057, 0.057]) {
    drum(stands, 0.012, 0.008, feet - 0.006, x, 0.006 - feet, z, mats.timber, 10);
    drum(stands, 0.01, 0.012, 0.006, x, -feet, z, mats.copper, 10);
  }
  mergeRoom(stands);
  keepApart(tablet);
  const paper = waybill(ward, mats, boardFace, clerk);
  const scale = merchant.root.scale.x;
  const hinge = framed(merchant.j.hips, -0.158 / scale, 0.974 / scale - merchant.j.P.hipY, 0.182 / scale);
  const mount = framed(hinge, 0, -0.206 / scale, 0.065 / scale);
  mount.rotation.set(1.14, -0.13, 0, 'YXZ');
  mount.scale.setScalar(1 / scale);
  // The coat rides up over the right knee. Swing the board from its belt
  // loops before solving the lead, keeping it at rest for the pickup.
  const knee = new Vec3(), thigh = new Vec3();
  billCradles.set(merchant.root, stop => {
    merchant.j.hips.worldToLocal(merchant.j.kneeR.getWorldPosition(knee));
    merchant.j.hips.worldToLocal(merchant.j.thighR.getWorldPosition(thigh));
    hinge.rotation.x = -0.68 * (1 - stop) * ease((knee.z - thigh.z - 0.022) / 0.19);
    return mount;
  });
  const catchBar = framed(mount, 0, 0, 0);
  // Back both hooks with one leather band fixed to the hip. The outer
  // hook reaches beyond the coat so his wrist can pass beside the belt.
  board(catchBar, 0.25, 0.042, 0.025, 0, -0.138, -0.1, mats.leather);
  // Suspend the lower cradle from the belt behind the writing surface.
  for (const x of [-0.052, 0.052]) {
    board(catchBar, 0.028, 0.126, 0.017, x, -0.083, -0.1, mats.leather);
    board(catchBar, 0.028, 0.015, 0.154, x, -0.027, -0.17, mats.leather);
  }
  for (const x of seats) {
    board(catchBar, 0.029, 0.11, 0.026, x, -0.162, -0.1, mats.leather);
    board(catchBar, 0.024, 0.012, 0.175, x, -feet - 0.012, -0.011, mats.leather);
    board(catchBar, 0.024, 0.024, 0.009, x, -feet - 0.012, 0.074, mats.copper);
  }
  mergeRoom(catchBar);
  const give = edge(tablet, merchant, merchant.hands.R, -1);
  const steady = edge(tablet, merchant, merchant.hands.L, -1);
  const take = edge(tablet, clerk, clerk.hands.L, 1);
  const support = edge(tablet, clerk, clerk.hands.R, 1);
  const home = new Vec3(), facing = new Quat();
  const across = V(1, 0, 0), tilt = new Quat(), closer = new Vec3();
  function move(t: number, visible: boolean) {
    tablet.visible = visible;
    if (!visible) return;
    boardFace.rotation.y = -Math.PI * ease((t - SHOW_BILL.turn) / (SHOW_BILL.stop - SHOW_BILL.turn));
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
      clerk.root.localToWorld(home.set(0.012, 1.142, 0.546));
      facing.setFromAxisAngle(up, clerk.root.rotation.y - Math.PI);
      tablet.position.lerp(home, walk).lerp(desk, rest);
      tablet.quaternion.slerp(facing, walk).slerp(writing, rest);
    }
    // Look at the seal on the way to the desk. On the return wait for
    // the clerk to release the board, draw it in and read the signed
    // receipt before taking it straight back to the belt.
    const check = ease((t - 59.9) / 0.8) * ease((62.7 - t) / 0.8);
    const read = ease((t - 311.16) / 0.74) * offer;
    if (check || read) {
      closer.set(0, 0.085 * check + 0.115 * read, 0.037 * check - 0.078 * read);
      tablet.position.add(closer.applyQuaternion(tablet.quaternion));
      tablet.quaternion.multiply(tilt.setFromAxisAngle(across, 0.245 * check - 0.32 * read));
    }
    give(hold);
    steady(hold * steadyBoard(t));
  }
  function brace(t: number) {
    const { clerk: hold, rest } = handover(t);
    take(hold, rest);
    support(hold, rest);
  }
  return { tablet, move, brace, paper };
}
