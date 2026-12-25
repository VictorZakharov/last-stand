// Dunestinger: a scorpion the size of a cart, up on two legs, its tail arched over its head. Its body is sculpted whole on
// its rig (sculpts/dunestinger/pieces.ts); here are its materials and how it moves.
import { DoubleSide, Node, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { grunge, pbrMaterialMaps } from '../../core/textures';
import { resetPose, walkCycle, idle, deathFall, ramp } from './rig';
import { LegIK } from './ik';
import { Sculpt, stripRig } from './shapes';
import type { AnimState, Model } from '../../types';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { glowRamp } from './form/eyes';
import { dunestingerRig } from './sculpts/dunestinger/rig';

/** its size against the rig's */
const SCALE = 1.35;
/** how far each link of its tail is bent up from the last as it stands (rad): arched up its back and over its head */
const ARCH = [0.72, 0.42, 0.36, 0.36, 0.38, 0.4, 0.42];
/** and as it lies dead on its face: dropped back over its legs, trailing on the ground */
const LIMP = [-1.15, -0.2, -0.1, 0.04, -0.08, 0.06, 0.1];

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s (`tail0`..., `small0`...). */
function stingerPose(j: Parameters<typeof script.resetPose>[0]): string {
  const tail = ARCH.flatMap((bend, i) => [
    `tail${i}.rx = ${script.num(bend)} * curl * (1 - limp) + ${script.num(LIMP[i])} * limp + sin(t * 1.8 - ${i} * 0.55) * 0.035`,
    `tail${i}.ry = sin(t * 1.1 - ${i} * 0.4) * 0.05 * calm`,
  ]);
  const small = [0, 1, 2, 3].map((i) => {
    const side = i % 2 ? '-' : '';
    return `small${i}.turn = (0, sin(t * (2 + move * 9) + ${i} * 1.7) * (0.05 + move * 0.2), ${side}(sin(t * (2 + move * 9) + ${i} * 2.3) * (0.04 + move * 0.12)))`;
  });
  return `
    ${script.resetPose(j)}
    ${script.idle('t * 0.7', '1 - move')}
    ${script.walkCycle('phase', 'move', { stride: 0.45, knee: 0.8, arm: 0.25, bob: 0.09 })}
    // leaning forward under its tail, its pincers held out before it, opening and shutting
    spine.rx += 0.26
    neck.rx += -0.3
    shoulderL.rx += -0.5
    shoulderR.rx += -0.5
    shoulderL.rz += 0.34
    shoulderR.rz += -0.34
    elbowL.rx += -0.75
    elbowR.rx += -0.75
    body.rz += sin(phase) * 0.05 * move
    head.rz += sin(t * 0.9) * 0.05
    jaw.rx = sin(t * 5) * 0.08
    let snap = 0.1 + max(0, sin(t * 1.3)) * 0.22
    let curl = 1 + sin(t * 1.3) * 0.02
    let calm = 1
    let venomed = 0
    let limp = 0
    if (action > 0) {
      let k = actionT
      if (action == slam || action == attack) {
        // both pincers raised wide open, then driven down shut
        let h = either(actionHit, 0.55)
        let up = ramp(k, 0, h - 0.12) * (1 - ramp(k, h - 0.1, h))
        let down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.08, 1))
        shoulderL.rx += -2.0 * up - 0.35 * down
        shoulderR.rx += -2.0 * up - 0.35 * down
        elbowL.rx += -0.25 * up + 0.55 * down
        elbowR.rx += -0.25 * up + 0.55 * down
        spine.rx += -0.35 * up + 0.5 * down
        body.py += -0.1 * down
        kneeL.rx += 0.4 * down
        kneeR.rx += 0.4 * down
        thighL.rx += -0.32 * down
        thighR.rx += -0.32 * down
        let snap = snap * (1 - down) + 0.45 * up
        let curl = curl - 0.1 * up + 0.06 * down
      } else if (action == throw) {
        // its tail drawn back, the venom welling up in its sting, then whipped over its head: let go on its hit
        let h = either(actionHit, 0.55)
        let back = ramp(k, 0, h - 0.1) * (1 - ramp(k, h - 0.1, h))
        let lash = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.15, 1))
        let curl = curl - 0.24 * back + 0.13 * lash
        let calm = 1 - max(back, lash)
        let venomed = back
        spine.rx += -0.14 * back + 0.3 * lash
        neck.rx += -0.12 * lash
        shoulderL.rz += 0.3 * back
        shoulderR.rz += -0.3 * back
        body.py += -0.05 * lash
      } else if (action == roar) {
        let w = sin(k * PI)
        shoulderL.rz += 0.9 * w
        shoulderR.rz += -0.9 * w
        spine.rx += -0.4 * w
        let snap = snap + 0.3 * w
      }
    }
    pincerL.rz = -snap
    pincerR.rz = snap
    if (hit > 0) {
      spine.rx += -0.15 * hit
    }
    if (dead >= 0) {
      let limp = min(1, dead * 1.6)
    }
    ${script.fallOrLegs(1)}
    ${tail.join('\n')}
    ${small.join('\n')}
    out venom = 1.7 + sin(t * 2.2) * 0.3 + venomed * 2`;
}

export const buildDunestinger = (): Model => built(dunestingerSteps());

/** Its build, a piece a step (steps.ts). */
export function* dunestingerSteps(): ModelSteps {
  const kit = createKit(0x9cff40);
  const g = pbrMaterialMaps(grunge(), 1, 1);
  // (each its colours in its vertex colours)
  const own = { color: 0xffffff, vertexColors: true };
  const shell = kit.rim({ ...own, roughness: 0.4, normalMap: g.normalMap, normalScale: new Vec2(0.5, 0.5) }, 0xffa060, 0.1);
  shell.userData.triplanar = 0.45;
  const horn = kit.std({ ...own, roughness: 0.34, side: DoubleSide });
  const eye = kit.std({ ...own, roughness: 0.15, emissive: 0xa8ff40, emissiveMap: glowRamp(), emissiveIntensity: 0.7 });
  const venom = kit.glow(0x86f030, 2);

  const rig = dunestingerRig(shell);
  const { j, jaw, pincerL, pincerR, tail, sting, small } = rig;
  stripRig(j.root);
  const S = new Sculpt('dunestinger').glow(eye).glow(venom);
  yield* sculptSteps(S, 'dunestinger', rig, { shell, horn, eye, venom });

  const root = j.root;
  root.scale.setScalar(SCALE);
  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t * 0.7, 1 - st.move);
    walkCycle(j, st.phase, st.move, { stride: 0.45, knee: 0.8, arm: 0.25, bob: 0.09 });
    // leaning forward under its tail, its pincers held out before it, opening and shutting
    j.spine.rotation.x += 0.26; j.neck.rotation.x += -0.3;
    j.shoulderL.rotation.x += -0.5; j.shoulderR.rotation.x += -0.5;
    j.shoulderL.rotation.z += 0.34; j.shoulderR.rotation.z += -0.34;
    j.elbowL.rotation.x += -0.75; j.elbowR.rotation.x += -0.75;
    j.body.rotation.z += Math.sin(st.phase) * 0.05 * st.move;
    j.head.rotation.z += Math.sin(t * 0.9) * 0.05;
    jaw.rotation.x = Math.sin(t * 5) * 0.08;
    let snap = 0.1 + Math.max(0, Math.sin(t * 1.3)) * 0.22;
    let curl = 1 + Math.sin(t * 1.3) * 0.02;
    let calm = 1, venomed = 0, limp = 0;

    const a = st.action;
    if (a) {
      const k = a.t;
      if (a.name === 'slam' || a.name === 'attack') {
        // both pincers raised wide open, then driven down shut
        const h = a.hit ?? 0.55, up = ramp(k, 0, h - 0.12) * (1 - ramp(k, h - 0.1, h));
        const down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.08, 1));
        j.shoulderL.rotation.x += -2.0 * up - 0.35 * down; j.shoulderR.rotation.x += -2.0 * up - 0.35 * down;
        j.elbowL.rotation.x += -0.25 * up + 0.55 * down; j.elbowR.rotation.x += -0.25 * up + 0.55 * down;
        j.spine.rotation.x += -0.35 * up + 0.5 * down;
        j.body.position.y += -0.1 * down;
        j.kneeL.rotation.x += 0.4 * down; j.kneeR.rotation.x += 0.4 * down;
        j.thighL.rotation.x += -0.32 * down; j.thighR.rotation.x += -0.32 * down;
        snap = snap * (1 - down) + 0.45 * up;
        curl = curl - 0.1 * up + 0.06 * down;
      } else if (a.name === 'throw') {
        // its tail drawn back, the venom welling up in its sting, then whipped over its head: let go on `hit`
        const h = a.hit ?? 0.55, back = ramp(k, 0, h - 0.1) * (1 - ramp(k, h - 0.1, h));
        const lash = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.15, 1));
        curl = curl - 0.24 * back + 0.13 * lash;
        calm = 1 - Math.max(back, lash);
        venomed = back;
        j.spine.rotation.x += -0.14 * back + 0.3 * lash; j.neck.rotation.x += -0.12 * lash;
        j.shoulderL.rotation.z += 0.3 * back; j.shoulderR.rotation.z += -0.3 * back;
        j.body.position.y += -0.05 * lash;
      } else if (a.name === 'roar') {
        const w = Math.sin(k * Math.PI);
        j.shoulderL.rotation.z += 0.9 * w; j.shoulderR.rotation.z += -0.9 * w;
        j.spine.rotation.x += -0.4 * w;
        snap += 0.3 * w;
      }
    }
    pincerL.rotation.z = -snap; pincerR.rotation.z = snap;
    if (st.hit > 0) j.spine.rotation.x += -0.15 * st.hit;
    if (st.dead >= 0) limp = Math.min(1, st.dead * 1.6);
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
    tail.forEach((node, i) => {
      node.rotation.x = ARCH[i] * curl * (1 - limp) + LIMP[i] * limp + Math.sin(t * 1.8 - i * 0.55) * 0.035;
      node.rotation.y = Math.sin(t * 1.1 - i * 0.4) * 0.05 * calm;
    });
    small.forEach((node, i) => {
      const side = i % 2 ? -1 : 1, pace = t * (2 + st.move * 9);
      node.rotation.set(0, Math.sin(pace + i * 1.7) * (0.05 + st.move * 0.2), side * (Math.sin(pace + i * 2.3) * (0.04 + st.move * 0.12)));
    });
    venom.emissiveIntensity = 1.7 + Math.sin(t * 2.2) * 0.3 + venomed * 2;
  }

  const named: Record<string, Node> = { ...jointsByName(j), jaw, pincerL, pincerR };
  tail.forEach((node, i) => { named[`tail${i}`] = node; });
  small.forEach((node, i) => { named[`small${i}`] = node; });
  const pose = foePose(stingerPose(j), named, legs, ['attack', 'slam', 'throw', 'roar']);
  const look = glowLook(pose, { venom });
  return { root, kit, joints: j, pose, look, animate, tip: sting, height: 2.4, dispose() { kit.dispose(); } };
}
