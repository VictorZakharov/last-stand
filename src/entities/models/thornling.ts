// Thornling: a small, quick, mischievous goblin of braided roots. Its body is sculpted whole on its rig
// (sculpts/thornling/pieces.ts); here are its materials and how it moves.
import { fallPose } from './fallPose';
import { DoubleSide, Node, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { bark, pbrMaterialMaps } from '../../core/textures';
import type { AnimState, Model } from '../../types';
import { resetPose, walkCycle, deathFall, ramp, pulse } from './rig';
import { LegIK } from './ik';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { Sculpt, stripRig } from './shapes';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { thornlingRig } from './sculpts/thornling/rig';

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s (`tail0`...). */
function thornlingPose(j: Parameters<typeof script.resetPose>[0], tail: number): string {
  const lines: string[] = [];
  for (let i = 0; i < tail; i++) {
    lines.push(`tail${i}.rx = ${i === 0 ? '0.9 + sin(t * 7) * 0.12' : `-0.28 + sin(t * 5 - ${i}) * 0.1`}`);
    lines.push(`tail${i}.ry = sin(t * 5 - ${i} * 0.8) * 0.3`);
  }
  return `
    ${script.resetPose(j)}
    ${script.walkCycle('phase', 'move', { stride: 0.9, knee: 1.35, arm: 0.5, bob: 0.12 })}
    // crouched, arms trailing like a sprinter
    spine.rx += 0.45 + move * 0.2
    neck.rx += -0.5
    shoulderL.turn = (shoulderL.rx + 0.4, 0, 0.35)
    shoulderR.turn = (shoulderR.rx + 0.4, 0, -0.35)
    elbowL.rx += -0.6
    elbowR.rx += -0.6
    head.rz += sin(t * 9) * 0.08 * (1 - move)
    body.py += abs(sin(phase)) * 0.06 * move
    // (its smile shut but for a chatter now and then)
    jaw.rx = 0.01 + max(0, sin(t * 2.1 + 4) - 0.85) * 1.2
    crown.rz = sin(t * 3.1) * 0.05
    crown.rx = sin(t * 2.3) * 0.05 - move * 0.1
    ${lines.join('\n')}
    if (action == attack) {
      // leap-slash with both claws
      let k = actionT
      let h = either(actionHit, 0.5)
      let wind = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h))
      let strike = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1))
      shoulderL.rx += -2.4 * wind + 0.8 * strike
      shoulderR.rx += -2.4 * wind + 0.8 * strike
      spine.rx += -0.35 * wind + 0.55 * strike
      kneeL.rx += 0.5 * wind
      kneeR.rx += 0.5 * wind
      body.py += -0.08 * wind + 0.1 * strike
      body.pz += strike * 0.3
      jaw.rx += 0.45 * pulse(k, 0.3, 0.85)
    }
    if (hit > 0) {
      spine.rx += -0.5 * hit
      jaw.rx += 0.3 * hit
    }
    ${script.fallOrLegs(j, 1)}`;
}

export const buildThornling = (): Model => built(thornlingSteps());

/** Its build, a piece a step (steps.ts). */
export function* thornlingSteps(): ModelSteps {
  const kit = createKit(0xb8ff60);
  const grain = pbrMaterialMaps(bark(), 1, 1.4);
  // its roots, thorns and tusks in one material, their colours the body's own (vertex colours)
  // (dark bark, its edges caught in green: in the wood's own brown it was lost on the forest's floor from above, and
  // close up its roots read as muscle)
  const wood = kit.rim({
    color: 0xbcbca4, vertexColors: true, roughness: 0.84, normalMap: grain.normalMap, normalScale: new Vec2(0.9, 0.9),
  }, 0x8cd060, 0.34);
  wood.userData.triplanar = 0.22;
  const leaf = kit.rim({ color: 0xffffff, vertexColors: true, roughness: 0.55, side: DoubleSide }, 0x80c040, 0.15);
  const eye = kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.3, emissive: 0xc8ea20, emissiveMap: glowRamp(), emissiveIntensity: 1.1,
  });
  // (its sap by where it's hot, as its eyes are: one flat glow read as cut paper behind the roots)
  const sap = kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.3, emissive: 0x6cff14, emissiveMap: glowRamp(), emissiveIntensity: 1.9,
  });

  const rig = thornlingRig(wood);
  const { j, jaw, crown, tail } = rig;
  stripRig(j.root);
  const S = new Sculpt('thornling').glow(eye).glow(sap).glow(leaf);
  yield* sculptSteps(S, 'thornling', rig, { wood, leaf, eye, sap });

  const root = j.root;

  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    walkCycle(j, st.phase, st.move, { stride: 0.9, knee: 1.35, arm: 0.5, bob: 0.12 });
    // crouched, arms trailing like a sprinter
    j.spine.rotation.x += 0.45 + st.move * 0.2; j.neck.rotation.x += -0.5;
    j.shoulderL.rotation.set(j.shoulderL.rotation.x + 0.4, 0, 0.35); j.shoulderR.rotation.set(j.shoulderR.rotation.x + 0.4, 0, -0.35);
    j.elbowL.rotation.x += -0.6; j.elbowR.rotation.x += -0.6;
    j.head.rotation.z += Math.sin(t * 9) * 0.08 * (1 - st.move);
    j.body.position.y += Math.abs(Math.sin(st.phase)) * 0.06 * st.move;
    jaw.rotation.x = 0.01 + Math.max(0, Math.sin(t * 2.1 + 4) - 0.85) * 1.2;
    crown.rotation.z = Math.sin(t * 3.1) * 0.05; crown.rotation.x = Math.sin(t * 2.3) * 0.05 - st.move * 0.1;
    for (let i = 0; i < tail.length; i++) {
      tail[i].rotation.x = i === 0 ? 0.9 + Math.sin(t * 7) * 0.12 : -0.28 + Math.sin(t * 5 - i) * 0.1;
      tail[i].rotation.y = Math.sin(t * 5 - i * 0.8) * 0.3;
    }
    const a = st.action;
    if (a && a.name === 'attack') {
      // leap-slash with both claws
      const k = a.t, h = a.hit ?? 0.5;
      const wind = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h));
      const strike = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1));
      j.shoulderL.rotation.x += -2.4 * wind + 0.8 * strike; j.shoulderR.rotation.x += -2.4 * wind + 0.8 * strike;
      j.spine.rotation.x += -0.35 * wind + 0.55 * strike;
      j.kneeL.rotation.x += 0.5 * wind; j.kneeR.rotation.x += 0.5 * wind;
      j.body.position.y += -0.08 * wind + 0.1 * strike;
      j.body.position.z += strike * 0.3;
      jaw.rotation.x += 0.45 * pulse(k, 0.3, 0.85);
    }
    if (st.hit > 0) { j.spine.rotation.x += -0.5 * st.hit; jaw.rotation.x += 0.3 * st.hit; }
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); }
    else if ((st.felled ?? -1) >= 0) { fallPose(j, st.felled!, st.felledWay ?? 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
  }

  const named: Record<string, Node> = { ...jointsByName(j), jaw, crown };
  tail.forEach((link, i) => { named[`tail${i}`] = link; });
  const pose = foePose(thornlingPose(j, tail.length), named, legs, ['attack']);
  const look = glowLook(pose, {});
  return { root, kit, joints: j, pose, look, animate, height: 1.1, dispose() { kit.dispose(); } };
}
