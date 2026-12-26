// Work in the actual surfaces' frames. The palm faces local -Z and the fingers
// run down -Y. The tool solver in acts.ts has the last word on occupied hands.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { layOn, poseHand, type Hand } from '../../entities/models/hands';
import { clamp, TAU } from '../../util';
import type { Body, Doing } from './folk';
import type { Routine } from './routine';

const before = new Quat();
const frame = new Mat4(), turn = new Quat(), inverse = new Quat();
const x = new Vec3(), y = new Vec3(), z = new Vec3();
const pad = { at: new Vec3(), normal: new Vec3() };
const along = new Vec3(), wrist = new Vec3(), handAt = new Vec3();
const flat = new Set(['knead', 'roll', 'press', 'smooth', 'fold', 'wipe', 'dust', 'flour', 'warm', 'level']);
const pinch = new Set(['turnPage', 'knot', 'whistle', 'pin', 'season', 'snip', 'bridle', 'sample']);

function palm(hand: Hand, direction: Vec3, normal: Vec3, weight: number): void {
  z.copy(normal).normalize();
  x.crossVectors(direction, z).normalize().negate();
  y.crossVectors(z, x);
  hand.vis.parent!.getWorldQuaternion(inverse).invert();
  turn.setFromRotationMatrix(frame.makeBasis(x, y, z)).premultiply(inverse);
  hand.vis.quaternion.slerp(turn, weight);
}

// A long pass down the blaze with a shorter return. For the buckle, rub just
// below the cheek strap. Both landmarks move as the horse yields to the hand.
export function strokeHorse(head: Node, body: Body, routine: Routine, doing: Doing): void {
  const rub = routine.action === 'bridle', p = routine.u;
  const wave = 0.5 - 0.5 * Math.cos(TAU * p * (rub ? 3 : 2));
  const path = routine.reach < 0 ? 1 - wave : wave;
  const s = rub ? 0.26 + 0.064 * path : 0.164 + 0.139 * path;
  head.updateWorldMatrix(true, false);
  pad.at.set(rub ? 0.097 : 0.022 + 0.014 * Math.sin(TAU * p), rub ? -0.16 + 0.042 * path : 0.21 - 0.878 * s, s);
  head.localToWorld(pad.at);
  pad.normal.set(rub ? 1 : 0.32, rub ? 0.08 : 0.98, rub ? 0.16 : 0.83).transformDirection(head.matrixWorld);
  along.set(0, rub ? 0.86 : 0.83, rub ? -0.5 : -1).transformDirection(head.matrixWorld);
  wrist.copy(pad.at).addScaledVector(pad.normal, 0.028).addScaledVector(along, -0.096);
  body.root.worldToLocal(wrist);
  doing.right = wrist;
  doing.lean = 0.22 + 0.1 * (1 - path);
  doing.turn = -0.09 + 0.08 * path;
  doing.look = pad.at;
}

export function handwork(body: Body, routine: Routine, doing: Doing, horse?: Node): void {
  const { action, u, reach } = routine;
  const beat = Math.sin(Math.PI * u);
  const weight = clamp(beat * 4, 0, 1);
  for (let k = 0; k < 2; k++) {
    const left = k === 0, hand = left ? body.hands.L : body.hands.R;
    const active = left ? doing.left : doing.right;
    const main = left === (reach >= 0);
    const point = (action === 'point' && main) || (action === 'trace' && left);
    const fine = action && pinch.has(action);
    const press = action && (flat.has(action) || (left && (action === 'write' || action === 'read')));
    const open = press || (main && (action === 'halt' || action === 'wave' || action === 'feed' || action === 'salute'));
    const curl = action === 'stamp' || action === 'polish' ? 0.73 : open ? 0.105 : fine ? 0.46 : 0.29;
    poseHand(hand, curl + 0.045 * Math.sin(TAU * u + k), open ? 0.23 : 0.115);
    const brow = main ? routine.brow : 0, cup = left ? 0 : routine.cup;
    if (active && brow + cup > 0) {
      const side = left ? -1 : 1;
      if (cup) {
        poseHand(hand, 0.24, 0.03);
        workDir.set(0.16, 0.66, 0.72);
        workNormal.set(0.93, -0.06, -0.24);
      } else {
        workDir.set(side * 0.88, 0.2, 0.36);
        workNormal.set(side * 0.12, -0.92, action === 'salute' ? 0.5 : -0.05);
      }
      palm(hand, workDir.transformDirection(body.root.matrixWorld), workNormal.transformDirection(body.root.matrixWorld), brow + cup);
      continue;
    }
    if (active && left && routine.id === 'gateSergeant' && action) {
      // (on his hip over the keys, the fingers forward along his belt)
      poseHand(hand, 0.42, 0.12);
      workDir.set(-0.34, -0.42, 0.84);
      workNormal.set(-0.9, -0.1, -0.36);
      palm(hand, workDir.transformDirection(body.root.matrixWorld), workNormal.transformDirection(body.root.matrixWorld), 0.9);
      continue;
    }
    if (!action || !active) continue;
    if (horse && !left) {
      // Lay each digit against the local tangent instead of closing a fist in midair.
      const distance = body.j.handR.getWorldPosition(handAt).distanceTo(wristWorld.copy(wrist).applyMatrix4(body.root.matrixWorld));
      const contact = clamp(1 - distance * 6, 0, 1);
      palm(hand, along, pad.normal, contact);
      if (contact > 0.72) {
        const joint = body.j.handR;
        before.copy(joint.quaternion);
        joint.quaternion.multiply(hand.vis.quaternion);
        layOn(hand, pad);
        joint.quaternion.copy(before);
        palm(hand, along, pad.normal, contact);
      }
      continue;
    }
    if (point || fine) {
      const index = hand.f[0].j;
      index[0].rotation.x = point ? 0.035 : 0.42 + beat * 0.22;
      index[1].rotation.x = point ? 0.04 : 0.82;
      index[2].rotation.x = point ? 0.03 : 0.49;
      if (fine) hand.thumb.j[1].rotation.x += 0.26 * beat;
      if (point) for (const f of hand.f.slice(1)) f.j[1].rotation.x = 1.2;
    }
    if (press || point || (open && main) || (action === 'turnPage' && left)) {
      const wave = action === 'wave' || action === 'halt';
      const down = action === 'trace' || action === 'write' || action === 'read';
      const d = workDir.set(left ? -0.09 : 0.09, wave ? 1 : down ? -0.92 : -0.47, wave ? 0.13 : 1);
      const n = workNormal.set(0, action === 'feed' ? -1 : wave ? 0 : 1, wave ? -1 : 0.25);
      palm(hand, d.transformDirection(body.root.matrixWorld), n.transformDirection(body.root.matrixWorld), weight);
    }
  }
}
const workDir = new Vec3(), workNormal = new Vec3(), wristWorld = new Vec3();
