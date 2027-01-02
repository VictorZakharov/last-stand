// The studio's reach, seat, storytelling and sip, in metres from the mark under the worker.
// Hats stay on the room's pegs in room space. The right palm takes the cup, leaving the left free to talk.
import { Euler, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { BAR, TABLES } from '../../data/tavern';
import { HAT_Z, pegX, type Supper } from '../../data/farmSupper';
import { clamp, smooth } from '../../util';
import { solveArm } from './armIK';
import { FACES, faceY, mouthY, type FaceId } from '../../world/castle/folkFace';
import type { farmCup } from './farmCup';
import { MUG } from './mugDetail';
import { poseHand, type Hand } from './hands';
import type { Head } from '../../world/castle/folkHead';
import { beginFaceSpeech } from './farmSpeech';
import type { Joints } from './rig';

const ease = (k: number) => smooth(clamp(k, 0, 1));
export function farmGuest(j: Joints, her: boolean, head: Head, who: FaceId, hat: Node,
  cup: ReturnType<typeof farmCup>, left: Hand) {
  const root = j.root, sc = root.scale.x, home = hat.position.clone();
  const world = new Quat(), identity = new Quat(), base = new Vec3(), peg = new Vec3(), hand = new Vec3(), pole = new Vec3();
  const target = new Vec3(), start = new Vec3(), rest = new Vec3();
  const shape = FACES[who];
  const turn = new Quat(), angles = new Euler();
  const top = TABLES.longTable.top / sc;
  // The arm's target is measured from the wood. A shorter sitter needs a higher target
  // in rig space. Keep the wrist level until the fingers are well clear of the edge.
  function tableHand(v: Supper, s: number, settle: number) {
    const { wide, shrug, lean, shy, laugh, side, stress } = v;
    const tell = side === s ? v.point : 0;
    const chest = side !== s ? laugh : 0;
    const accent = side === s ? stress : 0;
    const open = wide + shrug;
    const down = 1 - Math.max(open, tell, chest, accent);
    const nearCup = s < 0 ? down : 0;
    // Rest the left fingers on the boards. The curved right hand stays a little
    // closer to the body, with a finger's width of daylight before the mug.
    const height = 0.074 - (her ? 0.032 : 0.028) * down + 0.006 * nearCup;
    const forward = 0.304 - (her ? 0.065 : 0.105) * nearCup;
    hand.set(s * (0.319 + 0.08 * wide - 0.094 * tell - 0.148 * chest + 0.056 * shrug - 0.04 * accent),
      top + height + 0.142 * wide + 0.204 * tell + 0.226 * chest + 0.105 * shrug + 0.022 * accent,
      forward + 0.064 * wide + 0.14 * tell * tell - 0.148 * chest - 0.056 * shrug + 0.024 * lean - 0.018 * shy);
    if (settle < 1) hand.lerp(start.set(s * 0.32, 1.04, 0.14), 1 - settle);
    root.localToWorld(hand);
    turn.setFromEuler(angles.set(-1.55 - 0.22 * wide - 0.65 * chest - 0.49 * shrug - 0.19 * accent,
      s * (0.16 + 0.46 * nearCup + 1.02 * tell + 1.25 * wide + 1.02 * chest + 1.9 * shrug + 0.12 * shy), -s * (0.76 * chest + 0.14 * down)));
    turn.premultiply(root.getWorldQuaternion(world));
    const reach = s < 0 ? v.reach : 0;
    const fingers = s > 0 ? left : cup.right;
    poseHand(fingers, 0.21 + 0.056 * down + 0.071 * nearCup - 0.1 * open + 0.25 * tell + 0.13 * chest + 0.41 * reach,
      0.2 + 0.34 * open + 0.11 * accent, tell * 0.8);
    // poseHand points two fingers together. Let the middle curl back first.
    if (tell) for (const joint of fingers.f[1].j) joint.rotation.x += 0.73 * tell;
    if (reach) {
      cup.grasp(rest, 0, 0, v.fill, { at: hand, turn, reach });
    } else {
      pole.set((0.65 + 0.42 * tell) * s, -0.87 + 0.34 * tell, -0.65).transformDirection(root.matrixWorld);
      solveArm(j, s > 0, { wrist: hand, pole, keep: 135 + 235 * tell, hand: turn, wristW: 1.8 * (1 - down) });
    }
  }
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
    peg.set(pegX(her) - root.position.x, 1.408, HAT_Z - root.position.z).divideScalar(sc);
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
    const { age, say, seat: k, listen, order, wide, point, shy, laugh, lean, nod, shrug, side, stress } = v;
    const sip = v.cup === 'table' ? v.lift : 0;
    const hook = v.stop === 'hook' ? Math.sin(v.hat * Math.PI / 2.1) : 0;
    const watch = Math.sin(t * 1.76 + (her ? 1 : 4));
    if (k > 0) seat(k);
    if (k || hook || v.stop === 'order') {
      j.spine.rotation.x = 0.38 * Math.sin(Math.PI * k) + 0.093 * k - 0.12 * sip
        + 0.11 * lean + 0.046 * point - 0.195 * laugh + 0.04 * laugh * Math.cos(15 * age) + 0.038 * stress;
      j.chest.rotation.y = -0.178 * hook + side * (-0.125 * point + 0.1 * lean + 0.09 * laugh) + 0.028 * watch;
      j.head.rotation.x = 0.17 * hook + 0.19 * nod - 0.135 * laugh + 0.068 * wide + 0.19 * shy + 0.062 * stress
        - 0.145 * sip - 0.16 * v.tip + 0.023 * watch + (her ? -0.045 : 0.024) * k;
      j.head.rotation.y = (0.06 * watch + side * (0.156 * shy - 0.22 * point) + 0.055 * listen) * (1 - sip) - 0.137 * hook;
      j.head.rotation.z = side * (-0.13 * lean + 0.1 * shrug - 0.08 * shy + 0.04 * stress);
    }
    root.updateWorldMatrix(true, false);
    hang(v.hat);
    if (say || listen || face) {
      face ??= beginFaceSpeech(head, (x, y, z) => faceY(y, shape, x, z) - mouthY(Math.abs(x) / (shape.mouthW ?? 1)), m => m.geometry);
      const rhythm = age * (her ? 1.05 : 0.94);
      const syllable = 0.48 + 0.34 * Math.sin(rhythm * 24) + 0.18 * Math.sin(rhythm * 33);
      const blink = Math.max(0, 1 - Math.abs((t + (her ? 1.2 : 0)) % 4.37 - 2) * 8);
      face.pose(say * (1.4 + 7 * syllable) + 2 * laugh, say * (1 - syllable), blink,
        0.32 * say + 0.18 * listen + 0.46 * shrug + 0.28 * wide, 0.32 * say + 0.6 * laugh + 0.23 * listen * (1 - sip));
    }
    const seated = v.stop === 'sit' || v.stop === 'story' || v.stop === 'rise';
    if (seated) tableHand(v, 1, k);
    else if (v.stop === 'order') {
      j.head.rotation.x += 0.114 * order;
      arm(true, hand.set(0.31, 0.911 + 0.044 * order, 0.095 + 0.043 * order));
      poseHand(left, 0.38, 0.17);
    }
    cup.mug.visible = v.cup !== 'none';
    if (!cup.mug.visible) return;
    const bar = v.stop === 'order' || v.stop === 'return';
    rest.set(-0.18, (bar ? BAR.top : TABLES.longTable.top) / sc + MUG.foot, (bar ? 0.497 : 0.421) / sc);
    if (v.cup === 'serve' || v.cup === 'return') {
      rest.z += (1 - v.slide) * 0.43;
      cup.rest(rest, v.fill);
      arm(false, hand.set(-0.32, 0.927, 0.13).lerp(target.set(-0.25, rest.y - 0.038, 0.421), v.slide));
    } else if (v.cup === 'carry') {
      target.set(-0.197, 1.16 + j.body.position.y + 0.16 * k + 0.065 * Math.sin(Math.PI * k), 0.366 + 0.103 * k);
      cup.grasp(rest.lerp(target, v.lift), 0, 0, v.fill);
    } else if (v.reach === 1) {
      cup.grasp(rest, sip, v.tip, v.fill);
    } else {
      if (!v.reach) cup.rest(rest, v.fill);
      tableHand(v, -1, k);
    }
  };
}
