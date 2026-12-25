// Sandnip: a small, quick scarab that runs upright. Its body is sculpted whole on its rig (sculpts/sandnip/pieces.ts);
// here are its materials and how it moves.
import { DoubleSide, Node, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { grunge, pbrMaterialMaps } from '../../core/textures';
import type { AnimState, Model } from '../../types';
import { resetPose, walkCycle, deathFall, ramp, pulse } from './rig';
import { LegIK } from './ik';
import { foePose, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { Sculpt, stripRig } from './shapes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { glowRamp } from './form/eyes';
import { sandnipRig } from './sculpts/sandnip/rig';

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s. */
const sandnipPose = (j: Parameters<typeof script.resetPose>[0]): string => `
    ${script.resetPose(j)}
    ${script.walkCycle('phase', 'move', { stride: 0.85, knee: 1.25, arm: 0.55, bob: 0.11 })}
    // crouched, its shovel low, its claws held up before it
    spine.rx += 0.3 + move * 0.22
    neck.rx += -0.38
    head.rx += -0.1
    thighL.rx += -0.25
    thighR.rx += -0.25
    kneeL.rx += 0.45
    kneeR.rx += 0.45
    ankleL.rx += -0.2
    ankleR.rx += -0.2
    body.py -= 0.03
    shoulderL.rx += -0.35
    shoulderR.rx += -0.35
    shoulderL.rz += 0.42
    shoulderR.rz += -0.42
    elbowL.rx += -1.05
    elbowR.rx += -1.05
    body.py += abs(sin(phase)) * 0.07 * move
    head.ry = sin(t * 1.1) * 0.28 * (1 - move)
    head.rz = sin(t * 0.7 + 1) * 0.12 * (1 - move)
    jaw.rx = 0.05 + max(0, sin(t * 7)) * 0.16
    // its wing cases ajar as it runs, thrown wide as it strikes
    let open = 0.03 + move * 0.3 + sin(t * 2.1) * 0.02
    if (action == attack) {
      let k = actionT
      let h = either(actionHit, 0.5)
      let wind = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h))
      let strike = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1))
      shoulderL.rx += -1.1 * wind + 0.5 * strike
      shoulderR.rx += -1.1 * wind + 0.5 * strike
      shoulderL.rz += 0.5 * wind - 0.5 * strike
      shoulderR.rz += -0.5 * wind + 0.5 * strike
      spine.rx += -0.35 * wind + 0.5 * strike
      body.pz += strike * 0.25
      jaw.rx += 0.4 * pulse(k, 0.3, 0.85)
      let open = open + 0.75 * wind
    }
    let buzz = sin(t * 38) * 0.16 * min(1, open * 2)
    shellL.turn = (open * 0.7, 0, open * 0.85)
    shellR.turn = (open * 0.7, 0, -open * 0.85)
    wingL.turn = (open * 1.1 + buzz, 0, open * 0.6)
    wingR.turn = (open * 1.1 + buzz, 0, -open * 0.6)
    if (hit > 0) {
      spine.rx += -0.5 * hit
      jaw.rx += 0.3 * hit
    }
    ${script.fallOrLegs(1)}`;

export const buildSandnip = (): Model => built(sandnipSteps());

/** Its build, a piece a step (steps.ts). */
export function* sandnipSteps(): ModelSteps {
  const kit = createKit(0x40e0d0);
  const g = pbrMaterialMaps(grunge(), 3, 3);
  // (each its colours in its vertex colours)
  const own = { color: 0xffffff, vertexColors: true, normalMap: g.normalMap };
  const flesh = kit.rim({ ...own, roughness: 0.42, normalScale: new Vec2(0.4, 0.4) }, 0x60c8c0, 0.12);
  flesh.userData.triplanar = 0.2;
  const shell = kit.phys({ ...own, roughness: 0.24, metalness: 0.35, clearcoat: 1, normalScale: new Vec2(0.15, 0.15), side: DoubleSide });
  const horn = kit.std({ ...own, roughness: 0.36, normalScale: new Vec2(0.4, 0.4) });
  const membrane = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.4, side: DoubleSide });
  const eye = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.12, emissive: 0xffa030, emissiveMap: glowRamp(), emissiveIntensity: 0.5 });

  const rig = sandnipRig(flesh);
  const { j, jaw, shellL, shellR, wingL, wingR } = rig;
  stripRig(j.root);
  const S = new Sculpt('sandnip').glow(eye);
  yield* sculptSteps(S, 'sandnip', rig, { flesh, shell, horn, membrane, eye });

  const root = j.root;
  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    walkCycle(j, st.phase, st.move, { stride: 0.85, knee: 1.25, arm: 0.55, bob: 0.11 });
    // crouched, its shovel low, its claws held up before it
    j.spine.rotation.x += 0.3 + st.move * 0.22; j.neck.rotation.x += -0.38; j.head.rotation.x += -0.1;
    j.thighL.rotation.x += -0.25; j.thighR.rotation.x += -0.25; j.kneeL.rotation.x += 0.45; j.kneeR.rotation.x += 0.45;
    j.ankleL.rotation.x += -0.2; j.ankleR.rotation.x += -0.2; j.body.position.y -= 0.03;
    j.shoulderL.rotation.x += -0.35; j.shoulderR.rotation.x += -0.35;
    j.shoulderL.rotation.z += 0.42; j.shoulderR.rotation.z += -0.42;
    j.elbowL.rotation.x += -1.05; j.elbowR.rotation.x += -1.05;
    j.body.position.y += Math.abs(Math.sin(st.phase)) * 0.07 * st.move;
    j.head.rotation.y = Math.sin(t * 1.1) * 0.28 * (1 - st.move);
    j.head.rotation.z = Math.sin(t * 0.7 + 1) * 0.12 * (1 - st.move);
    jaw.rotation.x = 0.05 + Math.max(0, Math.sin(t * 7)) * 0.16;
    // its wing cases ajar as it runs, thrown wide as it strikes
    let open = 0.03 + st.move * 0.3 + Math.sin(t * 2.1) * 0.02;
    const a = st.action;
    if (a && a.name === 'attack') {
      const k = a.t, h = a.hit ?? 0.5;
      const wind = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h));
      const strike = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1));
      j.shoulderL.rotation.x += -1.1 * wind + 0.5 * strike; j.shoulderR.rotation.x += -1.1 * wind + 0.5 * strike;
      j.shoulderL.rotation.z += 0.5 * wind - 0.5 * strike; j.shoulderR.rotation.z += -0.5 * wind + 0.5 * strike;
      j.spine.rotation.x += -0.35 * wind + 0.5 * strike;
      j.body.position.z += strike * 0.25;
      jaw.rotation.x += 0.4 * pulse(k, 0.3, 0.85);
      open += 0.75 * wind;
    }
    const buzz = Math.sin(t * 38) * 0.16 * Math.min(1, open * 2);
    shellL.rotation.set(open * 0.7, 0, open * 0.85);
    shellR.rotation.set(open * 0.7, 0, -open * 0.85);
    wingL.rotation.set(open * 1.1 + buzz, 0, open * 0.6);
    wingR.rotation.set(open * 1.1 + buzz, 0, -open * 0.6);
    if (st.hit > 0) { j.spine.rotation.x += -0.5 * st.hit; jaw.rotation.x += 0.3 * st.hit; }
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
  }

  const named: Record<string, Node> = { ...jointsByName(j), jaw, shellL, shellR, wingL, wingR };
  const pose = foePose(sandnipPose(j), named, legs, ['attack']);
  return { root, kit, joints: j, pose, animate, height: 1.3, dispose() { kit.dispose(); } };
}
