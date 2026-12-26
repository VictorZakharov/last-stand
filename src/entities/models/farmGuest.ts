// The studio's reach, seat, storytelling and sip, in metres from the mark under the worker.
// Hats stay on the room's pegs in room space. The right palm takes the cup, leaving the left free to talk.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { BAR, TABLES } from '../../data/tavern';
import { pegX, type Supper } from '../../data/farmSupper';
import { clamp, smooth } from '../../util';
import { solveArm } from './armIK';
import { FACES, faceY, mouthY, type FaceId } from './face';
import type { farmCup } from './farmCup';
import { MUG } from './mugDetail';
import { poseHand, type Hand } from './hands';
import type { Head } from './head';
import { beginFaceSpeech } from './keeperSpeech';
import type { Joints } from './rig';

const ease = (k: number) => smooth(clamp(k, 0, 1));
export function farmGuest(j: Joints, her: boolean, head: Head, who: FaceId, hat: Node,
  cup: ReturnType<typeof farmCup>, left: Hand) {
  const root = j.root, sc = root.scale.x, home = hat.position.clone();
  const world = new Quat(), identity = new Quat(), base = new Vec3(), peg = new Vec3(), hand = new Vec3(), pole = new Vec3();
  const target = new Vec3(), start = new Vec3(), rest = new Vec3();
  const shape = FACES[who];
  let face: ReturnType<typeof beginFaceSpeech> | undefined;
  const wear = () => {
    if (hat.parent !== head.group) head.group.add(hat);
    hat.position.copy(home);
    hat.rotation.set(0, 0, 0);
    for (const locks of head.hair.slice(1)) locks.visible = false;
  };
  function arm(isLeft: boolean, wrist: Vec3, up = false) {
    pole.set(isLeft ? 0.58 : -0.66, -1, up ? -0.06 : -0.32).transformDirection(root.matrixWorld);
    solveArm(j, isLeft, { wrist: root.localToWorld(wrist), pole, keep: 24, girdle: up });
  }
  function hang(h: number) {
    const reach = ease(h / 0.59), lift = ease((h - 0.59) / 0.33), hook = ease((h - 0.92) / 0.63);
    const letGo = ease((h - 1.57) / 0.51);
    if (!h) { wear(); return; }
    head.group.updateWorldMatrix(true, false);
    root.worldToLocal(head.group.localToWorld(base.copy(home)));
    if (hat.parent !== root) root.add(hat);
    for (const locks of head.hair.slice(1)) locks.visible = lift > 0.42;
    // Transform the fixed wall peg into this worker's frame, including on the way out.
    peg.set(pegX(her) - root.position.x, 1.408, 3.816 - root.position.z).divideScalar(sc);
    world.copy(root.quaternion).invert();
    peg.applyQuaternion(world);
    hat.position.copy(base).addScaledVector(hand.set(-0.056, 0.122, 0.11), lift).lerp(peg, hook);
    hat.rotation.set(-1.5 * hook, 0, 0);
    hat.quaternion.premultiply(world.slerp(identity, 1 - hook));
    if (letGo === 1) return;
    start.set(-0.31, 0.925, 0.09);
    hand.set(her ? -0.178 : -0.111, 0.008, 0.043 - 0.102 * hook).add(hat.position);
    arm(false, start.lerp(hand, reach * (1 - letGo)), true);
    poseHand(cup.right, 0.38 + 0.28 * reach * (1 - letGo), 0.15);
  }
  function seat(k: number) {
    const a = (her ? 1.38 : 1.49) * k, b = 0.42 * Math.sin(Math.PI * k);
    j.body.position.set(0, -0.46 * (1 - Math.cos(a)) - 0.44 * (1 - Math.cos(b)), 0);
    j.hips.rotation.set(0, 0, 0);
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      j[`thigh${side}`].rotation.set(-a, s * k * (her ? 0.04 : 0.126), 0, 'YXZ');
      j[`knee${side}`].rotation.set(a + b, 0, 0);
      j[`ankle${side}`].rotation.set(-b, 0, 0);
    }
  }
  let visiting = false;
  return (v: Supper | undefined, t: number) => {
    if (!v) {
      if (visiting) {
        wear();
        cup.mug.visible = false;
        face?.pose(0, 0, 0, 0, 0);
        visiting = false;
      }
      return;
    }
    visiting = true;
    const { age, say, mood, seat: k, listen, order } = v;
    const sip = v.cup === 'table' ? v.lift : 0;
    const hook = v.stop === 'hook' ? Math.sin(v.hat * Math.PI / 2.1) : 0;
    const beat = say * Math.sin(age * (5.6 + mood * 0.67) + mood);
    const nod = listen * (1 - sip) * Math.sin(5.1 * age);
    const watch = Math.sin(t * 1.76 + (her ? 1 : 4));
    if (k > 0) seat(k);
    if (k || hook || v.stop === 'order') {
      j.spine.rotation.x = 0.38 * Math.sin(Math.PI * k) + 0.091 * k + 0.049 * beat - 0.12 * sip + 0.032 * listen;
      j.chest.rotation.y = -0.178 * hook + 0.103 * beat + 0.04 * watch;
      j.head.rotation.x = 0.17 * hook + 0.067 * beat + 0.086 * nod - 0.145 * sip - 0.16 * v.tip + 0.023 * watch + (her ? -0.045 : 0.024) * k;
      j.head.rotation.y = (0.06 * watch - 0.097 * beat + 0.055 * listen) * (1 - sip) - 0.137 * hook;
      j.head.rotation.z = 0.091 * nod + 0.06 * beat;
    }
    root.updateWorldMatrix(true, false);
    hang(v.hat);
    if (say || listen || face) {
      face ??= beginFaceSpeech(head, (x, y, z) => faceY(y, shape, x, z) - mouthY(Math.abs(x) / (shape.mouthW ?? 1)), m => m.geometry);
      const syllable = 0.48 + 0.34 * Math.sin(age * 24) + 0.18 * Math.sin(age * 33);
      const blink = Math.max(0, 1 - Math.abs((t + (her ? 1.2 : 0)) % 4.37 - 2) * 8);
      face.pose(say * (1.4 + 7 * syllable), say * (1 - syllable), blink, 0.4 * say + 0.26 * listen,
        (mood === 3 ? 0.95 : 0.45) * (say + listen * (1 - sip)));
    }
    if (k || v.stop === 'order') {
      const y = 0.911 + j.body.position.y;
      const gesture = say * (1 - order) * k;
      hand.set(0.31 + beat * 0.081 + gesture * (mood === 1 ? 0.108 : -0.081),
        y + 0.445 * order + 0.2 * k + gesture * (0.149 + 0.032 * mood) + 0.074 * beat + 0.024 * nod,
        0.095 + 0.235 * order + 0.156 * k + gesture * (mood === 2 ? 0.18 : 0.099));
      arm(true, hand);
      j.handL.rotation.y = (mood === 1 ? -0.7 : 0.7) * gesture;
      poseHand(left, 0.48 - 0.33 * (gesture + order), 0.23 + 0.39 * gesture, mood === 2 ? gesture * 0.8 : 0, t, 0.03 * say);
    }
    cup.mug.visible = v.cup !== 'none';
    if (!cup.mug.visible) return;
    const bar = v.stop === 'order' || v.stop === 'return';
    rest.set(-0.18, (bar ? BAR.top : TABLES.longTable.top) / sc + MUG.foot, (bar ? 0.497 : 0.47) / sc);
    if (v.cup === 'serve' || v.cup === 'return') {
      rest.z += (1 - v.slide) * 0.43;
      cup.rest(rest, v.fill);
      arm(false, hand.set(-0.32, 0.927, 0.13).lerp(target.set(-0.25, rest.y - 0.038, 0.421), v.slide));
    } else if (v.cup === 'carry') {
      target.set(-0.197, 1.16 + j.body.position.y + 0.16 * k + 0.065 * Math.sin(Math.PI * k), 0.366 + 0.103 * k);
      cup.grasp(rest.lerp(target, v.lift), 0, 0, v.fill);
    } else if (sip > 0) {
      cup.grasp(rest, sip, v.tip, v.fill);
    } else {
      cup.rest(rest, v.fill);
      arm(false, hand.set(-0.295, rest.y - 0.036 + 0.016 * watch, rest.z - 0.102));
      poseHand(cup.right, 0.56, 0.21);
    }
  };
}
