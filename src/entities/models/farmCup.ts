// Use the tavern's stave cup. Its grip is the barrel itself, between the hoops.
// Solve to the palm, then attach the coopered wood to the curled fingers, including through a sip.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import type { createKit } from '../../core/materials';
import { solveArm } from './armIK';
import { buildMug, MUG, setMugBrew, setMugFill } from './flask';
import { fistReach, fistTurn, hold, seatHeld, type Hand } from './hands';
import { toGroup } from './head';
import type { Head } from '../../world/castle/folkHead';
import { joint, type Joints } from './rig';

// With the cup at the lips the knuckles lie a little higher on the staves than the
// heel of the hand. The same angle sets the wrist target and each finger's wrap.
export const mugSlant = (lift: number) => 0.24 * lift;

export function farmCup(j: Joints, kit: ReturnType<typeof createKit>, right: Hand, head: Head, her: boolean) {
  const mug = buildMug(kit);
  setMugBrew(mug, her ? 'cider' : 'ale');
  mug.visible = false;
  const grip = joint(j.handR);
  const above = 0.022;
  grip.add(mug);
  mug.position.y = above;
  const mouth = joint(head.group);
  const lip = her ? 43 : 45;
  toGroup(0, lip, head.midZ(lip) + 2, mouth.position);
  const goal = new Vec3(), wrist = new Vec3(), up = new Vec3(), pole = new Vec3(), near = new Vec3();
  const X = new Vec3(1, 0, 0), axis = new Vec3(), turn = new Quat(), hand = new Quat(), cupTurn = new Quat();
  const returnTo = (parent: Node) => { if (grip.parent !== parent) parent.add(grip); };
  return {
    mug, grip, mouth, right,
    rest(point: Vec3, fill: number) {
      returnTo(j.root);
      mug.visible = true;
      grip.position.copy(point).y -= above;
      grip.quaternion.identity();
      setMugFill(mug, fill);
    },
    grasp(point: Vec3, lift: number, tip: number, fill: number, approach?: { at: Vec3; turn: Quat; reach: number }) {
      mug.visible = true;
      setMugFill(mug, fill);
      const sc = j.root.scale.x;
      const angle = (0.4 + 0.72 * tip) * lift;
      const c = Math.cos(angle), s = Math.sin(angle);
      j.root.getWorldQuaternion(turn);
      cupTurn.setFromAxisAngle(X, -angle).premultiply(turn);
      axis.set(0, c, -s).applyQuaternion(turn);
      near.set(0, s, c).applyQuaternion(turn);
      mouth.getWorldPosition(goal).addScaledVector(near, MUG.rimR * sc).addScaledVector(axis, -MUG.up * sc);
      goal.lerp(j.root.localToWorld(wrist.copy(point)), 1 - lift);
      goal.addScaledVector(axis, -above * sc);
      goal.addScaledVector(near.set(0, 0, 1).applyQuaternion(turn), 0.068 * Math.sin(Math.PI * lift));
      pole.set(-0.85, -0.75 - 0.08 * lift, -0.47 + 0.66 * lift).applyQuaternion(turn).normalize();
      j.shoulderR.getWorldPosition(up).addScaledVector(pole, j.P.upperL * sc).sub(goal).normalize();
      const slant = mugSlant(lift);
      fistReach(right, axis, up, MUG.gripR, wrist, slant);
      fistTurn(right, axis, up, hand, slant);
      wrist.negate().add(goal);
      // While the fingers close, the mug still stands on the table. Bring the open palm
      // around its outside before taking its weight, and reverse that path on release.
      if (approach) {
        const { at, turn, reach } = approach;
        this.rest(point, fill);
        wrist.lerp(at, 1 - reach);
        near.set(-0.042, 0.044, -0.025).transformDirection(j.root.matrixWorld);
        wrist.addScaledVector(near, 0.066 * Math.sin(Math.PI * reach));
        solveArm(j, false, { wrist, hand: hand.slerp(turn, 1 - reach), pole, keep: 88 });
        return;
      }
      returnTo(j.handR);
      const fit = solveArm(j, false, { wrist, hand, pole, keep: 28 + 10 * lift, wristW: 0.54 * lift, roll: { axis, at: goal, range: 0.8 } });
      // Follow the solver's choice of elbow around the grip. The badge stays forward as the wrist turns.
      j.handR.getWorldQuaternion(turn);
      up.applyAxisAngle(axis, fit.roll);
      hold(right, axis, MUG.gripR, up, slant);
      seatHeld(right, grip, MUG.gripR);
      grip.quaternion.copy(turn.invert()).multiply(cupTurn);
    },
  };
}
