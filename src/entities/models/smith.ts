// The blacksmith at the forge (world/places/forge.ts; his work is world/smithLife.ts'): broad and heavy in the arm, his
// head shaved, a full black beard drawn through a brass ring, in a rust red shirt with its sleeves torn off, a scorched
// leather apron to his shins on a wide belt, a thick glove on the hand that holds hot steel and a bracer on the one
// that swings the hammer. The heroes' rig, hands and head (a face of his own, face.ts `VARIANTS.smith`), dressed as the
// tavern's keeper is (keeper.ts), and walked by the same gait (folkGait.ts).
// What he holds is placed by his work, not by his hand: each fist is brought to the handle where it is (`HandOn`), so
// a hammer lands where it's sent and the hand is truly on it.
import {
  CanvasTexture, CatmullRom3, DoubleSide, Geometry, LitMaterial, type Material, mergeGeometries, Mesh, Node, Quat, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { cloth as clothMaps, leather as leatherMaps, oiled as oiledMaps, pbrMaterialMaps, wool as woolMaps } from '../../core/textures';
import { clamp, damp, lerp, smooth } from '../../util';
import { foot as bootFoot, sole as bootSole } from './boot';
import { FolkGait } from './folkGait';
import { bare, buildHand, fistAxisLocal, hold, poseHand } from './hands';
import { buildNeck, handSkin, type Head, headSteps, type HeadSpec } from './head';
import { LegCloth } from './legCloth';
import { cord, oval, rowsSurface, sleeve } from './merchant';
import { buildHumanoid, type Joints, reachArm, resetPose } from './rig';
import { stripRig } from './shapes';
import { built } from './steps';

/** his head: a face of his own, no hair but the shadow of it */
export const SMITH_HEAD: HeadSpec = { who: 'smith' };

/** his build: a head shorter than he is broad, thick through the chest and the arms */
const BUILD = {
  chestW: 0.235, chestD: 0.155, waistW: 0.19, hipW: 0.21, shoulderW: 0.262, upperR: 0.068, foreR: 0.054, neckL: 0.072,
};
/** how far each foot stands from his middle (m): a man braced over an anvil */
const STANCE = 0.16;
/** how far his wrist stands back from what he grips before it's solved (m, his own frame: aside, up, back) */
const WRIST_BACK = new Vec3(0.02, 0.05, -0.07);
/** how long a hand takes from one thing to the next (s) */
const REGRIP = 0.36;
/** how long it takes to come up from his side, or go back to it (s) */
const RAISE = 0.5;
/** how fast his body follows what's asked of it (1/s), and his gaze */
const BODY_EASE = 9, LOOK_EASE = 6;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A hand on a handle for the frame: where the handle is (world), the way it runs, how thick it is there. */
export interface HandOn { at: Vec3; dir: Vec3; r: number; /** what it's on: a hand on one thing goes to another, never jumps */ key?: string; /** the elbow's way out, 0 hanging by his side to 1 lifted level */ elbow?: number }

/** His body for the frame: his root's place and turn are set by his work beforehand. */
export interface SmithPose {
  /** the speed he walks at (m/s), and the velocity he's taken to (his root's parent's x and z) */
  speed: number; goal: { x: number; z: number };
  /** how far his trunk leans over (rad), turns (rad, to his left) and tips aside (rad), and how far his knees give (m) */
  lean: number; twist: number; tip: number; sink: number;
  /** what he looks at (world) */
  look: Vec3 | null;
  /** each hand on a handle, open and flat on a thing (`palm`), or hanging */
  left: HandOn | null; right: HandOn | null;
  /** how quickly his trunk follows (a share of `BODY_EASE`; the blow of a hammer is quicker than a turn) */
  brisk?: number;
}

export interface Smith {
  /** his root, which his work stands on the floor and turns */
  root: Node;
  pose(dt: number, p: SmithPose): void;
  /** put somewhere at once: his feet set under him there */
  placed(): void;
  /** where each fist closes now (world), the left's and the right's (a harness's) */
  fists(out: [Vec3, Vec3]): void;
  readonly joints: Joints;
}

/** The smith built whole (a harness's). */
export const buildSmith = (): Smith => built(smithSteps());

/** The smith, built a piece at a time (models/steps.ts). His head and hands are the heroes': build him once their workers
 *  have made them (`readyHead`, `readyFace`, `preloadHands`). */
export function* smithSteps(): Generator<void, Smith, undefined> {
  const kit = createKit(0xffb060);
  const tex = (maps: ReturnType<typeof woolMaps>, bumps = 1, times = 1) => {
    const m = pbrMaterialMaps(maps, times, bumps);
    return { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: m.normalScale };
  };
  const shirt = kit.rim({ color: 0x9c4a2e, roughness: 1, ...tex(clothMaps(), 1), side: DoubleSide }, 0xd07848, 0.25);
  const apron = kit.std({ color: 0xffffff, roughness: 0.8, ...tex(oiledMaps(), 0.7), map: scorched(), side: DoubleSide });
  const strap = kit.std({ color: 0x3c2518, roughness: 0.66, ...tex(leatherMaps(), 0.6), side: DoubleSide });
  const thread = kit.std({ color: 0xb89a70, roughness: 0.9 });
  const brass = kit.std({ color: 0xc99648, metalness: 0.7, roughness: 0.36 });
  const steel = kit.std({ color: 0xa8aeb6, metalness: 0.75, roughness: 0.38 });
  const trousers = kit.std({ color: 0x3a3632, roughness: 1, ...tex(woolMaps(), 1) });
  const boot = kit.std({ color: 0x33231a, roughness: 0.62, ...tex(leatherMaps(), 0.6, 3) });
  const sole = kit.std({ color: 0x15100c, roughness: 0.85 });
  const glove = kit.std({ color: 0x7c5432, roughness: 0.85, ...tex(leatherMaps(), 0.8, 2) });

  const j: Joints = buildHumanoid({ skin: shirt }, BUILD);
  stripRig(j.root);
  for (const [name, o] of Object.entries(j)) if (o instanceof Node && !o.name) o.name = `smith ${name}`;
  const P = j.P, hipY = j.hips.position.y;
  yield;
  const head: Head = yield* headSteps(j.head, kit, SMITH_HEAD.who, SMITH_HEAD);
  yield;
  buildNeck(j.neck, kit, 'smith', P.neckL, j.head);
  yield;
  const skin = handSkin(kit, 'smith');
  const handL = buildHand(j.handL, 1, glove, glove, 1.16), handR = buildHand(j.handR, -1, skin, skin, 1.12, skin);
  bare(handR, true);
  const arm = kit.rim({ color: (skin as LitMaterial).color.clone().multiplyScalar(0.95), roughness: 0.58 }, 0xb87850, 0.22);
  yield;
  const add = (geometry: Geometry, material: Material, on: Node, name: string, cast = true): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = `smith ${name}`;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    on.add(mesh);
    return mesh;
  };
  wearBeardRing(head, add, brass);
  const skirt = dress(j, add, { shirt, apron, strap, thread, brass, steel, trousers, boot, sole, glove, arm });
  yield;
  const apronCloth = new LegCloth(skirt.lap, skirt.cols, j.hips, [
    { from: j.thighL, to: j.kneeL, r: 0.122 }, { from: j.kneeL, to: j.ankleL, r: 0.09 },
    { from: j.thighR, to: j.kneeR, r: 0.122 }, { from: j.kneeR, to: j.ankleR, r: 0.09 },
  ]);
  for (const piece of skirt.sewn) {
    apronCloth.carry(piece);
    yield;
  }
  j.root.updateMatrixWorld(true);
  const gait = new FolkGait(j);

  // --- his pose, a frame at a time ---
  const eased = { lean: 0, twist: 0, tip: 0, sink: 0, yaw: 0, pitch: 0, gaze: 0 };
  /** each arm's share of its goal over the walk's swing, and its elbow's pole and the hold it last had */
  const arms = [handL, handR].map((h, i) => ({
    h, left: i === 0, weight: 0, last: null as HandOn | null, elbow: 0.4, key: '', moving: 0, off: new Vec3(), way: new Vec3(),
    shoulder: i ? j.shoulderR : j.shoulderL, joint: i ? j.elbowR : j.elbowL,
  }));
  const wrist = new Vec3(), at = new Vec3(), off = new Vec3(), pole = new Vec3(), local = new Vec3(), turn = new Quat();
  const swingS = new Quat(), swingE = new Quat();

  /** One arm to its handle: its fist closed round it and moved until the handle runs through the palm. */
  function reach(a: (typeof arms)[number], g: HandOn): void {
    const side = a.left ? 1 : -1;
    a.elbow += ((g.elbow ?? 0.4) - a.elbow) * 0.12;
    pole.set(side * (0.35 + a.elbow * 0.65), -0.75 + a.elbow * 0.75, -0.6).normalize();
    j.root.getWorldQuaternion(turn);
    wrist.copy(g.at).add(off.set(WRIST_BACK.x * side, WRIST_BACK.y, WRIST_BACK.z).applyQuaternion(turn));
    for (let pass = 0; pass < 5; pass++) {
      reachArm(a.shoulder, a.joint, P.upperL, P.foreL, j.chest.worldToLocal(local.copy(wrist)), pole, 1, 0.05);
      j.root.updateMatrixWorld(true);
      hold(a.h, g.dir, g.r);
      a.h.vis.updateWorldMatrix(true, false);
      a.h.vis.localToWorld(fistAxisLocal(a.h, g.r, at));
      wrist.add(off.subVectors(g.at, at));
    }
  }

  function pose(dt: number, p: SmithPose): void {
    resetPose(j);
    gait.advance(dt, p.speed);
    const rate = BODY_EASE * (p.brisk ?? 1);
    for (const k of ['lean', 'twist', 'tip', 'sink'] as const) eased[k] = damp(eased[k], p[k], rate, dt);
    j.hips.position.y = hipY;
    gait.cycle();
    j.shoulderL.rotation.z += 0.12;
    j.shoulderR.rotation.z -= 0.12;
    j.hips.position.y -= eased.sink;
    const standing = gait.stands(p.speed) && Math.hypot(p.goal.x, p.goal.z) < 0.2;
    // (a wide stance at his work, one foot a little ahead; walking, his feet where the gait puts them)
    if (standing) {
      gait.stance(0, STANCE, 0.07, 0.16);
      gait.stance(1, -STANCE, -0.05, -0.16);
    } else gait.standOrWalk(false);
    gait.plant(dt, p.goal);
    j.root.updateMatrixWorld(true);
    apronCloth.lay();
    j.spine.rotation.x += 0.03 + eased.lean * 0.62;
    j.spine.rotation.y += eased.twist * 0.45;
    j.spine.rotation.z += eased.tip * 0.6;
    j.chest.rotation.x += eased.lean * 0.38;
    j.chest.rotation.y += eased.twist * 0.55;
    j.chest.rotation.z += eased.tip * 0.4;
    j.root.updateMatrixWorld(true);
    // his eyes on his work: his neck and head take the way his trunk leaves
    eased.gaze = damp(eased.gaze, p.look ? 1 : 0, 5, dt);
    if (p.look) {
      j.neck.getWorldPosition(at);
      j.chest.worldToLocal(local.copy(p.look)).sub(j.chest.worldToLocal(at));
      local.y -= 0.12;
      eased.yaw = damp(eased.yaw, clamp(Math.atan2(local.x, Math.max(0.02, local.z)), -1.15, 1.15), LOOK_EASE, dt);
      eased.pitch = damp(eased.pitch, clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.75, 0.55), LOOK_EASE, dt);
    }
    j.neck.rotation.set(-eased.pitch * 0.3 * eased.gaze, eased.yaw * 0.3 * eased.gaze, 0);
    j.head.rotation.set(-eased.pitch * 0.5 * eased.gaze, eased.yaw * 0.6 * eased.gaze, 0);
    for (const eye of head.eyes) eye.rotation.set(-Math.min(0, eased.pitch) * 0.25 * eased.gaze, eased.yaw * 0.1 * eased.gaze, 0);
    j.root.updateMatrixWorld(true);
    for (const a of arms) {
      const goal = a.left ? p.left : p.right;
      a.weight = clamp(a.weight + (goal ? dt : -dt) / RAISE, 0, 1);
      if (goal) {
        // (on to another thing: carried there from where it was, in his own frame, over `REGRIP`)
        if (goal.key !== a.key && a.last && a.weight > 0.05) {
          j.root.worldToLocal(a.off.copy(a.last.at)).sub(j.root.worldToLocal(local.copy(goal.at)));
          a.way.copy(a.last.dir);
          a.moving = 1;
        }
        a.key = goal.key ?? '';
        a.moving = Math.max(0, a.moving - dt / REGRIP);
        const m = smooth(a.moving);
        a.last = { at: goal.at.clone(), dir: goal.dir.clone(), r: goal.r, elbow: goal.elbow };
        if (m > 0) {
          a.last.at.copy(j.root.localToWorld(j.root.worldToLocal(local.copy(goal.at)).addScaledVector(a.off, m)));
          // (the shorter way round to the new handle's: a fist takes a bar from either end)
          if (a.way.dot(goal.dir) < 0) a.way.negate();
          a.last.dir.lerp(a.way, m).normalize();
        }
      }
      const to = a.last, k = smooth(a.weight);
      if (!to || k <= 0) {
        a.last = null;
        poseHand(a.h, 0.42, 0.05, 0, 0, 0);
        continue;
      }
      swingS.copy(a.shoulder.quaternion);
      swingE.copy(a.joint.quaternion);
      reach(a, to);
      if (k < 1) {
        a.shoulder.quaternion.slerpQuaternions(swingS, a.shoulder.quaternion.clone(), k);
        a.joint.quaternion.slerpQuaternions(swingE, a.joint.quaternion.clone(), k);
        if (!goal) poseHand(a.h, 0.42, 0.05, 0, 0, 0);
      }
    }
    j.root.updateMatrixWorld(true);
  }

  return {
    root: j.root, pose, joints: j,
    placed() {
      gait.place();
      for (const a of arms) { a.weight = 0; a.last = null; }
    },
    fists(out) {
      for (const [i, a] of arms.entries()) {
        a.h.vis.updateWorldMatrix(true, false);
        a.h.vis.localToWorld(fistAxisLocal(a.h, 0.016, out[i]));
      }
    },
  };
}

/** The apron's hide: brown, darkened and pocked where sparks have landed on it, paler where it's worn. */
function scorched(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const cx = c.getContext('2d')!;
  cx.fillStyle = '#7d5334';
  cx.fillRect(0, 0, 128, 128);
  let seed = 7;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 220; k++) {
    const r = 1 + rnd() ** 3 * 13;
    cx.fillStyle = rnd() < 0.7 ? `rgba(38,22,13,${0.05 + rnd() * 0.1})` : `rgba(168,120,80,${0.04 + rnd() * 0.07})`;
    cx.beginPath();
    cx.arc(rnd() * 128, rnd() * 128, r, 0, 7);
    cx.fill();
  }
  for (let k = 0; k < 70; k++) {
    cx.fillStyle = `rgba(18,10,7,${0.35 + rnd() * 0.4})`;
    cx.beginPath();
    cx.arc(rnd() * 128, rnd() * 128, 0.5 + rnd() * 0.9, 0, 7);
    cx.fill();
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = 'repeat' as never;
  t.colorSpace = 'srgb' as never;
  return t;
}

/** The brass ring his beard is drawn through, and the braid under it. */
function wearBeardRing(head: Head, add: (g: Geometry, m: Material, on: Node, name: string, cast?: boolean) => Mesh, brass: Material): void {
  const tufts = head.beards[1], hair = tufts?.material as LitMaterial | undefined;
  if (!hair) return;
  const chin = head.surface(0, -0.62, 6), y = chin.y - 0.052, z = chin.z - 0.004;
  add(shapes.torus(0.0165, 0.0055, 8, 18).rotateX(Math.PI / 2 - 0.18), brass, head.group, 'beard ring').position.set(0, y, z);
  const strand = new LitMaterial({ color: hair.color.clone().multiplyScalar(0.7), roughness: 0.9 }), knots: Geometry[] = [];
  for (let k = 0; k < 5; k++) {
    const r = 0.0165 - k * 0.0018;
    knots.push(shapes.sphere(1, 10, 7).scale(r, 0.013, r * 0.86).translate((k % 2 ? 1 : -1) * 0.0022, 0.03 - k * 0.0165, 0));
  }
  add(mergeGeometries(knots), strand, head.group, 'beard braid').position.set(0, y - 0.004, z);
}

interface Cloths {
  shirt: Material; apron: Material; strap: Material; thread: Material; brass: Material; steel: Material; trousers: Material;
  boot: Material; sole: Material; glove: Material; arm: Material;
}

/** A bare arm's muscle: a lathe through `profile` ([radius, y]) flattened a little, fuller on the side `belly` tells. */
function muscle(profile: [number, number][], belly: (x: number, y: number, z: number) => number): Geometry {
  const g = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 22), at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), k = belly(x, y, z);
    at.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A sleeve's low edge torn: its foot's points drawn up and down round it. */
function torn(g: Geometry, seed: number): Geometry {
  const at = g.attributes.position;
  let foot = 0;
  for (let i = 0; i < at.count; i++) foot = Math.min(foot, at.getY(i));
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getX(i), at.getZ(i)), low = Math.max(0, 1 - (at.getY(i) - foot) / 0.03);
    at.setY(i, at.getY(i) - low * (0.012 * Math.sin(a * 4 + seed) + 0.009 * Math.sin(a * 9 + seed * 2)));
  }
  g.computeVertexNormals();
  return g;
}

/** His clothes on the rig. Returns the apron's skirt, its columns and what's sewn on it. */
function dress(j: Joints, add: (g: Geometry, m: Material, on: Node, name: string, cast?: boolean) => Mesh, M: Cloths): { lap: Mesh; cols: number; sewn: Mesh[] } {
  const N = 40;
  type Row = readonly [number, number, number, number, number];
  const ring = ([y, w, d, fold, belly]: Row, seed: number, grow = 0): Vec3[] => Array.from({ length: N + 1 }, (_, i) => {
    const a = (i / N) * Math.PI * 2, [x, z] = oval(a, w + grow, d + grow);
    const f = 1 + fold * (Math.sin(a * 7 + seed) * 0.6 + Math.sin(a * 12 + seed * 2) * 0.4) * (0.6 + 0.4 * Math.cos(a));
    return V(x * f, y, z * f + belly * Math.max(0, Math.cos(a)) ** 2);
  });
  // --- the shirt: broad over the chest, open at the throat, gathered into the belt ---
  const chest: Row[] = [
    [-0.12, 0.214, 0.178, 0.016, 0.035], [-0.02, 0.228, 0.178, 0.012, 0.03], [0.07, 0.24, 0.17, 0.008, 0.02], [0.14, 0.246, 0.158, 0.006, 0.006],
    [0.19, 0.24, 0.142, 0.004, 0], [0.222, 0.212, 0.124, 0.002, 0], [0.246, 0.164, 0.104, 0, 0], [0.262, 0.112, 0.088, 0, 0], [0.276, 0.084, 0.078, 0, 0],
  ];
  const waist: Row[] = [
    [-0.12, 0.2, 0.166, 0.03, 0.03], [-0.05, 0.212, 0.18, 0.024, 0.045], [0.04, 0.212, 0.18, 0.018, 0.05], [0.12, 0.212, 0.178, 0.014, 0.042], [0.2, 0.21, 0.172, 0.01, 0.035],
  ];
  add(rowsSurface(chest.map((r) => ring(r, 1.1)), 1.6), M.shirt, j.chest, 'shirt');
  add(rowsSurface(waist.map((r) => ring(r, 2.4)), 1.6), M.shirt, j.spine, 'shirt waist');
  add(rowsSurface([[0.262, 0.114, 0.09, 0, 0], [0.282, 0.092, 0.084, 0, 0], [0.288, 0.086, 0.08, 0, 0], [0.28, 0.08, 0.075, 0, 0]].map((r) => ring(r as unknown as Row, 0)), 2), M.shirt, j.chest, 'neckband');
  /** a point `lift` out from the body's front at (x, y) of the chest's frame */
  const onChest = (x: number, y: number, lift: number, back = false): Vec3 => {
    const k = Math.max(1, chest.findIndex((r) => r[0] >= y)), lo = chest[k - 1], hi = chest[k], t = clamp((y - lo[0]) / (hi[0] - lo[0]), 0, 1);
    const w = lerp(lo[1], hi[1], t), d = lerp(lo[2], hi[2], t), a = Math.asin(clamp(Math.abs(x) / w, 0, 1) ** 1.2), [, z] = oval(a, w, d);
    return V(x, y, back ? -z - lift : z + lerp(lo[4], hi[4], t) * Math.cos(a) ** 2 + lift);
  };
  // --- the apron: a bib from collarbone to belt, its top edge rolled, straps crossed at his back; the skirt from the belt ---
  const bib = Array.from({ length: 9 }, (_, k) => {
    const y = lerp(-0.13, 0.175, k / 8), half = lerp(0.19, 0.125, smooth(k / 8));
    return Array.from({ length: 15 }, (_, i) => onChest(half * (i / 7 - 1), y, 0.016 + 0.002 * Math.cos(i * 1.7 + k)));
  });
  add(rowsSurface(bib, 2.2), M.apron, j.chest, 'apron bib');
  // (its foot on his waist, down behind the belt, so nothing of the shirt shows between the bib and the skirt)
  const low = Array.from({ length: 5 }, (_, k) => {
    const y = lerp(-0.06, 0.17, k / 4);
    return Array.from({ length: 15 }, (_, i) => {
      const x = 0.193 * (i / 7 - 1), a = Math.asin(clamp(Math.abs(x) / 0.214, 0, 1) ** 1.2), [, z] = oval(a, 0.214, 0.181);
      return V(x, y, z + 0.046 * Math.cos(a) ** 2 + 0.014);
    });
  });
  add(rowsSurface(low, 2.2), M.apron, j.spine, 'apron waist');
  add(mergeGeometries([cord(bib[8].map((p) => p.clone().add(V(0, 0.002, 0.002))), 0.0055, false, 30),
    ...[0, 14].map((i) => cord(bib.map((row) => row[i].clone()), 0.004, false, 24))]), M.strap, j.chest, 'apron edge');
  const straps: Geometry[] = [], studs: Geometry[] = [];
  for (const s of [-1, 1]) {
    const path = new CatmullRom3([
      onChest(s * 0.108, 0.15, 0.024), onChest(s * 0.113, 0.19, 0.022), V(s * 0.12, 0.236, 0.092), V(s * 0.122, 0.264, 0.03), V(s * 0.118, 0.262, -0.045),
      V(s * 0.108, 0.226, -0.112), onChest(s * 0.07, 0.15, 0.012, true), onChest(0, 0.06, 0.013 + (s > 0 ? 0.004 : 0), true), onChest(-s * 0.09, -0.04, 0.012, true), onChest(-s * 0.15, -0.115, 0.012, true),
    ]);
    const rows: Vec3[][] = [];
    for (let k = 0; k <= 36; k++) {
      const p = path.getPointAt(k / 36), along = path.getTangentAt(k / 36), out = V(p.x * 0.25, Math.abs(p.z) < 0.1 ? 0.6 : 0.05, p.z).normalize(), side = new Vec3().crossVectors(along, out).normalize();
      rows.push([-1, -0.5, 0, 0.5, 1].map((u) => p.clone().addScaledVector(side, u * 0.017).addScaledVector(out, 0.003 * (1 - u * u))));
    }
    straps.push(rowsSurface(rows, 3));
    studs.push(shapes.torus(0.017, 0.0036, 6, 16).translate(0, 0, 0).rotateX(-0.1).translate(s * 0.111, 0.158, onChest(s * 0.108, 0.158, 0.028).z),
      shapes.sphere(0.0065, 8, 6).scale(1, 1, 0.5).translate(s * 0.108, 0.128, onChest(s * 0.108, 0.128, 0.021).z));
  }
  add(mergeGeometries(straps), M.strap, j.chest, 'apron straps');
  add(mergeGeometries(studs), M.brass, j.chest, 'apron rings', false);
  const cols = 13, at = (t: number, i: number): Vec3 => {
    const y = lerp(-0.7, 0.07, t), half = lerp(0.25, 0.205, t), x = lerp(-half, half, i / (cols - 1)), w = lerp(0.27, 0.226, t), d = lerp(0.215, 0.19, t);
    const a = Math.asin(clamp(x / (w + 0.01), -1, 1)), [, z] = oval(a, w, d);
    return V(x, y + 0.012 * Math.sin(i * 2.3) * (1 - t), z + lerp(0.018, 0.042, t) * Math.cos(a) ** 2 + 0.02 + 0.009 * Math.sin(i * 1.7 + t * 8) * (1 - t));
  };
  const lap = add(rowsSurface(Array.from({ length: 14 }, (_, k) => Array.from({ length: cols }, (_, i) => at(k / 13, i))), 2.2), M.apron, j.hips, 'apron skirt');
  const sewn: Mesh[] = [];
  const edge = [...Array.from({ length: 12 }, (_, k) => at(1 - k / 12, 0.15)), ...Array.from({ length: cols - 2 }, (_, i) => at(0.012, i + 1)), ...Array.from({ length: 12 }, (_, k) => at((k + 1) / 12, cols - 1.15))];
  sewn.push(add(cord(edge.map((p) => p.add(V(0, 0, 0.003))), 0.0035, false, 90), M.strap, j.hips, 'apron hem', false));
  const patch = Array.from({ length: 4 }, (_, k) => Array.from({ length: 5 }, (_, i) => at(lerp(0.2, 0.36, k / 3), 2 + i).add(V(0, 0, 0.005))));
  sewn.push(add(rowsSurface(patch, 3), M.strap, j.hips, 'apron patch', false));
  sewn.push(add(cord([patch[0][0], patch[0][2], patch[0][4], patch[2][4], patch[3][4], patch[3][2], patch[3][0], patch[1][0], patch[0][0]].map((p) => p.clone().add(V(0, 0, 0.002))), 0.0016, false, 40), M.thread, j.hips, 'apron patch stitching', false));
  // --- the belt: wide, a square brass buckle, a punch and a small hammer hung at his left hip ---
  const belt = [[-0.05, 0.224, 0.196, 0, 0.05], [-0.046, 0.23, 0.202, 0, 0.052], [0.012, 0.23, 0.202, 0, 0.056], [0.016, 0.224, 0.196, 0, 0.056]] as const;
  add(rowsSurface(belt.map((r) => ring(r, 0)), 3), M.strap, j.spine, 'belt');
  const buckle: Geometry[] = [], front = 0.262;
  for (const [w, h, x, y] of [[0.078, 0.01, 0, 0.026], [0.078, 0.01, 0, -0.026], [0.01, 0.062, -0.034, 0], [0.01, 0.062, 0.034, 0], [0.036, 0.007, 0.012, 0]] as const) buckle.push(shapes.box(w, h, 0.01).translate(x, y - 0.017, front));
  add(mergeGeometries(buckle), M.brass, j.spine, 'buckle', false);
  const tools: Geometry[] = [shapes.cylinder(0.008, 0.008, 0.2, 8).translate(0.236, -0.12, 0.05), shapes.box(0.034, 0.036, 0.095).translate(0.238, -0.012, 0.05), shapes.cylinder(0.007, 0.004, 0.15, 8).translate(0.225, -0.09, 0.105)];
  add(mergeGeometries(tools), M.steel, j.spine, 'belt tools', false);
  add(shapes.torus(0.028, 0.006, 6, 12).rotateY(Math.PI / 2).translate(0.234, -0.05, 0.05), M.strap, j.spine, 'belt loop', false);
  // --- trousers and boots, the boots' tops strapped ---
  add(rowsSurface([0, 1, 2, 3, 4].map((k) => ring([lerp(-0.12, 0.08, k / 4), lerp(0.226, 0.214, k / 4), 0.186, 0.014, 0.022], 5.1)), 1.4), M.trousers, j.hips, 'seat');
  const shin = j.P.shinL, thigh = j.P.thighL;
  for (const [t, k, a, s] of [[j.thighL, j.kneeL, j.ankleL, 1], [j.thighR, j.kneeR, j.ankleR, -1]] as const) {
    add(sleeve([[0.086, -thigh - 0.03], [0.094, -0.32], [0.101, -0.16], [0.106, 0.02]], 0.05, 1 + s), M.trousers, t, 'trouser thigh');
    add(sleeve([[0.07, -0.27], [0.078, -0.22], [0.08, -0.14], [0.08, -0.04], [0.084, 0.05]], 0.06, 3 + s), M.trousers, k, 'trouser shin');
    add(sleeve([[0.052, -shin - 0.03], [0.058, -shin + 0.01], [0.062, -shin + 0.07], [0.07, -0.29], [0.078, -0.22], [0.083, -0.2], [0.084, -0.185], [0.076, -0.18]], 0.018, 15 + s), M.boot, k, 'boot shaft');
    for (const y of [-0.24, -0.345]) add(shapes.torus(y > -0.3 ? 0.079 : 0.068, 0.0075, 6, 20).rotateX(Math.PI / 2).scale(1, 0.7, 1.02), M.strap, k, 'boot strap', false).position.y = y;
    add(shapes.box(0.012, 0.028, 0.026), M.brass, k, 'boot buckle', false).position.set(s * 0.082, -0.24, 0.012);
    add(bootFoot().scale(1.1, 1.08, 1.06), M.boot, a, 'boot foot');
    add(bootSole(-0.008, 0, 1, 0.024).scale(1.1, 1, 1.06), M.sole, a, 'boot sole');
  }
  // --- the arms: the shirt's sleeves torn off at the shoulder, his own muscle below; a bracer on his right, the glove's cuff
  // on his left ---
  for (const [shoulder, elbow, s] of [[j.shoulderL, j.elbowL, 1], [j.shoulderR, j.elbowR, -1]] as const) {
    add(torn(sleeve([[0.072, -0.062], [0.079, -0.066], [0.081, -0.05], [0.083, -0.02], [0.083, 0.008], [0.078, 0.034], [0.063, 0.054], [0.036, 0.067], [0.0005, 0.072]], 0.05, 5 + s), 3 + s), M.shirt, shoulder, 'sleeve');
    add(muscle([[0.0005, -0.35], [0.03, -0.344], [0.049, -0.326], [0.054, -0.3], [0.055, -0.27], [0.062, -0.22], [0.0685, -0.165], [0.0715, -0.12], [0.0765, -0.07], [0.077, -0.03], [0.07, 0.01]],
      (_x, y, z) => 1 + 0.12 * Math.exp(-(((y + 0.165) / 0.055) ** 2)) * Math.max(0, z / 0.07) + 0.06 * Math.exp(-(((y + 0.13) / 0.06) ** 2)) * Math.max(0, -z / 0.07)), M.arm, shoulder, 'upper arm');
    const wristY = -j.P.foreL;
    add(muscle([[0.02, wristY - 0.02], [0.032, wristY - 0.006], [0.034, wristY + 0.016], [0.037, wristY * 0.8], [0.047, wristY * 0.6], [0.057, wristY * 0.4], [0.0615, wristY * 0.26], [0.058, -0.035], [0.055, 0], [0.053, 0.026], [0.042, 0.045], [0.022, 0.056], [0.0005, 0.06]],
      (x, y) => 1 + 0.1 * Math.exp(-(((y - wristY * 0.3) / 0.05) ** 2)) * Math.max(0, (s * x) / 0.05)), M.arm, elbow, 'forearm');
    if (s < 0) {
      add(sleeve([[0.04, wristY + 0.018], [0.0445, wristY + 0.016], [0.047, wristY * 0.78], [0.056, wristY * 0.58], [0.0635, wristY * 0.43], [0.059, wristY * 0.42]], 0.008, 31), M.strap, elbow, 'bracer');
      for (const k of [0.5, 0.66, 0.84]) add(shapes.torus(lerp(0.0606, 0.0455, (k - 0.5) / 0.34) + 0.001, 0.003, 5, 20).rotateX(Math.PI / 2), M.brass, elbow, 'bracer band', false).position.y = wristY * k;
    } else {
      add(sleeve([[0.038, wristY - 0.004], [0.044, wristY + 0.004], [0.05, wristY * 0.82], [0.066, wristY * 0.6], [0.073, wristY * 0.52], [0.068, wristY * 0.515]], 0.03, 33), M.glove, elbow, 'glove cuff');
      add(shapes.torus(0.0715, 0.004, 5, 20).rotateX(Math.PI / 2), M.strap, elbow, 'glove welt', false).position.y = wristY * 0.52;
    }
  }
  return { lap, cols, sewn };
}
