// Cinder Brute (and the Hollow Colossus boss variant): a hulking stone giant split by molten fissures, on one rig and
// moving alike. Their pieces are sculpts/brute/pieces.ts and sculpts/bosses/colossus/pieces.ts, the Colossus's materials
// colossusBody.ts; here are the Brute's and how both move.
import { LitMaterial, Material, Vec2, type Node } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { grunge, hammered, lavaCrust, leather as leatherMaps, pbrMaterialMaps } from '../../core/textures';
import { faceNamed, faceScript, type FoeFace } from './foeFace';
import { LegIK } from './ik';
import { colossusBody } from './colossusBody';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { colossusRig } from './sculpts/bosses/colossus/rig';
import { bruteRig, type BruteRig } from './sculpts/brute/rig';
import { Sculpt, stripRig } from './shapes';
import type { Model } from '../../types';
import { animatePose, foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { balancePose, catchPose } from './reactionPose';

type Variant = 'brute' | 'colossus';
/** each one's molten light, and its size against the rig's */
const VARIANTS: Record<Variant, { crack: number; scale: number }> = {
  brute: { crack: 0xff5a14, scale: 1.45 },
  colossus: { crack: 0x9a40ff, scale: 2.35 },
};

/** Its pose program (`chainL0`..., `chainR0`...; the
 *  Colossus's ring and its `orbiter0`... where it has them). */
function brutePose(j: Parameters<typeof script.resetPose>[0], chains: number[], orbiters: number | null, face: FoeFace, actions: string[]): string {
  const lines: string[] = [];
  chains.forEach((links, s) => {
    const side = s === 0 ? 'L' : 'R';
    lines.push(`let arm = shoulder${side}.rx + elbow${side}.rx + spine.rx + chest.rx`);
    for (let i = 0; i < links; i++) {
      const first = i === 0 ? '-arm' : '0';
      lines.push(`chain${side}${i}.rx = (${first}) + sin(t * 2.4 - ${i} * 0.6 + ${s}) * 0.1 + move * 0.2`);
      lines.push(`chain${side}${i}.rz = sin(t * 1.9 - ${i} * 0.5 + ${s}) * 0.08 + (hitTrail - recoil) * ${0.32 / (1 + i)}`);
    }
  });
  if (orbiters !== null) {
    lines.push('orbitRing.ry = t * 0.9');
    for (let i = 0; i < orbiters; i++) {
      lines.push(`orbiter${i}.ry = t * 3 + ${i}`);
      lines.push(`orbiter${i}.py = sin(t * 2 + ${i}) * 0.12`);
    }
    lines.push('out crystal = 2 + sin(t * 2) * 0.4');
  }
  return `
    ${script.resetPose(j)}
    ${script.idle('t * 0.7', '1 - move')}
    ${script.walkCycle('phase', 'move', { stride: 0.45, knee: 0.8, arm: 0.35, bob: 0.1 })}
    spine.rx += 0.3
    neck.rx += -0.35
    shoulderL.rz += 0.25
    shoulderR.rz += -0.25
    elbowL.rx += -0.35
    elbowR.rx += -0.35
    body.rz += sin(phase) * 0.06 * move
    chest.size = 1 + sin(t * 1.5) * 0.015
    jaw.rx = 0.08 + sin(t * 1.5) * 0.05
    if (action > 0) {
      let k = actionT
      if (action == slam || action == attack) {
        let h = either(actionHit, 0.55)
        let drive = ramp(k, h - 0.16, h)
        let up = attackWeight * ramp(k, 0, h - 0.2) * (1 - drive * drive)
        let down = attackWeight * drive * drive * (1 - ramp(k, h + 0.08, 1))
        shoulderL.rx += -2.9 * up - 0.9 * down
        shoulderR.rx += -2.9 * up - 0.9 * down
        elbowL.rx += -0.5 * up
        elbowR.rx += -0.5 * up
        spine.rx += -0.35 * up + 0.7 * down
        body.py -= 0.21 * down
        kneeL.rx += 0.5 * down
        kneeR.rx += 0.5 * down
        thighL.rx += -0.4 * down
        thighR.rx += -0.4 * down
        jaw.rx += 0.35 * up
      } else if (action == throw) {
        // a chunk scooped up in the right hand, drawn back over the shoulder and hurled overarm, let go on its hit
        let h = either(actionHit, 0.55)
        let back = ramp(k, 0, h - 0.08) * (1 - ramp(k, h - 0.08, h))
        let outward = ramp(k, h - 0.08, h) * (1 - ramp(k, h + 0.15, 1))
        shoulderR.rx += -2.7 * back - 1.1 * outward
        elbowR.rx += -1.3 * back - 0.1 * outward
        shoulderL.rx += -0.8 * back + 0.3 * outward
        shoulderL.rz += 0.3 * back
        spine.ry += 0.45 * back - 0.35 * outward
        spine.rx += -0.2 * back + 0.45 * outward
        thighL.rx += -0.3 * outward
        kneeL.rx += 0.3 * outward
        jaw.rx += 0.3 * outward
      } else if (action == cast) {
        let w = sin(k * PI)
        shoulderR.rx += -1.6 * w
        shoulderL.rx += -1.3 * w
        neck.rx += -0.3 * w
      } else if (action == roar) {
        let w = sin(k * PI)
        shoulderL.rz += 1.2 * w
        shoulderR.rz += -1.2 * w
        spine.rx += -0.5 * w
        neck.rx += -0.4 * w
        jaw.rx += 0.6 * w
      }
    }
    if (hit > 0) {
      spine.rx += -0.15 * hit
    }
    if (recoil > 0) {
      spine.rx += 0.59 * crush
      neck.rx += -0.32 * recoil + 0.67 * crush
      jaw.rx += 0.43 * recoil
      shoulderL.rx += 0.29 * recoil
      shoulderR.rx += 0.29 * recoil
      kneeL.rx += 0.45 * recoil
      kneeR.rx += 0.45 * recoil
      thighL.rx -= 0.23 * recoil
      thighR.rx -= 0.23 * recoil
      body.py -= 0.13 * crush
      shoulderL.py -= 0.066 * crush
      shoulderR.py -= 0.066 * crush
      chest.ry -= 0.76 * twist
      spine.rz += 0.34 * twist
      neck.ry -= 0.29 * twist
      shoulderL.rx += 0.83 * twist
      shoulderR.rx -= 0.83 * twist
      shoulderL.rz += 0.45 * recoil
      shoulderR.rz -= 0.45 * recoil
      elbowL.rx -= 0.58 * crush
      elbowR.rx -= 0.58 * crush
      chest.rx += 0.21 * crush
      kneeL.rx += 0.25 * crush
      kneeR.rx += 0.25 * crush
    }
    ${faceScript(face, actions)}
    ${balancePose}
    ${script.fallOrLegs(j, 1)}
    ${catchPose}
    // the molten heart beats; the chains hang down from the swinging arms
    out heat = 3.2 + max(0, sin(t * 2.6)) ** 4 * 3
    ${lines.join('\n')}`;
}

/** The Brute's body on its rig; its molten rock, whose glow beats. */
function* bruteBody(kit: ReturnType<typeof createKit>, rig: BruteRig): Generator<void, LitMaterial, undefined> {
  const crust = pbrMaterialMaps(lavaCrust(), 1, 1);
  const dents = pbrMaterialMaps(hammered(), 1, 1);
  const hide = pbrMaterialMaps(leatherMaps(), 1, 1);
  const g = pbrMaterialMaps(grunge(), 1, 1);
  // (each its colours in its vertex colours)
  const own = { color: 0xffffff, vertexColors: true };
  // (a crust over lava, its seams alight: `form.mapped` opens them where he runs hottest)
  const stone = kit.std({
    ...own, roughness: 1, roughnessMap: crust.roughnessMap, normalMap: crust.normalMap, normalScale: new Vec2(1.5, 1.5),
    emissive: 0xff400c, emissiveIntensity: 1,
  });
  stone.userData.triplanar = 0.62;
  stone.userData.molten = 0.045;
  const iron = kit.std({ ...own, metalness: 0.7, roughness: 0.46, normalMap: dents.normalMap, normalScale: new Vec2(0.28, 0.28) });
  iron.userData.triplanar = 0.3;
  const leather = kit.std({ ...own, roughness: 0.66, normalMap: hide.normalMap, normalScale: new Vec2(0.9, 0.9) });
  leather.userData.triplanar = 0.25;
  const horn = kit.std({ ...own, roughness: 0.36, normalMap: g.normalMap, normalScale: new Vec2(0.4, 0.4) });
  horn.userData.triplanar = 0.3;
  const heat = kit.glow(VARIANTS.brute.crack, 4);
  const eye = kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.25, emissive: 0xff6a10, emissiveMap: glowRamp(), emissiveIntensity: 1.2,
  });
  const S = new Sculpt('brute').glow(heat).glow(eye);
  yield* sculptSteps(S, 'brute', rig, { stone, iron, leather, horn, heat, eye });
  return heat;
}

export const buildBrute = (variant: Variant = 'brute'): Model => built(bruteSteps(variant));

/** Its build, a piece a step (steps.ts). */
export function* bruteSteps(variant: Variant = 'brute'): ModelSteps {
  const C = VARIANTS[variant];
  const kit = createKit(C.crack);
  const ringed = variant === 'colossus' ? colossusRig(new Material()) : null;
  const rig = ringed ?? bruteRig(new Material());
  const { j, jaw, face, chains } = rig;
  stripRig(j.root);
  const colossus = ringed && (yield* colossusBody(kit, ringed));
  const heat = colossus?.heat ?? (yield* bruteBody(kit, rig));
  const orbitRing = ringed?.orbitRing ?? null;
  const orbiters = ringed?.orbiters ?? [];
  const crystalMat = colossus?.crystal ?? null;

  const root = j.root;
  root.scale.setScalar(C.scale);

  const legs = new LegIK(j);

  const named: Record<string, Node> = { ...jointsByName(j), jaw, ...faceNamed(face) };
  chains.forEach((list, s) => list.forEach((link, i) => { named[`chain${s === 0 ? 'L' : 'R'}${i}`] = link; }));
  if (orbitRing) named.orbitRing = orbitRing;
  orbiters.forEach((orbiter, i) => { named[`orbiter${i}`] = orbiter; });
  const actions = ['attack', 'slam', 'throw', 'cast', 'roar'];
  const pose = foePose(brutePose(j, chains.map((list) => list.length), ringed && orbiters.length, face, actions), named, legs, actions);
  const look = glowLook(pose, { heat, crystal: crystalMat });
  return { root, kit, joints: j, pose, look, animate: animatePose(pose, look), height: 2.6, dispose() { kit.dispose(); } };
}
