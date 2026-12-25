// Linenbound: an old warrior wound in linen, walking with its arms held out. Its body is sculpted whole on its rig
// (sculpts/linenbound/pieces.ts); here are its materials and how it moves.
import { DoubleSide, Node, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { grunge, pbrMaterialMaps } from '../../core/textures';
import { resetPose, walkCycle, idle, deathFall, ramp } from './rig';
import { LegIK } from './ik';
import { Sculpt, stripRig } from './shapes';
import type { AnimState, Model } from '../../types';
import { foePose, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { glowRamp } from './form/eyes';
import { linenboundRig } from './sculpts/linenbound/rig';

/** how each loose end of its linen sways (its head's, its left and right wrists', its back's): its phase, how far (rad),
 *  and whether it hangs from an arm */
const SWAYS = [{ ph: 0.4, amp: 0.2, arm: '' }, { ph: 1.9, amp: 0.16, arm: 'L' }, { ph: 3.1, amp: 0.16, arm: 'R' }, { ph: 4.6, amp: 0.14, arm: '' }];

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s (`strip0`...). */
function linenboundPose(j: Parameters<typeof script.resetPose>[0]): string {
  const lines = SWAYS.flatMap(({ ph, amp, arm }, i) => {
    const hangs = arm ? `-(shoulder${arm}.rx + elbow${arm}.rx) - leans` : '-leans * 0.8';
    return [
      `strip${i}.rx = ${hangs} + sin(t * 2 + ${script.num(ph)}) * ${script.num(amp)} * 0.5 + move * ${script.num(amp)} * 2`,
      `strip${i}.rz = sin(t * 1.6 + ${script.num(ph)}) * ${script.num(amp)} * 0.5`,
    ];
  });
  return `
    ${script.resetPose(j)}
    ${script.idle('t * 0.7', '1 - move')}
    ${script.walkCycle('phase', 'move', { stride: 0.4, knee: 0.6, arm: 0.12, bob: 0.07 })}
    // leaning into its walk, its arms held out before it, its head to one side
    spine.rx += 0.16
    neck.rx += -0.1
    head.rz += 0.1 + sin(t * 0.9) * 0.1
    head.ry += sin(t * 0.6) * 0.12
    shoulderL.rx += -1.15 + sin(t * 1.7) * 0.08
    shoulderR.rx += -0.95 + sin(t * 1.5 + 1) * 0.08
    shoulderL.rz += 0.1
    shoulderR.rz += -0.1
    elbowL.rx += -0.3
    elbowR.rx += -0.42
    handL.rx += 0.4 + sin(t * 1.9) * 0.08
    handR.rx += 0.36 + sin(t * 1.7 + 2) * 0.08
    // it rolls from foot to foot as it walks
    body.rz += sin(phase) * 0.06 * move
    if (action == attack) {
      let k = actionT
      let h = either(actionHit, 0.5)
      let up = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h))
      let swing = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1))
      shoulderL.rx += -1.5 * up + 0.55 * swing
      shoulderR.rx += -1.6 * up + 0.5 * swing
      elbowL.rx += -0.5 * up + 0.25 * swing
      elbowR.rx += -0.5 * up + 0.35 * swing
      handL.rx += -0.8 * up + 0.3 * swing
      handR.rx += -0.8 * up + 0.3 * swing
      spine.rx += -0.3 * up + 0.5 * swing
      head.rz += -0.1 * up
    }
    if (hit > 0) {
      spine.rx += -0.35 * hit
    }
    ${script.fallOrLegs(1)}
    let leans = spine.rx + chest.rx
    apron.rx = -leans + min(min(thighL.rx, thighR.rx), 0) * 0.6 + sin(t * 2.2) * 0.04
    ${lines.join('\n')}`;
}

export const buildLinenbound = (): Model => built(linenboundSteps());

/** Its build, a piece a step (steps.ts). */
export function* linenboundSteps(): ModelSteps {
  const kit = createKit(0xffb040);
  const g = pbrMaterialMaps(grunge(), 1, 1);
  // (each its colours in its vertex colours)
  const own = { color: 0xffffff, vertexColors: true };
  const linen = kit.rim({ ...own, roughness: 0.92, normalMap: g.normalMap, normalScale: new Vec2(0.45, 0.45) }, 0xb89060, 0.12);
  linen.userData.triplanar = 0.22;
  const cloth = kit.std({ ...own, roughness: 0.92, side: DoubleSide });
  const jewel = kit.std({ ...own, roughness: 0.3, metalness: 0.45, side: DoubleSide });
  const eye = kit.std({ ...own, roughness: 0.2, emissive: 0xff9a20, emissiveMap: glowRamp(), emissiveIntensity: 1.1 });

  const rig = linenboundRig(linen);
  const { j, strips, apron } = rig;
  stripRig(j.root);
  const S = new Sculpt('linenbound').glow(eye);
  yield* sculptSteps(S, 'linenbound', rig, { linen, cloth, jewel, eye });

  const root = j.root;
  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t * 0.7, 1 - st.move);
    walkCycle(j, st.phase, st.move, { stride: 0.4, knee: 0.6, arm: 0.12, bob: 0.07 });
    // leaning into its walk, its arms held out before it, its head to one side
    j.spine.rotation.x += 0.16; j.neck.rotation.x += -0.1;
    j.head.rotation.z += 0.1 + Math.sin(t * 0.9) * 0.1; j.head.rotation.y += Math.sin(t * 0.6) * 0.12;
    j.shoulderL.rotation.x += -1.15 + Math.sin(t * 1.7) * 0.08; j.shoulderR.rotation.x += -0.95 + Math.sin(t * 1.5 + 1) * 0.08;
    j.shoulderL.rotation.z += 0.1; j.shoulderR.rotation.z += -0.1;
    j.elbowL.rotation.x += -0.3; j.elbowR.rotation.x += -0.42;
    j.handL.rotation.x += 0.4 + Math.sin(t * 1.9) * 0.08; j.handR.rotation.x += 0.36 + Math.sin(t * 1.7 + 2) * 0.08;
    // it rolls from foot to foot as it walks
    j.body.rotation.z += Math.sin(st.phase) * 0.06 * st.move;

    const a = st.action;
    if (a && a.name === 'attack') {
      // both fists come down to connect at `hit`, when the damage lands
      const k = a.t, h = a.hit ?? 0.5;
      const up = ramp(k, 0, h - 0.16) * (1 - ramp(k, h - 0.14, h));
      const swing = ramp(k, h - 0.14, h) * (1 - ramp(k, h + 0.05, 1));
      j.shoulderL.rotation.x += -1.5 * up + 0.55 * swing; j.shoulderR.rotation.x += -1.6 * up + 0.5 * swing;
      j.elbowL.rotation.x += -0.5 * up + 0.25 * swing; j.elbowR.rotation.x += -0.5 * up + 0.35 * swing;
      j.handL.rotation.x += -0.8 * up + 0.3 * swing; j.handR.rotation.x += -0.8 * up + 0.3 * swing;
      j.spine.rotation.x += -0.3 * up + 0.5 * swing;
      j.head.rotation.z += -0.1 * up;
    }
    if (st.hit > 0) j.spine.rotation.x += -0.35 * st.hit;
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);

    // its loose linen hangs straight down whatever it hangs from, and trails as it walks
    const leans = j.spine.rotation.x + j.chest.rotation.x;
    apron.rotation.x = -leans + Math.min(j.thighL.rotation.x, j.thighR.rotation.x, 0) * 0.6 + Math.sin(t * 2.2) * 0.04;
    SWAYS.forEach(({ ph, amp, arm }, i) => {
      const [shoulder, elbow] = arm === 'L' ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
      const hangs = arm ? -(shoulder.rotation.x + elbow.rotation.x) - leans : -leans * 0.8;
      strips[i].rotation.x = hangs + Math.sin(t * 2 + ph) * amp * 0.5 + st.move * amp * 2;
      strips[i].rotation.z = Math.sin(t * 1.6 + ph) * amp * 0.5;
    });
  }

  const named: Record<string, Node> = { ...jointsByName(j), apron };
  strips.forEach((strip, i) => { named[`strip${i}`] = strip; });
  const pose = foePose(linenboundPose(j), named, legs, ['attack']);
  return { root, kit, joints: j, pose, animate, height: 1.9, dispose() { kit.dispose(); } };
}
