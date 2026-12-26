// Linnet and Hob on the village gait. The book carrier's two palms support the produce box, and the same
// standing reach used for low shelves puts a hand among the leaves or down to scatter feed.
import { Node, Quat, Vec3, mergeGeometries } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { readyFace, cloth as linen, leather as hide, felt, wool, wood as boards, pbrMaterialMaps } from '../../core/textures';
import type { Chore, Worker } from '../../data/farmLife';
import { buildHumanoid, idle, joint, part, resetPose, type Joints } from './rig';
import { stripRig } from './shapes';
import { bare, buildHand, poseHand } from './hands';
import { buildNeck, handSkin, headSteps, readyHead, type HeadSpec } from './head';
import { cord, rowsSurface, sleeve } from './merchant';
import { FolkGait } from './folkGait';
import { farmPail } from './farmPail';
import { newGoal, readingPose } from './readPose';

const HEADS: Record<Worker, HeadSpec> = {
  marketGardener: { who: 'linnet', hair: 'swept', crop: true },
  stockman: { who: 'warrior-northman', hair: 'swept', crop: true },
};

export const prepareWorker = (id: Worker, detail: number) =>
  Promise.all([readyFace(HEADS[id].who), readyHead(HEADS[id], detail)]);

export interface FarmBody {
  joints: Joints;
  root: Node;
  hand: Node;
  pose(dt: number, t: number, speed: number, chore: Chore, reach: number, reset: boolean): void;
}

export function* farmBody(id: Worker): Generator<void, FarmBody, undefined> {
  const her = id === 'marketGardener', spec = HEADS[id];
  const kit = createKit(0xffcd8e);
  const cloth = (color: number, weave = linen, roughness = 0.91) => {
    const { map, normalMap, normalScale, roughnessMap } = pbrMaterialMaps(weave(), 1, 0.95);
    return kit.std({ color, roughness, map, normalMap, normalScale, roughnessMap });
  };
  const tunic = cloth(her ? 0x337561 : 0x395d79, wool), apron = cloth(her ? 0xd4ad72 : 0x986036, her ? linen : hide, her ? 0.95 : 0.68);
  const scarf = cloth(her ? 0xb03a31 : 0xb04b25, felt), flax = cloth(0xe5c694), leather = cloth(0x552f20, hide, 0.58);
  const hose = cloth(0x514236, wool), brass = kit.std({ color: 0xe0ae53, roughness: 0.44, metalness: 0.55 });
  const skin = handSkin(kit, spec.who);
  const j = buildHumanoid({ skin }, { shoulderW: her ? 0.193 : 0.236 });
  stripRig(j.root);
  const { root } = j;
  root.name = id;
  root.scale.setScalar(her ? 0.95 : 1.035);
  const head = yield* headSteps(j.head, kit, spec.who, spec);
  yield;
  buildNeck(j.neck, kit, spec.who, j.P.neckL, j.head);
  for (const hair of head.hair.slice(1)) hair.visible = false;
  if (her) {
    const bun = head.surface(Math.PI, 0.15, 24);
    part(shapes.sphere(0.063, 16, 12), cloth(0x622514), head.group).position.copy(bun);
    part(shapes.torus(0.049, 0.008, 6, 18), scarf, head.group).position.copy(bun).z -= 0.031;
  }
  // A bound straw brim with a field flower for Linnet. Hob wears a close wool cap.
  const hat = joint(head.group);
  hat.position.copy(head.surface(0, 0.56, 4));
  hat.position.z = 0;
  const crown = her ? cloth(0xd6ac60) : cloth(0x853d29, felt);
  const piping = cloth(her ? 0xe9c47a : 0xd79b50);
  const dark = cloth(her ? 0x204e40 : 0x25394b, wool);
  const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
  part(shapes.sphere(1, 24, 12).scale(0.116, 0.091, 0.128), crown, hat, 0, 0.019, 0);
  part(shapes.cylinder(0.117, 0.12, 0.033, 24).scale(1, 1, 1.12), her ? scarf : apron, hat);
  const seam = (r: number, y: number, thickness = 0.002) =>
    shapes.torus(r, thickness, 5, 36).rotateX(Math.PI / 2).scale(1, 1, 1.1).translate(0, y, 0);
  part(mergeGeometries([seam(0.119, 0.014), seam(0.121, -0.013)]), piping, hat);
  if (!her) {
    part(mergeGeometries(Array.from({ length: 6 }, (_, k) => {
      const a = k * Math.PI / 3;
      return cord(Array.from({ length: 7 }, (_, i) => {
        const t = i * Math.PI / 12;
        return V(0.117 * Math.cos(t) * Math.sin(a), 0.019 + 0.091 * Math.sin(t), 0.129 * Math.cos(t) * Math.cos(a));
      }), 0.002, false, 10);
    })), leather, hat);
    part(shapes.sphere(0.012, 10, 6), apron, hat, 0, 0.112);
    part(shapes.sphere(1, 20, 8).scale(0.106, 0.009, 0.061), crown, hat, 0, -0.015, 0.101);
  }
  if (her) {
    part(shapes.cylinder(0.188, 0.204, 0.016, 32).scale(1, 1, 1.04), crown, hat, 0, -0.021);
    part(mergeGeometries(Array.from({ length: 7 }, (_, i) => seam(0.13 + i * 0.01, -0.013, 0.0018).scale(1, 1, 0.945))), piping, hat);
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3;
      part(shapes.sphere(0.011, 7, 5), flax, hat, 0.081 + Math.cos(a) * 0.016, 0.01 + Math.sin(a) * 0.016, 0.104);
    }
    part(shapes.sphere(0.012, 8, 6), brass, hat, 0.081, 0.01, 0.112);
  }
  yield;
  const hands = { L: buildHand(j.handL, 1, skin, skin, 1, skin), R: buildHand(j.handR, -1, skin, skin, 1, skin) };
  bare(hands.L, true);
  bare(hands.R, true);
  yield;
  const w = her ? 0.178 : 0.209;
  // A fitted vest over a full linen shirt. The facing and buttons ride the upper torso.
  part(sleeve([[0.181, -0.065], [w * 0.89, 0.056], [w, 0.19], [w, 0.28]], 0.049, 4).scale(1, 1, 0.72), tunic, j.spine);
  part(sleeve([[w, -0.085], [w + 0.018, 0.023], [w + 0.028, 0.108], [w + 0.023, 0.18], [w - 0.011, 0.22],
    [0.098, 0.247], [0.062, 0.25]], 0.04, 3).scale(1, 1, her ? 0.73 : 0.68), tunic, j.chest);
  const front = her ? 0.153 : 0.164;
  const edges = [-1, 1].map(s => [V(s * 0.106, 0.223, 0.083), V(s * 0.082, 0.182, front - 0.015),
    V(s * 0.027, 0.067, front), V(s * 0.02, -0.05, front - 0.016)]);
  part(mergeGeometries(edges.map(row => cord(row, 0.016))), dark, j.chest);
  part(mergeGeometries(edges.map(row => cord(row, 0.003).translate(0, 0, 0.015))), piping, j.chest);
  part(mergeGeometries([0, 1, 2, 3].map(i => shapes.sphere(0.0095, 10, 7).translate(-0.017, 0.083 - 0.045 * i, front + 0.016 - i * 0.005))), brass, j.chest);
  part(sleeve([[0.25, -0.163], [0.236, -0.095], [0.218, -0.025], [w * 0.925, 0.122]], 0.09, 5).scale(1, 1, 0.78), tunic, j.hips);
  part(sleeve([[0.254, -0.161], [0.25, -0.145]], 0.09, 5).scale(1, 1, 0.79), dark, j.hips);
  part(sleeve([[0.213, 0.04], [0.199, 0.084], [0.198, 0.115]], 0.021, 3).scale(1, 1, 0.84), leather, j.hips);
  part(shapes.roundedBox(0.079, 0.063, 0.02, 2, 0.009), brass, j.hips, 0, 0.08, 0.174);
  part(shapes.roundedBox(0.056, 0.04, 0.021, 2, 0.005), leather, j.hips, 0, 0.08, 0.177);
  // Pleats follow the bell of the skirt. Bound edges and a repair pocket, with two rivets.
  const panel = (x: number, d: number, over = 0) => V(x * (0.146 + d * 0.036), 0.051 - d * (her ? 0.37 : 0.309) + 0.013 * x * x,
    0.18 + d * 0.067 - x * x * 0.053 + (0.003 + d * 0.009) * Math.sin(x * 13) + over);
  const row = (d: number, width = 1, over = 0) => Array.from({ length: 25 }, (_, i) => panel((i / 12 - 1) * width, d, over));
  part(rowsSurface(Array.from({ length: 12 }, (_, i) => row(1 - i / 11)), 3.5), apron, j.hips);
  part(rowsSurface([row(0.75, 0.57, 0.009), row(0.34, 0.57, 0.016)], 4), her ? dark : leather, j.hips);
  part(mergeGeometries([cord(row(0.96, 1, 0.003), 0.0045), cord(row(0.91, 1, 0.003), 0.002),
    cord(row(0.34, 0.57, 0.016), 0.004), ...[-1, 1].map(s => cord([panel(s, 0), panel(s, 0.5), panel(s, 1)], 0.004))]), piping, j.hips);
  for (const s of [-1, 1]) part(shapes.sphere(0.007, 8, 6), brass, j.hips).position.copy(panel(s * 0.51, 0.4, 0.019));
  const purse = joint(j.hips, -0.214, -0.026, 0.086);
  purse.rotation.y = -0.85;
  part(shapes.roundedBox(0.141, 0.145, 0.092, 3, 0.033), leather, purse);
  part(shapes.roundedBox(0.139, 0.074, 0.052, 3, 0.019), apron, purse, 0, 0.035, 0.032);
  part(shapes.sphere(0.012, 10, 6), brass, purse, 0, 0.017, 0.059);
  part(sleeve([[0.128, -0.023], [0.142, 0], [0.108, 0.025], [0.097, 0.058], [0.078, 0.069]], 0.16, 6), scarf, j.neck);
  part(shapes.sphere(1, 14, 8).scale(0.04, 0.034, 0.033), scarf, j.neck, 0.071, 0.008, 0.108);
  yield;
  for (const side of ['L', 'R'] as const) {
    const shoulder = j[`shoulder${side}`], elbow = j[`elbow${side}`];
    const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
    part(sleeve([[0.058, -0.28], [0.079, -0.24], [0.094, -0.214], [0.082, -0.19], [0.091, -0.17], [0.077, -0.125],
      [0.091, -0.08], [0.095, -0.014], [0.081, 0.045], [0.044, 0.073], [0, 0.079]], 0.086, 2), flax, shoulder);
    part(sleeve([[0.052, -0.277], [0.078, -0.274], [0.079, -0.255], [0.073, -0.249], [0.083, -0.235], [0.073, -0.226]], 0.041, 4), apron, shoulder);
    part(sleeve([[0.093, -0.088], [0.093, -0.075], [0.088, -0.06]], 0.062, 2), dark, shoulder);
    part(shapes.capsule(0.05, 0.071, 4, 12), skin, elbow, 0, 0.013);
    part(sleeve([[0.03, -0.284], [0.035, -0.22], [0.049, -0.134], [0.056, -0.068], [0.049, 0]], 0.018, 2), skin, elbow);
    part(sleeve([[0.04, -0.236], [0.042, -0.21]], 0.024, 7), leather, elbow);
    part(sleeve([[0.071, -0.48], [0.086, -0.398], [0.078, -0.36], [0.103, -0.222], [0.108, -0.087], [0.09, 0.024]], 0.067, 8), hose, thigh);
    part(shapes.capsule(0.073, 0.125, 6, 16), hose, knee, 0, -0.046);
    part(sleeve([[0.055, -0.46], [0.063, -0.32], [0.057, -0.29], [0.077, -0.19], [0.077, -0.088]], 0.044, 6), leather, knee);
    part(sleeve([[0.075, -0.159], [0.089, -0.113], [0.091, -0.097], [0.078, -0.078]], 0.02, 6), apron, knee);
    part(shapes.sphere(1, 18, 10).scale(0.072, 0.075, 0.144), leather, ankle, 0, -0.026, 0.052);
    part(shapes.roundedBox(0.14, 0.04, 0.269, 3, 0.018), hose, ankle, 0, -0.075, 0.051);
    yield;
  }
  const box = joint(root, 0, 1.122, 0.39);
  box.rotation.set(0.045, Math.PI, 0, 'YXZ');
  const wood = cloth(0xffdeb0, boards);
  const bucket = farmPail(j, wood, kit.std({ color: 0x71655a, metalness: 0.54, roughness: 0.46 }),
    kit.std({ color: 0x569fae, roughness: 0.16, metalness: 0.18, transparent: true, opacity: 0.74 }), her);
  part(shapes.box(0.48, 0.025, 0.32), wood, box, 0, -0.007);
  for (const s of [-1, 1]) {
    for (const y of [0.04, 0.117]) {
      part(shapes.box(0.48, 0.065, 0.018), wood, box, 0, y, s * 0.15);
      part(shapes.box(0.018, 0.065, 0.28), wood, box, s * 0.23, y);
    }
    for (const k of [-1, 1]) part(shapes.box(0.032, 0.15, 0.032), leather, box, s * 0.208, 0.074, k * 0.125);
  }
  const cabbage = cloth(0x788440);
  for (const x of [-0.142, 0, 0.142]) for (const z of [-0.065, 0.065]) {
    part(shapes.sphere(0.073, 10, 8), cabbage, box, x, 0.105, z);
  }
  const gait = new FolkGait(j), wrist = newGoal(), aim = new Vec3(), turn = new Quat(), size = new Vec3(0.48, 0.03, 0.32);
  wrist.board = null;
  return {
    root, joints: j, hand: j.handR,
    pose(dt, t, speed, chore, reach, reset) {
      if (reset) gait.place();
      resetPose(j);
      gait.advance(dt, speed);
      idle(j, t);
      gait.cycle();
      gait.standOrWalk(gait.stands(speed));
      gait.plant(dt, { x: speed * Math.sin(root.rotation.y), z: speed * Math.cos(root.rotation.y) });
      poseHand(hands.L, 0.37, 0.17);
      poseHand(hands.R, 0.37, 0.17);
      box.visible = chore === 'carry';
      if (bucket(chore, reach)) {
        poseHand(hands.L, 0.8, 0.68);
        poseHand(hands.R, 0.8, 0.68);
        return;
      }
      if (box.visible) {
        box.getWorldPosition(aim);
        box.getWorldQuaternion(turn);
        readingPose(j, hands, { at: aim, turn, reach: 1, read: 0, t, size, hand: 0 });
      } else if (chore === 'feed') {
        // Start at the grain purse and cast underhand, opening the fingers on release.
        j.spine.rotation.y = -0.22 + reach * 0.42;
        j.chest.rotation.x = 0.1 + 0.1 * reach;
        j.head.rotation.x = 0.29;
        j.shoulderR.rotation.set(-0.23 - 0.94 * reach, 0.1, -0.24 + 0.2 * reach);
        j.elbowR.rotation.x = -1.12 + 0.94 * reach;
        j.handR.rotation.y = 1.16;
        j.shoulderL.rotation.x = -0.17;
        poseHand(hands.R, 0.87 - 0.72 * reach, 0.35);
      } else if (chore === 'tend' && reach > 0) {
        root.localToWorld(aim.set(-0.16, 0.56, 0.55));
        wrist.wrist.copy(aim);
        wrist.fingers.set(0, -0.48, 1).transformDirection(root.matrixWorld);
        wrist.palm.set(0, -1, -0.48).transformDirection(root.matrixWorld);
        wrist.reach = 1;
        readingPose(j, hands, { at: aim, turn, reach, read: 0, t, size, hand: 0, hands: { R: wrist } });
        // Let the free arm hang under the shoulder as the torso bends forward.
        j.shoulderL.rotation.x -= j.spine.rotation.x + j.chest.rotation.x;
        j.shoulderL.rotation.z += 0.15 * reach;
      }
    },
  };
}
