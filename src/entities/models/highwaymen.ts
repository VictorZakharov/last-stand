// The Last Wagon. A patched gambeson and a dyed kerchief mark the two halves of the ambush.
import { DoubleSide, Material, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { driedHide, grunge, herringbone, pbrMaterialMaps } from '../../core/textures';
import type { AnimState, Blade } from '../../types';
import { type Joints, buildHumanoid, deathFall, idle, joint, ramp, resetPose, walkCycle } from './rig';
import { LegIK, shoe } from './ik';
import { RUN_FORM, RUN_LEGS } from './runForm';
import { balance, catchFoot } from './reactionPose';
import { fallPose } from './fallPose';
import { buildHand, hold, poseHand, seat } from './hands';
import { Sculpt, lathe, taperTube } from './shapes';
import { roadCoat, roadLimbs } from './highwayGear';
import { highwayHead } from './highwayHeads';
import { hipQuiver, roadCleaver } from './highwayWeapons';
import { highwayBow, quiverSeat } from './highwayBow';
import type { ModelSteps } from './steps';

type Triplet = [number, number, number];

export function* highwaymanSteps(archer: boolean): ModelSteps {
  const kit = createKit(0xae432e);
  const skin = kit.std({ color: archer ? 0x975b3c : 0xc08563, roughness: 0.78 });
  const j = buildHumanoid({ skin }, { hipY: 1, shoulderW: 0.215, shoulderY: 0.39, torsoL: 0.51, upperL: 0.326, foreL: 0.299 }, true);
  const { hips, chest, head, root } = j;
  root.name = archer ? 'Hedgerow Outlaw' : 'Road Brigand';
  const weave = pbrMaterialMaps(herringbone(), 2, 1), hide = pbrMaterialMaps(driedHide(), 2, 1), wear = pbrMaterialMaps(grunge(), 1, 1);
  const wool = (color: number) => kit.std({ color, roughness: 0.93, normalMap: weave.normalMap });
  const kerchief = wool(archer ? 0x415341 : 0x813329), shirt = wool(archer ? 0x766242 : 0x443e38);
  const boot = kit.std({ color: 0x39251e, roughness: 0.73, normalMap: hide.normalMap });
  const leather = kit.std({ color: archer ? 0x6b452c : 0x583627, roughness: 0.74, normalMap: hide.normalMap });
  const iron = kit.std({ color: 0x586473, metalness: 0.64, roughness: 0.56, map: wear.map, normalMap: wear.normalMap });
  const edge = kit.std({ color: 0xc7bba1, metalness: 0.59, roughness: 0.41 });
  const dark = kit.std({ color: 0x211815, roughness: 0.85 });
  const thread = kit.std({ color: 0xe3c38e, roughness: 0.82 });
  const shade = wool(archer ? 0x232f23 : 0x481e1a);
  const brass = kit.std({ color: 0xaf894c, metalness: 0.55, roughness: 0.58 });
  const fabrics = { skin, dark, boot, shirt, leather, iron, edge, brass, thread, kerchief, shade };
  const hands = { L: buildHand(j.handL, 1, boot, skin), R: buildHand(j.handR, -1, boot, skin) };
  yield;
  const s = new Sculpt(archer ? 'outlaw' : 'brigand').shareCorners();
  const bead = (node: Node, m: Material, pos: Triplet, scale: Triplet, rot?: Triplet) =>
    s.add(shapes.sphere(1, 12, 9), m, node, pos, rot, scale);
  const strip = (node: Node, m: Material, r: number, ...points: Triplet[]) =>
    s.add(taperTube(points.map(([x, y, z]) => new Vec3(x, y, z)), () => r, 10, 7), m, node);
  // Trousers gather under a high belt. Skin the actual knees and elbows through the turn.
  bead(hips, shirt, [0, 0.015, 0], [0.205, 0.128, 0.143]);
  s.skin(lathe([[0, -0.07], [0.18, -0.07], [0.177, 0.08], [0.194, 0.21], [0.207, 0.29],
    [0.224, 0.382], [0.195, 0.44], [0.09, 0.495], [0, 0.495]], 24), leather, j.spine, chest,
    0.12, 0.31, undefined, undefined, [1, 1, 0.69]);
  roadCoat(s, j, fabrics, archer);
  // A double row of lacing across the leather and a buckled shoulder strap.
  for (let i = 0; i < 5; i++) {
    const y = -0.044 + i * 0.044, z = 0.136 + i * 0.005;
    for (const side of [-1, 1]) strip(chest, thread, 0.0024, [side * 0.025, y, z - 0.01],
      [0, y + 0.012, z + 0.005], [-side * 0.025, y + 0.025, z - 0.005]);
  }
  for (const side of [-1, 1]) {
    const { thigh, knee, ankle, upper, fore } = side > 0
      ? { thigh: j.thighL, knee: j.kneeL, ankle: j.ankleL, upper: j.shoulderL, fore: j.elbowL }
      : { thigh: j.thighR, knee: j.kneeR, ankle: j.ankleR, upper: j.shoulderR, fore: j.elbowR };
    // Bunched wool over the boot and a little ease over a bent knee.
    s.skin(lathe([[0, -0.66], [0.061, -0.62], [0.078, -0.53], [0.087, -0.505], [0.077, -0.487],
      [0.086, -0.466], [0.075, -0.445], [0.082, -0.401], [0.091, -0.37], [0.086, -0.355],
      [0.101, -0.299], [0.108, -0.21], [0.101, -0.05], [0.093, 0.03], [0, 0.06]]), shirt, thigh, knee, 0.384, 0.533);
    s.add(lathe([[0, -0.47], [0.058, -0.448], [0.055, -0.391], [0.079, -0.204], [0.073, -0.123],
      [0.087, -0.12], [0.088, -0.076], [0.05, -0.079]]), boot, knee);
    s.add(lathe([[0.073, -0.17], [0.082, -0.17], [0.081, -0.14], [0.072, -0.14]]), leather, knee);
    bead(ankle, boot, [0, -0.012, 0.076], [0.073, 0.061, 0.151], [0.135, 0, 0]);
    s.add(lathe([[0, -0.08], [0.068, -0.08], [0.072, -0.069], [0.071, -0.051], [0, -0.047]]),
      dark, ankle, [0, 0, 0.076], undefined, [1, 1, 2.11]);
    s.skin(lathe([[0, -0.612], [0.041, -0.607], [0.055, -0.432], [0.061, -0.37], [0.06, -0.325],
      [0.066, -0.283], [0.072, -0.247], [0.069, -0.213], [0.088, -0.129], [0.084, 0], [0.055, 0.044], [0, 0.057]]),
      shirt, upper, fore, 0.27, 0.38);
    s.add(lathe([[0.038, -0.29], [0.047, -0.284], [0.063, -0.12], [0.064, -0.069], [0.052, -0.067]]), leather, fore);
    for (const [y, r] of [[-0.263, 0.052], [-0.108, 0.067]]) {
      s.add(lathe([[r - 0.01, y], [r, y], [r, y + 0.022], [r - 0.01, y + 0.022]]), boot, fore);
      bead(fore, iron, [side * r, y + 0.011, 0], [0.004, 0.007, 0.007]);
    }
    roadLimbs(s, j, fabrics, archer, side);
  }
  bead(j.neck, shade, [0, 0.016, 0], [0.107, 0.089, 0.107]);
  highwayHead(s, head, fabrics, archer);
  const supply = archer ? quiverSeat(j) : null;
  let swung: Blade[] | undefined;
  if (supply) hipQuiver(s, supply, hips, fabrics);
  else {
    const grip = joint(j.handR);
    grip.name = 'butcher’s cleaver';
    grip.rotation.x = 2.41;
    seat(hands.R, grip, 0.02, 0.43);
    roadCleaver(s, grip, fabrics);
    // Track the heel and outer corner of the real bevel, including the wrist's roll.
    swung = [{ from: joint(grip, 0, 0.155, 0.082), to: joint(grip, 0, 0.515, 0.149),
      trail: 1, laid: 0.16, thin: 0.78, quiet: true }];
    j.root.updateMatrixWorld(true);
    hold(hands.R, new Vec3(0, 1, 0).transformDirection(grip.matrixWorld), 0.02, undefined, 0.43);
    poseHand(hands.L, 0.53, 0.08);
  }
  s.build();
  yield;
  const archery = supply ? highwayBow(j, hands, supply, {
    riser: leather, grip: boot, string: thread, arrow: kit.std({ vertexColors: true, side: DoubleSide }),
    limb: kit.std({ vertexColors: true, roughness: 0.65 }), horn: dark, brass: iron, serving: boot, yarn: kerchief, inlay: iron,
  }) : undefined;
  // The sole is the flattened lathe under each boot. Give the solver its exact bounds before the foe's meshes batch.
  shoe(j, { sole: 0.08, toe: 0.076 + 0.072 * 2.11, heel: 0.072 * 2.11 - 0.076 });
  const legs = new LegIK(j);
  legs.runner = RUN_LEGS;
  // A staggered stance to settle into as the left foot takes the weight of a chop or the archer braces for a draw.
  legs.stance(0, 0.15, archer ? 0.08 : 0.13, 0.13);
  legs.stance(1, -0.15, archer ? -0.08 : -0.11, -0.26);
  function animate(st: AnimState): void {
    resetPose(j);
    idle(j, st.t, 1 - st.move);
    // The cleaver already bends the elbow. Let the empty arm drive the run, with the loaded wrist kept firm.
    // The bow solves both arms on its own contacts after the legs have turned the trunk.
    walkCycle(j, st.phase, st.move, {
      stride: 0.5, knee: 0.9, arm: 0.25, armL: 0.38, bob: 0.057, run: true, form: RUN_FORM,
      pump: 0.24, pumpL: 0.58, looseR: 0, steadies: st.dt, ownArms: archer,
    });
    const lean = 0.08 + (archer ? 0.035 : 0.07) * st.move;
    j.spine.rotation.x += lean - 0.19 * st.hit;
    j.neck.rotation.x -= lean;
    j.chest.rotation.y -= 0.47 * (st.twist ?? 0);
    j.body.position.y -= 0.12 * (st.crush ?? 0);
    if (swung) chop(j, st, swung[0]);
    balance(j, st);
    if (st.dead >= 0) { deathFall(j, st.dead, 1); legs.reset(); }
    else if ((st.felled ?? -1) >= 0) { fallPose(j, st.felled!, st.felledWay ?? 1); legs.reset(); }
    else {
      legs.braced = st.action?.name === 'attack';
      legs.update(st.dt, st.phase, st.dead);
    }
    catchFoot(j, st.catchStep);
    archery?.pose(st);
  }
  return { root, kit, joints: j, hands, swung, tip: archery?.tip, height: 1.84, animate, dispose() { kit.dispose(); } };
}

// Lead the swing with the shoulder and let the blade follow through after impact.
function chop(j: Joints, st: AnimState, blade: Blade): void {
  j.shoulderR.rotation.x -= 0.27;
  j.shoulderR.rotation.z -= 0.21;
  j.elbowR.rotation.x -= 0.55;
  j.shoulderL.rotation.z += 0.19;
  j.elbowL.rotation.x -= 0.57;
  const a = st.action;
  blade.quiet = true;
  if (!a || a.name !== 'attack') return;
  const h = a.hit ?? 0.46, k = a.t, w = st.attackWeight ?? 1;
  blade.quiet = k < h - 0.21 || k > h + 0.17 || w < 1 || st.dead >= 0;
  const drive = ramp(k, h - 0.21, h), pass = ramp(k, h, h + 0.17);
  const up = w * ramp(k, 0, h - 0.21) * (1 - drive);
  const hit = w * drive * (1 - pass), follow = w * pass * (1 - ramp(k, h + 0.17, 1));
  j.spine.rotation.x += -0.19 * up + 0.24 * hit + 0.31 * follow;
  j.chest.rotation.y += -0.45 * up + 0.23 * hit + 0.38 * follow;
  j.shoulderR.rotation.x -= 2.37 * up + 1.07 * hit + 0.55 * follow;
  j.shoulderR.rotation.z += -0.18 * up + 0.19 * hit + 0.31 * follow;
  j.elbowR.rotation.x += -0.44 * up + 0.45 * hit + 0.29 * follow;
  j.handR.rotation.x += 0.09 * hit + 0.09 * follow;
  j.shoulderL.rotation.x -= 0.58 * up - 0.49 * (hit + follow);
  j.shoulderL.rotation.z += 0.36 * (hit + follow);
  j.body.position.y -= 0.064 * (hit + follow);
}
