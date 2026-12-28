// Mossback: a hulking, hunched, grumpy forest beast that the wood has half grown over. Its body and the moss on it are
// sculpted whole on its rig (sculpts/mossback/pieces.ts); here are its materials and how it moves.
import { fallPose } from './fallPose';
import { DoubleSide, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { driedHide, grunge, moss as mossMaps, pbrMaterialMaps } from '../../core/textures';
import { resetPose, walkCycle, idle, deathFall, pulse, ramp } from './rig';
import { LegIK } from './ik';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { Sculpt, stripRig } from './shapes';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { mossbackRig } from './sculpts/mossback/rig';
import type { AnimState, Model } from '../../types';

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s. */
function mossbackPose(j: Parameters<typeof script.resetPose>[0]): string {
  return `
    ${script.resetPose(j)}
    ${script.idle('t * 0.7', '1 - move')}
    ${script.walkCycle('phase', 'move', { stride: 0.45, knee: 0.8, arm: 0.5, bob: 0.1 })}
    // heavy forward hunch, arms hanging low
    spine.rx += 0.5
    chest.rx += 0.15
    neck.rx += -0.55
    shoulderL.rx += -0.3
    shoulderR.rx += -0.3
    shoulderL.rz += 0.2
    shoulderR.rz += -0.2
    body.rz += sin(phase) * 0.08 * move
    chest.size = 1 + sin(t * 1.6) * 0.012
    jaw.rx = 0.1 + sin(t * 2.5) * 0.06
    out shroom = 1.2 + sin(t * 1.7) * 0.25
    if (action == attack) {
      // overhead double-fist smash
      let k = actionT
      let h = either(actionHit, 0.5)
      let up = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h))
      let down = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1))
      shoulderL.rx += -2.6 * up - 0.3 * down
      shoulderR.rx += -2.6 * up - 0.3 * down
      spine.rx += -0.4 * up + 0.6 * down
      body.py += -0.08 * down
      jaw.rx += 0.35 * pulse(k, 0.3, 0.8)
    }
    if (hit > 0) {
      spine.rx += -0.3 * hit
    }
    ${script.fallOrLegs(j, 1)}`;
}

export const buildMossback = (): Model => built(mossbackSteps());

/** Its build, a piece a step (steps.ts). */
export function* mossbackSteps(): ModelSteps {
  const kit = createKit(0x9cff6a);
  const g = pbrMaterialMaps(grunge(), 2, 1);
  const creased = pbrMaterialMaps(driedHide(), 1, 1);
  // its hide, claws, teeth and tusks in one material, and all that grows on it in another, their colours their own
  // (vertex colours)
  const hide = kit.rim({
    color: 0xffffff, vertexColors: true, roughness: 0.8, map: creased.map, normalMap: creased.normalMap, normalScale: new Vec2(1.7, 1.7),
  }, 0x8a9a60, 0.14);
  hide.userData.triplanar = 0.26;
  const fronds = pbrMaterialMaps(mossMaps(5), 1, 1);
  const moss = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.95, side: DoubleSide, normalMap: fronds.normalMap, normalScale: new Vec2(1.8, 1.8) });
  moss.userData.triplanar = 0.3;
  const stone = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.88, map: g.map, normalMap: g.normalMap, normalScale: new Vec2(1.4, 1.4) });
  stone.userData.triplanar = 0.3;
  const shroom = kit.std({ color: 0x0a221c, emissive: 0x2affc8, emissiveIntensity: 1.4, roughness: 0.6 });
  const eye = kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.2, emissive: 0xff8a18, emissiveMap: glowRamp(), emissiveIntensity: 0.6,
  });

  const rig = mossbackRig(hide);
  const { j, jaw } = rig;
  stripRig(j.root);
  const S = new Sculpt('mossback').glow(eye).glow(shroom);
  yield* sculptSteps(S, 'mossback', rig, { hide, moss, stone, shroom, eye });
  j.head.scale.setScalar(1.2);

  const root = j.root;
  root.scale.setScalar(1.12);

  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t * 0.7, 1 - st.move);
    walkCycle(j, st.phase, st.move, { stride: 0.45, knee: 0.8, arm: 0.5, bob: 0.1 });
    // heavy forward hunch, arms hanging low
    j.spine.rotation.x += 0.5; j.chest.rotation.x += 0.15; j.neck.rotation.x += -0.55;
    j.shoulderL.rotation.x += -0.3; j.shoulderR.rotation.x += -0.3;
    j.shoulderL.rotation.z += 0.2; j.shoulderR.rotation.z += -0.2;
    j.body.rotation.z += Math.sin(st.phase) * 0.08 * st.move;
    j.chest.scale.setScalar(1 + Math.sin(t * 1.6) * 0.012);
    jaw.rotation.x = 0.1 + Math.sin(t * 2.5) * 0.06;
    shroom.emissiveIntensity = 1.2 + Math.sin(t * 1.7) * 0.25;
    const a = st.action;
    if (a && a.name === 'attack') {
      // overhead double-fist smash
      const k = a.t, h = a.hit ?? 0.5;
      const up = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h));
      const down = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1));
      j.shoulderL.rotation.x += -2.6 * up - 0.3 * down; j.shoulderR.rotation.x += -2.6 * up - 0.3 * down;
      j.spine.rotation.x += -0.4 * up + 0.6 * down;
      j.body.position.y += -0.08 * down;
      jaw.rotation.x += 0.35 * pulse(k, 0.3, 0.8);
    }
    if (st.hit > 0) j.spine.rotation.x += -0.3 * st.hit;
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); }
    else if ((st.felled ?? -1) >= 0) { fallPose(j, st.felled!, st.felledWay ?? 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
  }

  const pose = foePose(mossbackPose(j), { ...jointsByName(j), jaw }, legs, ['attack']);
  const look = glowLook(pose, { shroom });
  return { root, kit, joints: j, pose, look, animate, height: 1.8, dispose() { kit.dispose(); } };
}
