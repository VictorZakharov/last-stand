// Voidling: a small, fast, cheeky demon. Its body is sculpted whole on its rig (sculpts/imp/pieces.ts); here are its
// materials and how it moves.
import { fallPose } from './fallPose';
import { DoubleSide, Node, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { driedHide, grunge, pbrMaterialMaps, veins } from '../../core/textures';
import type { AnimState, Model } from '../../types';
import { resetPose, walkCycle, deathFall, ramp, pulse } from './rig';
import { LegIK } from './ik';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { Sculpt, stripRig } from './shapes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { impVeins } from './sculpts/imp/glow';
import { impRig } from './sculpts/imp/rig';

/** how far each link of its tail curls aside of the last (rad): held straight behind, it hung between its legs */
const TAIL_ASIDE = 0.2;

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s (`tail0`...). */
function impPose(j: Parameters<typeof script.resetPose>[0], tail: number): string {
  const lines: string[] = [];
  for (let i = 0; i < tail; i++) {
    lines.push(`tail${i}.ry = ${TAIL_ASIDE} + sin(t * 6 - ${i} * 0.7) * 0.22`);
    lines.push(`tail${i}.rx = ${i === 0 ? '-0.32' : `0.16 + sin(t * 4 - ${i}) * 0.07`}`);
  }
  return `
    ${script.resetPose(j)}
    ${script.walkCycle('phase', 'move', { stride: 0.85, knee: 1.3, arm: 0.6, bob: 0.12 })}
    // crouched, head low and forward, claws ready
    spine.rx += 0.35 + move * 0.2
    neck.rx += -0.55
    head.rx += -0.15
    thighL.rx += -0.25
    thighR.rx += -0.25
    kneeL.rx += 0.45
    kneeR.rx += 0.45
    ankleL.rx += -0.2
    ankleR.rx += -0.2
    body.py -= 0.03
    shoulderL.rz += 0.3
    shoulderR.rz += -0.3
    elbowL.rx += -0.8
    elbowR.rx += -0.8
    body.py += abs(sin(phase)) * 0.08 * move
    head.ry = sin(t * 0.9) * 0.25 * (1 - move)
    // (its grin shut but for a chatter now and then)
    jaw.rx = 0.01 + max(0, sin(t * 1.7 + 4) - 0.85) * 1.2
    ${lines.join('\n')}
    // wings half folded, twitching; they spread as it runs and when it strikes
    let spread = 0.15 + move * 0.35 + sin(t * 2.3) * 0.05
    if (action == attack) {
      let k = actionT
      let h = either(actionHit, 0.5)
      let wind = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h))
      let strike = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1))
      shoulderR.rx += -2.2 * wind + 0.6 * strike
      shoulderR.rz += -0.4 * wind
      shoulderL.rx += -1.0 * strike
      spine.rx += -0.3 * wind + 0.5 * strike
      body.pz += strike * 0.25
      jaw.rx += 0.5 * pulse(k, 0.3, 0.85)
      let spread = spread + 0.7 * wind
    }
    let flap = sin(t * (move > 0.5 ? 9 : 3)) * (0.08 + move * 0.15)
    wingL.turn = (0.2, -0.9 + spread, 0.3 + flap)
    wingR.turn = (0.2, 0.9 - spread, -0.3 - flap)
    if (hit > 0) {
      spine.rx += -0.5 * hit
      jaw.rx += 0.4 * hit
    }
    ${script.fallOrLegs(j, 1)}`;
}

export const buildImp = (): Model => built(impSteps());

/** Its build, a piece a step (steps.ts). */
export function* impSteps(): ModelSteps {
  const kit = createKit(0xff60ff);
  const g = pbrMaterialMaps(grunge(), 3, 3);
  // (at a repeat of one: the glow's picture is read by the maps' own repeat)
  const hide = pbrMaterialMaps(driedHide(), 1, 1);
  // its hide, claws and teeth in one material, their colours the body's own (vertex colours), the void in its veins
  const flesh = kit.rim({
    color: 0xffffff, vertexColors: true, roughness: 0.5, normalMap: hide.normalMap, normalScale: new Vec2(0.75, 0.75),
    emissive: 0xff3ce0, emissiveMap: impVeins(), emissiveIntensity: 0.34,
  }, 0xc83860, 0.12);
  flesh.userData.triplanar = 0.1;
  const horn = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.36, normalMap: g.normalMap, normalScale: new Vec2(0.6, 0.6) });
  const membrane = kit.std({
    color: 0xa8264a, vertexColors: true, roughness: 0.62, side: DoubleSide, emissive: 0xff2a90, emissiveMap: veins(5, 5), emissiveIntensity: 0.12,
  });
  // (shaded balls with a light of their own, never a flat glow)
  const eye = kit.std({ color: 0xffa424, roughness: 0.18, emissive: 0xff8a10, emissiveIntensity: 0.5 });
  const glint = kit.glow(0xfff4dc, 2.5);
  const pupil = kit.std({ color: 0x120406, roughness: 0.25 });

  const rig = impRig(flesh);
  const { j, jaw, wingL, wingR, tail } = rig;
  stripRig(j.root);
  const S = new Sculpt('imp').glow(eye).glow(glint);
  yield* sculptSteps(S, 'imp', rig, { flesh, horn, membrane, eye, glint, pupil });

  const root = j.root;

  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    walkCycle(j, st.phase, st.move, { stride: 0.85, knee: 1.3, arm: 0.6, bob: 0.12 });
    // crouched, head low and forward, claws ready
    j.spine.rotation.x += 0.35 + st.move * 0.2; j.neck.rotation.x += -0.55; j.head.rotation.x += -0.15;
    j.thighL.rotation.x += -0.25; j.thighR.rotation.x += -0.25; j.kneeL.rotation.x += 0.45; j.kneeR.rotation.x += 0.45;
    j.ankleL.rotation.x += -0.2; j.ankleR.rotation.x += -0.2; j.body.position.y -= 0.03;
    j.shoulderL.rotation.z += 0.3; j.shoulderR.rotation.z += -0.3;
    j.elbowL.rotation.x += -0.8; j.elbowR.rotation.x += -0.8;
    j.body.position.y += Math.abs(Math.sin(st.phase)) * 0.08 * st.move;
    j.head.rotation.y = Math.sin(t * 0.9) * 0.25 * (1 - st.move);
    jaw.rotation.x = 0.01 + Math.max(0, Math.sin(t * 1.7 + 4) - 0.85) * 1.2;
    for (let i = 0; i < tail.length; i++) {
      tail[i].rotation.y = TAIL_ASIDE + Math.sin(t * 6 - i * 0.7) * 0.22;
      tail[i].rotation.x = i === 0 ? -0.32 : 0.16 + Math.sin(t * 4 - i) * 0.07;
    }
    // wings half folded, twitching; they spread as it runs and when it strikes
    let spread = 0.15 + st.move * 0.35 + Math.sin(t * 2.3) * 0.05;
    const a = st.action;
    if (a && a.name === 'attack') {
      const k = a.t, h = a.hit ?? 0.5;
      const wind = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h));
      const strike = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1));
      j.shoulderR.rotation.x += -2.2 * wind + 0.6 * strike; j.shoulderR.rotation.z += -0.4 * wind;
      j.shoulderL.rotation.x += -1.0 * strike;
      j.spine.rotation.x += -0.3 * wind + 0.5 * strike;
      j.body.position.z += strike * 0.25;
      jaw.rotation.x += 0.5 * pulse(k, 0.3, 0.85);
      spread += 0.7 * wind;
    }
    const flap = Math.sin(t * (st.move > 0.5 ? 9 : 3)) * (0.08 + st.move * 0.15);
    wingL.rotation.set(0.2, -0.9 + spread, 0.3 + flap); wingR.rotation.set(0.2, 0.9 - spread, -0.3 - flap);
    if (st.hit > 0) { j.spine.rotation.x += -0.5 * st.hit; jaw.rotation.x += 0.4 * st.hit; }
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); }
    else if ((st.felled ?? -1) >= 0) { fallPose(j, st.felled!, st.felledWay ?? 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
  }

  const named: Record<string, Node> = { ...jointsByName(j), jaw, wingL, wingR };
  tail.forEach((link, i) => { named[`tail${i}`] = link; });
  const pose = foePose(impPose(j, tail.length), named, legs, ['attack']);
  const look = glowLook(pose, {});
  return { root, kit, joints: j, pose, look, animate, height: 1.1, dispose() { kit.dispose(); } };
}
