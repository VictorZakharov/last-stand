// Hollow Husk: a gruff old skeleton woken by the crystals growing in it. Its body is sculpted whole on its rig
// (sculpts/husk/pieces.ts); here are its materials and how it moves.
import { fallPose } from './fallPose';
import { Color, DoubleSide, Node, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { driedHide, grunge, herringbone, pbrMaterialMaps } from '../../core/textures';
import { resetPose, walkCycle, idle, deathFall, pulse, ramp } from './rig';
import { LegIK } from './ik';
import { Sculpt, stripRig } from './shapes';
import type { AnimState, Model } from '../../types';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { WOOL } from './form/cloth';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { glowRamp } from './form/eyes';
import { shardGlow } from './sculpts/husk/glow';
import { huskRig } from './sculpts/husk/rig';
import { balance, balancePose, catchFoot, catchPose } from './reactionPose';

/** how each strip of its cloth sways: its phase, how far, and how much of the back's lean it gives up to hang (the
 *  shroud's three from its right to its left, the loincloth's two) */
const SWAYS = [
  { ph: 1.7, amp: 0.1, hangs: 0.62 }, { ph: 2.8, amp: 0.11, hangs: 0.62 }, { ph: 3.9, amp: 0.12, hangs: 0.62 },
  { ph: 6.8, amp: 0.12, hangs: 0 }, { ph: 8.5, amp: 0.12, hangs: 0 },
];

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s (`chain0`..., `strip0`...). */
function huskPose(j: Parameters<typeof script.resetPose>[0], chain: number): string {
  const lines: string[] = [];
  for (let i = 0; i < chain; i++) {
    lines.push(`chain${i}.rx = (${i === 0 ? '-arm' : '0'}) + sin(t * 3.1 - ${i} * 0.6) * 0.12 + move * 0.15`);
    lines.push(`chain${i}.rz = sin(t * 2.3 - ${i} * 0.5) * 0.1 + (hitTrail - recoil) * ${0.48 / (1 + i)}`);
  }
  SWAYS.forEach((strip, i) => {
    const { ph, amp } = { ph: script.num(strip.ph), amp: script.num(strip.amp) };
    const hangs = strip.hangs ? `(spine.rx + chest.rx) * -${script.num(strip.hangs)} + ` : '';
    lines.push(`strip${i}.rx = ${hangs}sin(t * 2.2 + ${ph}) * ${amp} * 0.5 + move * ${amp}`);
  });
  return `
    ${script.resetPose(j)}
    ${script.idle('t * 0.8', '1 - move')}
    ${script.walkCycle('phase', 'move', { stride: 0.42, knee: 0.8, arm: 0.2, bob: 0.08 })}
    // hunched, arms reaching forward, the head lolling
    spine.rx += 0.35
    chest.rx += 0.15
    neck.rx += -0.35
    head.rx += -0.1
    shoulderL.rx += -0.7 + sin(t * 2.3) * 0.12
    shoulderR.rx += -0.6 + sin(t * 2.1 + 1) * 0.12
    elbowL.rx += -0.3
    elbowR.rx += -0.35
    // the hands hung limp from the wrists, twitching
    handL.rx += 0.42 + sin(t * 1.9) * 0.08
    handR.rx += 0.36 + sin(t * 1.7 + 2) * 0.08
    head.rz += sin(t * 1.3) * 0.15
    jaw.rx = 0.01 + sin(t * 5) * 0.01 + max(0, sin(t * 0.9)) * 0.05
    if (action == attack) {
      let k = actionT
      let h = either(actionHit, 0.5)
      let drive = ramp(k, h - 0.18, h)
      let up = attackWeight * ramp(k, 0, h - 0.22) * (1 - drive * drive)
      let reach = attackWeight * drive * drive * (1 - ramp(k, h, h + 0.15))
      let follow = attackWeight * ramp(k, h, h + 0.15) * (1 - ramp(k, h + 0.15, 1))
      shoulderL.rx -= 2.22 * up + 1.15 * reach - 0.15 * follow
      shoulderL.rz += 0.53 * up - 0.12 * reach - 0.42 * follow
      elbowL.rx -= 0.42 * up
      handL.rx -= 0.95 * up - 0.35 * (reach + follow)
      handR.rx += 0.35 * (reach + follow)
      shoulderR.rx += -0.53 * up + 0.7 * reach + 0.31 * follow
      chest.ry += 0.46 * up - 0.4 * reach - 0.65 * follow
      spine.rx += -0.2 * up + 0.14 * reach + 0.21 * follow
      body.py -= 0.075 * (reach + follow)
      jaw.rx += 0.3 * attackWeight * pulse(k, 0.4, 0.8)
    }
    if (hit > 0) {
      spine.rx += -0.4 * hit
    }
    chest.ry -= 0.96 * twist
    spine.rz += 0.44 * twist
    shoulderL.rz += 0.75 * twist + 0.42 * recoil
    shoulderR.rz += 0.75 * twist - 0.42 * recoil
    shoulderL.rx += 0.85 * twist
    shoulderR.rx -= 0.85 * twist
    neck.ry -= 0.46 * twist
    neck.rx -= 0.5 * recoil
    spine.rx += -0.17 * hitBack + 0.69 * crush
    jaw.rx += 0.3 * recoil
    body.py -= 0.18 * crush
    spine.rx += 0.42 * crush
    ${balancePose}
    ${script.fallOrLegs(j, 1)}
    ${catchPose}
    let arm = shoulderL.rx + elbowL.rx + spine.rx + chest.rx
    ${lines.join('\n')}
    out crystal = 1 + sin(t * 2.4) * 0.25`;
}

export const buildHusk = (): Model => built(huskSteps());

/** Its build, a piece a step (steps.ts). */
export function* huskSteps(): ModelSteps {
  const kit = createKit(0x7dffd0);
  const g = pbrMaterialMaps(grunge(), 2, 1);
  // (at a repeat of one: the glow's picture is read by the maps' own repeat)
  const hide = pbrMaterialMaps(driedHide(), 1, 1);
  const weave = pbrMaterialMaps(herringbone(), 1, 1);
  // its bones and teeth in one material, their colours the sculpt's own (vertex colours), a soft sheen at glancing angles
  const bone = kit.rim({
    color: 0xffffff, vertexColors: true, roughness: 0.5, normalMap: hide.normalMap, normalScale: new Vec2(0.35, 0.35),
  }, 0x8a7a70, 0.18);
  bone.userData.triplanar = 0.3;
  const cloth = kit.std({
    color: new Color(...WOOL), vertexColors: true, roughness: 0.95, map: weave.map, normalMap: weave.normalMap,
    normalScale: new Vec2(1.6, 1.6), side: DoubleSide,
  });
  cloth.userData.triplanar = 0.19;
  const iron = kit.std({ color: 0x5a4334, metalness: 0.55, roughness: 0.8, map: g.map, normalMap: g.normalMap });
  const crystal = kit.phys({
    color: 0x18b8c4, vertexColors: true, emissive: 0x0ab4a8, emissiveMap: shardGlow(), emissiveIntensity: 1, roughness: 0.14,
    clearcoat: 1, flatShading: true,
  });
  const eye = kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.3, emissive: 0xff7a10, emissiveMap: glowRamp(), emissiveIntensity: 0.4,
  });

  const rig = huskRig(bone);
  const { j, jaw, chain, strips } = rig;
  stripRig(j.root);
  const S = new Sculpt('husk').glow(eye);
  yield* sculptSteps(S, 'husk', rig, { bone, cloth, iron, crystal, eye });

  const root = j.root;
  root.scale.setScalar(1.05);

  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t * 0.8, 1 - st.move);
    walkCycle(j, st.phase, st.move, { stride: 0.42, knee: 0.8, arm: 0.2, bob: 0.08 });
    // hunched, arms reaching forward, the head lolling
    j.spine.rotation.x += 0.35; j.chest.rotation.x += 0.15; j.neck.rotation.x += -0.35; j.head.rotation.x += -0.1;
    j.shoulderL.rotation.x += -0.7 + Math.sin(t * 2.3) * 0.12; j.shoulderR.rotation.x += -0.6 + Math.sin(t * 2.1 + 1) * 0.12;
    j.elbowL.rotation.x += -0.3; j.elbowR.rotation.x += -0.35;
    // the hands hung limp from the wrists, twitching
    j.handL.rotation.x += 0.42 + Math.sin(t * 1.9) * 0.08; j.handR.rotation.x += 0.36 + Math.sin(t * 1.7 + 2) * 0.08;
    j.head.rotation.z += Math.sin(t * 1.3) * 0.15;
    jaw.rotation.x = 0.01 + Math.sin(t * 5) * 0.01 + Math.max(0, Math.sin(t * 0.9)) * 0.05;

    const a = st.action;
    if (a && a.name === 'attack') {
      // the blow comes down to connect at `hit`, when the damage lands
      const k = a.t, h = a.hit ?? 0.5;
      // Lead with one shoulder. The hand is still out on the hit
      // frame and only crosses the body after it.
      const drive = ramp(k, h - 0.18, h);
      const weight = st.attackWeight ?? 1;
      const up = weight * ramp(k, 0, h - 0.22) * (1 - drive * drive);
      const reach = weight * drive * drive * (1 - ramp(k, h, h + 0.15));
      const follow = weight * ramp(k, h, h + 0.15) * (1 - ramp(k, h + 0.15, 1));
      j.shoulderL.rotation.x -= 2.22 * up + 1.15 * reach - 0.15 * follow;
      j.shoulderL.rotation.z += 0.53 * up - 0.12 * reach - 0.42 * follow;
      j.elbowL.rotation.x -= 0.42 * up;
      j.handL.rotation.x -= 0.95 * up - 0.35 * (reach + follow);
      j.handR.rotation.x += 0.35 * (reach + follow);
      j.shoulderR.rotation.x += -0.53 * up + 0.7 * reach + 0.31 * follow;
      j.chest.rotation.y += 0.46 * up - 0.4 * reach - 0.65 * follow;
      j.spine.rotation.x += -0.2 * up + 0.14 * reach + 0.21 * follow;
      j.body.position.y -= 0.075 * (reach + follow);
      jaw.rotation.x += 0.3 * weight * pulse(k, 0.4, 0.8);
    }
    if (st.hit > 0) j.spine.rotation.x += -0.4 * st.hit;
    const twist = st.twist ?? 0, crush = st.crush ?? 0;
    const recoil = st.recoil ?? 0;
    j.chest.rotation.y -= 0.96 * twist;
    j.spine.rotation.z += 0.44 * twist;
    j.shoulderL.rotation.z += 0.75 * twist + 0.42 * recoil;
    j.shoulderR.rotation.z += 0.75 * twist - 0.42 * recoil;
    j.shoulderL.rotation.x += 0.85 * twist;
    j.shoulderR.rotation.x -= 0.85 * twist;
    j.neck.rotation.y -= 0.46 * twist;
    j.neck.rotation.x -= 0.5 * recoil;
    j.spine.rotation.x += -0.17 * (st.back ?? 0) + 0.69 * crush;
    jaw.rotation.x += 0.3 * recoil;
    j.body.position.y -= 0.18 * crush;
    j.spine.rotation.x += 0.42 * crush;
    balance(j, st);
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); }
    else if ((st.felled ?? -1) >= 0) { fallPose(j, st.felled!, st.felledWay ?? 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
    catchFoot(j, st.catchStep);

    // the chain hangs from the wrist: undo the arm's swing so it keeps pointing down, and trail it
    const arm = j.shoulderL.rotation.x + j.elbowL.rotation.x + j.spine.rotation.x + j.chest.rotation.x;
    chain.forEach((c, i) => {
      c.rotation.x = (i === 0 ? -arm : 0) + Math.sin(t * 3.1 - i * 0.6) * 0.12 + st.move * 0.15;
      c.rotation.z = Math.sin(t * 2.3 - i * 0.5) * 0.1 + ((st.trail ?? 0) - recoil) * (0.48 / (1 + i));
    });
    const leans = j.spine.rotation.x + j.chest.rotation.x;
    SWAYS.forEach(({ ph, amp, hangs }, i) => {
      strips[i].rotation.x = -leans * hangs + Math.sin(t * 2.2 + ph) * amp * 0.5 + st.move * amp;
    });
    crystal.emissiveIntensity = 1 + Math.sin(t * 2.4) * 0.25;
  }

  const named: Record<string, Node> = { ...jointsByName(j), jaw };
  chain.forEach((link, i) => { named[`chain${i}`] = link; });
  strips.forEach((strip, i) => { named[`strip${i}`] = strip; });
  const pose = foePose(huskPose(j, chain.length), named, legs, ['attack']);
  const look = glowLook(pose, { crystal });
  return { root, kit, joints: j, pose, look, animate, height: 1.9, dispose() { kit.dispose(); } };
}
