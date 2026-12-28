// Barkhide Hulk (and the Elder Thornheart boss variant): a giant of living wood, on one rig and moving alike. The Hulk's
// pieces are sculpts/barkhulk/pieces.ts, the Thornheart's sculpts/bosses/thornheart/pieces.ts; here are their materials
// and how both move.
import { fallPose } from './fallPose';
import { Color, DoubleSide, LitMaterial, Material, Vec2, type Node } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { bark, bowWood, pbrMaterialMaps, veins } from '../../core/textures';
import { resetPose, walkCycle, idle, deathFall, ramp } from './rig';
import { LegIK } from './ik';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { built, type ModelSteps } from './steps';
import { foePose, glowLook, jointsByName } from './pose';
import * as script from './pose/humanoid';
import { barkhulkRig, type BarkhulkRig } from './sculpts/barkhulk/rig';
import { thornheartRig } from './sculpts/bosses/thornheart/rig';
import { Sculpt, stripRig } from './shapes';
import type { AnimState, Model } from '../../types';

type Variant = 'barkhulk' | 'thornheart';
const VARIANTS: Record<Variant, { sap: number; scale: number; glow: number }> = {
  barkhulk: { sap: 0xb4e020, scale: 1.45, glow: 0.8 },
  thornheart: { sap: 0xb8ff30, scale: 2.35, glow: 0.8 },
};

/** Its pose as pose script (`pose/script.ts`), line for line its `animate`'s: `glow` its variant's, its heart and
 *  its ring of `orbiters` where it has them. */
function treantPose(j: Parameters<typeof script.resetPose>[0], glow: number, heart: boolean, orbiters: number | null):
string {
  const lines: string[] = [];
  if (heart) {
    lines.push('let beat = max(0, sin(t * 3.2)) ** 4');
    lines.push('heart.size = 1 + beat * 0.14');
    lines.push(`out heart = 3.5 * ${script.num(glow)} * (1 + beat * 0.5)`);
  }
  if (orbiters !== null) {
    lines.push('orbitRing.ry = -t * 0.8');
    for (let i = 0; i < orbiters; i++) {
      lines.push(`orbiter${i}.rz = PI / 2 + sin(t * 2 + ${i}) * 0.2`);
      lines.push(`orbiter${i}.py = sin(t * 2 + ${i}) * 0.12`);
    }
  }
  return `
    ${script.resetPose(j)}
    ${script.idle('t * 0.6', '1 - move')}
    ${script.walkCycle('phase', 'move', { stride: 0.42, knee: 0.7, arm: 0.3, bob: 0.08 })}
    // a slow, creaking sway
    spine.rx += 0.2
    neck.rx += -0.25
    spine.rz += sin(t * 0.9) * 0.04
    shoulderL.rz += 0.3
    shoulderR.rz += -0.3
    elbowL.rx += -0.3
    elbowR.rx += -0.3
    body.rz += sin(phase) * 0.05 * move
    if (action > 0) {
      let k = actionT
      if (action == slam || action == attack) {
        let h = either(actionHit, 0.55)
        let up = ramp(k, 0, h - 0.12) * (1 - ramp(k, h - 0.1, h))
        let down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.08, 1))
        shoulderL.rx += -2.9 * up - 0.9 * down
        shoulderR.rx += -2.9 * up - 0.9 * down
        elbowL.rx += -0.5 * up
        elbowR.rx += -0.5 * up
        spine.rx += -0.35 * up + 0.7 * down
        body.py += -0.12 * down
        kneeL.rx += 0.5 * down
        kneeR.rx += 0.5 * down
        thighL.rx += -0.4 * down
        thighR.rx += -0.4 * down
      } else if (action == throw) {
        // the right arm raised and driven down into the floor before it on its hit, sending the vine out along it
        let h = either(actionHit, 0.55)
        let up = ramp(k, 0, h - 0.1) * (1 - ramp(k, h - 0.1, h))
        let down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.2, 1))
        shoulderR.rx += -2.6 * up - 0.7 * down
        elbowR.rx += -0.6 * up
        shoulderR.rz += 0.3 * down
        spine.rx += -0.25 * up + 0.75 * down
        spine.ry += 0.2 * up - 0.2 * down
        body.py += -0.1 * down
        kneeL.rx += 0.4 * down
        kneeR.rx += 0.4 * down
        thighL.rx += -0.35 * down
        thighR.rx += -0.35 * down
      } else if (action == cast) {
        // flings seeds from both arms
        let w = sin(k * PI)
        shoulderR.rx += -1.5 * w
        shoulderL.rx += -1.5 * w
        shoulderR.rz += -0.5 * w
        shoulderL.rz += 0.5 * w
        neck.rx += -0.3 * w
      } else if (action == roar) {
        let w = sin(k * PI)
        shoulderL.rz += 1.3 * w
        shoulderR.rz += -1.3 * w
        spine.rx += -0.5 * w
        neck.rx += -0.5 * w
      }
    }
    if (hit > 0) {
      spine.rx += -0.15 * hit
    }
    ${script.fallOrLegs(j, 1)}
    out sap = 2.2 * ${script.num(glow)} * (0.85 + sin(t * 1.4) * 0.15)
    ${lines.join('\n')}`;
}

/** The body of `kind` on its rig; its sap, whose glow breathes, and the Thornheart's heart, which beats. */
function* treantBody(kit: ReturnType<typeof createKit>, kind: Variant, rig: BarkhulkRig):
Generator<void, { sap: LitMaterial; heartMat: LitMaterial | null }, undefined> {
  const { sap: colour } = VARIANTS[kind];
  const grain = pbrMaterialMaps(bark(), 1, 1.6);
  // (each its colours in its vertex colours; its sap in thin veins through the bark)
  // (the Thornheart in old wood under the bark's relief, their tiles large: in the wood's own fine relief it was
  // corduroy, and under the bark's own colours none of its roots' winding showed. Its body in the deeper relief, its
  // face, its hair and its crown in the softer)
  const bare = kind === 'thornheart' ? pbrMaterialMaps(bowWood(), 1, 1.2) : null;
  const wood = bare ? kit.rim({
    color: new Color(1.7, 1.7, 1.7), vertexColors: true, roughness: 0.9, map: bare.map, normalMap: grain.normalMap,
    normalScale: new Vec2(2.2, 2.2),
  }, 0x90b070, 0.12) : kit.rim({
    // (over one: the bark's own picture is dark, and lays its furrows over the vertices' colours)
    color: new Color(30, 32, 34), vertexColors: true, roughness: 0.88, map: grain.map, normalMap: grain.normalMap, normalScale: new Vec2(1.6, 1.6),
    emissive: 0xc8e020, emissiveMap: veins(71, 3), emissiveIntensity: 0.16,
  }, 0x90b070, 0.2);
  wood.userData.triplanar = bare ? 0.9 : 0.2;
  const old = bare && kit.rim({
    color: new Color(1.3, 1.3, 1.3), vertexColors: true, roughness: 0.88, map: bare.map, normalMap: grain.normalMap,
    normalScale: new Vec2(0.8, 0.8),
  }, 0x90b070, 0.12);
  if (old) old.userData.triplanar = 1.3;
  const leaf = kit.rim({ color: 0xffffff, vertexColors: true, roughness: 0.7, side: DoubleSide }, 0x80c050, 0.15);
  const eye = kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.15, emissive: 0xa8e010, emissiveMap: glowRamp(), emissiveIntensity: 0.6,
  });
  const sap = kit.std({ color: 0xffffff, vertexColors: true, roughness: 0.4, emissive: colour, emissiveMap: glowRamp(), emissiveIntensity: 2.2 });
  const S = new Sculpt(kind).glow(sap).glow(eye).glow(leaf);
  const heartMat = kind === 'thornheart' ? kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.35, emissive: 0xe0e820, emissiveMap: glowRamp(), emissiveIntensity: 2.8,
  }) : null;
  if (heartMat) S.glow(heartMat);
  yield* sculptSteps(S, kind, rig, {
    wood, leaf, eye, sap, ...(heartMat && { heart: heartMat }), ...(old && { grain: old }),
  });
  return { sap, heartMat };
}

export const buildTreant = (variant: Variant = 'barkhulk'): Model => built(treantSteps(variant));

/** Its build, a piece a step (steps.ts). */
export function* treantSteps(variant: Variant = 'barkhulk'): ModelSteps {
  const C = VARIANTS[variant];
  const kit = createKit(C.sap);
  const boss = variant === 'thornheart' ? thornheartRig(new Material()) : null;
  const rig = boss ?? barkhulkRig(new Material());
  const { j } = rig;
  stripRig(j.root);
  const { sap, heartMat } = yield* treantBody(kit, variant, rig);
  const heart = boss?.heart ?? null;
  const orbitRing: Node | null = boss?.orbitRing ?? null;
  const orbiters = boss?.orbiters ?? [];

  const root = j.root;
  root.scale.setScalar(C.scale);

  const legs = new LegIK(j);
  function animate(st: AnimState): void {
    const { t } = st;
    resetPose(j);
    idle(j, t * 0.6, 1 - st.move);
    walkCycle(j, st.phase, st.move, { stride: 0.42, knee: 0.7, arm: 0.3, bob: 0.08 });
    // a slow, creaking sway
    j.spine.rotation.x += 0.2; j.neck.rotation.x += -0.25;
    j.spine.rotation.z += Math.sin(t * 0.9) * 0.04;
    j.shoulderL.rotation.z += 0.3; j.shoulderR.rotation.z += -0.3;
    j.elbowL.rotation.x += -0.3; j.elbowR.rotation.x += -0.3;
    j.body.rotation.z += Math.sin(st.phase) * 0.05 * st.move;

    const a = st.action;
    if (a) {
      const k = a.t;
      if (a.name === 'slam' || a.name === 'attack') {
        const h = a.hit ?? 0.55, up = ramp(k, 0, h - 0.12) * (1 - ramp(k, h - 0.1, h));
        const down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.08, 1));
        j.shoulderL.rotation.x += -2.9 * up - 0.9 * down; j.shoulderR.rotation.x += -2.9 * up - 0.9 * down;
        j.elbowL.rotation.x += -0.5 * up; j.elbowR.rotation.x += -0.5 * up;
        j.spine.rotation.x += -0.35 * up + 0.7 * down;
        j.body.position.y += -0.12 * down;
        j.kneeL.rotation.x += 0.5 * down; j.kneeR.rotation.x += 0.5 * down;
        j.thighL.rotation.x += -0.4 * down; j.thighR.rotation.x += -0.4 * down;
      } else if (a.name === 'throw') {
        // the right arm raised and driven down into the floor before it on `hit`, sending the vine out along it
        const h = a.hit ?? 0.55, up = ramp(k, 0, h - 0.1) * (1 - ramp(k, h - 0.1, h));
        const down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.2, 1));
        j.shoulderR.rotation.x += -2.6 * up - 0.7 * down; j.elbowR.rotation.x += -0.6 * up;
        j.shoulderR.rotation.z += 0.3 * down;
        j.spine.rotation.x += -0.25 * up + 0.75 * down; j.spine.rotation.y += 0.2 * up - 0.2 * down;
        j.body.position.y += -0.1 * down;
        j.kneeL.rotation.x += 0.4 * down; j.kneeR.rotation.x += 0.4 * down;
        j.thighL.rotation.x += -0.35 * down; j.thighR.rotation.x += -0.35 * down;
      } else if (a.name === 'cast') {
        // flings seeds from both arms
        const w = Math.sin(k * Math.PI);
        j.shoulderR.rotation.x += -1.5 * w; j.shoulderL.rotation.x += -1.5 * w;
        j.shoulderR.rotation.z += -0.5 * w; j.shoulderL.rotation.z += 0.5 * w;
        j.neck.rotation.x += -0.3 * w;
      } else if (a.name === 'roar') {
        const w = Math.sin(k * Math.PI);
        j.shoulderL.rotation.z += 1.3 * w; j.shoulderR.rotation.z += -1.3 * w;
        j.spine.rotation.x += -0.5 * w; j.neck.rotation.x += -0.5 * w;
      }
    }
    if (st.hit > 0) j.spine.rotation.x += -0.15 * st.hit;
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); }
    else if ((st.felled ?? -1) >= 0) { fallPose(j, st.felled!, st.felledWay ?? 1); legs.reset(); } else legs.update(st.dt, st.phase, st.dead);
    sap.emissiveIntensity = 2.2 * C.glow * (0.85 + Math.sin(t * 1.4) * 0.15);
    if (heart && heartMat) {
      const beat = Math.max(0, Math.sin(t * 3.2)) ** 4;
      heart.scale.setScalar(1 + beat * 0.14);
      heartMat.emissiveIntensity = 3.5 * C.glow * (1 + beat * 0.5);
    }
    if (orbitRing) {
      orbitRing.rotation.y = -t * 0.8;
      orbiters.forEach((o, i) => { o.rotation.z = Math.PI / 2 + Math.sin(t * 2 + i) * 0.2; o.position.y = Math.sin(t * 2 + i) * 0.12; });
    }
  }

  const named: Record<string, Node> = { ...jointsByName(j) };
  if (heart) named.heart = heart;
  if (orbitRing) named.orbitRing = orbitRing;
  orbiters.forEach((orbiter, i) => { named[`orbiter${i}`] = orbiter; });
  const hasHeart = !!(heart && heartMat);
  const text = treantPose(j, C.glow, hasHeart, orbitRing ? orbiters.length : null);
  const pose = foePose(text, named, legs, ['attack', 'slam', 'throw', 'cast', 'roar']);
  const look = glowLook(pose, { sap, heart: heartMat });
  return { root, kit, joints: j, pose, look, animate, height: 2.6, dispose() { kit.dispose(); } };
}
