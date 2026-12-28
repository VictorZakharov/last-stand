// A motion-capture clip read, and a hero posed as its person: used by `lab live mocap` (mocap.ts) and the animation
// stage (stage.ts), so nothing here loads the game.
// A hero posed as a motion-capture clip (BVH) has its person at a moment, to pose a move from a real
// body rather than by guess (`lab live mocap`). The clips are CMU's (mocap.cs.cmu.edu, "free for use in research and
// commercial projects"), as Bruce Hahne's BVH conversion gives them: kept out of the repo, read from where they lie.
// Each of the hero's joints is turned as its bone turned from its clip's rest, the rest's limbs first laid along the
// clip's (its legs splayed, its arms out as a T), and his hips set at the clip's height above its floor, by the ratio
// of his legs to its own. From the owner, of a pick-up posed by hand for days: "did you try digging? maybe others have
// already implemented it".

import { Bone, Node, Quat, Vec3 } from './sceneApi.ts';
import { posesOf, readBvh, sampleBvh, type Bvh, type JointPose } from './bvh';
import { resetPose, type Joints } from '../../../src/entities/models/rig';

/** One of the hero's joints as a clip's bone poses it: the bone, and the bone its length runs to in the clip's rest. */
interface Mapped {
  joint: keyof Joints;
  bone: string;
  /** the bone the joint's length runs to (the way it points at rest), or none for the hips, turned whole */
  toward?: string;
  /** the way the joint's own length runs at rest in its frame (down a limb, up the trunk, ahead along a foot) */
  rest: Vec3;
}

const DOWN = new Vec3(0, -1, 0);
const UP = new Vec3(0, 1, 0);
/** a foot from the ankle to its toes in the rig (`buildHumanoid`'s foot: forward and a little down) */
const ALONG_FOOT = new Vec3(0, -0.45, 1).normalize();

/** The hero's joints, parents first, as CMU's skeleton (in its BVH conversion's names) has them. */
const MAP: Mapped[] = [
  { joint: 'hips', bone: 'Hips', rest: UP },
  { joint: 'spine', bone: 'LowerBack', toward: 'Spine', rest: UP },
  { joint: 'chest', bone: 'Spine1', toward: 'Neck1', rest: UP },
  { joint: 'neck', bone: 'Neck1', toward: 'Head', rest: UP },
  { joint: 'head', bone: 'Head', toward: 'Head', rest: UP },
  ...limb('L', 'Left'),
  ...limb('R', 'Right'),
];

/** A side's leg and arm, as the hero's joints and the clip's bones name them. */
function limb(ours: 'L' | 'R', theirs: 'Left' | 'Right'): Mapped[] {
  return [
    { joint: `thigh${ours}`, bone: `${theirs}UpLeg`, toward: `${theirs}Leg`, rest: DOWN },
    { joint: `knee${ours}`, bone: `${theirs}Leg`, toward: `${theirs}Foot`, rest: DOWN },
    { joint: `ankle${ours}`, bone: `${theirs}Foot`, toward: `${theirs}ToeBase`, rest: ALONG_FOOT },
    { joint: `shoulder${ours}`, bone: `${theirs}Arm`, toward: `${theirs}ForeArm`, rest: DOWN },
    { joint: `elbow${ours}`, bone: `${theirs}ForeArm`, toward: `${theirs}Hand`, rest: DOWN },
    { joint: `hand${ours}`, bone: `${theirs}Hand`, toward: `${theirs}HandIndex1`, rest: DOWN },
  ] as Mapped[];
}

/** A clip read and made ready to sample: its bones under a holder, its motion, its floor and its legs' length. */
export interface Clip {
  name: string;
  seconds: number;
  frames: number;
  holder: Node;
  /** its skeleton and frames (bvh.ts), and each joint's pose as last sampled */
  motion: Bvh;
  poses: JointPose[];
  /** a bone a joint of its skeleton, in its order */
  skeleton: Bone[];
  bones: Map<string, Bone>;
  /** each mapped joint's turn that lays the rig's rest along the clip's (its world rest) */
  laid: Map<keyof Joints, Quat>;
  /** the clip's floor (its lowest toe over the clip) and its leg's length, in its own units */
  floor: number;
  leg: number;
  /** its hips' height over its toes standing at rest, in its own units */
  standing: number;
}

/** Clips read so far, by name: read once each. */
const clips = new Map<string, Clip>();

/** `text` read as a BVH clip named `name`, or the one read before by that name. */
export function clipOf(name: string, text?: string): Clip {
  const known = clips.get(name);
  if (known && !text) return known;
  if (!text) throw new Error(`mocap: no clip ${name} read yet`);
  const clip = readClip(name, text);
  clips.set(name, clip);
  return clip;
}

/** `motion`'s skeleton as bones at rest under a holder of their own, each at its offset (an end site a bone too,
 *  `ENDSITE`, as three's loader made it, to point its parent at). */
function bonesOf(motion: Bvh, holder: Node): Bone[] {
  const skeleton = motion.joints.map((joint) => {
    const bone = new Bone();
    bone.name = joint.name;
    bone.position.copy(joint.offset);
    return bone;
  });
  motion.joints.forEach((joint, i) => (joint.parent < 0 ? holder : skeleton[joint.parent]).add(skeleton[i]));
  return skeleton;
}

function readClip(name: string, text: string): Clip {
  const motion = readBvh(text);
  const holder = new Node();
  const skeleton = bonesOf(motion, holder);
  const bones = new Map(skeleton.map((bone) => [bone.name, bone]));
  holder.updateMatrixWorld(true);
  const laid = new Map<keyof Joints, Quat>();
  for (const mapped of MAP) laid.set(mapped.joint, layRest(mapped, bones));
  const standing = heightOf(bones, 'Hips') - heightOf(bones, 'LeftToeBase');
  const leg = legOf(bones);
  const read: Clip = {
    name, seconds: motion.seconds, frames: motion.frames.length, holder, motion, poses: posesOf(motion), skeleton,
    bones, laid, floor: 0, leg, standing,
  };
  read.floor = floorOf(read);
  return read;
}

/** The turn laying a joint's rest along its bone's in the clip's rest (all its bones unturned): the hips none. */
function layRest(mapped: Mapped, bones: Map<string, Bone>): Quat {
  if (!mapped.toward) return new Quat();
  const from = bones.get(mapped.bone);
  const to = mapped.toward === mapped.bone ? endOf(from) : bones.get(mapped.toward);
  if (!from || !to) throw new Error(`mocap: the clip has no ${mapped.bone} or ${mapped.toward}`);
  const way = to.getWorldPosition(new Vec3()).sub(from.getWorldPosition(new Vec3()));
  if (way.lengthSq() < 1e-12) return new Quat();
  return new Quat().setFromUnitVectors(mapped.rest, way.normalize());
}

/** A bone's first child (its end site, a head's top), to point it at. */
function endOf(bone: Bone | undefined): Bone | undefined {
  return bone?.children.find((child): child is Bone => (child as Bone).isBone);
}

/** A bone's height in the clip's world as it stands now. */
function heightOf(bones: Map<string, Bone>, name: string): number {
  return bones.get(name)!.getWorldPosition(new Vec3()).y;
}

/** The clip's leg from hip to ankle at rest, in its own units. */
function legOf(bones: Map<string, Bone>): number {
  const thigh = bones.get('LeftLeg')!.position.length();
  const shin = bones.get('LeftFoot')!.position.length();
  return thigh + shin;
}

/** The clip's floor: its lowest toe over the whole clip, sampled every tenth of a second. */
function floorOf(clip: Clip): number {
  let lowest = Infinity;
  const toe = new Vec3();
  for (let at = 0; at <= clip.seconds; at += 0.1) {
    sampleAt(clip, at);
    for (const name of ['LeftToeBase', 'RightToeBase']) {
      lowest = Math.min(lowest, clip.bones.get(name)!.getWorldPosition(toe).y);
    }
  }
  return lowest;
}

/** The clip's bones as they are at `seconds` into it. */
export function sampleAt(clip: Clip, seconds: number): void {
  sampleBvh(clip.motion, seconds, clip.poses);
  clip.skeleton.forEach((bone, i) => {
    bone.position.copy(clip.poses[i].position);
    bone.quaternion.copy(clip.poses[i].quaternion);
  });
  clip.holder.updateMatrixWorld(true);
}

const _facing = new Vec3();
const _turn = new Quat();
const _bone = new Quat();
const _parent = new Quat();
const _hips = new Vec3();

/** The turn from the clip's world to the hero's: its person's facing at this moment onto the hero's root. */
function clipToHero(clip: Clip, root: Node, out: Quat): Quat {
  const hips = clip.bones.get('Hips')!;
  hips.getWorldQuaternion(_bone);
  _facing.set(0, 0, 1).applyQuaternion(_bone).setY(0).normalize();
  const yaw = Math.atan2(_facing.x, _facing.z);
  root.getWorldQuaternion(out);
  return out.multiply(_turn.setFromAxisAngle(UP, -yaw));
}

/** The hero posed as `clip` has its person at `seconds`, standing where he stands, facing as he faces. With `from` he
 *  faces as he did at that moment instead, and turns and steps from there as the clip's person does. */
export function poseAt(joints: Joints, clip: Clip, seconds: number, from?: number): void {
  sampleAt(clip, from ?? seconds);
  const toHero = clipToHero(clip, joints.root, new Quat());
  const start = clip.bones.get('Hips')!.getWorldPosition(new Vec3());
  if (from !== undefined) sampleAt(clip, seconds);
  resetPose(joints);
  for (const mapped of MAP) {
    const joint = joints[mapped.joint] as Node;
    clip.bones.get(mapped.bone)!.getWorldQuaternion(_bone);
    const world = toHero.clone().multiply(_bone).multiply(clip.laid.get(mapped.joint)!);
    joint.parent!.updateWorldMatrix(true, false);
    joint.parent!.getWorldQuaternion(_parent);
    joint.quaternion.copy(_parent.invert().multiply(world));
    joint.updateWorldMatrix(false, false);
  }
  // (his hips as high over the floor as its person's, by the ratio of his legs to its)
  const scale = (joints.P.thighL + joints.P.shinL) / clip.leg;
  clip.bones.get('Hips')!.getWorldPosition(_hips);
  const height = (_hips.y - clip.floor) * scale - joints.P.hipY;
  joints.root.getWorldQuaternion(_parent).invert();
  const travel = from === undefined ? start.set(0, 0, 0)
    : _hips.clone().sub(start).setY(0).multiplyScalar(scale).applyQuaternion(_parent.multiply(toHero));
  joints.body.position.set(travel.x, height, travel.z);
  joints.root.updateMatrixWorld(true);
}

