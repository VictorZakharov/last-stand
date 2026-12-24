// Dust Djinn: a grinning strongman on a whirl of sand. Its body is sculpted whole on its rig (sculpts/dustdjinn/pieces.ts);
// here are its materials and how it moves.
import { DoubleSide, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { grunge, pbrMaterialMaps } from '../../core/textures';
import { col, particles } from '../../fx/particles';
import { mulberry } from '../../util';
import { resetPose, idle, ramp } from './rig';
import { Sculpt, stripRig } from './shapes';
import type { AnimState, Model } from '../../types';
import { syncCrowdUnder } from '../../engine/crowd';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { glowRamp } from './form/eyes';
import { dustdjinnRig } from './sculpts/dustdjinn/rig';

let dustSeed = 211;

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s. */
const djinnPose = (j: Parameters<typeof script.resetPose>[0]): string => `
    ${script.resetPose(j)}
    ${script.idle('t', '1')}
    body.py = 0.14 + sin(t * 1.9) * 0.05
    body.rx = move * 0.26
    // the whirl turns under it, its ribbons faster
    whirl.turn = (0, -t * 5, 0)
    gust0.turn = (sin(t * 2.6) * 0.05, -t * 7.5, cos(t * 2.1) * 0.05)
    gust1.turn = (cos(t * 2.3) * 0.05, -t * 6.2, sin(t * 1.7) * 0.05)
    crest.rx = -0.1 + sin(t * 2.4) * 0.08 - move * 0.3
    neck.rx += -0.06
    head.rz = sin(t * 0.8) * 0.08
    head.ry = sin(t * 0.55) * 0.14
    // its hands turn the sand between them
    shoulderL.rx += -0.85 + sin(t * 3) * 0.07
    shoulderR.rx += -0.85 - sin(t * 3) * 0.07
    shoulderL.rz += -0.2
    shoulderR.rz += 0.2
    elbowL.rx += -0.85
    elbowR.rx += -0.85
    let glow = 1
    if (action == attack) {
      // drawn back over its head, and hurled with both hands
      let h = either(actionHit, 0.5)
      let back = ramp(actionT, 0, h - 0.1) * (1 - ramp(actionT, h - 0.1, h))
      let out_ = ramp(actionT, h - 0.1, h) * (1 - ramp(actionT, h + 0.1, 1))
      shoulderL.rx += -0.9 * back - 0.55 * out_
      shoulderR.rx += -0.9 * back - 0.55 * out_
      elbowL.rx += -0.3 * back + 0.75 * out_
      elbowR.rx += -0.3 * back + 0.75 * out_
      spine.rx += -0.3 * back + 0.35 * out_
      orb.place = (0, 0.32 * back, 0.38 - 0.1 * back + 0.25 * out_)
      let glow = 1 + back * 1.5
    } else {
      orb.place = (0, 0, 0.38)
    }
    orbCore.size = glow * 0.85 + sin(t * 8) * 0.05
    orbCore.turn = (0.3, t * 6, 0)
    ring.turn = (0.35, -t * 3.4, 0.2)
    out orb = 1.6 * glow
    if (hit > 0) {
      spine.rx += -0.4 * hit
    }
    if (dead >= 0) {
      body.py *= 1 - dead
      body.py -= dead * 0.75
      body.rx = dead * 0.7
    }`;

export const buildDustdjinn = (): Model => built(dustdjinnSteps());

/** Its build, a piece a step (steps.ts). */
export function* dustdjinnSteps(): ModelSteps {
  const kit = createKit(0xffc060);
  const g = pbrMaterialMaps(grunge(), 1, 1);
  // (each its colours in its vertex colours)
  const own = { color: 0xffffff, vertexColors: true };
  const skin = kit.rim({ ...own, roughness: 0.46, normalMap: g.normalMap, normalScale: new Vec2(0.25, 0.25) }, 0xb090ff, 0.16);
  skin.userData.triplanar = 0.3;
  const cloth = kit.std({ ...own, roughness: 0.85, side: DoubleSide });
  const jewel = kit.std({ ...own, roughness: 0.26, metalness: 0.4 });
  const eye = kit.std({ ...own, roughness: 0.18, emissive: 0xffc040, emissiveMap: glowRamp(), emissiveIntensity: 0.7 });
  const orbMat = kit.glow(0xffa428, 3);

  const rig = dustdjinnRig(skin);
  const { j, whirl, gusts, crest, orb, orbCore, ring } = rig;
  stripRig(j.root);
  const S = new Sculpt('dustdjinn').glow(eye).glow(orbMat);
  yield* sculptSteps(S, 'dustdjinn', rig, { skin, cloth, jewel, eye, orb: orbMat });

  const root = j.root;
  let acc = 0;
  const wp = new Vec3();

  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t, 1);
    j.body.position.y = 0.14 + Math.sin(t * 1.9) * 0.05;
    j.body.rotation.x = st.move * 0.26;
    // the whirl turns under it, its ribbons faster
    whirl.rotation.set(0, -t * 5, 0);
    gusts[0].rotation.set(Math.sin(t * 2.6) * 0.05, -t * 7.5, Math.cos(t * 2.1) * 0.05);
    gusts[1].rotation.set(Math.cos(t * 2.3) * 0.05, -t * 6.2, Math.sin(t * 1.7) * 0.05);
    crest.rotation.x = -0.1 + Math.sin(t * 2.4) * 0.08 - st.move * 0.3;
    j.neck.rotation.x += -0.06; j.head.rotation.z = Math.sin(t * 0.8) * 0.08; j.head.rotation.y = Math.sin(t * 0.55) * 0.14;
    // its hands turn the sand between them
    j.shoulderL.rotation.x += -0.85 + Math.sin(t * 3) * 0.07; j.shoulderR.rotation.x += -0.85 - Math.sin(t * 3) * 0.07;
    j.shoulderL.rotation.z += -0.2; j.shoulderR.rotation.z += 0.2;
    j.elbowL.rotation.x += -0.85; j.elbowR.rotation.x += -0.85;
    let glow = 1;
    const a = st.action;
    if (a && a.name === 'attack') {
      // drawn back over its head, and hurled with both hands
      const h = a.hit ?? 0.5, back = ramp(a.t, 0, h - 0.1) * (1 - ramp(a.t, h - 0.1, h));
      const out = ramp(a.t, h - 0.1, h) * (1 - ramp(a.t, h + 0.1, 1));
      j.shoulderL.rotation.x += -0.9 * back - 0.55 * out; j.shoulderR.rotation.x += -0.9 * back - 0.55 * out;
      j.elbowL.rotation.x += -0.3 * back + 0.75 * out; j.elbowR.rotation.x += -0.3 * back + 0.75 * out;
      j.spine.rotation.x += -0.3 * back + 0.35 * out;
      orb.position.set(0, 0.32 * back, 0.38 - 0.1 * back + 0.25 * out);
      glow = 1 + back * 1.5;
    } else orb.position.set(0, 0, 0.38);
    orbCore.scale.setScalar(glow * 0.85 + Math.sin(t * 8) * 0.05);
    orbCore.rotation.set(0.3, t * 6, 0);
    ring.rotation.set(0.35, -t * 3.4, 0.2);
    orbMat.emissiveIntensity = 1.6 * glow;
    if (st.hit > 0) j.spine.rotation.x += -0.4 * st.hit;
    if (st.dead >= 0) { j.body.position.y *= 1 - st.dead; j.body.position.y -= st.dead * 0.75; j.body.rotation.x = st.dead * 0.7; }
    dust(st);
  }

  const dustRng = mulberry(dustSeed++);
  /** the dust its whirl kicks up at its foot */
  function dust(st: AnimState): void {
    acc += st.dt;
    if (st.dead < 0 && acc > 0.14) {
      acc = 0;
      syncCrowdUnder(root);
      whirl.getWorldPosition(wp);
      particles.smoke.spawn({
        x: wp.x + (dustRng() - 0.5) * 0.6, y: wp.y - 1.0, z: wp.z + (dustRng() - 0.5) * 0.6,
        vx: (dustRng() - 0.5) * 0.8, vy: 0.25, vz: (dustRng() - 0.5) * 0.8, life: 0.9, size: 0.35, sizeEnd: 0.95, color: col(0xc89858), alpha: 0.22,
      });
    }
  }

  const poseParts = { whirl, gusts, crest, orb, orbCore, ring };
  const named: Record<string, Node> = { ...jointsByName(j), whirl, gust0: gusts[0], gust1: gusts[1], crest, orb, orbCore, ring };
  const pose = foePose(djinnPose(j), named, null, ['attack']);
  const look = glowLook(pose, { orb: orbMat }, dust);
  return { root, kit, joints: j, poseParts, pose, look, animate, tip: orb, height: 2.1, dispose() { kit.dispose(); } };
}
