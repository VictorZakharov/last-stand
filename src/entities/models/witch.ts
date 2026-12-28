// Rift Witch: a legless floating caster in torn embroidered robes, a sly horned skull in her deep hood, an orb
// held between her open bone hands. Her pieces are sculpts/witch/pieces.ts; here are her materials and how she moves.
import { Color, DoubleSide, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import { syncCrowdUnder } from '../../engine/crowd';
import { createKit } from '../../core/materials';
import { grunge, herringbone, pbrMaterialMaps } from '../../core/textures';
import { resetPose, idle, ramp } from './rig';
import { Sculpt, stripRig } from './shapes';
import { WOOL } from './form/cloth';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { witchRig } from './sculpts/witch/rig';
import type { AnimState, Model } from '../../types';
import { particles, col } from '../../fx/particles';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { mulberry } from '../../util';

let wispSeed = 101;

/** Her pose as pose script (`pose/script.ts`), line for line her `animate`'s (`ribbon0`... her ribbons). */
function witchPose(j: Parameters<typeof script.resetPose>[0], ribbons: number): string {
  const ribbonLines: string[] = [];
  for (let i = 0; i < ribbons; i++) {
    ribbonLines.push(`ribbon${i}.rx = 0.25 + move * 0.6 + sin(t * 2.6 + ${i} * 1.3) * 0.15`);
    ribbonLines.push(`ribbon${i}.rz = sin(t * 1.9 + ${i}) * 0.12`);
  }
  return `
    ${script.resetPose(j)}
    ${script.idle('t', '1')}
    body.py = 0.25 + sin(t * 2.2) * 0.08
    body.rx = move * 0.3
    skirt.rx = -move * 0.35 + sin(t * 3) * 0.04
    skirt.rz = sin(t * 2.5) * 0.05
    ${ribbonLines.join('\n')}
    neck.rx += -0.1
    head.rz = sin(t * 0.8) * 0.08
    // hands cradle the orb
    shoulderL.rx += -0.9
    shoulderR.rx += -0.9
    shoulderL.rz += -0.35
    shoulderR.rz += 0.35
    elbowL.rx += -0.8
    elbowR.rx += -0.8
    let glow = 1
    if (action == attack) {
      let h = either(actionHit, 0.5)
      let w = ramp(actionT, 0, h) * (1 - ramp(actionT, h, min(1, h + 0.3)))
      shoulderL.rx += -0.8 * w
      shoulderR.rx += -0.8 * w
      elbowL.rx += 0.6 * w
      elbowR.rx += 0.6 * w
      spine.rx += -0.2 * w
      orb.pz = 0.38 + w * 0.25
      let glow = 1 + w * 1.5
    } else {
      orb.pz = 0.38
    }
    orbCore.size = glow * 0.8 + sin(t * 8) * 0.05
    out orb = 2 * glow
    ringA.turn = (t * 1.3, t * 0.7, 0)
    ringB.turn = (-t * 0.6, 0, t * 1.1)
    out hem = 1.6 + sin(t * 2) * 0.4
    if (hit > 0) {
      spine.rx += -0.4 * hit
    }
    if (dead >= 0) {
      body.py *= 1 - dead
      body.rx = dead * 0.8
    }
    if (felled >= 0) {
      let down = ramp(felled, 0, 0.4) * (1 - ramp(felled, 1.3, 2.3))
      let drop = down * down * (3 - 2 * down)
      body.py -= 0.2 * drop
      body.rx = body.rx * (1 - drop) - min(1, felledWay) * 1.35 * drop
      shoulderL.rz += 0.9 * drop
      shoulderR.rz -= 0.9 * drop
    }`;
}

export const buildWitch = (): Model => built(witchSteps());

/** Its build, a piece a step (steps.ts). */
export function* witchSteps(): ModelSteps {
  const kit = createKit(0xd070ff);
  const weave = pbrMaterialMaps(herringbone(), 1, 1);
  const g = pbrMaterialMaps(grunge(), 1, 1);
  // (each in one material, its colours in its vertex colours: every robe, the carved bone, the beads and brass)
  const robe = kit.rim({
    color: new Color(...WOOL), vertexColors: true, roughness: 0.9, map: weave.map, normalMap: weave.normalMap, normalScale: new Vec2(1.7, 1.7), side: DoubleSide,
  }, 0x904080, 0.16);
  robe.userData.triplanar = 0.165;
  const bone = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.5, normalMap: g.normalMap, normalScale: new Vec2(0.3, 0.3) });
  bone.userData.triplanar = 0.3;
  const gem = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.2, metalness: 0.15 });
  const eye = kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.25, emissive: 0xc038ff, emissiveMap: glowRamp(), emissiveIntensity: 0.6,
  });
  const orbMat = kit.glow(0xc050ff, 4);
  const hem = kit.glow(0x9030ff, 2);
  const shell = kit.phys({ color: 0x2a0a40, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.2, depthWrite: false, emissive: 0x6020a0, emissiveIntensity: 0.3 });

  const rig = witchRig(robe);
  const { j, skirt, ribbons, orb: orbJ, orbCore, ringA, ringB } = rig;
  stripRig(j.root);
  const S = new Sculpt('witch').glow(eye).glow(orbMat).glow(hem).glow(shell);
  yield* sculptSteps(S, 'witch', rig, { robe, bone, gem, eye, orb: orbMat, hem, shell });

  const root = j.root;
  let acc = 0;
  const wp = new Vec3();

  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t, 1);
    j.body.position.y = 0.25 + Math.sin(t * 2.2) * 0.08;
    j.body.rotation.x = st.move * 0.3;
    skirt.rotation.x = -st.move * 0.35 + Math.sin(t * 3) * 0.04;
    skirt.rotation.z = Math.sin(t * 2.5) * 0.05;
    ribbons.forEach((r, i) => { r.rotation.x = 0.25 + st.move * 0.6 + Math.sin(t * 2.6 + i * 1.3) * 0.15; r.rotation.z = Math.sin(t * 1.9 + i) * 0.12; });
    j.neck.rotation.x += -0.1; j.head.rotation.z = Math.sin(t * 0.8) * 0.08;
    // hands cradle the orb
    j.shoulderL.rotation.x += -0.9; j.shoulderR.rotation.x += -0.9;
    j.shoulderL.rotation.z += -0.35; j.shoulderR.rotation.z += 0.35;
    j.elbowL.rotation.x += -0.8; j.elbowR.rotation.x += -0.8;
    let glow = 1;
    const a = st.action;
    if (a && a.name === 'attack') {
      const h = a.hit ?? 0.5, w = ramp(a.t, 0, h) * (1 - ramp(a.t, h, Math.min(1, h + 0.3)));
      j.shoulderL.rotation.x += -0.8 * w; j.shoulderR.rotation.x += -0.8 * w;
      j.elbowL.rotation.x += 0.6 * w; j.elbowR.rotation.x += 0.6 * w;
      j.spine.rotation.x += -0.2 * w;
      orbJ.position.z = 0.38 + w * 0.25;
      glow = 1 + w * 1.5;
    } else orbJ.position.z = 0.38;
    orbCore.scale.setScalar(glow * 0.8 + Math.sin(t * 8) * 0.05);
    orbMat.emissiveIntensity = 2 * glow;
    ringA.rotation.set(t * 1.3, t * 0.7, 0);
    ringB.rotation.set(-t * 0.6, 0, t * 1.1);
    hem.emissiveIntensity = 1.6 + Math.sin(t * 2) * 0.4;
    if (st.hit > 0) j.spine.rotation.x += -0.4 * st.hit;
    if (st.dead >= 0) { j.body.position.y *= 1 - st.dead; j.body.rotation.x = st.dead * 0.8; }
    if ((st.felled ?? -1) >= 0) {
      // (she floats: knocked out of the air onto the ground, she drifts up off it again)
      const down = ramp(st.felled!, 0, 0.4) * (1 - ramp(st.felled!, 1.3, 2.3)), drop = down * down * (3 - 2 * down);
      j.body.position.y -= 0.2 * drop;
      j.body.rotation.x = j.body.rotation.x * (1 - drop) - Math.min(1, st.felledWay ?? 1) * 1.35 * drop;
      j.shoulderL.rotation.z += 0.9 * drop;
      j.shoulderR.rotation.z -= 0.9 * drop;
    }
    wisps(st);
  }

  const wispRng = mulberry(wispSeed++);
  /** wisps trailing from the hem */
  function wisps(st: AnimState): void {
    acc += st.dt;
    if (st.dead < 0 && acc > 0.06) {
      acc = 0;
      syncCrowdUnder(root);
      skirt.getWorldPosition(wp);
      particles.glow.spawn({
        x: wp.x + (wispRng() - 0.5) * 0.5, y: wp.y - 0.7, z: wp.z + (wispRng() - 0.5) * 0.5,
        vy: -0.2, life: 0.8, size: 0.28, sizeEnd: 0.05, color: col(0x8030ff, 1.2), colorEnd: col(0x200040, 0.3), alpha: 0.7,
      });
    }
  }

  const poseParts = { skirt, ribbons, orb: orbJ, ringA, ringB, orbCore };
  const named: Record<string, Node> = { ...jointsByName(j), skirt, orb: orbJ, ringA, ringB, orbCore };
  ribbons.forEach((ribbon, i) => { named[`ribbon${i}`] = ribbon; });
  const pose = foePose(witchPose(j, ribbons.length), named, null, ['attack']);
  const look = glowLook(pose, { orb: orbMat, hem }, wisps);
  return { root, kit, joints: j, poseParts, pose, look, animate, tip: orbJ, height: 2.1, dispose() { kit.dispose(); } };
}
