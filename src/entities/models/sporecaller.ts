// Sporecaller: a stooped old mushroom wizard, a broad spotted cap over his tired face and long beard, in robes grown over
// with moss, a staff caging a pod of light (the cast origin). His pieces are sculpts/sporecaller/pieces.ts; here are his
// materials and how he moves.
import { fallPose } from './fallPose';
import { DoubleSide, Vec2, Vec3, type Node } from '../../engine/api/index.ts';
import { syncCrowdUnder } from '../../engine/crowd';
import { createKit } from '../../core/materials';
import { bark, burlap, grunge, pbrMaterialMaps, veins } from '../../core/textures';
import { resetPose, walkCycle, idle, deathFall, layLevel, ramp } from './rig';
import { LegIK } from './ik';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { Sculpt, stripRig } from './shapes';
import { sporecallerRig } from './sculpts/sporecaller/rig';
import type { AnimState, Model } from '../../types';
import { particles, col } from '../../fx/particles';
import { mulberry } from '../../util';

let sporeSeed = 202;
/** his staff's own axis, and how long it takes to fall out of his hand (s) */
const UP = new Vec3(0, 1, 0);
const STAFF_FALLS = 0.7;

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s (its spores are its `animate`'s). */
function sporecallerPose(j: Parameters<typeof script.resetPose>[0]): string {
  return `
    ${script.resetPose(j)}
    ${script.idle('t', '1 - move')}
    ${script.walkCycle('phase', 'move', { stride: 0.4, knee: 0.7, arm: 0.15, bob: 0.05 })}
    spine.rx += 0.3
    neck.rx += 0.1
    head.rz = sin(t * 1.4) * 0.08
    cap.rx = sin(t * 1.1) * 0.04
    cap.rz = sin(t * 1.3 + 1) * 0.04
    // his staff held up before him, leaning ahead
    shoulderR.rx += -0.5
    elbowR.rx += -0.9
    handR.rx = 0
    staff.rx = 2
    shoulderL.rx += -0.3
    elbowL.rx += -0.5
    skirt.rx = -move * 0.2 + sin(t * 2) * 0.03
    let glow = 1
    if (action == attack) {
      let h = either(actionHit, 0.5)
      let w = ramp(actionT, 0, h) * (1 - ramp(actionT, h, min(1, h + 0.3)))
      shoulderR.rx += -0.2 * w
      elbowR.rx += 0.1 * w
      // (levelled at his target, by his wrist and in his grip)
      handR.rx = 0.45 * w
      staff.rx += 0.45 * w
      spine.rx += -0.25 * w
      head.rx += -0.2 * w
      let glow = 1 + w * 1.5
    }
    podMesh.size = 0.9 + glow * 0.1 + sin(t * 6) * 0.05
    out pod = 0.3 * glow
    out spots = 0.08 + sin(t * 1.8) * 0.03
    if (hit > 0) {
      spine.rx += -0.4 * hit
    }
    ${script.fallOrLegs(j, 1)}`;
}

export const buildSporecaller = (): Model => built(sporecallerSteps());

/** Its build, a piece a step (steps.ts). */
export function* sporecallerSteps(): ModelSteps {
  const kit = createKit(0xa0ff50);
  const weave = pbrMaterialMaps(burlap(), 1, 1);
  const g = pbrMaterialMaps(grunge(), 1, 1);
  const b = pbrMaterialMaps(bark(), 1, 1);
  // (each its colours in its vertex colours; the mossy cloth threaded with glowing mycelium)
  const cloth = { color: 0xffffff, vertexColors: true, roughness: 0.95, normalMap: weave.normalMap, normalScale: new Vec2(0.55, 0.55), side: DoubleSide } as const;
  const robe = kit.std(cloth);
  const mossy = kit.std({ ...cloth, emissive: 0x9cff3a, emissiveMap: veins(57, 4), emissiveIntensity: 0.4 });
  robe.userData.triplanar = mossy.userData.triplanar = 0.24;
  const flesh = kit.rim({ color: 0xffffff, vertexColors: true, roughness: 0.6, normalMap: g.normalMap, normalScale: new Vec2(0.35, 0.35) }, 0xffd8b0, 0.16);
  flesh.userData.triplanar = 0.25;
  const hair = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.62, normalMap: b.normalMap, normalScale: new Vec2(0.3, 0.3), side: DoubleSide });
  hair.userData.triplanar = 0.12;
  const cap = kit.rim({ color: 0xffffff, vertexColors: true, roughness: 0.32, normalMap: g.normalMap, normalScale: new Vec2(1.7, 1.7) }, 0xff80a0, 0.12);
  cap.userData.triplanar = 0.35;
  const wood = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.7, normalMap: b.normalMap, normalScale: new Vec2(0.7, 0.7) });
  wood.userData.triplanar = 0.3;
  const spots = kit.std({ color: 0xe8e6b4, roughness: 0.22, emissive: 0xc8ff60, emissiveIntensity: 0.08 });
  // a pod of light, glowing brightest at its edges
  const pod = kit.rim({ color: 0x3a7a0c, roughness: 0.14, emissive: 0x58b010, emissiveIntensity: 0.3 }, 0xb8ff50, 0.8);
  const eye = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.12, emissive: 0x7ac020, emissiveMap: glowRamp(), emissiveIntensity: 0.5 });

  const rig = sporecallerRig(robe);
  const { j, skirt, cap: capJ, staff, tip, podMesh } = rig;
  stripRig(j.root);
  const S = new Sculpt('sporecaller').glow(spots).glow(eye).glow(pod);
  yield* sculptSteps(S, 'sporecaller', rig, { robe, mossy, flesh, hair, cap, wood, spots, pod, eye });

  const root = j.root;
  let acc = 0;
  const wp = new Vec3();

  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t, 1 - st.move);
    walkCycle(j, st.phase, st.move, { stride: 0.4, knee: 0.7, arm: 0.15, bob: 0.05 });
    j.spine.rotation.x += 0.3; j.neck.rotation.x += 0.1;
    j.head.rotation.z = Math.sin(t * 1.4) * 0.08;
    capJ.rotation.x = Math.sin(t * 1.1) * 0.04; capJ.rotation.z = Math.sin(t * 1.3 + 1) * 0.04;
    // his staff held up before him, leaning ahead
    j.shoulderR.rotation.x += -0.5; j.elbowR.rotation.x += -0.9; j.handR.rotation.x = 0; staff.rotation.x = 2;
    j.shoulderL.rotation.x += -0.3; j.elbowL.rotation.x += -0.5;
    skirt.rotation.x = -st.move * 0.2 + Math.sin(t * 2) * 0.03;
    let glow = 1;
    const a = st.action;
    if (a && a.name === 'attack') {
      const h = a.hit ?? 0.5, w = ramp(a.t, 0, h) * (1 - ramp(a.t, h, Math.min(1, h + 0.3)));
      j.shoulderR.rotation.x += -0.2 * w; j.elbowR.rotation.x += 0.1 * w;
      // (levelled at his target, by his wrist and in his grip)
      j.handR.rotation.x = 0.45 * w; staff.rotation.x += 0.45 * w;
      j.spine.rotation.x += -0.25 * w;
      j.head.rotation.x += -0.2 * w;
      glow = 1 + w * 1.5;
    }
    podMesh.scale.setScalar(0.9 + glow * 0.1 + Math.sin(t * 6) * 0.05);
    pod.emissiveIntensity = 0.3 * glow;
    spots.emissiveIntensity = 0.08 + Math.sin(t * 1.8) * 0.03;
    if (st.hit > 0) j.spine.rotation.x += -0.4 * st.hit;
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); }
    else if ((st.felled ?? -1) >= 0) { fallPose(j, st.felled!, st.felledWay ?? 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
    sporesFall(st);
  }

  /** fallen, his staff let down beside him */
  function limp(since: number): void {
    staff.rotation.set(2, 0, 0);
    layLevel(staff, UP, ramp(since, 0, STAFF_FALLS));
  }

  const sporeRng = mulberry(sporeSeed++);
  /** spores drift down from under the cap */
  function sporesFall(st: AnimState): void {
    acc += st.dt;
    if (st.dead < 0 && acc > 0.1) {
      acc = 0;
      syncCrowdUnder(root);
      j.head.getWorldPosition(wp);
      particles.glow.spawn({
        x: wp.x + (sporeRng() - 0.5) * 0.6, y: wp.y + 0.05, z: wp.z + (sporeRng() - 0.5) * 0.6,
        vy: -0.25, life: 1.2, size: 0.08, sizeEnd: 0.02, color: col(0xc8ff60, 1.2), colorEnd: col(0x204010, 0.3), alpha: 0.8,
      });
    }
  }

  const named: Record<string, Node> = { ...jointsByName(j), cap: capJ, staff, skirt, podMesh };
  const pose = foePose(sporecallerPose(j), named, legs, ['attack']);
  const look = glowLook(pose, { pod, spots }, sporesFall);
  return { root, kit, joints: j, pose, look, animate, limp, tip, height: 1.9, dispose() { kit.dispose(); } };
}
