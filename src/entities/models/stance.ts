// His feet put where a motion has them and his hips let down over them, for a load that his legs lift: each leg solved
// from hip to ankle (two bones, the knee bending ahead and out over the foot), its sole left level.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { clampAnkle, clampAnkleRoll } from './anatomy.ts';
import type { Joints } from './rig.ts';

/** How he stands to a load: his hips so far down and back (m), bent forward at them (degrees), each foot so far out
 *  from where it stood (m), and that foot turned out (degrees). */
export type Stance = [down: number, back: number, hinge: number, wide: number, out: number];

const RAD = Math.PI / 180;
/** a leg is never quite straight: at its full length its knee snaps from one frame to the next */
const REACH = 0.995;
/** how high a foot is lifted as it steps (m) */
const STEP = 0.05;
/** how far the ball of a foot is ahead of its ankle (m), and how often a heel is let up till its ankle's within range */
const BALL = 0.14;
const HEEL_ROUNDS = 4;

/** Turns `joint` so that what it carries along its own -y lies along `way` (world), its own x along `hinge`: by its
 *  front alone a thigh near level rolled right round, its front and its way being one. */
function aim(joint: Node, way: Vec3, hinge: Vec3): void {
  const up = way.clone().negate().normalize();
  const side = hinge.clone().addScaledVector(up, -hinge.dot(up)).normalize();
  const ahead = new Vec3().crossVectors(side, up);
  setWorldAxes(joint, side, up, ahead);
}

/** `joint`'s turn set so that its own axes lie along these (world). */
function setWorldAxes(joint: Node, x: Vec3, y: Vec3, z: Vec3): void {
  const turn = new Quat().setFromUnitVectors(new Vec3(0, 1, 0), y);
  const front = new Vec3(0, 0, 1).applyQuaternion(turn);
  const angle = Math.atan2(new Vec3().crossVectors(front, z).dot(y), front.dot(z));
  turn.premultiply(new Quat().setFromAxisAngle(y, angle));
  joint.parent!.updateWorldMatrix(true, false);
  joint.quaternion.copy(joint.parent!.getWorldQuaternion(new Quat()).invert().multiply(turn));
  joint.updateWorldMatrix(false, true);
}

/** `joints` stood as `stance` says, `stepping` how far through a step he is (0 to 1; 0, both feet down). */
export function stand(joints: Joints, stance: Stance, stepping: number): void {
  const [down, back, hinge, wide, out] = stance;
  if (stance.every((value) => Math.abs(value) < 1e-4)) return;
  joints.root.updateMatrixWorld(true);
  const legs = [
    { side: 1, thigh: joints.thighL, knee: joints.kneeL, ankle: joints.ankleL },
    { side: -1, thigh: joints.thighR, knee: joints.kneeR, ankle: joints.ankleR },
  ];
  const planted = legs.map(({ side, ankle }) => {
    const at = new Vec3().setFromMatrixPosition(ankle.matrixWorld);
    // (one foot steps, then the other)
    const mine = side < 0 ? Math.min(1, stepping * 2) : Math.max(0, stepping * 2 - 1);
    const front = new Vec3(0, 0, 1).applyQuaternion(ankle.getWorldQuaternion(new Quat())).setY(0).normalize();
    front.applyAxisAngle(new Vec3(0, 1, 0), side * out * RAD);
    return { at: at.add(new Vec3(side * wide, STEP * Math.sin(Math.PI * mine), 0)), front };
  });
  joints.body.position.y -= down;
  joints.body.position.z -= back;
  joints.hips.rotation.x += hinge * RAD;
  joints.root.updateMatrixWorld(true);
  legs.forEach((leg, k) => {
    const { at, front } = planted[k];
    // (squatted lower than his ankle bends, his heel comes up and he's on the ball of that foot)
    for (let round = 0; round < HEEL_ROUNDS; round++) {
      setLeg(leg, at, front);
      const flat = leg.ankle.quaternion.clone();
      if (!clampAnkle(leg.ankle.quaternion, leg.side > 0, true, true)) break;
      leg.ankle.updateMatrixWorld(true);
      if (round < HEEL_ROUNDS - 1) at.y += BALL * Math.sin(flat.angleTo(leg.ankle.quaternion));
    }
    // (and under a shin leant out further than an ankle rolls, the foot lies on its edge, as the solver's does)
    clampAnkleRoll(leg.ankle.quaternion, leg.side > 0);
  });
}

interface Leg { side: number; thigh: Node; knee: Node; ankle: Node }

/** `leg` bent so its ankle is `at`, the knee and the level foot going `front`. */
function setLeg({ thigh, knee, ankle }: Leg, at: Vec3, front: Vec3): void {
  const hip = new Vec3().setFromMatrixPosition(thigh.matrixWorld);
  const [upper, lower] = [knee.position.length(), ankle.position.length()];
  const way = at.clone().sub(hip);
  const far = Math.min(way.length(), (upper + lower) * REACH);
  way.normalize();
  const along = (upper * upper - lower * lower + far * far) / (2 * far);
  const over = Math.sqrt(Math.max(0, upper * upper - along * along));
  const bends = front.clone().addScaledVector(way, -front.dot(way)).normalize();
  const bent = hip.clone().addScaledVector(way, along).addScaledVector(bends, over);
  const hinge = new Vec3().crossVectors(bends, way);
  aim(thigh, bent.clone().sub(hip), hinge);
  aim(knee, hip.clone().addScaledVector(way, far).sub(bent), hinge);
  aim(ankle, new Vec3(0, -1, 0), new Vec3().crossVectors(new Vec3(0, 1, 0), front));
}
