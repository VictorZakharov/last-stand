// The stone chamber's guardians (data/foes/deepstone.ts, data/foes/sentinel.ts): the Deepstone Guardian and its Stone
// Sentinels, one build at two sizes, after Kenneth's reference (a massive armoured knight of carved slate edged in
// gold). Its pieces are sculpts/bosses/deepstone/ (the Sentinel's list sculpts/bosses/sentinel/); here are its materials
// and how it moves. Its chest holds a lantern of the eyes' light behind two shutters on joints of their own, each
// cracked off as its phases come (shrunk to nothing on its joint: a crowd draws a hidden mesh), its light brightening
// as they go. Both kneel asleep till they wake (`dormant`: down on one knee, bowed over the other, `kneel`), rising
// through `wake` (the helm lifting, weight shifting over the lead foot, then up off the knee to a planted stance), and
// walk heavily on planted feet (the leg IK), the body sinking onto each and the chest rolling against the hips. The
// swirls carved in its slate are traced in gold before a great attack (`traced`), and breathe a faint light while it's
// awake (its aura's part on the body; the motes and the glow round its feet are entities/deepstone.ts's).
import { Color, Vec2, Vec3 } from '../../engine/api/index.ts';
import type { Node } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { hammered, pbrMaterialMaps } from '../../core/textures';
import { resetPose, walkCycle, idle, deathFall, ramp, type Joints } from './rig';
import { LegIK } from './ik';
import { crystalRamp } from './form/crystals';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { BACK_WIDE, FRONT_WIDE, guardianRig, LANTERN_HANG, TABARD_OFF, TABARDS, type Guardian } from './sculpts/bosses/deepstone/rig';
import { veined } from './sculpts/bosses/deepstone/veins';
import { Sculpt, stripRig } from './shapes';
import { built, type ModelSteps } from './steps';
import type { AnimState, Model } from '../../types';
import { tunable } from '../../core/tuning';
import { DEEPSTONE_GOLD, DEEPSTONE_LIGHT, SHARD_COLOURS } from '../../data/foes/deepstone';
import { SENTINEL } from '../../data/foes/sentinel';

/** each guardian's size: its rig's scale, and how tall it stands (m) */
const GUARDIANS: Record<Guardian, { scale: number; height: number }> = {
  deepstone: { scale: 3.0, height: 5.87 }, sentinel: { scale: 1.45, height: 2.85 },
};
/** the cool light its slate catches at glancing angles, and how strongly */
const RIM = { color: 0xa8c4d8, strength: 0.22 };
/** how small a plate cracked off is drawn (never 0: a zero scale's inverse is NaN, black lines on screen) */
const GONE = 1e-3;
/** how it walks: `snap` 0 a smooth cycle, else snapped to steps of that many a cycle, and `ik` 1 its feet planted
 *  by the leg IK, 0 left to the cycle: the Sentinel's old walk was both, the glitch Kenneth saw (`lab trialfight`'s
 *  walk canary sets it back); `skirts` 1 its tabards and tassets swung off its thighs, 0 held still (the canary of
 *  `lab trialfight`'s clipping read) */
export const GUARDIAN_WALK = tunable('guardianWalk', { snap: 0, ik: 1, skirts: 1 });
/** how long a guardian lies a kneeling statue's pose into its wake (shares of the wake): its helm lifting, the push
 *  through the front foot, rising off its knee, settled */
const WAKE = { lift: 0.3, push: 0.24, rise: 0.82, settle: 1 };
/** how far its hips stand over the rig's own (rig units): the rig's hips are its legs' length over the floor, and its
 *  sabatons lift its ankles some 0.16 off it, so stood there it walked in a crouch, its knees bent 55 degrees on a
 *  planted foot and its thighs swung 65 to 73 forward (Kenneth's round 16: "knees are going up to high"); kneeling
 *  takes it back off */
const STAND_UP = 0.13;

const _down = new Vec3();
/** How far a thigh swings about the hips' x axis (rad, forward negative, as its `rotation.x`), read off its turn as
 *  posed: the leg IK turns it by its quaternion after the cycle's Euler. */
function swingOf(thigh: Node): number {
  _down.set(0, -1, 0).applyQuaternion(thigh.quaternion);
  return -Math.atan2(_down.z, -_down.y);
}

/** A grid of points over a leg's plates' face before (`side` 1) or behind (-1) them (rig units, in a thigh's or a
 *  knee's space, `x` toward the body's middle, `legPoints` mirroring it for each leg): its thigh lames, its kneecap and its greave, each
 *  an oval round its bone as `models/deepstone.ts` lays them; a tabard is swung clear of these (`clearSwing`). */
function legFace(side: 1 | -1): { thigh: number[][]; knee: number[][] } {
  const oval = (x: number, wide: number, deep: number): number => deep * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2));
  const across = [0, 0.04, 0.08, 0.12];
  const thigh = [-0.1, -0.25, -0.4].flatMap((y) => across.map((x) => [x, y, side * (oval(x, 0.17, side > 0 ? 0.175 : 0.155) + 0.012)]));
  const knee = [0.1, 0, -0.15, -0.3, -0.45].flatMap((y) => across.map((x) => {
    const ridge = side > 0 ? 0.025 * Math.exp(-(x * x) / 0.0012) : 0;
    const out = y >= 0 ? (side > 0 ? 0.18 : 0.15) : oval(x, 0.14, 0.15) + ridge + 0.01;
    return [x, y, side * out];
  }));
  return { thigh, knee };
}
const LEG_FRONT = legFace(1), LEG_BACK = legFace(-1);
/** how far a tabard is kept off the leg's plates (rig units), and the most it swings (rad): swung to clear the thighs'
 *  tops by its hinge, the front one stood out level (round 18), so a point within `hinge` down it is left to the belt */
const SKIRT_CLEAR = { gap: 0.02, most: 1.4, step: 0.01, hinge: 0.06, ride: 0.16 };
/** how far a tasset follows its thigh forward: at 0.8 a raised thigh came 3 to 4 cm through its rim (round 18) */
const TASSET_FOLLOWS = 1;
/** and back: left still, a thigh swung back met its side's rim, 1.5 cm in a walk's frame */
const TASSET_BACK = 0.35;
const _r = new Vec3(), _k = new Vec3();

/** The legs' plates' points before (or behind) them, in the hips' space, posed as they stand now. */
function legPoints(legs: readonly { thigh: Node; knee: Node }[], front: boolean, out: Vec3[]): Vec3[] {
  const at = front ? LEG_FRONT : LEG_BACK;
  out.length = 0;
  for (const { thigh, knee } of legs) {
    // (the points' x toward the body's middle: given for a leg on +x, the left)
    const inward = thigh.position.x > 0 ? -1 : 1;
    for (const p of at.thigh) {
      out.push(new Vec3(p[0] * inward, p[1], p[2]).applyQuaternion(thigh.quaternion).add(thigh.position));
    }
    for (const p of at.knee) {
      _k.set(p[0] * inward, p[1], p[2]).applyQuaternion(knee.quaternion).add(knee.position).applyQuaternion(thigh.quaternion);
      out.push(_k.clone().add(thigh.position));
    }
  }
  return out;
}

/**
 * The least swing (rad, from `from`) of a tabard hung at `pivot` (the hips' space) that keeps every point clear of
 * its plate, `long` down it: before (`front`) each point must stand behind the plate's back face (`face`, its back
 * from the joint), behind each before its face. Swung by the thighs alone, the knees and the calves came through it
 * as the knees bent (round 18, Kenneth: "no leg clipping through the tabard"; `lab trialfight`).
 */
function clearSwing(points: readonly Vec3[], pivot: Vec3, long: number, half: number, front: boolean, face: number,
  from: number): number {
  for (let swing = from; swing < SKIRT_CLEAR.most; swing += SKIRT_CLEAR.step) {
    // (its axes as swung: down it, and out of it on the body's side)
    const down = front ? [Math.cos(swing), -Math.sin(swing)] : [Math.cos(swing), Math.sin(swing)];
    const clear = points.every((q) => {
      _r.copy(q).sub(pivot);
      const along = -(_r.y * down[0] + _r.z * down[1]);
      if (along < SKIRT_CLEAR.hinge || along > long || Math.abs(_r.x) > half + SKIRT_CLEAR.gap) return true;
      const out = front ? _r.y * Math.sin(swing) + _r.z * Math.cos(swing) : -_r.y * Math.sin(swing) + _r.z * Math.cos(swing);
      return front ? out <= face - SKIRT_CLEAR.gap : out >= face + SKIRT_CLEAR.gap;
    });
    if (clear) return swing;
  }
  return SKIRT_CLEAR.most;
}

/**
 * How far a tabard hung at `rest` (the hips' space) rides out off the belt (rig units, along z: before + or behind -)
 * to keep clear the points within `SKIRT_CLEAR.hinge` of its top, which no swing clears: a raised thigh's top lames
 * come up there (round 18), so it's pushed out by them as a plate would be. At most `SKIRT_CLEAR.ride`.
 */
function rideOut(points: readonly Vec3[], rest: Vec3, half: number, front: boolean, face: number): number {
  let ride = 0;
  for (const q of points) {
    _r.copy(q).sub(rest);
    const below = -_r.y;
    if (below < -SKIRT_CLEAR.gap * 2 || below > SKIRT_CLEAR.hinge * 2 || Math.abs(_r.x) > half + SKIRT_CLEAR.gap) continue;
    ride = Math.max(ride, front ? _r.z - (face - SKIRT_CLEAR.gap) : face + SKIRT_CLEAR.gap - _r.z);
  }
  return Math.min(SKIRT_CLEAR.ride, ride) * (front ? 1 : -1);
}

/** Kneeling asleep, by `w` (1 whole, 0 stood): down on its right knee, its left foot planted before it, its trunk bowed
 *  over its left knee with that forearm laid across it, its right fist down by its side, its helm hung. */
function kneel(j: Joints, w: number, k: number): void {
  if (w <= 0) return;
  const drop = (0.44 + STAND_UP) * w;
  j.body.position.y -= drop;
  // Draw the trailing foot under the hips first, then step the lead foot back. Solve from
  // the ankle to the hip so neither greave plunges through the stone on the way up.
  const a = j.P.thighL, b = j.P.shinL;
  for (const left of [false, true]) {
    const step = smooth(left ? ramp(k, 0.54, WAKE.rise) : ramp(k, WAKE.push, 0.6));
    const z = (left ? 0.45 : -0.48) * (1 - step);
    const toe = left ? 0 : 1 - step;
    const down = a + b - drop - 0.06 * toe - 0.075 * Math.sin(step * Math.PI);
    const bend = Math.acos(Math.min(1, (down * down + z * z - a * a - b * b) / (2 * a * b)));
    const hip = -Math.atan2(z, down) - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
    (left ? j.thighL : j.thighR).rotation.x += hip;
    (left ? j.kneeL : j.kneeR).rotation.x += bend;
    (left ? j.ankleL : j.ankleR).rotation.x += 1.05 * toe - hip - bend;
  }
  j.thighL.rotation.z += 0.1 * w;
  j.spine.rotation.x += 0.32 * w;
  j.chest.rotation.x += 0.12 * w;
  j.neck.rotation.x += 0.5 * w;
  j.shoulderL.rotation.x += -0.85 * w;
  j.shoulderL.rotation.z += -0.12 * w;
  j.elbowL.rotation.x += -1.0 * w;
  j.shoulderR.rotation.x += -0.35 * w;
  j.shoulderR.rotation.z += 0.05 * w;
  j.elbowR.rotation.x += -0.35 * w;
}

/** an ease in and out over 0..1 */
const smooth = (x: number): number => x * x * (3 - 2 * x);

/** the attacks its carvings are traced in gold through */
const GREAT = new Set(['shards', 'beam', 'lights', 'quake', 'smite']);
/** a held stone at no size (never 0: a zero scale's inverse is NaN) */
const NO_SIZE = 1e-4;
/** a Sentinel's own blows' hits, as shares of their actions (`sentinelAI`'s `slash` and `hurl` in entities/deepstone.ts:
 *  not telegraphed through the boss kit, so the model reads them off the data) */
const SENTINEL_HITS: Record<string, number> = {
  slash: SENTINEL.slash.warn / (SENTINEL.slash.warn + SENTINEL.slash.recover),
  hurl: SENTINEL.hurl.windup / (SENTINEL.hurl.windup + SENTINEL.hurl.recover),
};

/** How strongly its carvings are traced in gold through an action (0 at rest): rising over a great attack's warning to
 *  its hit, fading after. */
function traced(a: AnimState['action']): number {
  if (!a) return 0;
  const h = a.name === 'hurl' ? SENTINEL_HITS.hurl : a.name === 'slash' ? SENTINEL_HITS.slash
    : GREAT.has(a.name) || a.name === 'swipe' || a.name === 'slam' ? a.hit ?? 0.5 : 0;
  if (!h) return 0;
  return a.t < h ? ramp(a.t, 0, h) ** 1.5 : 1 - ramp(a.t, h, Math.min(1, h + 0.35));
}

export const buildDeepstone = (): Model => built(guardianSteps('deepstone'));
export const buildSentinel = (): Model => built(guardianSteps('sentinel'));

/** where it stands its feet: how far either side of its middle and ahead or behind (rig units), and turned out (rad);
 *  and how much taller it stands than it walks: at its walk's height it stood with both knees bent 43 degrees */
const STANCE = { half: 0.155, ahead: 0.05, out: 0.22, tall: 0.05 };

/** Lead with the left gauntlet and keep the striking hand cocked. The swing follows
 * the planted feet, with the forearms trailing the shoulders on the backswing. */
function guardStance(j: Joints, st: AnimState, deepstone: boolean, left: number, right: number): void {
  const a = st.action;
  // Hand the joints back to the authored attack at wind-up, and catch the recovery.
  const w = !a ? 1 : a.name === 'dormant' ? 0 : a.name === 'wake' ? smooth(ramp(a.t, WAKE.rise, WAKE.settle))
    : 1 - smooth(ramp(a.t, 0, Math.min(0.18, (a.hit ?? 0.5) * 0.55))) * (1 - smooth(ramp(a.t, 0.78, 1)));
  if (!w) return;
  const breath = Math.sin(st.t * 0.9) * (1 - st.move);
  const turn = (deepstone ? 0.16 : 0.22) + 0.04 * breath;
  j.chest.rotation.y -= turn * w;
  j.neck.rotation.y += turn * w;
  j.spine.rotation.x += (0.09 - 0.04 * st.move) * w;
  j.neck.rotation.x -= 0.06 * w;
  const lead = j.shoulderL.rotation, rear = j.shoulderR.rotation;
  lead.x += ((deepstone ? -0.42 : -0.53) + 0.42 * left - 0.06 * breath - lead.x) * w;
  lead.y -= (0.61 - 0.15 * left) * w;
  lead.z += (0.23 - lead.z) * w;
  rear.x += (0.1 + 0.48 * right + 0.05 * breath - rear.x) * w;
  rear.y += (0.29 - 0.17 * right) * w;
  rear.z += (-0.26 - rear.z) * w;
  j.elbowL.rotation.x += (-1.24 + 0.14 * left - 0.06 * breath - j.elbowL.rotation.x) * w;
  j.elbowR.rotation.x += (-0.96 + 0.19 * right + 0.05 * breath - j.elbowR.rotation.x) * w;
}

/** A guardian built a piece a step (models/steps.ts). */
export function* guardianSteps(kind: Guardian): ModelSteps {
  const C = GUARDIANS[kind], deepstone = kind === 'deepstone';
  const kit = createKit(DEEPSTONE_LIGHT);
  const slatey = veined();
  const dents = pbrMaterialMaps(hammered(), 1, 1);
  // (each its colours in its vertex colours)
  const own = { color: 0xffffff, vertexColors: true };
  const slate = kit.rim({
    ...own, roughness: 0.7, metalness: 0.04, map: slatey.map, normalMap: slatey.normalMap, normalScale: new Vec2(0.9, 0.9),
    emissive: new Color(DEEPSTONE_GOLD), emissiveMap: glowRamp(), emissiveIntensity: 0,
  }, RIM.color, RIM.strength);
  slate.userData.triplanar = 0.5;
  // (a glint of its own, so its edges still read as gold where the cave gives a metal little to reflect)
  const metal = kit.std({
    ...own, metalness: 0.62, roughness: 0.36, normalMap: dents.normalMap, normalScale: new Vec2(0.14, 0.14),
    emissive: new Color(deepstone ? 0xffb75c : 0x96d7ee), emissiveIntensity: deepstone ? 0.05 : 0.04,
  });
  metal.userData.triplanar = 0.22;
  const slit = kit.glow(DEEPSTONE_LIGHT, 4);
  const core = kit.glow(DEEPSTONE_LIGHT, 3);
  // (lit, so their facets show, and glowing from within)
  const gem = (colour: number) => kit.std({
    ...own, emissive: new Color(colour), emissiveMap: crystalRamp(), emissiveIntensity: 0.42, roughness: 0.36, metalness: 0.05,
  });
  const violet = gem(SHARD_COLOURS[0]), blue = gem(SHARD_COLOURS[1]);

  const rig = guardianRig(kind, slate);
  const { j, lanterns, held, front: tabardF, back: tabardB, tassets: [tassetL, tassetR], shutters: plates } = rig;
  const { front: frontLength, back: backLength } = TABARDS[kind];
  stripRig(j.root);
  const S = new Sculpt(`guardian-${kind}`).glow(slit).glow(core);
  yield* sculptSteps(S, kind, rig, { stone: slate, metal, slit, core, blue, violet });
  held?.scale.setScalar(NO_SIZE);

  const root = j.root;
  root.scale.setScalar(C.scale);
  if (held) root.userData.stone = held;
  // (its eyes' and runes' glow, read by `lab trialintro` as it kindles)
  root.userData.slit = slit;
  const legs = new LegIK(j);
  const _ahead: Vec3[] = [], _behind: Vec3[] = [];
  const _frontRest = tabardF.position.clone(), _backRest = tabardB.position.clone();

  /** how much of its standing height it has now */
  let tall = 0;

  function animate(st: AnimState): void {
    const { t } = st, a = st.action, k = a?.t ?? 0, h = a?.hit ?? 0.5;
    resetPose(j);
    idle(j, t * 0.5, 1 - st.move);
    j.body.position.y += STAND_UP;
    // (heavy and planted, both: the leg IK holds each foot where it lands; snapped from beat to beat, the Sentinel's
    // legs jumped a sixth of a stride a frame, which read as glitching)
    const steps = GUARDIAN_WALK.snap, cycle = steps > 0 ? Math.round(st.phase / (Math.PI * 2 / steps)) * (Math.PI * 2 / steps) : st.phase;
    // (a heavy stride, round 18: shorter, its thighs swung less far)
    const arm = deepstone ? 0.2 : 0.16;
    const swing = walkCycle(j, cycle, st.move, { stride: deepstone ? 0.3 : 0.33, knee: 0.45, arm, bob: deepstone ? 0.03 : 0.025 });
    // (its weight: the body sinking onto each foot as it lands and rolling over it, the chest turning against the
    // hips, leaning into the walk)
    const roll = Math.sin(cycle), m = st.move;
    j.body.position.y += -0.008 * Math.abs(Math.cos(cycle)) * m;
    j.hips.rotation.z += 0.06 * roll * m;
    j.chest.rotation.z += -0.045 * roll * m;
    j.chest.rotation.y += 0.07 * roll * m;
    j.spine.rotation.x += 0.08 * m;
    // (its arms held out off the cuirass and the pauldrons, the fists a little forward)
    j.shoulderL.rotation.z += 0.26;
    j.shoulderR.rotation.z += -0.26;
    j.elbowL.rotation.x += -0.25;
    j.elbowR.rotation.x += -0.25;
    guardStance(j, st, deepstone, swing.forearmL / arm, swing.forearmR / arm);
    let lifted = false, glowSlit = 1, legW = 1, awake = 1;
    if (a) {
      if (a.name === 'dormant' || a.name === 'wake') {
        // Lift the helm, transfer weight over the forward knee, push through the
        // braced arm, then let the pauldrons follow the hips and settle on the stamp.
        const asleep = a.name === 'dormant';
        const phase = asleep ? 0 : k;
        const w = 1 - smooth(ramp(phase, WAKE.push, WAKE.rise));
        kneel(j, w, phase);
        const push = smooth(ramp(phase, 0.08, 0.37)) * (1 - smooth(ramp(phase, 0.37, 0.71)));
        j.neck.rotation.x -= 0.46 * smooth(ramp(phase, 0, WAKE.lift)) * w;
        j.spine.rotation.x += 0.18 * push;
        j.spine.rotation.z -= 0.1 * push;
        j.chest.rotation.y += 0.18 * push;
        j.elbowL.rotation.x += 0.46 * push;
        j.shoulderR.rotation.x += 0.38 * push;
        const out = smooth(ramp(phase, 0.46, WAKE.rise)) * (1 - smooth(ramp(phase, WAKE.rise, WAKE.settle)));
        j.shoulderL.rotation.z += 0.36 * out;
        j.shoulderR.rotation.z -= 0.4 * out;
        j.spine.rotation.x -= 0.09 * out;
        // (kindled while it kneels, by the Deep's intro: its eyes and runes stay lit as it wakes)
        const kindled = st.kindle ?? 0;
        glowSlit = Math.max(kindled, asleep ? 0 : smooth(ramp(k, 0.05, WAKE.lift)));
        legW = asleep ? 0 : ramp(k, WAKE.rise - 0.05, WAKE.settle);
        awake = asleep ? 0 : smooth(ramp(k, WAKE.lift, WAKE.settle));
      } else if (a.name === 'swipe') {
        // its right gauntlet drawn back across its body, then swept out through the hit
        const swing = smooth(ramp(k, h - 0.09, h + 0.08));
        const up = smooth(ramp(k, 0, h - 0.1)) * (1 - swing), out = swing * (1 - smooth(ramp(k, h + 0.17, 1)));
        j.shoulderR.rotation.x += -1.5 * up - 1.12 * out;
        j.shoulderR.rotation.z += 0.95 * up - 1.16 * out;
        j.elbowR.rotation.x += -1.2 * up - 0.2 * out;
        j.spine.rotation.y += 0.61 * up - 0.8 * out;
        j.neck.rotation.y += -0.42 * up + 0.49 * out;
        j.spine.rotation.x += 0.18 * out;
        j.body.position.y -= 0.075 * out;
        j.shoulderL.rotation.x += 0.38 * out;
        j.shoulderL.rotation.z += 0.28 * up;
      } else if (a.name === 'shards' || a.name === 'slam' || a.name === 'attack') {
        // both fists raised over the helm, then driven into the floor, a knee bending under it
        const up = ramp(k, 0, h - 0.1) * (1 - ramp(k, h - 0.08, h)), down = ramp(k, h - 0.08, h) * (1 - ramp(k, h + 0.15, 1));
        j.shoulderL.rotation.x += -2.8 * up - 1.2 * down;
        j.shoulderR.rotation.x += -2.8 * up - 1.2 * down;
        j.elbowL.rotation.x += -0.6 * up;
        j.elbowR.rotation.x += -0.6 * up;
        j.spine.rotation.x += -0.3 * up + 0.8 * down;
        j.neck.rotation.x += 0.2 * down;
        j.body.position.y += -0.16 * down;
        j.thighL.rotation.x += -0.5 * down;
        j.kneeL.rotation.x += 0.7 * down;
        j.kneeR.rotation.x += 0.4 * down;
      } else if (a.name === 'beam') {
        // its chest thrown open, arms spread back, the helm bowed to aim its eyes; held through the burn
        const w = ramp(k, 0, h * 0.6) * (1 - ramp(k, 0.92, 1));
        j.shoulderL.rotation.z += 0.38 * w;
        j.shoulderR.rotation.z -= 0.45 * w;
        j.shoulderL.rotation.x += 0.57 * w;
        j.shoulderR.rotation.x += 0.48 * w;
        j.elbowL.rotation.x -= 0.75 * w;
        j.elbowR.rotation.x -= 0.95 * w;
        j.spine.rotation.x += -0.22 * w;
        j.neck.rotation.x += 0.28 * w;
        glowSlit = 1 + 3 * ramp(k, 0, h) + 2 * (k >= h ? 1 - ramp(k, 0.85, 1) : 0);
      } else if (a.name === 'lights') {
        // its right gauntlet raised to the roof through the warning, the helm lifted after it, brought down at the hit
        // as the first bolt falls, then lowered
        const up = ramp(k, 0, h * 0.8) * (1 - ramp(k, h, Math.min(1, h + 0.12)));
        const down = ramp(k, h, Math.min(1, h + 0.12)) * (1 - ramp(k, 0.7, 1));
        j.shoulderR.rotation.x += -2.6 * up - 0.9 * down;
        j.shoulderR.rotation.z += -0.25 * up;
        j.elbowR.rotation.x += -0.3 * up - 0.4 * down;
        j.neck.rotation.x += -0.3 * up;
        j.spine.rotation.x += -0.12 * up + 0.12 * down;
        glowSlit = 1 + 2.5 * ramp(k, 0, h);
      } else if (a.name === 'quake') {
        // its right foot raised high through the warning, then stamped down on the hit, arms flung out
        const up = ramp(k, 0, h - 0.05) * (1 - ramp(k, h - 0.05, h)), out = ramp(k, h - 0.05, h) * (1 - ramp(k, h + 0.25, 1));
        lifted = true;
        j.thighR.rotation.x += -1.25 * up;
        j.kneeR.rotation.x += 1.4 * up;
        j.kneeL.rotation.x += 0.35 * out;
        j.thighL.rotation.x += -0.25 * out;
        j.body.position.y += -0.1 * out;
        j.shoulderL.rotation.z += 0.8 * up + 1.1 * out;
        j.shoulderR.rotation.z += -0.8 * up - 1.1 * out;
        j.spine.rotation.x += -0.2 * up + 0.3 * out;
      } else if (a.name === 'slash') {
        // a Sentinel's sweep: its right gauntlet drawn far back across its body and up as the arc burns in, its
        // shoulders wound against its hips, then swept out round through the arc on the hit, its weight going after it
        const hs = SENTINEL_HITS.slash, wind = smooth(ramp(k, 0, hs * 0.85)) * (1 - ramp(k, hs - 0.04, hs + 0.04));
        const out = ramp(k, hs - 0.05, hs + 0.05) * (1 - smooth(ramp(k, hs + 0.15, 1)));
        j.shoulderR.rotation.x += -1.3 * wind - 1.1 * out;
        j.shoulderR.rotation.z += 1.0 * wind - 1.15 * out;
        j.elbowR.rotation.x += -1.1 * wind - 0.1 * out;
        j.spine.rotation.y += 0.65 * wind - 0.75 * out;
        j.chest.rotation.y += 0.2 * wind - 0.25 * out;
        j.spine.rotation.x += 0.1 * wind + 0.15 * out;
        j.shoulderL.rotation.z += 0.35 * wind;
        j.body.position.y += -0.05 * (wind + out);
      } else if (a.name === 'hurl') {
        // a Sentinel's throw: bent down to tear a stone from the floor at its right foot, risen with it drawn back
        // over its shoulder, its left arm out at what it aims at, then flung over on the hit
        const hh = SENTINEL_HITS.hurl, tear = ramp(k, 0, hh * 0.3) * (1 - ramp(k, hh * 0.3, hh * 0.55));
        const back = ramp(k, hh * 0.35, hh * 0.85) * (1 - ramp(k, hh - 0.03, hh + 0.03));
        const over = ramp(k, hh - 0.05, hh + 0.04) * (1 - smooth(ramp(k, hh + 0.15, 1)));
        j.spine.rotation.x += 0.75 * tear - 0.25 * back + 0.45 * over;
        j.body.position.y += -0.12 * tear;
        j.kneeL.rotation.x += 0.5 * tear;
        j.kneeR.rotation.x += 0.6 * tear;
        j.thighL.rotation.x += -0.35 * tear;
        j.shoulderR.rotation.x += -0.6 * tear - 2.7 * back - 1.4 * over;
        j.shoulderR.rotation.z += -0.2 * back;
        j.elbowR.rotation.x += -1.4 * back - 0.1 * over;
        j.spine.rotation.y += 0.5 * back - 0.4 * over;
        j.shoulderL.rotation.x += -1.1 * back + 0.3 * over;
        j.shoulderL.rotation.z += 0.3 * back;
        if (held) held.scale.setScalar(k > hh * 0.2 && k < hh ? 1 : NO_SIZE);
      } else if (a.name === 'smite') {
        // the Guardian's smite: both fists locked together and raised high over its helm through the long warning, the
        // helm thrown back and its whole body drawn up and back, a tremor through it at the top as its carvings blaze,
        // then hammered down before it on the hit, dropped into a lunge, its fists in the floor a moment
        const up = smooth(ramp(k, 0, h * 0.7)) * (1 - ramp(k, h - 0.06, h));
        const down = ramp(k, h - 0.06, h) * (1 - smooth(ramp(k, h + 0.3, 1)));
        const quiver = ramp(k, h * 0.55, h * 0.75) * (1 - ramp(k, h - 0.06, h)) * Math.sin(k * 160) * 0.02;
        j.shoulderL.rotation.x += -3.0 * up - 1.4 * down;
        j.shoulderR.rotation.x += -3.0 * up - 1.4 * down;
        j.shoulderL.rotation.z += -0.35 * up - 0.2 * down;
        j.shoulderR.rotation.z += 0.35 * up + 0.2 * down;
        j.elbowL.rotation.x += -0.45 * up;
        j.elbowR.rotation.x += -0.45 * up;
        j.spine.rotation.x += -0.32 * up + 0.95 * down + quiver;
        j.chest.rotation.z += quiver;
        j.neck.rotation.x += -0.3 * up + 0.25 * down;
        j.body.position.y += 0.04 * up - 0.28 * down;
        j.thighL.rotation.x += -0.7 * down;
        j.kneeL.rotation.x += 0.95 * down;
        j.thighR.rotation.x += 0.25 * down;
        j.kneeR.rotation.x += 0.7 * down;
        glowSlit = 1 + 3 * ramp(k, 0, h) * (1 - ramp(k, h, Math.min(1, h + 0.3)));
      }
    }
    if (held && a?.name !== 'hurl') held.scale.setScalar(NO_SIZE);
    if (st.hit > 0) j.spine.rotation.x += -0.12 * st.hit;
    // (eased in and out, so a walk begun or a leap never drops it by it at once; none of it kneeling, nor fallen)
    const planted = st.dead < 0 && !lifted && GUARDIAN_WALK.ik ? legW * (1 - st.move) : 0;
    tall += (planted - tall) * Math.min(1, st.dt * 5);
    j.body.position.y += STANCE.tall * tall;
    if (st.dead >= 0) {
      deathFall(j, st.dead, 1);
      legs.reset();
    } else if (legW <= 0 || lifted || !GUARDIAN_WALK.ik) legs.reset();
    else {
      // (its left foot a little ahead, both turned out: under its hips they stood as two columns)
      legs.stance(0, STANCE.half, STANCE.ahead, STANCE.out);
      legs.stance(1, -STANCE.half, -STANCE.ahead, -STANCE.out);
      legs.update(st.dt, st.phase, st.dead, legW);
    }
    // (the tabards and tassets kept off the thighs as they swing: after the leg IK, which turns the thighs again to
    // plant the feet; turned by the cycle's thighs before it, the knees came through them, round 18)
    const skirts = GUARDIAN_WALK.skirts, swingL = swingOf(j.thighL), swingR = swingOf(j.thighR);
    const legsNow = [{ thigh: j.thighL, knee: j.kneeL }, { thigh: j.thighR, knee: j.kneeR }];
    const fore = Math.max(0, -swingL, -swingR) * 0.85, aft = Math.max(0, swingL, swingR) * 0.85;
    const ahead = legPoints(legsNow, true, _ahead), behind = legPoints(legsNow, false, _behind);
    tabardF.position.z = TABARD_OFF.front + (skirts ? rideOut(ahead, _frontRest, FRONT_WIDE / 2, true, -0.03) : 0);
    tabardB.position.z = -TABARD_OFF.back + (skirts ? rideOut(behind, _backRest, BACK_WIDE / 2, false, 0.03) : 0);
    tabardF.rotation.x = -(skirts ? clearSwing(ahead, tabardF.position, frontLength, FRONT_WIDE / 2, true, -0.03, fore) : 0);
    tabardB.rotation.x = skirts ? clearSwing(behind, tabardB.position, backLength, BACK_WIDE / 2, false, 0.03, aft) : 0;
    tassetL.rotation.x = (Math.min(0, swingL) * TASSET_FOLLOWS + Math.max(0, swingL) * TASSET_BACK) * skirts;
    tassetR.rotation.x = (Math.min(0, swingR) * TASSET_FOLLOWS + Math.max(0, swingR) * TASSET_BACK) * skirts;
    // (its lanterns swung by its stride, against its step, and a little out as it turns)
    for (const [i, hang] of lanterns.entries()) {
      hang.rotation.x = LANTERN_HANG.swing * m * Math.sin(cycle + (i ? Math.PI : 0) + 0.6);
      hang.rotation.z = (i ? -1 : 1) * 0.06 * m;
    }
    // its plates cracked off by its phases; the lantern brighter as they go, and pulsing slowly while open
    const phaseNow = st.boss?.phase ?? 0, open = (st.boss?.weak ?? 0) > 0;
    plates.forEach((p, i) => p.scale.setScalar(deepstone && phaseNow > i ? GONE : 1));
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.7);
    const charge = traced(a);
    const blaze = a?.name === 'smite' ? 5 * charge : 0;
    core.emissiveIntensity = (deepstone ? 3 + phaseNow * 2.2 : 1.5) + (open ? 4 + 2 * pulse : 0) + blaze;
    slit.emissiveIntensity = 4 * glowSlit * (1 + phaseNow * 0.25);
    // (its aura's part on the body: the carvings breathing a faint light while it's awake, slowly, under a beat in
    // four seconds; traced bright through a great attack)
    const breath = awake * (0.055 + 0.028 * Math.sin(t * 1.4));
    blue.emissiveIntensity = 0.06 + awake * 0.52 + charge * 1.8;
    violet.emissiveIntensity = 0.06 + awake * 0.46 + charge * 1.6;
    const gleam = (deepstone ? 1.45 : 0.86) * charge + breath;
    slate.emissiveIntensity = gleam;
  }

  return { root, kit, joints: j, animate, height: C.height, dispose() { kit.dispose(); } };
}
