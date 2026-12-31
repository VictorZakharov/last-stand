// Procedural humanoid rig: a hierarchy of joint Groups with primitive meshes,
// plus reusable procedural animation helpers. Forward is +Z, left is +X.
import { Box3, Euler, Geometry, Mat4, Material, Mesh, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clampAnkle, clampAnkleRoll, ROM, ROM_ON } from './anatomy';
import type { LegIK } from './ik';
import { HALL_TOE, type HallStride } from '../hallSteps';
import { groundHeight, reliefNow, upperFloor } from '../../world/ground';
import { tunable } from '../../core/tuning';
import { armSwayOf, type ArmSway } from './armSway';
import type { RunForm } from './runForm';

export function part(geo: Geometry, mat: Material, parent: Node, x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Frees the geometry of everything under `root` (a model's dispose), but `keep` and what a build shares with the next
 *  one (`userData.shared`: a hero's head, a creature's sculpt). */
export function disposeGeometries(root: Node, keep?: Geometry): void {
  root.traverse((o) => {
    const geo = (o as Mesh).geometry;
    if (geo && geo !== keep && !geo.userData.shared) geo.dispose();
  });
}

export function joint(parent: Node, x = 0, y = 0, z = 0): Node {
  const g = new Node();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const capsule = (r: number, len: number) => shapes.capsule(r, Math.max(0.001, len - r * 2), 4, 10);

export const DEFAULT_PROPORTIONS = {
  hipY: 0.95, hipW: 0.2,
  thighL: 0.46, shinL: 0.44, thighR: 0.085, shinR: 0.065,
  torsoL: 0.5, chestW: 0.2, chestD: 0.13, waistW: 0.15,
  shoulderW: 0.23, shoulderY: 0.36, upperL: 0.3, foreL: 0.27, upperR: 0.055, foreR: 0.045, handR: 0.05,
  neckL: 0.1, headR: 0.12,
};
export type Proportions = typeof DEFAULT_PROPORTIONS;

export type BodyPart = 'skin' | 'torso' | 'legs' | 'feet' | 'arms' | 'hands';

/** Named joints of a humanoid. L = +X (character's left), R = -X. */
export interface Joints {
  P: Proportions;
  root: Node; body: Node; hips: Node; spine: Node; chest: Node; chestMesh: Mesh;
  neck: Node; head: Node;
  thighL: Node; kneeL: Node; ankleL: Node;
  thighR: Node; kneeR: Node; ankleR: Node;
  shoulderL: Node; elbowL: Node; handL: Node;
  shoulderR: Node; elbowR: Node; handR: Node;
}

/**
 * Build a humanoid. `M` maps body parts to materials (missing entries fall back
 * to `skin`). `overrides` tweak the default proportions. For a body dressed entirely
 * in its own meshes, `bare` skips the temporary primitives normally removed by stripRig.
 */
export function buildHumanoid(M: Partial<Record<BodyPart, Material>> & { skin: Material }, overrides: Partial<Proportions> = {}, bare = false): Joints {
  const P: Proportions = { ...DEFAULT_PROPORTIONS, ...overrides };
  const mat = (k: BodyPart) => M[k] ?? M.skin;
  const root = new Node();
  const body = joint(root);
  const hips = joint(body, 0, P.hipY, 0);
  if (!bare) part(shapes.sphere(1, 16, 12).scale(P.hipW * 0.95, 0.12, P.chestD * 0.95), mat('legs'), hips, 0, 0.02, 0);

  const leg = (s: number) => {
    const thigh = joint(hips, s * P.hipW * 0.55, -0.02, 0);
    if (!bare) part(capsule(P.thighR, P.thighL), mat('legs'), thigh, 0, -P.thighL / 2, 0);
    const knee = joint(thigh, 0, -P.thighL, 0);
    if (!bare) part(capsule(P.shinR, P.shinL), mat('legs'), knee, 0, -P.shinL / 2, 0);
    const ankle = joint(knee, 0, -P.shinL, 0);
    if (!bare) part(shapes.box(P.shinR * 1.9, P.shinR * 1.2, P.shinR * 4.2), mat('feet'), ankle, 0, -P.shinR * 0.5, P.shinR * 1.1);
    return { thigh, knee, ankle };
  };
  const legL = leg(1), legR = leg(-1);

  const spine = joint(hips, 0, 0.06, 0);
  if (!bare) part(shapes.sphere(1, 16, 12).scale(P.waistW, P.torsoL * 0.35, P.chestD * 0.9), mat('torso'), spine, 0, P.torsoL * 0.2, 0);
  const chest = joint(spine, 0, P.torsoL * 0.45, 0);
  const chestMesh = bare ? new Mesh(new Geometry(), M.skin) : part(shapes.sphere(1, 20, 14).scale(P.chestW, P.torsoL * 0.42, P.chestD), mat('torso'), chest, 0, P.torsoL * 0.12, 0);
  const neck = joint(chest, 0, P.torsoL * 0.5, 0);
  if (!bare) part(capsule(P.headR * 0.42, P.neckL + 0.06), mat('skin'), neck, 0, P.neckL * 0.4, 0);
  const head = joint(neck, 0, P.neckL, 0);

  const arm = (s: number) => {
    const shoulder = joint(chest, s * P.shoulderW, P.torsoL * P.shoulderY, 0);
    // (where it sits with the shoulder girdle at rest: the girdle slides it, anatomy.ts `girdlePlace`)
    shoulder.userData.rest = shoulder.position.clone();
    if (!bare) part(shapes.sphere(P.upperR * 1.35, 12, 10), mat('arms'), shoulder);
    if (!bare) part(capsule(P.upperR, P.upperL), mat('arms'), shoulder, 0, -P.upperL / 2, 0);
    const elbow = joint(shoulder, 0, -P.upperL, 0);
    if (!bare) part(capsule(P.foreR, P.foreL), mat('arms'), elbow, 0, -P.foreL / 2, 0);
    const hand = joint(elbow, 0, -P.foreL, 0);
    if (!bare) part(shapes.sphere(P.handR, 10, 8).scale(0.9, 1.25, 0.65), mat('hands'), hand, 0, -P.handR * 0.9, 0);
    return { shoulder, elbow, hand };
  };
  const armL = arm(1), armR = arm(-1);

  return {
    P, root, body, hips, spine, chest, chestMesh, neck, head,
    thighL: legL.thigh, kneeL: legL.knee, ankleL: legL.ankle,
    thighR: legR.thigh, kneeR: legR.knee, ankleR: legR.ankle,
    shoulderL: armL.shoulder, elbowL: armL.elbow, handL: armL.hand,
    shoulderR: armR.shoulder, elbowR: armR.elbow, handR: armR.hand,
  };
}
// --- animation helpers -------------------------------------------------------

/** Reset all joint rotations so each frame builds its pose from scratch. */
export function resetPose(j: Joints): void {
  for (const k of ['body', 'hips', 'spine', 'chest', 'neck', 'head', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR',
    'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'] as const) {
    if (j[k]) j[k].rotation.set(0, 0, 0);
  }
  j.body.position.set(0, 0, 0);
  for (const sh of [j.shoulderL, j.shoulderR]) if (sh.userData.rest) sh.position.copy(sh.userData.rest);
}

/**
 * Procedural walk/run cycle. `amt` 0..1 blends from standing to full stride.
 * `dir` is +1 forward / -1 backpedal.
 */
export interface WalkOpts { stride?: number; knee?: number; arm?: number; /** the left arm's swing where it differs from `arm` (a shield arm) */ armL?: number; bob?: number; dir?: number; /** a runner's body (see below), for a model whose full speed is a run */ run?: boolean;
  /** how far each arm pumps as a runner's does at a run (1, a free arm's; 0, held by what it carries, which the model
   *  poses itself), the right's and the left's */
  pump?: number; pumpL?: number;
  /** whether each pumping hand is free to flop on its wrist (1) or holds something steady (0), the left's and the
   *  right's */
  looseL?: number; looseR?: number;
  /** how much of a walk's bend of the elbow as the arm comes forward each arm keeps (1; a staff carried steady, less),
   *  the right's and the left's */
  elbowSwing?: number; elbowSwingL?: number;
  /** how many times a runner's turn of the shoulders against the hips (1) */
  counter?: number;
  /** how far a pumping arm is thrown as a sprinter's (0 to 1: further, and further back), and how hard he is setting
   *  off (0 to 1): his arms drive from the first push, not once he is up to speed */
  drive?: number; setsOff?: number;
  /** the frame's time (s), for arms that swing on from where they were as the feet are planned anew (`steadySwing`) */
  steadies?: number;
  /** a run's form above the hips (`runForm.ts`), for a hero running by it: his arms a chain, his head held steady */
  form?: RunForm;
  /** his arms are the model's own to run with: the form moves his trunk and his head alone */
  ownArms?: boolean }
export const IK_ON = typeof location === 'undefined' || !/[?&]ik=0/.test(location.search);
/** What the walk cycle reads from a model's leg IK (`LegIK` in ik.ts): where the feet are in their strides and how
 *  far each thigh points forward. */
interface WalkingLegs {
  bodyPhase?(phase: number, side?: number): number;
  thighForward?(side: number): number;
  readonly hipsTurn?: number;
  readonly running?: number;
}
/** by its form, an arm swings as far as the thighs swing it at any run, is bent nearly as far at a jog, his body
 *  rising two thirds as far: shares of a full run's (by the speed's share alone, a hero jogging as he shot had his free
 *  arm hanging straight) */
const JOG_SWINGS = 0.9, JOG_BENT = 0.85, JOG_RISES = 0.65;
/** A thigh pointing `forward` (rad) as the cycle's swing of it (its `sin`, the left's sign), for the arm on its side
 *  to swing against: the cycle swings a thigh `stride` either way, and an arm no further than it swings it (a carried
 *  bow's swing is tuned to that: further, its arrow swept into the coat's hem) */
const armSwing = (forward: number, stride: number): number => Math.max(-1, Math.min(1, forward / stride));
/** An arm's share of its swing, `lag` (rad) after its thigh by its run's chain; `otherwise` as far as he doesn't run
 *  by one. */
function swungLate(chain: ArmSway | undefined, run: number, lag: number, otherwise: number): number {
  return chain ? otherwise + (chain.late(lag) - otherwise) * run : otherwise;
}
/** A runner's arm (Hinrichs 1987, and the lab's `form`): swung from the shoulder this far either way (rad) about a
 *  middle this far back, bent at the elbow near a right angle, more as it comes forward (the hand rising to the chest)
 *  and less as it goes back past the hip; and the thighs' swing apart at a run that swings it all the way (rad: by a
 *  walk's, the arms stood at their ends a quarter of the stride). Hanging nearly straight and swinging a walk's, a hero
 *  running at 6 m/s read as stiff-armed. */
export const RUN_ARM = 0.62, RUN_ARM_BACK = 0.14, RUN_ELBOW = 1.5, RUN_ELBOW_SWING = 0.3, RUN_THIGHS = 0.68;
/** A loose arm whips: its forearm follows the upper arm this late (rad of the cycle), and a pumping arm's relaxed hand
 *  later still, flopping on its wrist this share of the forearm's swing (bent in step with the shoulder and the hand
 *  held still on the wrist, the arms pumped as a machine's) */
const DRIVE_ARM = 0.3, DRIVE_BACK = 0.2;
export const RUN_FOREARM_LAG = 0.35, RUN_HAND_LAG = 0.8, RUN_HAND_LOOSE = 0.35;
/** a run's rise and fall a step, a share of the model's `bob` */
export const RUN_BOB = 0.75;
/**
 * The trunk with the legs, as a person's moves (Perry 1992 and Whittle 2007 for a walk, Novacheck 1998 and Schache et
 * al. 2002 for a run; the lab's `form` and `gait` read each against the feet, `page/trunkSwing.ts`): the pelvis turns
 * with the leg that reaches out, the hip of the foot ahead ahead (rad either way, at a walk and at a run), and the
 * shoulders the other way, with the arms (their turn in the world, rad: a runner's turn far more than a walker's);
 * the pelvis drops on the side of the leg in the air, the trunk held upright over it (rad; the share of it the spine
 * takes back); and the hips sway out over the foot that carries them (m, at a walk and at a run). Each went the other
 * way for a year: the pelvis turned with the hip of the leg behind ahead and the shoulders with it, and it tipped up
 * on the side in the air, with the feet half a cycle off the walk cycle's own legs and put back (#571).
 */
export const TRUNK = tunable('trunk', {
  pelvisWalk: 0.07, pelvisRun: 0.09,
  shouldersWalk: 0.05, shouldersRun: 0.12,
  drop: 0.06, dropHeld: 0.8,
  swayWalk: 0.018, swayRun: 0.012,
});
/** Exported for the models posing a loaded arm at a run: how far it is through a runner's, from the walk cycle's
 *  `amt` (0 at a walk, 1 at a run). */
export const runShareOf = (amt: number): number => (IK_ON ? Math.min(1, Math.max(0, (amt - 0.45) / 0.35)) : 0);
/** What the walk cycle swung each arm by this frame: each forearm's turn back from the middle of its swing (rad, the
 *  shoulder's and the elbow's together), for a model holding what a hand carries steady against it. */
export interface ArmSwings { forearmL: number; forearmR: number;
  /** the right arm's swing back by its run's form (-1 to 1) */
  backR?: number }
/** how fast an arm's share of its swing may change (1/s): a run's own goes at 10 at the most */
const SWINGS_AT = 14;
const swungLast = new WeakMap<Joints, number[]>();
/** The arms' shares of their swings, no further from the last frame's than an arm swings: as his feet were planned anew,
 *  turning back or stopping, both forearms went 7 to 10 cm in a frame. */
function steadySwing(j: Joints, dt: number, shares: number[]): number[] {
  const last = swungLast.get(j), most = SWINGS_AT * dt;
  const now = last ? shares.map((share, i) => last[i] + Math.min(most, Math.max(-most, share - last[i]))) : shares;
  swungLast.set(j, now);
  return now;
}
export function walkCycle(j: Joints, cyclePhase: number, amt: number, o: WalkOpts = {}): ArmSwings {
  // (where the feet are in their strides, as the leg IK has them: the body swings with its legs, each arm and leg by
  // its own side's, not by the cycle's clock)
  const legs = IK_ON ? (j.root.userData.legs as WalkingLegs | undefined) : undefined;
  const phase = legs?.bodyPhase?.(cyclePhase) ?? cyclePhase;
  const phaseL = legs?.bodyPhase?.(cyclePhase, 0) ?? cyclePhase, phaseR = legs?.bodyPhase?.(cyclePhase, 1) ?? cyclePhase;
  const stride = o.stride ?? 0.55, knee = o.knee ?? 1.0, arm = o.arm ?? 0.45, armL = o.armL ?? arm, bob = o.bob ?? 0.06, dir = o.dir ?? 1;
  let s = Math.sin(phase) * dir, c = Math.cos(phase);
  const sL = Math.sin(phaseL) * dir, cL = Math.cos(phaseL), sR = Math.sin(phaseR) * dir, cR = Math.cos(phaseR);
  // (each arm against its own thigh as the legs were last placed, by the thighs' swing apart: crouched, both point
  // forward, and that held both arms back)
  const run = IK_ON && o.run ? (o.form ? legs?.running : undefined) ?? runShareOf(amt) : 0;
  const armsRun = o.ownArms ? (IK_ON && o.run ? runShareOf(amt) : 0) : run;
  const thighL = legs?.thighForward?.(0), thighR = legs?.thighForward?.(1);
  const thighs = stride + (RUN_THIGHS - stride) * armsRun;
  // (setting off, thrown further than the first short steps would swing them, and bent only as they're thrown: both
  // elbows bent at once, both forearms came up together before his first step)
  const setsOff = IK_ON && o.run ? o.setsOff ?? 0 : 0;
  const apart = thighL === undefined || thighR === undefined ? undefined
    : armSwing((thighL - thighR) / 2, thighs * (1 - 0.45 * setsOff));
  // (by a run's form the arms are swung by the legs as pendulums are, each joint after the one above it)
  const form = run > 0 ? o.form : undefined;
  const armForm = o.ownArms ? undefined : form;
  const pendulum = o.form && !o.ownArms && apart !== undefined ? armSwayOf(j) : undefined;
  const swings = armForm ? Math.max(amt, JOG_SWINGS * run) : amt;
  if (pendulum && form) pendulum.follow(phase, (thighL! - thighR!) / 2 / thighs); else pendulum?.rest(phase, apart!);
  const chain = form && pendulum;
  let armSL = swungLate(chain, run, 0, apart ?? sL), armSR = swungLate(chain, run, 0, apart ?? sR);
  let forearmLate = [Math.sin(phaseL - RUN_FOREARM_LAG) * dir, Math.sin(phaseR - RUN_FOREARM_LAG) * dir];
  if (o.steadies) [armSL, armSR, ...forearmLate] = steadySwing(j, o.steadies, [armSL, armSR, ...forearmLate]);
  const stair = legs && j.root.userData.hallStride as HallStride | undefined;
  if (stair?.weight) {
    const w = stair.weight, drive = stair.run;
    armSL += (stair.swing - armSL) * w;
    armSR += (stair.swing - armSR) * w;
    s += (stair.swing - s) * w;
    c += (-stair.shift - c) * w;
    // LegIK already leans the whole body into motion. Keep the spine
    // tall and move the weight laterally over the supporting foot.
    j.body.position.x += (0.021 - 0.009 * drive) * stair.shift * w;
    // The free arm bends for balance. Leave the grip of a loaded arm
    // to the model, just as for a run.
    // The flat run still pumps the elbow while braking for the first
    // stone. Hand off that bend instead of adding a second one.
    const take = w * (1 - armsRun);
    const freeR = (o.pump ?? 1) * take, freeL = (o.pumpL ?? o.pump ?? 1) * take;
    const bend = 0.18 + 0.52 * drive;
    j.elbowL.rotation.x -= bend * freeL;
    j.elbowR.rotation.x -= bend * freeR;
    j.shoulderL.rotation.x += (0.08 + drive * (0.15 + 0.19 * stair.swing)) * freeL;
    j.shoulderR.rotation.x += (0.08 + drive * (0.15 - 0.19 * stair.swing)) * freeR;
  }
  j.thighL.rotation.x += -sL * stride * amt;
  j.thighR.rotation.x += sR * stride * amt;
  j.kneeL.rotation.x += (Math.max(0, cL * dir) * knee + 0.08) * amt;
  j.kneeR.rotation.x += (Math.max(0, -cR * dir) * knee + 0.08) * amt;
  j.ankleL.rotation.x += -j.thighL.rotation.x * 0.3 - j.kneeL.rotation.x * 0.4;
  j.ankleR.rotation.x += -j.thighR.rotation.x * 0.3 - j.kneeR.rotation.x * 0.4;
  // the arms: a walk's hang nearly straight and swing from the shoulder; a run's pump, bent near a right angle, as far
  // as what each carries lets it (a loaded arm the model poses itself). +x swings an arm back; armSL is the left's
  // share of its swing back, -armSR the right's
  const armRun = Math.max(armsRun, setsOff * Math.min(1, 0.45 + Math.abs(apart ?? 1)));
  const armAmt = Math.max(amt, 0.8 * setsOff, 0.68 * (stair?.weight ?? 0));
  const pumpL = (o.pumpL ?? o.pump ?? 1) * armRun, pumpR = (o.pump ?? 1) * armRun;
  // (what an arm doesn't pump of a runner's it swings as at a walk: a carried bow follows its arm's walking swing)
  const thrown = armForm?.arm ?? RUN_ARM + DRIVE_ARM * (o.drive ?? 0), backBy = armForm?.armBack ?? RUN_ARM_BACK + DRIVE_BACK * (o.drive ?? 0);
  const thrownAt = armForm ? swings : armAmt, bent = armForm ? Math.max(amt, JOG_BENT * run) : armAmt;
  const swingL = armL * (1 - pumpL) + thrown * pumpL, swingR = arm * (1 - pumpR) + thrown * pumpR;
  j.shoulderL.rotation.x += armSL * (swingL - thrown * pumpL) * armAmt + (armSL * thrown + backBy) * pumpL * thrownAt;
  j.shoulderR.rotation.x += -armSR * (swingR - thrown * pumpR) * armAmt + (-armSR * thrown + backBy) * pumpR * thrownAt;
  // (and in a little towards the middle as it comes forward, out as it goes back)
  const armOut = armForm?.armOut ?? 0;
  j.shoulderL.rotation.z += (0.08 * armSL + armOut) * pumpL * swings;
  j.shoulderR.rotation.z += (0.08 * armSR - armOut) * pumpR * swings;
  if (armForm) {
    j.shoulderL.rotation.y -= armForm.armIn * (1 - armSL) / 2 * pumpL * swings;
    j.shoulderR.rotation.y += armForm.armIn * (1 + armSR) / 2 * pumpR * swings;
  }
  const bendL = o.elbowSwingL ?? o.elbowSwing ?? 1, bendR = o.elbowSwing ?? 1;
  const walkElbowL = 0.25 + Math.max(0, -armSL) * 0.4 * bendL, walkElbowR = 0.25 + Math.max(0, armSR) * 0.4 * bendR;
  // (the forearm a little late, by the cycle's own phase: the thighs' swing apart has none)
  const lateL = armForm ? swungLate(chain, run, armForm.elbowLag, armSL) : armRun ? forearmLate[0] : armSL;
  const lateR = armForm ? swungLate(chain, run, armForm.elbowLag, armSR) : armRun ? forearmLate[1] : armSR;
  const elbow = armForm?.elbow ?? RUN_ELBOW, elbowSwing = armForm?.elbowSwing ?? RUN_ELBOW_SWING;
  const runElbowL = elbow - elbowSwing * lateL, runElbowR = elbow + elbowSwing * lateR;
  j.elbowL.rotation.x += -(walkElbowL * (1 - pumpL) * armAmt + runElbowL * pumpL * bent);
  j.elbowR.rotation.x += -(walkElbowR * (1 - pumpR) * armAmt + runElbowR * pumpR * bent);
  // (and a pumping arm's free hand flops on its wrist after it, back as the arm comes forward and forward as it goes
  // back; a loaded one's the model holds)
  // (by its form: the hand trails the forearm by what it's late, as far as a loose wrist lets it)
  const forearmSwing = (armForm ? armForm.handFlop / (2 * Math.sin((armForm.handLag - armForm.elbowLag) / 2))
    : (RUN_ARM + RUN_ELBOW_SWING) * RUN_HAND_LOOSE) * swings;
  const flopL = armForm ? swungLate(chain, run, armForm.handLag, lateL) - lateL : (Math.sin(phaseL - RUN_HAND_LAG) - Math.sin(phaseL)) * dir;
  const flopR = armForm ? swungLate(chain, run, armForm.handLag, lateR) - lateR : (Math.sin(phaseR - RUN_HAND_LAG) - Math.sin(phaseR)) * dir;
  const droop = (armForm?.handDroop ?? 0) * swings;
  j.handL.rotation.x += (flopL * forearmSwing + droop) * pumpL * (o.looseL ?? 1);
  j.handR.rotation.x += (-flopR * forearmSwing + droop) * pumpR * (o.looseR ?? 1);
  // a walk is highest as the legs pass (the body vaulting over a straight leg); a run is lowest there (the leg
  // compressing under it) and highest in flight, smoothly at both (by |cos| its top came to a point in the air), and
  // further: a runner's hips rise and fall 6 cm a step (at half a walk's, 4)
  const walkBob = Math.abs(c) - 0.6, runBob = -0.5 * (form ? form.rise / bob : RUN_BOB) * Math.cos(2 * phase);
  j.body.position.y += (walkBob + (runBob - walkBob) * run) * bob * (form ? Math.max(amt, JOG_RISES * run) : amt);
  // the body's weight goes over the foot it stands on (the right at phase 0, the left at π, as `LegIK` times its
  // steps), along the pelvis's own side as the gait turns it (a strafe's hips turned to the way it goes), so the two
  // legs read apart from behind and in front; at a walk too (by a run's alone, a walk carried the body straight on
  // over each foot in turn, as on rails)
  const runs = IK_ON ? run : 0;
  const { pelvisWalk, pelvisRun, shouldersWalk, shouldersRun, drop, dropHeld, swayWalk, swayRun } = TRUNK;
  const sway = -c * (swayWalk + (swayRun - swayWalk) * runs) * amt;
  const hipsTurn = IK_ON ? legs?.hipsTurn ?? 0 : 0;
  j.body.position.x += sway * Math.cos(hipsTurn);
  j.body.position.z += -sway * Math.sin(hipsTurn);
  // (the left leg reaches out as `s` rises: its hip comes forward, a turn to the right, and the shoulders turn to the
  // left; at phase 0 the left is in the air, its side of the pelvis the lower)
  const pelvis = pelvisWalk + ((form?.hips ?? pelvisRun) - pelvisWalk) * runs;
  // (a model's own turn of them, `counter` times a runner's, or his form's where that is further: never one on the other)
  const shouldersAt = Math.max(form?.shoulders ?? 0, shouldersRun * (o.counter ?? 1));
  const shoulders = shouldersWalk + (shouldersAt - shouldersWalk) * runs;
  const turn = -s * pelvis * amt;
  j.hips.rotation.y += turn;
  const waist = (form?.waist ?? 0) * runs;
  if (waist) j.spine.rotation.y += s * (pelvis + shoulders) * amt * waist;
  j.chest.rotation.y += s * (pelvis + shoulders) * amt * (1 - waist);
  j.hips.rotation.z += -c * drop * amt;
  j.spine.rotation.z += c * drop * dropHeld * amt;
  // (and at a run the neck and the head turn back what the shoulders turn, and level what tilts: he looks where he
  // runs. Riding on the chest, the head went 13 degrees from side to side a stride)
  if (form) {
    const held = form.headHeld * runs * amt;
    j.neck.rotation.y -= 0.55 * held * s * shoulders;
    j.head.rotation.y -= 0.45 * held * s * shoulders;
    j.neck.rotation.z += held * c * drop * (1 - dropHeld);
  }
  // (both about the hip it stands on, as a body's pelvis turns and drops over its stance hip: about its middle, that
  // hip went back or forward and up, and the leg under it, at the edge of its reach as a run turned round, fell short
  // of its planted foot: dragged 12% more often over the gait's scenarios. The right hip at phase 0, the left at π,
  // the middle between)
  const halfHips = Math.abs(j.thighL.position.x);
  const stanceX = -c * halfHips;
  j.body.position.x += stanceX * turn * Math.sin(hipsTurn);
  j.body.position.z += stanceX * turn * Math.cos(hipsTurn);
  j.body.position.y -= halfHips * drop * Math.abs(c) * amt;
  const forearmL = (armSL * swingL + elbowSwing * lateL * pumpL) * amt;
  const forearmR = (-armSR * swingR - elbowSwing * lateR * pumpR) * amt;
  if (!armForm) return { forearmL, forearmR };
  return { forearmL, forearmR, backR: -armSR * run * amt };
}

/** Breathing + subtle sway while standing. */
export function idle(j: Joints, t: number, amt = 1): void {
  const b = Math.sin(t * 1.8);
  j.chest.rotation.x += b * 0.025 * amt;
  j.neck.rotation.x += -b * 0.02 * amt;
  j.shoulderL.rotation.z += (0.08 + b * 0.02) * amt;
  j.shoulderR.rotation.z += -(0.08 + b * 0.02) * amt;
  j.elbowL.rotation.x += -0.15 * amt;
  j.elbowR.rotation.x += -0.15 * amt;
  j.body.position.y += b * 0.006 * amt;
}

/** Death fall; k: 0..1 */
export function deathFall(j: Joints, k: number, dirSign = -1): void {
  const e = 1 - (1 - Math.min(1, k * 1.6)) ** 3;
  j.body.rotation.x = dirSign * e * 1.45;
  j.body.position.y -= e * 0.1;
  j.kneeL.rotation.x += e * 0.6; j.kneeR.rotation.x += e * 0.3;
  j.shoulderL.rotation.z += e * 0.9; j.shoulderR.rotation.z -= e * 0.9;
}

/** how a hero falls (`heroFall`): the share of the fall his knees give way over, the share his back meets the
 *  ground at, how long his body rebounds off it after (a share) and how far it rebounds (rad), and how far he lies back */
const HERO_FALL = { buckle: 0.3, lands: 0.55, rebound: 0.22, bounce: 0.09, back: 1.5 };
/** where a fallen hero's arms lie (`heroFall`), each joint's turn from the rig's rest: the right out on the ground and
 *  bent a little, the left by his side, a little out and bent */
const ARMS_LYING = {
  shoulderR: new Euler(0, 0, -0.85), elbowR: new Euler(-0.35, 0, 0),
  shoulderL: new Euler(0, 0, 0.35), elbowL: new Euler(-0.5, 0, 0),
};
const _lie = new Quat();

/**
 * A hero falling, `k` from 0 (standing) to 1 (lying), played back the other way as he's raised (#751: "Improve
 * Character Death and Ground Impact Animation": the foes' keyed fall tipped him straight back, stiff, his arms out
 * as a T and his legs straight). His knees give way first, his body drops and goes back faster and faster as a
 * falling body does, meets the ground and rebounds off it a little, and lies loose: one knee up, the right arm flung
 * out, the left across him, his head turned and rolled aside. The limbs go limp from his landing on (`limp`).
 */
export function heroFall(j: Joints, k: number, dirSign = -1): void {
  const F = HERO_FALL;
  const buckle = smooth(ramp(k, 0, F.buckle));
  // (falling: from rest faster and faster to the ground, as gravity takes it)
  const fall = Math.min(1, k / F.lands) ** 2;
  // (the rebound off the ground: up and back down once, dying away)
  const after = ramp(k, F.lands, F.lands + F.rebound);
  const rebound = after > 0 && after < 1 ? Math.sin(after * Math.PI) * (1 - after * 0.5) : 0;
  const limp = smooth(ramp(k, F.lands * 0.7, 1));
  j.body.rotation.x = dirSign * (fall * F.back - rebound * F.bounce);
  j.body.rotation.z += dirSign * limp * 0.1;
  j.body.position.y -= buckle * 0.14 * (1 - fall) + fall * 0.1 - rebound * 0.04;
  // (the knees give way as he goes, then the left draws up as he lies)
  j.kneeL.rotation.x += buckle * 0.5 + limp * 0.7;
  j.kneeR.rotation.x += buckle * 0.4 - limp * 0.15;
  j.thighL.rotation.x -= limp * 0.55;
  j.thighR.rotation.z -= limp * 0.12;
  // (the arms, from whatever they held, eased onto the ground as he goes limp: the right flung out, bent a little, the
  // left fallen loose by his side. Added to the pose as offsets, the warrior's guard, held forward, stood up at the
  // sky with his axe and shield in it, and the ranger's left arm raised across him held his bow up)
  for (const [bone, euler] of [[j.shoulderR, ARMS_LYING.shoulderR], [j.elbowR, ARMS_LYING.elbowR],
    [j.shoulderL, ARMS_LYING.shoulderL], [j.elbowL, ARMS_LYING.elbowL]] as const) {
    bone.quaternion.slerp(_lie.setFromEuler(euler), limp);
  }
  // (his head turned and rolled to his right)
  j.neck.rotation.y += limp * 0.45;
  j.head.rotation.z -= limp * 0.18;
  // (what each hand holds laid down along the ground: held as in life, the mage's staff stood up out of his flung
  // hand, its foot half a metre into the floor)
  if (limp > 0) {
    j.body.updateMatrixWorld(true);
    layHeldFlat(j.handL, limp);
    layHeldFlat(j.handR, limp);
  }
  liftOffFloor(j);
}

const _inv = new Mat4();
const _at = new Vec3();
const _box = new Box3();
const _corner = new Vec3();
const _axis = new Vec3();
const _flat = new Vec3();
const _turn = new Quat();
const _parentTurn = new Quat();
const _handTurn = new Quat();
/** how much further than the rig's radii a lying hero's gear reaches toward the ground (m: `liftOffFloor`), each a
 *  little over what the three heroes lying read (a boot 3.7 cm past the ankle's, the ranger's quiver 2.3 cm past the
 *  chest's, the mage's crystal 1.1 cm past the hand's) */
const LIFT_MORE = { foot: 0.045, back: 0.03, hand: 0.015 };
/** an item a hand holds shorter than this (m) is left as held: a fist, a dagger's stub */
const LAID_FROM = 0.35;

/** `held` turned by `share` from how it's held to lie level in the world, its long axis (`along`, in its own frame)
 *  keeping its heading: a staff in a fallen foe's hand, which stood up out of it. */
export function layLevel(held: Node, along: Vec3, share: number): void {
  held.updateWorldMatrix(true, false);
  _axis.copy(along).transformDirection(held.matrixWorld);
  _flat.set(_axis.x, 0, _axis.z);
  if (_flat.lengthSq() < 1e-6) _flat.set(1, 0, 0);
  _turn.setFromUnitVectors(_axis, _flat.normalize()).slerp(_handTurn.identity(), 1 - share);
  held.parent!.getWorldQuaternion(_parentTurn);
  held.getWorldQuaternion(_handTurn).premultiply(_turn);
  held.quaternion.copy(_parentTurn.invert().multiply(_handTurn));
  held.updateMatrixWorld(true);
}

/**
 * What `hand` holds turned to lie along the ground, by `share` (0 as held, 1 lying flat): the long axis of its bounds,
 * in the hand's own frame, levelled in the world's by turning the hand, its heading kept. Its matrices must be current.
 */
function layHeldFlat(hand: Node, share: number): void {
  _box.makeEmpty();
  _inv.copy(hand.matrixWorld).invert();
  // The Ranger's other weapon stays built under the same hand, hidden at its root.
  hand.traverseVisible((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || !mesh.visible || o === hand) return;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const b = geometry.boundingBox!;
    for (let c = 0; c < 8; c++) {
      _corner.set(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z);
      _box.expandByPoint(_corner.applyMatrix4(mesh.matrixWorld).applyMatrix4(_inv));
    }
  });
  if (_box.isEmpty()) return;
  _box.getSize(_axis);
  const longest = Math.max(_axis.x, _axis.y, _axis.z);
  if (longest < LAID_FROM) return;
  _axis.set(_axis.x === longest ? 1 : 0, _axis.y === longest && _axis.x !== longest ? 1 : 0,
    _axis.z === longest && _axis.x !== longest && _axis.y !== longest ? 1 : 0);
  // (the axis in the world, and the same heading level with the ground)
  _axis.transformDirection(hand.matrixWorld);
  _flat.set(_axis.x, 0, _axis.z);
  if (_flat.lengthSq() < 1e-6) _flat.set(1, 0, 0);
  _flat.normalize();
  _turn.setFromUnitVectors(_axis, _flat);
  _turn.slerp(_handTurn.identity(), 1 - share);
  // (turned in the world: the hand's new turn in its parent's frame)
  hand.parent!.getWorldQuaternion(_parentTurn);
  hand.getWorldQuaternion(_handTurn);
  _handTurn.premultiply(_turn);
  hand.quaternion.copy(_parentTurn.invert().multiply(_handTurn));
  hand.updateMatrixWorld(true);
}

/**
 * A posed body raised so no part of it lies under the floor (#751's review: "Can he lie fully above ground?"): the
 * body turns about his feet, so tipped back his spine lay along the ground's line, half his body in it. Each joint's
 * height over his feet less the part's own thickness there (the rig's radii; the torso by its depth) is read, and he's
 * lifted by the lowest's depth under the floor, nothing while he stands.
 */
function liftOffFloor(j: Joints): void {
  const P = j.P;
  // (past the rig's own radii, what the heroes wear and hold reaches further: a boot's sole and toe past the ankle,
  // a quiver or a pack on the back, a staff's crystal by the hand; read off the drawn models lying, `LIFT_MORE`)
  const M = LIFT_MORE;
  const back = P.chestD + M.back, foot = P.shinR + M.foot, hand = P.handR + M.hand;
  const parts: [Node, number][] = [
    [j.hips, P.chestD], [j.spine, back], [j.chest, back], [j.neck, P.headR * 0.5], [j.head, P.headR],
    [j.shoulderL, P.upperR], [j.shoulderR, P.upperR], [j.elbowL, P.foreR], [j.elbowR, P.foreR],
    [j.handL, hand], [j.handR, hand], [j.thighL, P.thighR], [j.thighR, P.thighR],
    [j.kneeL, P.shinR], [j.kneeR, P.shinR], [j.ankleL, foot], [j.ankleR, foot],
  ];
  j.body.updateMatrixWorld(true);
  _inv.copy(j.root.matrixWorld).invert();
  let lowest = 0;
  for (const [joint, thick] of parts) {
    const y = _at.setFromMatrixPosition(joint.matrixWorld).applyMatrix4(_inv).y - thick;
    lowest = Math.min(lowest, y);
  }
  if (lowest >= 0) return;
  j.body.position.y -= lowest;
  j.body.updateMatrixWorld(true);
}

/** Smoothstep of a share already within 0 to 1. */
const smooth = (x: number): number => x * x * (3 - 2 * x);

/** Bell curve 0 → 1 → 0 over t in [a, b]. */
export const pulse = (t: number, a: number, b: number): number => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
/** Ramp 0 → 1 between a and b. */
export const ramp = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));

const _t = new Vec3(), _h = new Vec3(), _e = new Vec3(), _p = new Vec3();
const _q = new Quat(), _q2 = new Quat();
const X_AXIS = new Vec3(1, 0, 0), DOWN = new Vec3(0, -1, 0);

/** A reach of `d` toward an arm of `length` eased into its end over the last `soft` share of it: unchanged short of
 *  that, then nearing the full length without reaching it. */
function softReach(d: number, length: number, soft: number): number {
  const ease = soft * length, from = length - ease;
  return ease <= 0 || d <= from ? d : from + ease * (1 - Math.exp(-(d - from) / ease));
}

/**
 * Two-bone IK: pose an arm so its hand reaches `target` (in the shoulder's parent space, e.g. the
 * chest), with the elbow bending forward (the rig's elbows hinge on X) and turned towards `pole`.
 * Overwrites the shoulder and elbow rotations. Out of reach, the arm points straight at the target.
 * `hinge` -1 bends the other way: a leg, whose knee folds the shin backwards (+x) with the pole in front.
 * `soft` (a share of the arm's length) eases the reach into its end over that last share, the hand falling short of
 * the target by at most 0.37 of it: held to the end, the elbow swings out fastest as the arm leaves it (the last 3 cm
 * of a reach swing it 10), and a shoulder brought a centimetre nearer a grip held still in the view jumped the elbow
 * 7 cm in a frame (Bull Rush stopped by the wall, #294).
 */
export function reachArm(shoulder: Node, elbow: Node, upper: number, fore: number, target: Vec3, pole: Vec3, hinge = 1, soft = 0): void {
  _t.copy(target).sub(shoulder.position);
  const d = Math.min(Math.max(softReach(_t.length(), upper + fore, soft), 0.02), upper + fore - 1e-4);
  const cosE = (upper * upper + fore * fore - d * d) / (2 * upper * fore);
  const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, cosE)));
  elbow.rotation.set(-bend * hinge, 0, 0);
  // where the hand is with the shoulder unrotated, then turn that onto the target
  _h.set(0, -fore, 0).applyAxisAngle(X_AXIS, -bend * hinge).add(_e.set(0, -upper, 0)).normalize();
  _t.normalize();
  _q.setFromUnitVectors(_h, _t);
  // twist about the reach so the elbow points at the pole
  _e.copy(DOWN).multiplyScalar(upper).applyQuaternion(_q).projectOnPlane(_t);
  _p.copy(pole).projectOnPlane(_t);
  if (_e.lengthSq() > 1e-8 && _p.lengthSq() > 1e-8) {
    const ang = _e.angleTo(_p) * Math.sign(_t.dot(_h.crossVectors(_e, _p)));
    _q.premultiply(_q2.setFromAxisAngle(_t, ang));
  }
  shoulder.quaternion.copy(_q);
}

const _toeAt = new Vec3(), _footWas = new Quat(), _footNow = new Quat(), _hipsBack = new Mat4();
const _kneeAhead = new Vec3(), _across = new Vec3();

/**
 * Lift a standing foot's heel to `pitch` (rad), its toe kept where it stands, and bend the leg to it: the push off
 * the back foot in a lunge. The leg IK lifts a standing heel only once the ankle has run out of bend, after the blow.
 * One already up as far is left. Runs after the leg IK, and turns the foot about the same edge (`shape`'s toe): about
 * the ball, the whole foot rose 5 cm as the IK's own lift took over.
 */
export function rollOntoToe(j: Joints, side: 'L' | 'R', pitch: number, shape: { sole: number; toe: number }): void {
  const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
  ankle.updateWorldMatrix(true, false);
  ankle.getWorldQuaternion(_footWas);
  _toe.set(0, 0, 1).applyQuaternion(_footWas);
  const more = pitch - Math.asin(Math.max(-1, Math.min(1, -_toe.y)));
  if (more <= 0) return;
  _across.set(1, 0, 0).applyQuaternion(_footWas);
  _footNow.setFromAxisAngle(_across, more).multiply(_footWas);
  _toeAt.set(0, -shape.sole, shape.toe).applyMatrix4(ankle.matrixWorld);
  const scale = j.root.scale.y;
  _toe.set(0, shape.sole, -shape.toe).multiplyScalar(scale).applyQuaternion(_footNow).add(_toeAt);
  // (the knee stays over the way it was bent)
  knee.getWorldPosition(_kneeAhead);
  _hipsBack.copy(j.hips.matrixWorld).invert();
  _kneeAhead.applyMatrix4(_hipsBack).sub(thigh.position);
  _toe.applyMatrix4(_hipsBack);
  _kneeAhead.z += 0.1;
  reachArm(thigh, knee, j.P.thighL, j.P.shinL, _toe, _kneeAhead, -1);
  knee.updateWorldMatrix(true, false);
  ankle.quaternion.copy(knee.getWorldQuaternion(_footWas).invert().multiply(_footNow));
  ankle.updateWorldMatrix(false, true);
}

const _a = new Vec3(), _hip = new Vec3(), _k = new Quat(), _r = new Quat();
const _q0 = new Quat(), _fw = new Quat(), _toe = new Vec3();
const _level = new Quat(), _ahead = new Vec3(), _up = new Vec3(0, 1, 0);
/** how far forward of the ankle the toes are (the rig's units) */
const TOE = 0.15;

/**
 * Leg IK against the ground (`groundHeight` under each foot): an ankle posed below `footH` (the foot would sink
 * into the floor, as when the body crouches for a slam or a block) is lifted back to it by bending the
 * hip and knee, the foot staying where it was over the ground; and a foot at or near the floor turns
 * flat on it. Runs after the pose, before anything reads the joints' world matrices. Not while dying.
 */
/** Turns `ankle` (by `share`, 0 to 1) so its foot lies level in the world, heading the way it points now, rolled no
 *  further than the ankle rolls (under a shin leaning out past that, it lies on its edge: laid flat, a running
 *  reversal's landing read 57 degrees at the ankle). */
function layFlat(knee: Node, ankle: Node, share: number, left: boolean): void {
  ankle.getWorldQuaternion(_k);
  _ahead.set(0, 0, 1).applyQuaternion(_k);
  _level.setFromAxisAngle(_up, Math.atan2(_ahead.x, _ahead.z));
  knee.getWorldQuaternion(_r);
  _level.premultiply(_r.invert());
  ankle.quaternion.slerp(_level, share);
  clampAnkleRoll(ankle.quaternion, left);
}

/** The world matrices of `root` and what's under it, its leaf meshes left out: what a pose reads between its steps is its
 *  joints, and a hero's meshes (most of what's under him) are made again as the scene is drawn, or as he ends his pose.
 *  Each whole walk took about 0.25 ms of a frame, up to 8 a frame as a ranger shoots. */
export function updateJoints(root: Node): void {
  // (a joint the pose turns is made again as it's read, its writes having marked it (`Node.makeWorld`): made here
  // whole, every joint twice a walk, the walks were 20% of the ranger's pose on the square, `lab perf --village`.
  // Made here still: one whose matrix the game writes, or whose world matrix is held, which a read keeps as it was)
  if (!root.matrixAutoUpdate || !root.matrixWorldAutoUpdate) {
    if (root.parent) root.matrixWorld.multiplyMatrices(root.parent.matrixWorld, root.matrix);
    else root.matrixWorld.copy(root.matrix);
    root.matrixWorldNeedsUpdate = true;
  }
  const kids = root.children;
  for (let i = 0; i < kids.length; i++) {
    const kid = kids[i];
    if (kid.children.length || !(kid as Mesh).isMesh) updateJoints(kid);
  }
}

// A runner's swing interpolates between take-off and landing. On a flight of stairs those
// can be metres apart vertically. Keep the lift relative to the travelling hip instead. Use
// the last contact even on the landing: the trailing boot can still be several steps up.
const _step = new Vec3(), _pole = new Vec3();
const HIP_BACK = ROM['hip.flexion'][0] * Math.PI / 180;
function shortenStep(j: Joints, thigh: Node, knee: Node, ankle: Node, footH: number, legs: LegIK): void {
  const length = j.P.thighL + j.P.shinL;
  _hip.setFromMatrixPosition(thigh.matrixWorld);
  _step.setFromMatrixPosition(ankle.matrixWorld);
  const x = _hip.x, z = _hip.z, dy = _hip.y - _step.y;
  const left = thigh === j.thighL;
  const foot = legs.feet[left ? 0 : 1], other = legs.feet[left ? 1 : 0];
  const level = groundHeight(x, z);
  // At the very first step only the leading foot knows about the change in level.
  const landing = foot.state === 'plant' ? other : foot;
  if (Math.abs(foot.P.y - level) < 0.1 && Math.abs(groundHeight(_step.x, _step.z) - level) < 0.1
    && Math.abs(other.P.y - level) < 0.1
    && (landing.state === 'plant' || Math.abs(groundHeight(landing.B.x, landing.B.z) - level) < 0.1)) return;

  // Release a planted leg left too far behind before the floor pass bends the knee.
  if (ROM_ON) {
    const d = _pole.set(0, -1, 0).applyQuaternion(thigh.quaternion);
    const flex = Math.atan2(d.z, -d.y);
    if (flex < HIP_BACK) thigh.quaternion.premultiply(_q0.setFromAxisAngle(X_AXIS, flex - HIP_BACK));
  }
  // When the last push came from below, bring the heel forward under the knee instead of
  // tucking it at the seat. Ease out on the landing as the lower contact catches up.
  const climbing = smooth(ramp(level - Math.min(foot.P.y, other.P.y), 0.07, 0.27));
  const lift = smooth(ramp(0.68 + 0.14 * climbing - dy / length, 0, 0.18));
  if (!lift) return;
  const dx = _step.x - x, dz = _step.z - z;
  const descending = ramp(foot.P.y - level, 0, 0.24);
  const clearance = 0.51 + Math.max(0.08 * descending, 0.15 * climbing);
  const high = Math.min(_step.y, _hip.y - clearance * length);
  // If the old tread is too high, bring the boot in before lowering it. Keep the knee pointing
  // forward even if the uncorrected leg has already turned right over.
  let reach = Math.min(1, 0.43 * length / Math.max(0.001, Math.hypot(dx, dz)));
  while (reach > 0 && groundHeight(x + dx * reach, z + dz * reach) + footH > high) reach = Math.max(0, reach - 0.1);
  _step.set(x + dx * reach, high, z + dz * reach);
  j.hips.worldToLocal(_step);
  _step.x = thigh.position.x + Math.max(-0.1, Math.min(0.1, _step.x - thigh.position.x));
  _q0.copy(thigh.quaternion);
  _level.copy(knee.quaternion);
  reachArm(thigh, knee, j.P.thighL, j.P.shinL, _step, _pole.set(left ? 0.12 : -0.12, 0, 1), -1);
  thigh.quaternion.slerp(_q0, 1 - lift);
  knee.quaternion.slerp(_level, 1 - lift);
  knee.getWorldQuaternion(_k);
  j.root.getWorldQuaternion(_fw);
  ankle.quaternion.slerp(_k.invert().multiply(_fw), lift);
  clampAnkle(ankle.quaternion, left, false);
}

function onTread(j: Joints, thigh: Node, knee: Node, ankle: Node, legs: LegIK, stair: HallStride) {
  const root = j.root, left = thigh === j.thighL;
  const boot = legs.measureFeet()[left ? 0 : 1];
  const pitch = left ? stair.pitchL : stair.pitchR;
  // Rotate about the toe, not the ankle. The targets describe a level
  // sole, so carry the ankle by the difference of the two toe offsets.
  root.getWorldQuaternion(_fw);
  _step.copy(left ? stair.left : stair.right);
  _step.z += Math.max(0, boot.toe * root.scale.y - HALL_TOE);
  _step.addScaledVector(_toe.set(0, 0, boot.toe).applyQuaternion(_fw), root.scale.y);
  _fw.multiply(_q0.setFromAxisAngle(X_AXIS, pitch));
  _step.addScaledVector(_toe.set(0, -boot.sole, boot.toe).applyQuaternion(_fw), -root.scale.y);
  const floor = left ? stair.left.y : stair.right.y;
  ankle.getWorldPosition(_a).lerp(_step, stair.weight);
  _level.copy(ankle.quaternion);
  // When the shin goes ahead of the foot the ankle reaches its limit.
  // Raise the heel about the toe. Rotating in place drove the toe through
  // the stone as the other leg came through.
  for (let pass = 0; pass < 3; pass++) {
    j.hips.worldToLocal(_a);
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, _a, _pole.set(left ? 0.06 : -0.06, 0, 1), -1);
    knee.getWorldQuaternion(_k);
    ankle.quaternion.copy(_level).slerp(_k.invert().multiply(_fw), stair.weight);
    clampAnkle(ankle.quaternion, left, true, true);
    ankle.localToWorld(_toe.set(0, -boot.sole, boot.toe));
    if (_toe.y > floor - 0.001) break;
    ankle.getWorldPosition(_a);
    _a.y += (floor - _toe.y) * stair.weight;
  }
}

export function groundFeet(j: Joints, footH: number): void {
  const root = j.root;
  root.updateMatrixWorld(true);
  // The village and interiors have their own relief, without the arena's dais.
  const legs = IK_ON && reliefNow()?.dais === false ? root.userData.legs as LegIK | undefined : undefined;
  const landings = legs && ROM_ON && upperFloor()?.landings?.length;
  const stair = legs && root.userData.hallStride as HallStride | undefined;
  if (stair?.weight) {
    j.hips.getWorldPosition(_hip);
    // Treads are in world metres. Body translation, leg lengths and
    // the sole depth are local to the differently scaled hero rigs.
    const height = j.P.thighL + j.P.shinL + footH - j.thighL.position.y - 0.025;
    j.body.position.y += (height + (stair.hip - _hip.y) / root.scale.y) * stair.weight;
    root.updateMatrixWorld(true);
  }
  for (const [thigh, knee, ankle] of [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]] as const) {
    if (legs && stair?.weight === 1) {
      onTread(j, thigh, knee, ankle, legs, stair);
      continue;
    }
    if (legs) shortenStep(j, thigh, knee, ankle, footH, legs);
    // the floor under the foot, in the root's frame (the dais's step stands above the floor round it: measured from the
    // root, a foot planted on it was in the air, neither laid flat nor kept within the ankle's range)
    ankle.getWorldPosition(_a);
    const floor = root.worldToLocal(_a.set(_a.x, groundHeight(_a.x, _a.z), _a.z)).y;
    ankle.getWorldPosition(_a); root.worldToLocal(_a);
    const sink = floor + footH - _a.y;
    if (sink > 0) {
      // the target in the hip's parent (hips) space: the same spot, raised to the floor
      _a.y = floor + footH;
      root.localToWorld(_a); thigh.parent!.worldToLocal(_a);
      const L1 = j.P.thighL, L2 = j.P.shinL;
      if ((root.userData.legs as LegIK | undefined)?.runner) {
        // (a runner's leg out to his side reaches it there, its knee the way it was: pitched alone, as below, it left
        // out how far aside his foot stood, and a lift of 3 mm slid the foot he strafed over 11 cm in a frame)
        reachArm(thigh, knee, L1, L2, _a, _hip.set(0, 0, 1).applyQuaternion(thigh.quaternion), -1);
      } else {
        _hip.copy(thigh.position);
        const dy = _a.y - _hip.y, dz = _a.z - _hip.z, d = Math.min(Math.hypot(dy, dz), L1 + L2 - 1e-4);
        // knee bend from the triangle, then the thigh pitched so the ankle lands on the target (the knee
        // forward); the thigh's own roll and yaw stay as posed
        const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
        const toT = Math.atan2(dz, -dy), inner = Math.asin(Math.min(1, L2 * Math.sin(bend) / Math.max(d, 1e-4)));
        thigh.rotation.x = -(toT + inner);
        knee.rotation.x = bend;
      }
      root.updateMatrixWorld(true);
    }
    // a foot within a few cm of the floor lies flat on it, turned the way it points (levelled by cancelling the knee's
    // pitch alone, a foot turned against its shin kept part of the shin's roll as a pitch: toe down 3 to 4 degrees, the
    // end of a boot 1 to 1.5 cm into the floor, and up to 3.3 cm in the side-on stance's spread)
    ankle.getWorldPosition(_a); root.worldToLocal(_a);
    const planted = 1 - Math.min(1, Math.max(0, (_a.y - floor - footH) / 0.05));
    if (planted > 0) layFlat(knee, ankle, planted, thigh === j.thighL);
    // (within the ankle's range: where the shin leans further over a foot on the floor than an ankle bends, the heel
    // lifts and the foot pivots on its toes, which stay where they lay, the leg reaching to the ankle raised round
    // them; laid flat under a deep knee the ankle bent 70 degrees)
    _toe.set(0, -footH, TOE).applyQuaternion(ankle.quaternion).add(ankle.position);
    knee.localToWorld(_toe); root.worldToLocal(_toe);
    if (_toe.y < floor + 0.03) {
      const left = thigh === j.thighL;
      _q0.copy(ankle.quaternion);
      if (clampAnkle(ankle.quaternion, left, true, true)) {
        knee.getWorldQuaternion(_k); _fw.copy(_k).multiply(ankle.quaternion);
        _toe.set(0, -footH, TOE);
        _a.copy(_toe).applyQuaternion(_q0).sub(_hip.copy(_toe).applyQuaternion(ankle.quaternion)).add(ankle.position);
        knee.localToWorld(_a); thigh.parent!.worldToLocal(_a);
        knee.getWorldPosition(_hip); thigh.parent!.worldToLocal(_hip).sub(thigh.position);
        reachArm(thigh, knee, j.P.thighL, j.P.shinL, _a, _hip, -1);
        thigh.updateWorldMatrix(false, true);
        ankle.quaternion.copy(knee.getWorldQuaternion(_k).invert().multiply(_fw));
        clampAnkle(ankle.quaternion, left, true, true);
      }
    }
    // Crossing the courts a late frame can carry the pelvis past the supporting
    // leg in one tick, even on the flat. After the toe solve, roll off that foot:
    // as the thigh comes forward, fold the shin back to keep the toe under it.
    if (landings) {
      const d = _pole.copy(DOWN).applyQuaternion(thigh.quaternion);
      const excess = HIP_BACK + 0.001 - Math.atan2(d.z, -d.y);
      if (excess > -0.035) {
        // Ease into the limit over two degrees either side.
        const release = excess >= 0.035 ? excess : (excess + 0.035) ** 2 / 0.14;
        thigh.quaternion.premultiply(_q0.setFromAxisAngle(X_AXIS, -release));
        knee.rotation.x = Math.min(ROM['knee.flexion'][1] * Math.PI / 180,
          knee.rotation.x + release * (1 + j.P.thighL / j.P.shinL));
        thigh.updateWorldMatrix(false, true);
      }
    }
    if (legs && stair?.weight) onTread(j, thigh, knee, ankle, legs, stair);
  }
}
