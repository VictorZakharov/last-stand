// Linnet and Hob on the village gait. The book carrier's two palms support the produce box, and the same
// standing reach used for low shelves puts a hand among the leaves or down to scatter feed.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { readyFace, cloth as linen, wood as boards, pbrMaterialMaps } from '../../core/textures';
import type { Chore, Worker } from '../../data/farmLife';
import type { Supper } from '../../data/farmSupper';
import { buildHumanoid, idle, joint, part, reachArm, resetPose, type Joints } from './rig';
import { stripRig } from './shapes';
import { asleepPose, quilt } from './bedtime';
import type { BedMotion } from '../../world/cottageBed';
import { plantByBed, riseFromBed } from '../../world/riseFromBed';
import { bare, buildHand, poseHand } from './hands';
import { bareForearm } from './farmForearm';
import { buildNeck, handSkin, headSteps, readyHead, type HeadSpec } from './head';
import { workWear } from './farmWear';
import { FolkGait } from './folkGait';
import { footShape } from './ik';
import { VILLAGE_WALK, villageStride } from './villageStride';
import type { Crossing } from '../../world/neighbourDoors';
import { farmPail } from './farmPail';
import { farmCup } from './farmCup';
import { farmGuest } from './farmGuest';
import { readingPose } from './readPose';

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
  cup: ReturnType<typeof farmCup>;
  left: ReturnType<typeof buildHand>;
  right: ReturnType<typeof buildHand>;
  hat: Node;
  sleep(t: number, change?: BedMotion, dt?: number): void;
  pose(dt: number, t: number, speed: number, chore: Chore, reach: number, reset: boolean, supper?: Supper, door?: Crossing,
    nearBed?: number): void;
}

export function* farmBody(id: Worker): Generator<void, FarmBody, undefined> {
  const her = id === 'marketGardener', spec = HEADS[id];
  const kit = createKit(0xffcd8e);
  const cloth = (color: number, weave = linen, roughness = 0.91) => {
    const { map, normalMap, normalScale, roughnessMap } = pbrMaterialMaps(weave(), 1, 0.95);
    return kit.std({ color, roughness, map, normalMap, normalScale, roughnessMap });
  };
  const skin = handSkin(kit, spec.who);
  const j = buildHumanoid({ skin }, { shoulderW: her ? 0.193 : 0.236 });
  stripRig(j.root);
  const { root } = j;
  root.name = id;
  root.scale.setScalar(her ? 0.95 : 1.035);
  const head = yield* headSteps(j.head, kit, spec.who, spec);
  yield;
  buildNeck(j.neck, kit, spec.who, j.P.neckL, j.head);
  for (const h of head.hair.slice(1)) h.visible = false;
  const scale = her ? 0.9 : 0.98;
  const hands = { L: buildHand(j.handL, 1, skin, skin, scale, skin), R: buildHand(j.handR, -1, skin, skin, scale, skin) };
  bare(hands.L, true);
  bare(hands.R, true);
  yield;
  const { hat, drape, hide: leather } = yield* workWear(j, head, kit, her, hands);
  const left = bareForearm(j.shoulderL, j.elbowL, j.handL, hands.L, j.P.foreL, skin);
  const right = bareForearm(j.shoulderR, j.elbowR, j.handR, hands.R, j.P.foreL, skin);
  yield;
  const box = joint(root, 0, 1.122, 0.39);
  box.rotation.set(0.045, Math.PI, 0, 'YXZ');
  const wood = cloth(0xffdeb0, boards);
  const bucket = farmPail(j, wood, kit.std({ color: 0x71655a, metalness: 0.54, roughness: 0.46 }), her, hands);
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
  const gait = new FolkGait(j, footShape(j.ankleL, j.root), VILLAGE_WALK);
  const pole = new Vec3(), aim = new Vec3(), turn = new Quat(), size = new Vec3(0.48, 0.03, 0.32);
  const hanging = new Quat(), relaxed = new Quat();
  // Start the reach from the actual pose, including any remaining walk swing.
  function workArm(left: boolean, weight: number) {
    const arm = left ? j.shoulderL : j.shoulderR, fore = left ? j.elbowL : j.elbowR;
    hanging.copy(arm.quaternion);
    relaxed.copy(fore.quaternion);
    reachArm(arm, fore, j.P.upperL, j.P.foreL, j.chest.worldToLocal(root.localToWorld(aim)),
      pole.set(left ? 0.66 : -0.66, -1, -0.27), 1, 0.035);
    arm.quaternion.slerp(hanging, 1 - weight);
    fore.quaternion.slerp(relaxed, 1 - weight);
  }
  const cup = farmCup(j, kit, hands.R, head, her);
  const guest = farmGuest(j, her, head, spec.who, hat, cup, hands.L);
  const cover = quilt(root, cloth(her ? 0x47614c : 0x924326), cloth(0xe6c48c));
  const sleeper = { id, j, cover, left: hands.L, right: hands.R, drape };
  let inBed = false;
  return {
    root, joints: j, hand: j.handR, cup, hat, left: hands.L, right: hands.R,
    sleep(t, change, dt = 0) {
      if (!inBed) {
        inBed = true;
        guest(undefined, t);
        bucket('look', 0);
        box.visible = hat.visible = false;
      }
      for (const eye of head.eyes) eye.visible = !!change && change.t > 0.38;
      if (change) riseFromBed(sleeper, change, dt, t);
      else {
        if (drape) drape.mesh.visible = false;
        cover.scale.setScalar(1);
        cover.rotation.set(0, 0, 0);
        poseHand(hands.L, 0.28, 0.12);
        poseHand(hands.R, 0.31, 0.12);
        asleepPose(j, cover, t);
      }
      left.bend();
      right.bend();
    },
    pose(dt, t, speed, chore, reach, reset, supper, door, nearBed) {
      if (inBed) {
        inBed = false;
        reset = true;
        cover.visible = false;
        hat.visible = true;
        if (drape) drape.mesh.visible = true;
        for (const eye of head.eyes) eye.visible = true;
      }
      if (reset) gait.place();
      resetPose(j);
      gait.advance(dt, speed);
      idle(j, t + (her ? 0 : 1.4), 1 - gait.amt);
      gait.cycle();
      villageStride(j, gait, id, chore === 'carry' || chore === 'empty' || chore === 'full');
      gait.standOrWalk(gait.stands(speed));
      gait.plant(dt, { x: speed * Math.sin(root.rotation.y), z: speed * Math.cos(root.rotation.y) });
      if (nearBed) plantByBed(j, nearBed);
      poseHand(hands.L, 0.37, 0.17);
      poseHand(hands.R, 0.37, 0.17);
      box.visible = chore === 'carry';
      bucket(chore, reach, t);
      guest(supper, t);
      if (!supper) hat.visible = nearBed === undefined;
      if (box.visible) {
        box.position.x = 0.012 * gait.armSwing(1.38);
        box.position.y = 1.122 + 0.53 * j.body.position.y;
        box.rotation.z = 0.017 * gait.armSwing(1.8);
        box.getWorldPosition(aim);
        box.getWorldQuaternion(turn);
        readingPose(j, hands, { at: aim, turn, reach: 1, read: 0, t, size, hand: 0 });
      } else if (door) {
        // Track the latch only while it is ahead of the shoulder. The same
        // hand eases back into the gait as the body goes past the open leaf.
        j.spine.rotation.x += 0.21 * door.open;
        j.head.rotation.x += 0.13 * door.open;
        root.worldToLocal(root.parent!.localToWorld(aim.set(door.x, door.y, door.z)));
        const grip = door.grip * Math.min(1, Math.max(0, (aim.z + 0.08) / 0.34));
        if (grip > 0) {
          const arm = door.left ? j.shoulderL : j.shoulderR, fore = door.left ? j.elbowL : j.elbowR;
          const hand = door.left ? j.handL : j.handR;
          j.chest.worldToLocal(root.localToWorld(aim));
          j.chest.worldToLocal(hand.getWorldPosition(pole));
          aim.lerp(pole, 1 - grip);
          reachArm(arm, fore, j.P.upperL, j.P.foreL, aim, pole.set(door.left ? 0.62 : -0.62, -1, -0.23), 1, 0.025);
          poseHand(door.left ? hands.L : hands.R, 0.35 + 0.42 * grip, 0.2);
        }
      } else if (chore === 'feed') {
        // Start at the grain purse and cast underhand, opening the fingers on release.
        const cast = Math.min(1, reach * 2.7);
        const arc = Math.sin(Math.PI * reach);
        j.spine.rotation.y += -0.07 * cast + 0.23 * reach;
        j.chest.rotation.x += 0.11 * reach;
        j.head.rotation.x += 0.17 * cast - 0.074 * reach;
        j.head.rotation.y -= 0.14 * arc;
        aim.set(-0.291 + 0.11 * reach, 0.965 + 0.162 * reach - 0.092 * arc, 0.112 + 0.38 * reach);
        workArm(false, cast);
        j.handR.rotation.y = 0.36 * cast + 0.48 * reach;
        poseHand(hands.R, 0.37 + 0.4 * cast - 0.64 * Math.max(0, (reach - 0.54) / 0.46), 0.22);
      } else if (chore === 'tend' && reach > 0) {
        // Bend from the hips. Brace the left palm against the thigh and pinch a leaf with the right.
        j.spine.rotation.x += 0.72 * reach;
        j.chest.rotation.x += 0.38 * reach;
        j.head.rotation.x += 0.24 * Math.min(1, reach * 3) - 0.29 * reach;
        j.chest.rotation.y -= 0.12 * reach;
        j.head.rotation.y -= 0.1 * reach;
        aim.set(0.17, 0.723, 0.14);
        workArm(true, Math.min(1, reach * 1.8));
        const pluck = Math.max(0, (reach - 0.84) / 0.16);
        aim.set(-0.158 + 0.04 * pluck, 0.75 - 0.213 * reach + 0.027 * pluck, 0.24 + 0.333 * reach);
        workArm(false, reach);
        poseHand(hands.R, 0.37 - 0.17 * reach + 0.52 * pluck, 0.14);
      }
      drape?.(dt, t, speed);
      // The cup turns the visible palm on the hand joint. Finish both wrist skins
      // after the final arm and finger solve, including the pail and crate.
      left.bend();
      right.bend();
    },
  };
}
