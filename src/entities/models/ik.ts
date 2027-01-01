// Leg IK for the humanoid rig: feet that stay where they are put. The procedural walk cycle (rig.ts `walkCycle`) swings
// the legs as rotations, which slides every foot along the floor; this runs after the pose and takes the legs over:
// a planted foot is held at a spot in the world while the body moves over it, a swinging foot arcs from where it left
// to where it will land (ahead of the body, predicted from its speed), a standing character re-steps when its feet
// have fallen far from under it or it turns, the pelvis drops when a foot would be out of reach, and a foot lies level
// on the ground (`groundHeight`, so the dais steps work). Each leg is then solved as two-bone IK (`reachArm`, hinged
// the other way) and blended over the pose it replaces. The stride's timing still comes from the walk cycle's own
// phase (the arms swing by it too), which the gait rate keeps in step with the speed (`gaitRate`).
//
// A frame of `LegIK.update` goes: the body's lean and the pelvis's turn (`leanIntoMotion`, `turnPelvis`), its motion
// and the gait's timing (`followMotion`), each foot stepped (`stepFoot`: a stride started or carried on, a step
// taken, a planted foot tended, the ankle's target placed), the pelvis dropped until both feet are in reach
// (`dropPelvis`), and each leg solved onto its target (`solveLeg`). What the steps share is the frame's `GaitFrame`.
//
// `LookAt` turns the neck and head onto a point of interest, within limits.
import { Bone, Euler, Geometry, Mat4, Mesh, Node, Quat, SkinnedMesh, Vec2, Vec3 } from '../../engine/api/index.ts';
import type { Joints } from './rig';
import type { Flight } from '../stairFlight';
import { reachArm, updateJoints } from './rig';
import { groundHeight } from '../../world/ground';
import { tunable } from '../../core/tuning';
import { angleDamp, damp, lerp } from '../../util';
import { ROM, ROM_ON, clampAnkle, clampAnkleRoll, twistAngle } from './anatomy';
import { curve, type Keys } from './motion';
import { Glance } from './glance';
import { predictMotion, QUICK, stepVelocity, timeToSlow, WEIGHTY, type Flat, type Footing, type StepGoal } from '../movement';
import type { RunLegs } from './runForm';
import { RustLegs } from './rustLegs';

/** `?ik=0` keeps the walk cycle's own legs and its old gait, for A/B comparison */
export const IK = typeof location === 'undefined' || !/[?&]ik=0/.test(location.search);
/** the ankle joint's height above the sole, the same as `groundFeet`'s */
export const FOOT_H = 0.07;

/** A foot's extent from its ankle, in the ankle's own frame (rig units). */
export interface FootShape {
  /** how far its sole hangs below the ankle */
  sole: number;
  /** how far it reaches ahead of the ankle, and behind it */
  toe: number;
  heel: number;
}

/** each rig's feet as they were first read, or as they were said to be (`shoe`) */
const SHOD = new WeakMap<Joints, FootShape[]>();
/** Both feet of `j` as long and as thick as `foot`, said before anything walks it: a villager's, whose shoes are his
 *  grown body's and never on the rig. */
export const shoe = (j: Joints, foot: FootShape): void => { SHOD.set(j, [foot, foot]); };

/** How a foot's sole hangs below its ankle, and how far it reaches ahead of it and behind it (rig units), from the
 *  bounds of the meshes on its ankle and of the skinned vertices the ankle owns. */
export function footShape(ankle: Node, root: Node): FootShape {
  const bounds = { sole: 0, toe: 0, heel: 0, any: false };
  const point = new Vec3();
  const take = (p: Vec3): void => {
    bounds.sole = Math.max(bounds.sole, -p.y);
    bounds.toe = Math.max(bounds.toe, p.z);
    bounds.heel = Math.max(bounds.heel, -p.z);
    bounds.any = true;
  };
  ankle.updateMatrix();
  const walk = (parent: Node, matrix: Mat4): void => {
    for (const child of parent.children) {
      child.updateMatrix();
      const childMatrix = matrix.clone().multiply(child.matrix);
      const geometry = (child as Mesh).geometry as Geometry | undefined;
      if (geometry && (child as Mesh).isMesh && child.visible) {
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          take(point.fromBufferAttribute(positions, i).applyMatrix4(childMatrix));
        }
      }
      walk(child, childMatrix);
    }
  };
  walk(ankle, new Mat4());
  // skinned pieces (a shin ending below the ankle): the vertices this bone owns, in the bone's own space at the bind
  // pose
  const bind = new Mat4();
  root.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.visible) return;
    const bone = mesh.skeleton.bones.indexOf(ankle as Bone);
    if (bone < 0) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    if (!skinIndex || !skinWeight) return;
    bind.copy(mesh.skeleton.boneInverses[bone]).multiply(mesh.bindMatrix);
    for (let i = 0; i < position.count; i += 3) {
      let weight = 0;
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === bone) weight += skinWeight.getComponent(i, k);
      if (weight >= 0.999) take(point.fromBufferAttribute(position, i).applyMatrix4(bind));
    }
  });
  if (!bounds.any) return { sole: FOOT_H, toe: 0.14, heel: 0.05 };
  return {
    sole: Math.min(0.25, Math.max(0.03, bounds.sole)),
    toe: Math.min(0.4, Math.max(0.05, bounds.toe)),
    heel: Math.min(0.2, Math.max(0.02, bounds.heel)),
  };
}

const TAU = Math.PI * 2;
/** radians of forward lean per m/s of speed (at 0.045 a hero at a run leant 16 degrees from his feet and his trunk
 *  19, a runner's 10), and the share of a stop's own lean (`atan` of its deceleration over gravity's) a body brought
 *  to a stop from a run takes: it comes upright and back over the feet braking it */
const LEAN = 0.028;
const PUSH_LEAN = 0.5;
/** a stop's lean back fades out as its speed falls under this (m/s: a jog) */
const BRAKE_SPEED = 2;
const GRAVITY = 9.81;
/** a body easing towards a velocity slower than this is stopping (m/s); a stopping body's landing drawn back onto
 *  where its foot will stand comes across onto it over this much drawn back, and one short of it by up to this much
 *  is drawn on towards it (m, at a man's scale) */
const STOP_GOAL = 0.05;
const REST_ACROSS = 0.1;
const REST_PULL = 0.25;
/** a body that stops with a planted foot up to this far ahead of or behind its stance's spot keeps it there (a share
 *  of the leg's length) */
const SPLIT = 0.25;
/** and across, this far from its stance's spot (a share of the leg): a foot coming down as the keys were let go landed
 *  8 cm out from its spot, its landing drawn there too late to reach it, and stepped across once the body stood */
const SPLIT_ACROSS = 0.12;
/** a stride the body stops under finishes in what its swing had left, but no quicker than this (s) */
const STOPPED_LEAST = 0.08;
/** with both feet in the air as the body brakes, the later lands at least this much after the other (s): a braking
 *  step (each hurried to land while there was speed to brake, a stop let go in a run's flight came down on both feet
 *  in the same frame, a hop) */
const BRAKE_STEP = 0.12;
/** a moving body slowing under this stands (m/s) */
const STAND_SPEED = 0.25;
/** how far (of the leg's length) a foot given back part way may stand both from its place and out from its hip before
 *  it steps in all the same */
const CARRIED_OFF = 0.35;
/** A run's foot in the air is pitched from its shin as a runner's is: pointed this far down from square to it as it
 *  leaves (rad), square to it by `RUN_TOE_SQUARE` of the swing, and from `RUN_TOE_HOLD` handed back to its pitch in
 *  the world by `RUN_TOE_LEVEL`, to land. Pitched in the world alone, under a knee folded up behind it was bent up
 *  against the shin as far as the ankle goes in the air, 20 degrees, all through the swing (a runner's -24 to 2). */
const RUN_TOE_OFF = 0.42, RUN_TOE_SQUARE = 0.55, RUN_TOE_HOLD = 0.55, RUN_TOE_LEVEL = 0.9;
/** a stopping run's stride in the air lands by the time the body is down to this share of the speed it stopped from
 *  (a walk's as it stands) */
const STOP_LAND = 0.2;
/** braced as he brakes in a strike (`braced`), a foot nearer than this to where it will stand stays where it landed (m at
 *  a man's scale: a boot's length) */
const BRACED_STEP = 0.3;
/** Braking sideways in a strike (`bracesWide`), the foot on the side he goes to comes down this far `out` past where it
 *  will stand (m at a man's scale), if he goes at least this fast (`from`, m/s) and that much sideways (`aside`, its
 *  share): `within` s of his braking, but no swing quicker than `swing` s (leaving late, it was up 5 frames), eased out
 *  at `eases` (1/s) while it is in the air. Nearer than `short` to there (m), it is there. Down, it stays `stays` s
 *  whatever the next blow asks of it, as long as a braking step bears a man */
export const WIDE_PLANT = tunable('widePlant', {
  on: 1, out: 0.2, from: 1, aside: 0.4, short: 0.14, eases: 14, within: 0.16, swing: 0.12, stays: 0.3,
});
/** a rooted body's feet stay where they stand until he faces this far from where he was rooted (rad) */
const ROOT_TURN = 0.35;
/** a standing body turning faster than this (rad/s, `yawRate`) is wheeling round on its feet: it steps quicker, and
 *  a step already in the air comes down this many times as quickly */
const WHEEL_STEP = 2, WHEEL_HURRY = 2.5;
/** moving faster than this (m/s), a body turning round turns on its strides, no step of a planted foot's own */
const WHEEL_SPEED = 1.5;
/** moving, a step in the air comes down this many times as quickly while the planted leg is solved past a range,
 *  which waits for the step to land */
const STUCK_HURRY = 5;
/** the fastest a foot's target may move (m/s at the scale of a man: a base and a share of the body's speed; a running
 *  swing peaks near twice it) */
const FOOT_V = 4, FOOT_VK = 2.5;
/** a foot in the air clears what is under it by this much, looking this far ahead along its way to its landing, in
 *  this many steps (m at a man's scale), and rising over what is ahead at this slope (m a metre) */
const CLEAR = 0.03, CLEAR_AHEAD = 0.35, CLEAR_STEPS = 7, CLEAR_SLOPE = 1;
/** how quickly a foot in the air settles once past a higher level (1/s) */
const CLEAR_DOWN = 12;
/** the share of its step from which a foot comes down onto the level it lands on */
const CLEAR_LANDS = 0.75;
/** A standing body's step from rest is lifted this share of a walk's lift, clears what is under it by this share of a
 *  stride's margin, and comes down from this share of itself on. (Lifted and held as a stride's, its knee folded, its
 *  shin tilted past what the ankle gives, its toes hung and it was lifted the more to clear them: 10 cm up three
 *  quarters through the last step of a rise, then down in three frames, the knee turning 17 degrees in one of them) */
const STANDING_LIFT = 0.7, STANDING_CLEAR = 0.5, STANDING_LANDS = 0.5;
/** how far along its stride a moving foot's landing may move to keep its toes off a riser, in steps of (m at a man's
 *  scale) */
const RISER_SHIFT = 0.3, RISER_STEP = 0.01;
/** how far a planted foot may be turned from the body's facing (rad) */
const YAW_MAX = 0.5;
/** how fast a runner's planted boot turns on its ball (rad/s: 800 degrees, a hard pivot's) */
const PIVOTS = 14;
/** how far the pelvis may turn from the chest (rad) to face the way the body travels while its chest faces the aim */
const TWIST = 0.8;
/** a planted foot's way from its knee's at most (rad, inside the ankle's twist), and how far the knee turns from the
 *  hips' way at most (the hip's turn) */
const KNEE_FOOT = (ROM['ankle.twist'][1] - 6) * Math.PI / 180, HIP_TURN = (ROM['hip.rotation'][1] - 5) * Math.PI / 180;
/** how much sooner than those two together a planted foot pivots after the hips (rad: the knee's pole sits off its
 *  line, so the ankle measured 12 degrees more twisted than they add up to) */
const PIVOT_EARLY = 0.2;
/** a planted foot's twist on its shin at most (rad: a little past the ankle's range, within what the body's watch lets
 *  by; at the range or inside it, a foot pivoted at ordinary turns and the gait broke its rhythm and crossed its legs
 *  more) */
const ANKLE_TWIST = (ROM['ankle.twist'][1] + 3) * Math.PI / 180;
/** how far back from the pelvis a foot in the air's thigh goes at most (rad, a little inside the hip's extension) */
const HIP_BACK = (ROM['hip.flexion'][0] + 2) * Math.PI / 180;
/** how far a knee folds at most to keep its thigh within that (rad, between the thigh and the line to the foot), and
 *  how fast that fold comes and goes (rad/s) */
const FOLD_MOST = 1.4, FOLD_RATE = 3;
/** how far a foot in the air's thigh goes in across the body and out to its side at most (rad, a little inside the
 *  hip's adduction and abduction) */
const HIP_IN = (ROM['hip.abduction'][0] + 1) * Math.PI / 180, HIP_OUT = (ROM['hip.abduction'][1] - 1) * Math.PI / 180;
/** how far a planted foot's ankle may fall short of its target before it counts as dragged (m at a man's scale) */
const DRAG_SLACK = 0.03;
/** the share of the cycle on the ground from which the gait is a walk, a foot always down */
const WALK_SUPPORT = 0.5;
/** how much further behind its hip than its planned stance leaves it a planted foot is left behind (a share) */
const BEHIND_SPARE = 1.2;
/** a pose takes the legs from the IK under this weight (`update`): their feet follow the pose's from then on. (At 0.5, a
 *  sit taking them as he goes down had the IK started afresh halfway, its feet, lean and twist reset while it was still
 *  half the pose, and his whole upper body jumped 6 to 9 cm in a frame on every seat) */
const OWNED_BELOW = 0.05;
/** a pose taking the legs has them from this share down (its share of them growing, frame by frame): they go from how
 *  they were last solved to the pose, and the feet step for nothing meanwhile. (Stepped on, the feet went after a stance
 *  under a body going down onto its seat, and by a fire his thigh turned 56 degrees in a frame, `lab legturns`) */
const TAKEN_BELOW = 0.95;
/** a body its pose has turned further than this off the way it faces (rad) is still on its way round: the legs a pose
 *  gives back stay its own till then. (Planted as Steel Tempest's spin ended, half a turn before he came to rest, his
 *  feet were left 38 cm out from his hips, his shins crossed for half a second) */
const TURNED_OFF = 0.35;
/** a leg this much the solver's is shown as it solved it */
const WHOLE = 0.999;
/** a walk cycle turning slower than this (rad/s) is standing still: a body that moves so is moved by its pose */
const CYCLE_STILL = 1;
/** how fast the solver's turn of a leg off the pose fades once the pose has it, and shows while the leg is only part
 *  the solver's (1/s): the second over what's left of the pose's share, so the less of the leg is the solver's the
 *  softer its own steps come through, and a leg all but its own follows them at once */
const TURN_FADES = 3;
const TURN_SHOWS = 2;
/** and from none as the pose lets a leg go, quicker by this much each second (1/s2), for this long (s): a pose that
 *  keeps a leg till the solver has all but the whole of it would show its turn in a frame */
const TURN_GROWS = 300, TURN_GROWN = 0.25;
const NO_TURN = new Quat();
/** how far a knee bends at most while its leg is part the pose's (rad) */
const KNEE_MOST = (ROM['knee.flexion'][1] - 2) * Math.PI / 180;
/** how fast the pelvis sinks or rises for the legs' reach at most (m/s) */
const DROP_RATE = 1.5;
/** the most the pelvis sinks for the stance the gait plans (leg lengths: a stalking walk's bent knees) */
const CROUCH_MOST = 0.12;
/** how far a planted foot's heel lifts at most for a shin leaning over it (rad of pitch, as `peel`'s) */
const HEEL_MOST = 1.15;
/** how far a planted foot's heel lifts past what the ankle's bend needs (rad: the pitch moves the ankle, and the
 *  shin with it) */
const HEEL_SPARE = 0.02;
/** how many times a planted foot's pitch is set again for its ankle's bend (at three, a foot under a warrior sunk low as he
 *  stopped was still bent 2 degrees past, and leapt 32 cm as it was let go for it) */
const HEEL_PASSES = 6;
/** how many times a runner's planted leg is solved again for the edge its foot is tipped onto, and how far off the sole's
 *  middle that edge is (a share of the foot's length) */
const EDGE_PASSES = 2, SOLE_HALF = 0.17;
/** how long after it lands a foot tipped onto its edge takes to rise onto it (s): the 2 cm it rises straightened his
 *  knee 18 degrees in the frame it came down */
const EDGE_RISES = 0.07;
/** how far the chest may turn on the pelvis (rad, a little inside the trunk's range) */
const TRUNK = (ROM['spine.rotation'][1] - 3) * Math.PI / 180;
/** how long the legs go backwards along the pelvis's line after a reversal before it turns round to the new way (s) */
const BACK_HOLD = 0.7;
/** choosing whether the legs walk forwards or backwards along the pelvis: what a radian of the pelvis's turn costs
 *  against a radian of the legs going off its line, and how much better the other way must be to switch */
const TURN_COST = 0.4, HYST = 0.15;
/** and what running backwards costs a runner besides (rad off its line): a person runs so only with his way well behind
 *  him (the mage, aiming square to his way, ran backwards, his hips turned the long way round over a planted foot) */
const RUNS_BACK_COST = 0.35;
/** how quickly that choice follows the pose's own twist of the chest on the hips (1/s): the range the pelvis may turn
 *  in moves with it, and by each frame's, an attack's blows twisting the chest one way and the other turned the legs
 *  from walking forwards to backwards and back along a strafe every few blows, the pelvis swinging 130 degrees each
 *  time and the feet stepping across it; a side-on draw's lasting twist still lets an archer's hips turn round */
const POSE_TWIST_FOLLOW = 2;
/** how fast the pelvis may turn on the legs (rad/s) */
const TWIST_RATE = 4.5;
/** how fast the pelvis turns in the world at most (rad/s): the body's facing swung round onto the way it goes at a
 *  reversal by up to 42 degrees a frame, and the pelvis, turned from it, snapped round 35 degrees in one; the trunk
 *  takes the rest, within its turn, as a person turning round leads with the chest */
const PELVIS_TURN_MOST = 10;
/** the time a pose taken up as it stands is given (s, `LegIK.resume`): none at all, and the legs aren't stepped */
const RESUMES = 1e-4;
/** how far off the pelvis's line the legs step before it turns towards the way they go (rad): a diagonal is walked
 *  with the hips half turned, as a person does, so going from forwards to backwards along it turns them less */
const SLACK = 0.35;
/** the tightest curve a landing is put on (1/m, for legs 0.9 m long), how far the way the body goes may turn in a frame
 *  and still count as a curve (rad: more is a reversal's flip), and how quickly the curve is followed (1/s) */
const CURVE_MOST = 1.8, CURVE_FLIP = 0.3, CURVE_RATE = 8;
/** how far ahead along the curve the pelvis looks for the way the body will go (s: about the lag of the smoothed
 *  velocity and of the pelvis's own easing together) */
const CURVE_LEAD = 0.18;
/** where the ball of the foot is, as a share of the way from the ankle to the toes: a planted foot turns about it */
const BALL = 0.7;
/** a corner of a tipped boot's sole this much over its lowest bears nothing (m) */
const BEARS = 0.02;
const _corner = new Vec3(), _corners = [0, 1, 2, 3].map(() => ({ at: new Vec3(), high: 0 }));
/** What a boot's sole (`shape`) stands on as its ankle has it, in `on` (the ankle's frame): its corners' middle, each
 *  counted by how low it lies; how high the lowest is (the world). */
function standsOn(shape: FootShape, ankle: Node, on: Vec3): number {
  const half = SOLE_HALF * (shape.toe + shape.heel), sc = ankle.getWorldScale(_corner).x;
  let lowest = Infinity, bears = 0;
  _corners.forEach((corner, i) => {
    corner.at.set(i & 1 ? half : -half, -shape.sole, i & 2 ? -shape.heel : shape.toe);
    corner.high = _corner.copy(corner.at).applyMatrix4(ankle.matrixWorld).y;
    lowest = Math.min(lowest, corner.high);
  });
  on.set(0, 0, 0);
  for (const { at, high } of _corners) {
    const share = Math.max(0, 1 - (high - lowest) / (BEARS * sc)) ** 2;
    on.addScaledVector(at, share);
    bears += share;
  }
  on.divideScalar(bears);
  return lowest;
}
/** a planted foot pitched up this much (rad) stands on the tips of its toes */
const TIPTOE = 0.12;
/** the ball of the foot (`BALL`), and how far a standing body's planted foot lags its stance's turn before it turns on
 *  its ball after it (rad), for a brain that places its feet (world/tavernKeeper.ts) */
export const FOOT_BALL = BALL, FOOT_LAGS = YAW_MAX;
/** how far past its window a foot that missed it still goes late (a share of the time on the ground between its
 *  windows) */
const LATE_SHARE = 0.5;
/** how far before its window (a share of the window) a stride may start, when the body would otherwise leave the
 *  planted foot behind */
const EARLY = -1;
/** the shortest a stride takes (s): about half a sprinter's swing */
const SWING_LEAST = 0.2;
/** the shortest swing of a runner's whose window the cycle has left behind (s: a sprinter's takes about 0.3) */
const RUN_SWING_LEAST = 0.3;
/** the longest a stride takes (s): a slow walk's swing. A stride goes on with the cycle, and at least at the pace
 *  that has it land in the time planned as it left (followed alone, the cycle stalled as the body slowed through a
 *  reversal, and a foot hung in the air a whole second, twice its swing, as if the body were hung from a string) */
const SWING_MOST = 0.55;
/** the first stride from standing (the body stood this much: `standK`) takes at most this long (s) */
const STOOD = 0.5, FIRST_STRIDE = 0.2;
/** how quickly the body's swing follows the feet onto where they are in their swings (1/s: `bodyPhase`) */
const FEET_FOLLOW = 12;
/** how far through a swing its landing starts to settle sideways where it is */
const LAND_SETTLE = 0.5;
/** a stride further on than this lands rather than being aimed again, and the shortest a stride re-aimed takes from
 *  where the foot is (s) */
const REAIM_UNTIL = 0.85;
const REAIM_LEAST = 0.1;
/** a stance across the legs' line covers this share of the ground one along it does (the legs never cross, and a hip
 *  opens less than it swings), and how quickly the cycle's quickening for it follows the way the body goes (1/s) */
const ACROSS = 0.7, ACROSS_RATE = 6;
/** the walk cycle moves on at most this many times its own pace, so a planted foot's window comes round before the
 *  body has it far behind (`cadence`), and how quickly the hurry follows what the feet ask (1/s) */
const HURRY_MOST = 2.5, HURRY_RATE = 12;
/** a stride in the air goes on at no less than this share of the pace planned as it left, the cycle stalling under
 *  it (a reversal's speed passes through nothing): following the cycle alone, a swing hung in the air a second */
const STALL_PACE = 0.5;
/** how quickly a moving stride's landing follows the game's goal for the body (1/s, `easedOff`): at once, every turn
 *  of the keys moved the landings, and going round in circles the ankles jerked a sixth more often */
const GOAL_FOLLOW = 10;
/** how far a runner's foot may be turned into the curve as it lands (rad) */
const LAND_TURN = 0.4;
/** the push aside from which a runner's foot lands out from under him to give it, and over how much more it does so
 *  wholly (m/s²) */
const PLANT_FROM = 3;
const PLANT_OVER = 5;
/** how quickly a foot in the air goes over to where it has to land to push (1/s) */
const PLANT_EASE = 18;
/** the share of his way a runner has still to turn from which his steps quicken, over how much more they do so wholly,
 *  and how soon (1/s) */
const QUICK_FROM = 0.1;
const QUICK_OVER = 0.8;
const QUICK_RATE = 15;
/** a new way he has under this share of its speed along is a change of way, which his steps quicken for, and for this
 *  long after (s; the keys' next diagonal is a curve he leans into: quickened for it too, running round by the keys took
 *  4.6 steps a second against 3.6) */
/** a push that would lean him this share of his most counts as turning that way: less is a hand's shake on the mouse */
const SIDE_FROM = 0.7;
const CUT_ALONG = 0.3, CUT_LASTS = 0.35;
/** the share of a lean his head takes back on his aim */
const AIM_HEAD = 0.85;
/** how long the other foot is in the air before a planted one may leave the ground too (s): both leaving together
 *  is a hop (a run's feet leave half a cycle apart) */
const HOP_GAP = 0.1;
/** and how much of a cycle, unless it is dragged: a foot leaving a few frames after the other swings with it, both
 *  legs together, a gallop (a run's feet leave half a cycle apart; let go after `HOP_GAP` alone, a foot the body had
 *  left behind or a turn had left across the pelvis went 5 or 6 frames after the other, at every set-off and turn) */
const GALLOP_GAP = 0.3;
/** a runner's leg about to run out of length in this long (s) has the other foot hurry down, in a swing this short (s),
 *  and goes once that is this far through it */
const CATCH_IN = 0.1, CATCH_SWING = 0.2, CATCHES = 0.75;
/** how long a runner is off both his feet between his steps at most (s) */
const FLIGHT = 0.2;
/** ...and as a turn back leaves his feet out of step with the cycle, how many times its own pace the cycle goes at most
 *  to bring the next one down in time, and how quickly it takes that up (1/s); how far behind him a foot goes (leg
 *  lengths) before it leaves the ground, over the speed he runs at from (m/s); and how much longer than his run's own
 *  flight he may be in the air before the cycle is asked for more, and at least (s; the lab's `flight.most=1`: never) */
const FLIES = tunable('flight', { most: 1.8, takes: 30, leg: 0.75, from: 2.6, over: 1.2, least: 0.08 });
/** further than this in a frame he was placed, not moved (m) */
const PLACED = 0.8;
const _runsAt = new Vec3(), _runsWay = new Vec3(), _runsFrom = new Vec3();
/** a foot he has driven himself aside off this hard or harder (`cuts`) goes sooner once its leg has run out: as the other
 *  lands within this long (s), or his own run's time off both feet where that is longer */
const CUTTING = 0.2, CATCH_AIR = 0.12;
/** how far through a step taken standing a runner's foot lands from as he sets off, the other foot going first */
const STEP_ALL_BUT_DOWN = 0.6;
/** a runner's foot whose leg has run out goes this much before its turn at most, the other still on its way (s) */
const DUE_SOON = 0.05;
/** how far through its window a runner's foot come down in it is no more taken up again in it (a share of it) */
const LATE_IN_WINDOW = 0.85;
/** how long a foot is down before the body leaving it may send it on its stride (s): sooner than a foot out of reach
 *  re-steps on its own (0.04 s, in `tendPlantedFoot`), or that extra step comes first and the same foot leaves twice
 *  running (5 times in the warrior's walk across the steps, at each reversal) */
const STRIDE_AFTER = 0.03;
/** how far out of the pelvis's middle a foot lands at least, and how far across it a planted foot may be before it
 *  steps back (m at a man's scale) */
const GAP = 0.05, CROSS = 0.08;
/** how far out of the pelvis's middle a moving foot lands at most, at a walk and at a run (m at a man's scale), and
 *  how far out a foot in the air passes the other at least: a runner's feet land nearly in a line, 5 to 10 cm apart,
 *  a walker's 10 to 15 (landed under their hips, a hero's were 23 cm apart running straight on, 36 to 42 strafing,
 *  and he ran with his legs apart) */
const WALK_TRACK = 0.07, RUN_TRACK = 0.05, SWING_GAP = 0.08;
/** a heavy body sent back against its way lands its feet this much further out (m at a man's scale, for one with no grip at
 *  all), less below this speed (m/s): on a runner's line, the whole of him came round over one boot's width, knees together */
const BRACED_OUT = 0.3, BRACED_SPEED = 1;
/** the feet keep to their track only as the body goes within this of the way it faces (the cosine of the angle) */
const TRACK_FACING = 0.7;
/** standing, a planted foot out of reach steps only to a spot at least this far off (a share of the leg): one landing
 *  where it already is lands out of reach again (the pelvis rose while it was up), and on a dais step it beat up and
 *  down 5 times a second */
const NEAR_STEP = 0.03;
/** standing, a foot's spot by an edge moves to the nearest place it fits on the body's level, looked for in rings this
 *  far apart (m at a man's scale), at most this many, each this many places round */
const EDGE_RING = 0.01, EDGE_RINGS = 30, EDGE_ROUND = 24;
/** a standing foot put onto the body's level by an edge may come this near the pelvis's middle (m, at a man's
 *  scale): as a person by a ledge narrows the stance to keep a foot on it (kept `GAP` out, its ball's margin and a
 *  foot turned out a little left no place on the dais for the outer foot until the body stood 12 cm inside its
 *  edge, and the foot stood on the step below) */
const EDGE_GAP = 0.02;
/** how far inside its level's edge a standing foot's ball is put at least, along the foot and across it, and its heel
 *  and toes clear of a higher level (m at a man's scale): put down on the edge itself, the 2 cm it rolls on landing
 *  took its ball over it, or its toes into the riser */
const EDGE_MARGIN = 0.03;
/** how far the pelvis is lifted over the pose (rig units) before the reach limit brings it back: the rest pose stands
 *  with bent knees */
const RISE = 0.03;
/** how fast it's raised so once the legs are the solver's, and let down as the pose has both (1/s) */
const RISES = 4;
/** the share of the body's speed a planted foot moves at during a run */
const SLIP = +(typeof location === 'undefined' ? '0' : (new URLSearchParams(location.search).get('slip') ?? '0'));
/** how far ahead of its hip a foot may land, in leg lengths */
const AHEAD = 0.34;
/** a walk's: it lands about half its stance ahead and leaves half behind (held to a run's, a fast walk's stance left
 *  each foot 0.6 m behind its hip, the hip 6 degrees past its extension, and the knee folded at once as it rose) */
const WALK_AHEAD = 0.55;
/** how far behind its hip a planted foot may be left as the body passes over it (leg lengths): its leg 25 degrees
 *  back, within the hip's 30 of extension */
const BEHIND = Math.sin(25 * Math.PI / 180);
/** the most ground a planted foot passes under the body in one contact (leg lengths): as far as it lands ahead and
 *  may be left behind, so faster the contact is shorter, as a runner's is. (At 1.1 leg lengths, locked to the walk
 *  cycle, a run's foot was left 65 cm behind the hips at the end of every stance, the hip 9 to 22 degrees past its
 *  extension: the back leg stuck out behind.) */
const STANCE = AHEAD + BEHIND;
const WALK_STANCE = WALK_AHEAD + BEHIND;
/** a swing lands with this share of the stance's backward stroke (relative to the hip), so a foot never skids as it
 *  takes the ground and paws back a little as it lands, as a runner's does; it leaves with less, or it trails far
 *  behind the hip before it comes forward */
const STROKE_IN = 0.8, STROKE_OUT = 0.5;
/** a run's leaves with all of it, its heel coming up behind before the leg comes through, as a runner's does (with a
 *  walk's half, the ankle was under the hip by mid-swing, the thigh driven up to 76 degrees, a runner's 36) */
const RUN_STROKE_OUT = 0.8;
/** A runner's leg through a swing, from leaving the ground (0) to landing (1): the thigh's line against straight down
 *  (forward positive) and the knee's bend (deg), at a jog (`RUN_SWING_JOG` m/s at a man's size) and a fast run
 *  (`RUN_SWING_FAST`), after Novacheck (1998) and Fukuchi et al. (2017), as the lab's `form` reads them. A run's
 *  stride follows them at this body's lengths: its heel comes up behind the hips, the knee folded past 110, before
 *  the thigh drives through (lifted a fifth of a metre at most and swung by the stance's stroke, the foot trailed low
 *  behind the hips, the knee folded to 97 in the swing where a runner's goes to 114) */
const RUN_SWING_THIGH_JOG: Keys = [[0, -22], [0.1, -24], [0.4, 0], [0.72, 30], [0.86, 34], [1, 22]];
const RUN_SWING_KNEE_JOG: Keys = [[0, 18], [0.2, 50], [0.45, 92], [0.7, 70], [0.88, 25], [1, 18]];
const RUN_SWING_THIGH_FAST: Keys = [[0, -27], [0.08, -29], [0.35, 0], [0.65, 42], [0.82, 50], [1, 28]];
const RUN_SWING_KNEE_FAST: Keys = [[0, 22], [0.2, 70], [0.42, 120], [0.65, 95], [0.85, 40], [0.95, 22], [1, 20]];
/** how far into a runner's stance his knee is bent the most under him, and starts to straighten (a share of it) */
const RUN_LOADED = 0.45;
/** how much sooner than that his knee's bend is held to what his weight has given it (a share of the stance) */
const RUN_LOADS = 0.15;
/** how much further than a push off's a runner's heel goes up as the body leaves the foot behind sooner than it can
 *  leave the ground (rad): held at the push's, the leg behind him locked straight for a frame as he sped up */
const RUN_HEEL_SPARE = 0.25;
/** the share of a swing by which a runner's knee is back along his hips' way, and from which it turns over the way his
 *  foot will land */
const KNEE_LEAVES = 0.4, KNEE_LANDS = 0.5;
/** how long the arms take to come up into a run's form, or down out of it (s) */
const RUN_ARMS_EASE = 0.35;
const RUN_SWING_JOG = 3.5, RUN_SWING_FAST = 6.5;
const DEG = Math.PI / 180;

const smooth = (t: number): number => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

/** The turn from `from` to `to` (rad), the short way round. */
function turnBetween(from: number, to: number): number {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Where leg `i` (0 the left) is in its own cycle at the walk cycle's `phase`, 0..1 with its swing centred on 0.5: the
 *  left foot swings through as the walk cycle's own left thigh comes forward past the hip (phase 0, rig.ts
 *  `walkCycle`), so the arms, the hips' and the chest's turn it swings by the same phase go against the legs, as a
 *  person's do (half a cycle the other way, every walker swung each arm forward with the leg on its side, and a hand
 *  hanging by the thigh met it). */
const legU = (phase: number, i: number): number => ((phase / TAU + (1 - i) * 0.5) % 1 + 1) % 1;

/** Sets `out` (on the ground) to the point `length` along a curve from `from` (x, z) heading `yaw`, turning `curve`
 *  a metre (+ towards +x from +z). */
function alongCurve(out: Vec3, from: Vec3, yaw: number, curve: number, length: number): void {
  const turn = curve * length;
  if (Math.abs(turn) < 1e-4) {
    out.set(from.x + Math.sin(yaw) * length, 0, from.z + Math.cos(yaw) * length);
    return;
  }
  const x = from.x + (Math.cos(yaw) - Math.cos(yaw + turn)) / curve;
  out.set(x, 0, from.z + (Math.sin(yaw + turn) - Math.sin(yaw)) / curve);
}

/** How far the pelvis turns towards a way the legs go `off` its line (rad): none within `SLACK`, at most `TWIST` (with
 *  the body's ranges on, as far as the trunk lets it, which the caller holds it to). */
function pelvisTurnFor(off: number): number {
  const most = ROM_ON ? Math.PI : TWIST;
  return Math.sign(off) * Math.min(most, Math.max(0, Math.abs(off) - SLACK));
}

/** A body walks up to this speed and runs from this one, changing over between (m/s for legs 0.9 m long, a man's;
 *  in proportion for others). A person walks to about 2.2 m/s, but a hero slowed to 0.45 of his run by a shot drawn
 *  moves at 2.8 to 3.2, and jogging there, more than a third of the time in the air with his legs dangling under a
 *  body that glided on, he read as hung from a string: an archer moving with a shot drawn walks, in long steps. */
const WALK_TOP = 3.4, RUN_FROM = 4.6;
/** The speeds a body changes from a walk to a run between (m/s at a man's size). */
export interface Changeover { walkTop: number; runFrom: number }
const EVERY_WALKER: Changeover = { walkTop: WALK_TOP, runFrom: RUN_FROM };
/** a walk's step at most (leg lengths): its stance must take the body over that ground within the legs' reach */
const WALK_STEP = 0.9;
/** the share of the cycle a walk's foot is on the ground: a stroll's, and at its fastest (both feet down a while) */
const STROLL_DUTY = 0.62, FAST_WALK_DUTY = 0.53;
/** how high a walk lifts a foot in the air at most (m at a man's scale: its toes just clear the ground) */
const WALK_LIFT = 0.06;
/** and a hero whose feet skim it as he aims (`RunLegs.aimsLow`) */
const AIMING_LIFT = 0.08;

/** How far the gait at `speed` (m/s) has changed from a walk to a run, for legs `leg` long (0..1). */
function runShare(speed: number, leg: number, change = EVERY_WALKER): number {
  const asAMan = speed * 0.9 / Math.max(0.1, leg);
  return smooth((asAMan - change.walkTop) / (change.runFrom - change.walkTop));
}

/** A runner's steps a second, and each foot's time on the ground (s), by speed (m/s at a man's size): Dorn, Schache and
 *  Pandy (2012), a jog's below. A run's steps lengthen with its speed far more than they quicken: capped at 1.65 leg
 *  lengths, a hero at 6 m/s as a man took 3.9 steps a second where a runner takes 3, and his legs churned. */
const RUN_CADENCE = [[2.5, 2.65], [3.5, 2.73], [5.2, 2.92], [7, 3.21], [9, 3.84]] as const;
const RUN_CONTACT = [[2.5, 0.3], [3.5, 0.26], [5.2, 0.19], [7, 0.155], [9, 0.12]] as const;
/** a run's step at most (leg lengths: a sprinter's) */
const RUN_STEP_MOST = 2.6;

/** A table's value at `x`, linear between its rows and held at its ends. */
function tableAt(table: readonly (readonly [number, number])[], x: number): number {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (x > table[i][0]) continue;
    const [x0, y0] = table[i - 1], [x1, y1] = table[i];
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return table[table.length - 1][1];
}

/** How far a half stride (one foot's step) is at `speed` (m/s) for legs `leg` long (world m): walks take short steps,
 *  runs long ones at a runner's cadence, and a walk's no longer than its stance can reach; the walk cycle's phase then
 *  advances π per step (`gaitRate`). */
export function stepLength(speed: number, leg: number, change = EVERY_WALKER): number {
  // (a walk's own: by the runner's cadence, a walk at 1.4 m/s took 2.65 steps a second, a walker's 1.9)
  const walkStep = speed / (1.7 + 0.32 * speed) * (leg / 0.9);
  const walk = Math.min(WALK_STEP * leg, Math.max(0.3 * leg, walkStep));
  const runStep = speed / tableAt(RUN_CADENCE, speed * 0.9 / Math.max(0.1, leg));
  const run = Math.min(RUN_STEP_MOST * leg, Math.max(0.3 * leg, runStep));
  return walk + (run - walk) * runShare(speed, leg, change);
}

/** The share of the cycle a foot is on the ground at `speed` (m/s) for legs `leg` long, as the gait would have it
 *  (the legs' reach may make it less): a walk's above a half, a run's down to a third. */
function dutyAt(speed: number, leg: number, change = EVERY_WALKER): number {
  const walkK = Math.min(1, Math.max(0, (speed * 0.9 / Math.max(0.1, leg) - 1.5) / (change.walkTop - 1.5)));
  const walk = STROLL_DUTY + (FAST_WALK_DUTY - STROLL_DUTY) * walkK;
  const asAMan = speed * 0.9 / Math.max(0.1, leg);
  const run = Math.min(0.62, tableAt(RUN_CONTACT, asAMan) * tableAt(RUN_CADENCE, asAMan) / 2);
  return walk + (run - walk) * runShare(speed, leg, change);
}

/** the walk cycle's phase change per metre travelled at `speed`: a half cycle (π) per step */
export const gaitRate = (speed: number, leg: number, change?: Changeover | null): number =>
  (IK ? Math.PI / stepLength(speed, leg, change ?? EVERY_WALKER) : 2.1);

/** a model's leg length in world metres (its thigh and shin at the root's scale), 0.9 for one with no skeleton */
export function legLength(m: { joints?: Joints; root: Node }): number {
  return m.joints ? (m.joints.P.thighL + m.joints.P.shinL) * m.root.scale.x : 0.9;
}

type State = 'plant' | 'swing' | 'timed';

/** One foot as the gait has it. */
class Foot {
  state: State = 'plant';
  /** where it is planted: the ankle's spot on the floor (x, z) and the level it stands on (y) */
  P = new Vec3();
  /** where the current step began, and where it will land */
  A = new Vec3();
  B = new Vec3();
  /** the way it is turned planted, and the way it was turned as its step began */
  yaw = 0;
  yawA = 0;
  /** progress of a step 0..1; a timed step (a re-step, or a step stopped short) runs `dur` seconds */
  t = 0;
  dur = 0.25;
  /** how long it has been planted (s) */
  stance = 0;
  /** a timed step taken at a run: quick, and eased out like a swing, so a foot left behind catches up with the body */
  fast = false;
  /** a timed step a standing body takes: the foot leaves the ground from rest and comes down to rest */
  fromRest = false;
  /** how far ahead of its hip (along the way it travels) the foot was when its swing began */
  rel0 = 0;
  /** how high its hip was as it left (m) */
  hipLeft = 0;
  /** the ankle's target this frame, in the world */
  pos = new Vec3();
  pitch = 0;
  /** the ankle's pitch as last shown, and as the step began; and the height over the ground the step began with: a
   *  step eases from them, so stopping mid-stride never snaps */
  shown = 0;
  pitch0 = 0;
  /** the pitch shown the frame before, and how fast its heel was going up as it left the ground (rad/s, a runner's) */
  shownBefore = 0;
  pitchRate = 0;
  /** which way its knee points from the hips' way (rad), as last solved and as its stride began */
  kneeYaw = 0;
  kneeYaw0 = 0;
  /** how far its shin leaned back from straight down along the foot's heading as the leg was last solved (rad), and
   *  how much of a change in it this frame's pitch follows */
  shinBack = 0;
  shinShare = 0;
  carry = 0;
  /** the sole's line under the ankle of a foot in the air, as its swing has it, and how much higher it is held to
   *  clear what it passes over (m) */
  swung = 0;
  clear = 0;
  /** the way it points as last shown (rad, world), and how far it is tipped toe down (rad: in the air within the
   *  ankle's range, it hangs from the shin, which tips it further than its pitch), and how far that turned a frame */
  shownYaw = 0;
  tip = 0;
  tipTurned = 0;
  /** how far from its hip it stood as his weight came onto it (the leg's length, m; a runner's) */
  loadedReach = 0;
  /** how far along its stride its landing is moved to keep its toes off a riser (m), and which way, kept for the
   *  stride (0 until it needs one) */
  landShift = 0;
  riserSide = 0;
  /** how far ahead of its hip a stride lands, along its way, as its landing is aimed (m: half a stance, drawn back
   *  to where it will stand as the body stops), and its stroke's share of the body's speed (less as it stops) */
  landOff = 0;
  strokeK = 1;
  /** how far from the way the pelvis faces it is to land turned, into the curve a runner's on (rad) */
  landTurn = 0;
  /** how far to his left it is to land from where it would in a steady run, to push him aside (m) */
  outside = 0;
  /** the leg as the pose had it, for the blend, and how far the solver turns each joint of it from there (in the
   *  joint's own frame), as it's shown while the leg is part the pose's (`overPose`) */
  fk = { thigh: new Quat(), knee: new Quat(), ankle: new Quat() };
  turned = { thigh: new Quat(), knee: new Quat(), ankle: new Quat() };
  /** the leg as last shown before the pose had it, whether that was all but the solver's own, and how long ago the
   *  pose took it from there (s; Infinity where it was still part the pose's) */
  was = { thigh: new Quat(), knee: new Quat(), ankle: new Quat() };
  wasSolved = false;
  takenFor = Infinity;
  /** this leg's own blend over the pose (`update`'s `legW`), smoothed, and whether the pose owned it last frame */
  lw = 1;
  own = false;
  /** how long ago the pose let the leg go (s) */
  sinceOwn = Infinity;
  /** where a standing body wants this foot (`LegIK.stance`): in the root's own frame, and turned out by `syaw`; null
   *  under its hip */
  stand: Vec3 | null = null;
  syaw = 0;
  /** how far ahead of its spot (rig units, along the way the body faces) and across it a standing foot stays, as the
   *  body stopped with it there (`keepSplit`), and how far it stays turned off its stance's turn (rad) */
  split = 0;
  splitAcross = 0;
  splitTurn = 0;
  /** where the ankle's target was last frame, if it was the gait's */
  last = new Vec3();
  seen = false;
  /** where in its window (0..1) the swing began: its arc runs over what was left of the window */
  tw0 = 0;
  /** how much of the cycle the current stride takes (from where it began to its window's end) */
  span = 0.5;
  /** the least share of the stride it goes on by a second (its planned time's inverse) */
  pace = 2;
  /** how long it has been in the air (s) */
  air = 0;
  /** the way the stride is drawn along: turning towards the way the body goes, not snapping to it (the foot would
   *  whip across) */
  dir = new Vec3();
  dirYaw = 0;
  /** the body went out of its reach last frame: a planted foot steps at once */
  over = false;
  /** where it was against its swing's window this frame, moving (0 to 1 within it, under 0 before it, over 1 after
   *  it; read by the lab) */
  window = 0;
  /** why its last stride began: in its window, or early, and why (for the lab's measures) */
  leftFor = '';
  /** planted, but further from its hip than even its toes reach, or its hip past its extension: it must go */
  dragged = false;
  /** put down this frame, its leg not solved to it yet */
  landing = false;
  /** a runner's boot tipped onto its edge, and how his ankle lay (the world) a frame ago, down (`laid`) */
  tipped = false;
  laid = false;
  readonly lay = new Mat4();
  /** a runner's: how soon his leg runs out of length on it (s, `legLeftFor`) */
  legLeft = Infinity;
  /** planted, a runner's: he has driven himself aside off it (`CUTTING`) */
  drove = false;
  /** in the air, a runner's: how soon it lands at the pace it goes (s) */
  landsIn = Infinity;
  /** and where it was from its hip the frame before (the hips' own frame) */
  readonly fromHip = new Vec3();
  /** planted, its leg solved past a range a stance would take it (`pastInStance`; dragged too) */
  pastRange = false;
  /** planted and dragged by more than its ankle's bend: its leg run out, or its hip past its range */
  skids = false;
  /** planted, its hip would be past its range by the next frame (`noteHip`): it leaves before its window */
  hipPast = false;
  /** planted, how its thigh stood last frame, forward of the pelvis and out to its side (rad; NaN: it wasn't) */
  hipForward = NaN;
  hipAside = NaN;
  /** how far the knee is folded past the solve's to keep the hip within its extension (rad), eased in */
  fold = 0;
  /** down while the body stood: its next stride is the first of a walk */
  fromStand = false;
  /** in the air on a runner's first step off from standing (`RunLegs.setsOff`) */
  first = false;
  /** a runner's come down before its cycle had it, both feet up: it stays for the rest of this window */
  broughtDown = false;
  /** in the air, a runner's: aimed anew in this window, or just past it */
  aimedAnew = false;
}

/** A leg's joints, hip down. */
interface LegJoints {
  thigh: Node;
  knee: Node;
  ankle: Node;
}

/** Whether a foot is on a step a standing body takes: from rest, and to rest. */
const standingStep = (f: Foot): boolean => f.state === 'timed' && f.fromRest;

/** What a frame of the gait works from, worked out at its start and shared by its steps (one, reused: a crowd runs
 *  this every frame). */
class GaitFrame {
  dt = 0;
  phase = 0;
  /** the root's world matrix and scale, and where it stands on the ground */
  rootMatrix = new Mat4();
  scale = 1;
  rootX = 0;
  rootZ = 0;
  /** the legs' lengths (rig units), and their reach in the world */
  thigh = 0;
  shin = 0;
  legReach = 0;
  /** the way the body faces, and the way the pelvis faces turned towards the way it travels (rad) */
  facing = 0;
  pelvisYaw = 0;
  /** how far the pose turns the body off the way it faces (rad) */
  posedYaw = 0;
  /** the pelvis's side axis (towards +x when it faces +z) and its middle, in the world */
  readonly pelvisSide = new Vec3();
  readonly pelvisAt = new Vec3();
  /** how far leaning into a curve takes his hips aside of where his feet carry him (m, in the world): `pelvisAt` and
   *  `hip` are where they'd be without it, for his legs lean with him and his feet land out from under them; and how
   *  high his hips are over where he leans from */
  readonly leant = new Vec3();
  leantHigh = 1;
  leantFrom = 0;
  /** the ground speed (smoothed) and the way the body travels (a unit vector, or none) */
  speed = 0;
  readonly travel = new Vec3();
  /** how much the way it travels turns a metre (1/m, + towards +x from +z, smoothed): the curve it is on */
  curve = 0;
  /** the share of the cycle a foot is on the ground, half the share it swings, and the cycle's length (s) */
  duty = 0;
  halfSwing = 0;
  cycle = 0;
  /** how far ahead of its hip a swing lands (m), and the share of the body's speed a planted foot creeps on at */
  landAhead = 0;
  slip = 0;
  /** the leg being stepped: its hip joint in the world, and its side of the pelvis's middle (1 or -1) */
  readonly hip = new Vec3();
  legSide = 1;
}

const _goalIn = new Vec3();
const _rootAt = new Vec3(), _rootScale = new Vec3(), _facing = new Vec3();
const _runSwing = new Vec2(), _runLeft = new Vec2(), _runLands = new Vec2();
const _runNow = new Vec2();
const _velocity = new Vec3(), _spot = new Vec3(), _ankleAt = new Vec3();
const _point = new Vec3(), _target = new Vec3(), _toFoot = new Vec3(), _stepHip = new Vec3();
const _airAt = new Vec3(), _peelAt = new Vec3(), _candidate = new Vec3();
const _hipNext = new Vec3(), _legGone = new Vec3(), _legTo = new Vec3(), _peelFrom = new Vec3(), _footAt = new Vec3();
const _hipsForward = new Vec3();
const _hipsAt = new Vec3(), _hipsScale = new Vec3(), _hipsTurn = new Quat();
const _hipsInverse = new Mat4();
const _q = new Quat(), _q2 = new Quat(), _handTurn = new Quat(), _solved = new Quat();
const _pole = new Vec3(), _e = new Euler(), _thighDown = new Vec3();
const _leavesAt = new Vec3(), _hipAt = new Vec3();
const _hipForward = new Vec3(0, 0, 1), _toes = new Vec3(), _ankleHeld = new Quat();
const _edge = new Vec3(), _edgeOff = new Vec3();
const _shinTurn = new Quat(), _shinDown = new Vec3(), _trackAhead = new Vec3();
const _heelUp = new Vec3(), _landWas = new Vec3(), _drift = new Vec3();
const _kneeAt = new Vec3(), _restSpot = new Vec3(), _braking = new Vec3();
const _rest = new Vec3(), _local = new Vec3(), _rootInverse = new Mat4();
const _half = new Vec3(), _side = new Vec3();
const _above = new Quat(), _tip = new Quat(), _tipAxis = new Vec3();
const _predicted = { at: { x: 0, z: 0 } as Flat, v: { x: 0, z: 0 } as Flat };
const _stepped: Flat = { x: 0, z: 0 }, _slowedAt: Flat = { x: 0, z: 0 };
/** the prediction's frame (s), the furthest it looks ahead for a stop (s), and the speed a body has come to rest at */
const PREDICT_DT = 1 / 60, PREDICT_MOST = 2, RESTED_SPEED = 0.02;
/** along the foot and across it, both ways: where a standing foot's ball must have its level round it
 *  (`EDGE_MARGIN`) */
const MARGIN_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const UP = new Vec3(0, 1, 0), KNEE_HINGE = new Vec3(1, 0, 0);

export interface LegOpts {
  /** 0 = the walk cycle's own legs, 1 = fully IK; a fixed share, or (state) a per-frame one */
  weight?: number;
}

export class LegIK {
  readonly feet = [new Foot(), new Foot()];
  private placed?: Foot[];
  private placing = false;

  /** Final footfalls for observers. The gait keeps running underneath a pose that takes
   * its own steps, so it can take over again without a reset. */
  get contacts() { return this.placing ? this.placed! : this.feet; }

  poseFeet() {
    this.placing = true;
    return this.placed ??= [new Foot(), new Foot()];
  }
  /** false: the walk cycle's own legs this frame (an enemy off screen or far away), restarting under the hips when it
   *  is back */
  active = true;
  private readonly legs: LegJoints[];
  private readonly frame = new GaitFrame();
  /** where the root stood last frame, and its velocity, smoothed */
  private readonly last = new Vec3();
  private readonly v = new Vec3();
  /** the ground speed, smoothed as a number (the vector's length collapses when the direction flips), and as a vector
   *  along the way it travels */
  private sp = 0;
  /** how fast that speed changes (m/s², smoothed): a body slowing to a stop covers less ground than its speed says */
  private spRate = 0;
  /** how far each foot is ahead of the walk cycle in its strides (rad, smoothed: `bodyPhase`), and how far each
   *  thigh points forward (`thighForward`) */
  private readonly feetAhead: [number, number] = [0, 0];
  private readonly thighsForward: [number, number] = [0, 0];
  private readonly gv = new Vec3();
  /** the walk cycle's phase last frame, its rate (smoothed), and how far it moved this frame (a share of a cycle) */
  private lastPhase = 0;
  private dphase = 0;
  /** the body's facing last frame (rad), and whether there was one: the pelvis's turn in the world is capped */
  private facingWas = 0;
  private facingSeen = false;
  /** how fast the cycle moves, either way (rad/s, smoothed): the cycle's length. Read from `dphase`, it passed through
   *  nothing as a walk turned from forwards to backwards, the cycle read seconds long and the stance's reach cut the
   *  share of it on the ground under a half (a foot swung 470 frames by the plan) */
  private rate = 0;
  private dU = 0;
  private moving = false;
  private fresh = true;
  /** the pose owned the legs last frame */
  private owned = false;
  /** the weight the pose left the solver last frame (`update`), and whether it's taking the legs this frame */
  private asked = 1;
  private taken = false;
  /** the pose moves the body along or round as it gives the legs back: they are the pose's till it has stopped */
  private slid = false;
  /** how much of its raise the pelvis has (`RISE`, 0 to 1) */
  private risen = 1;
  /** how far the pelvis is dropped so both feet are in reach (smoothed) */
  private drop = 0;
  private dropWanted = 0;
  /** the way the body faced last frame, and how fast it keeps turning on the curve it goes round (rad/s, smoothed) */
  private lastYaw = 0;
  /** rooted (`rooted`): the way he faced as his feet were, and whether he was last frame */
  private rootedYaw = 0;
  private wasRooted = false;
  private yawRate = 0;
  /** how many times its own pace the walk cycle moves on for the way the body goes off the legs' line, and for a
   *  planted foot's reach (`cadence`) */
  private acrossK = 1;
  /** how hard a runner drives himself aside, off one way and onto another (0 to 1, eased): his steps quicken with it
   *  (`RunLegs.quickens`) */
  private cuts = 0;
  /** how much longer he is in such a change of way (s, `CUT_LASTS`) */
  private cutFor = 0;
  private hurryK = 1;
  /** how long both feet have been off the ground (s), and how much quicker the cycle goes for it (`hurryDown`) */
  private flown = 0;
  private flightK = 1;
  private readonly ranFrom = new Vec3();
  /** the body's lean into its motion (forward, sideways), damped */
  private leanX = 0;
  /** Free locomotion can absorb a stop in the legs and stay over the toes. */
  forwardBalance = false;
  private leanZ = 0;
  /** how far a runner leans into the curve he runs (rad, + to his right), how fast that changes, and what of it shows */
  private curveLean = 0;
  private curveLeanRate = 0;
  private curveLeans = 0;
  /** the lean he is taking up (`curveLean` follows it) */
  private curveLeanTo = 0;
  /** the side he turned to last (1 his left, -1 his right), how long ago he took to it, and how long he had kept to the
   *  other before that (s) */
  private turnsTo = 0;
  private turnsFor = 0;
  private turnedFor = Infinity;
  /** the body's velocity this frame, from its move (m/s) */
  private readonly vNow = new Vec3();
  /** the velocity the game eases the body towards and how quickly (`intend`), and whether it said so this frame */
  private readonly goal = new Vec3();
  /** the body turns to face the way it goes (`intend`): it walks forwards through a turn round, never backpedals */
  private facesWay = false;
  /** how far a hero is attacking on the move, his facing held on his aim (0 to 1, eased) */
  private aiming = 0;
  /** how far his pose holds an aim (0 to 1), set by his model: all that says so of a partner's hero, whose keys aren't
   *  known here (`intend`) */
  aimHeld = 0;
  /** whether he leans into what turns him: whichever way he faces, but through his own eyes, which stay level */
  private leansToTurn = false;
  /** the goal as the landings follow it (`GOAL_FOLLOW`) */
  private readonly goalSeen = new Vec3();
  /** the way of the goal, and how fast it keeps turning (rad/s, smoothed): the curve a runner is steered round */
  private goalWay = NaN;
  private goalTurn = 0;
  private goalSaid = false;
  /** how hard the body's feet push and brake it, as the game moves it */
  private footing = QUICK;
  /** how far ahead of the hip along its way the stride last aimed at its neutral point lands (m, `neutralPoint`) */
  private neutralAhead = 0;
  /** where a stopping body rests, from where it is (m), for the motion it was worked out from (`restingAt`) */
  private readonly restFound = new Vec3();
  private readonly restFor = { vx: NaN, vz: NaN, gx: NaN, gz: NaN };
  private intended = false;
  /** the speed a stop began at (m/s; 0 while the body isn't being stopped), and whether the body stopped moving this
   *  frame */
  private stopFrom = 0;
  private justStopped = false;
  /** how far the pelvis is turned from the way the body faces, towards the way it travels (rad), damped */
  private twist = 0;
  /** the pose's own twist of the chest on the hips, followed slowly (rad: `POSE_TWIST_FOLLOW`) */
  private poseTwist = 0;
  /** the speed, smoothed slowly (a reversal's moment at a standstill doesn't count), and whether the pelvis is keeping
   *  its line with the legs going backwards along it (a reversal), for how long */
  private spSlow = 0;
  private backing = false;
  private backT = 0;
  /** 1 standing, 0 moving, eased: how far the knees follow the way the feet point */
  private standK = 1;
  /** the way the body went last frame (rad), and whether there was one, and the curve it is on (`GaitFrame.curve`) */
  private travelWas = 0;
  private travelSeen = false;
  private curve = 0;
  private shape: FootShape[] | null = null;
  /** the hands' world turn as the pose left it (`captureArms`) */
  private readonly hq = [new Quat(), new Quat()];
  private armsCaptured = false;
  /** the smoothed blend over the walk cycle's legs */
  private w = 0;
  /** the engine's port of all of this doing its work (`rustLegs.ts`), where the engine has loaded: each call is
   *  handed to it, and the feet read back from it for what the game reads of them */
  private rust: RustLegs | null;

  constructor(private readonly j: Joints) {
    this.legs = [
      { thigh: j.thighL, knee: j.kneeL, ankle: j.ankleL },
      { thigh: j.thighR, knee: j.kneeR, ankle: j.ankleR },
    ];
    this.rust = RustLegs.of(j);
    // (read by probes)
    j.root.userData.legs = this;
  }

  /**
   * The velocity the game is steering the body towards (it moves as `entities/movement.ts` moves it, pushing and
   * braking against the ground), told before `update` each frame it is known: as a person who decides to stop shortens the
   * stride under way and puts it down where the body will stand, the gait knows from the first frame where the body
   * comes to rest (read from the body's own slowing, a co-op copy's, it is known only a few frames later: the last
   * stride landed where the body would have been at speed, 40 to 60 cm past where it stopped).
   */
  intend(goal: Flat, facesWay = false, footing: Footing = QUICK, leans = facesWay): void {
    if (this.rust) {
      this.rust.intend(goal.x, goal.z, facesWay, footing);
      return;
    }
    this.goal.set(goal.x, 0, goal.z);
    this.goalSaid = true;
    this.footing = footing;
    this.facesWay = facesWay;
    this.leansToTurn = leans;
  }

  /** A partner reports facing separately. Anticipate the landing even when strafing. */
  steer(goal: StepGoal): void {
    this.intend(goal, false, goal.heavy ? WEIGHTY : QUICK, true);
  }

  /** whether the body is moving as the gait sees it (read by the lab) */
  get walking(): boolean {
    if (this.rust) return this.rust.walking;
    return this.moving;
  }

  /** the way the gait's pelvis faces, which the feet land turned to (rad, world; read by the lab) */
  get pelvisYaw(): number {
    if (this.rust) return this.rust.pelvisYaw;
    return this.frame.pelvisYaw;
  }

  /**
   * The walk cycle's phase as the feet have it: `phase` moved on to where foot `side` really is in its strides (each
   * arm swings by its own side's), or with no side, to halfway between the two (the hips' turn and sway, the rise and
   * fall). The body swings with its legs (`walkCycle`), as a person's does, while the feet keep to the cycle's windows
   * as best they can: swung by the cycle alone, a foot taken off it (held for the other, early for its reach, late
   * after a reversal) left the arms swinging with the leg on their own side as often as not, and the hips swayed out
   * over the foot in the air; by one phase for both, an arm swung with its own leg whenever the feet were not half a
   * cycle apart.
   */
  bodyPhase(phase: number, side?: number): number {
    if (this.rust) return this.rust.bodyPhase(phase, side);
    const [left, right] = this.feetAhead;
    if (side === 0) return phase + left;
    if (side === 1) return phase + right;
    return phase + left + turnBetween(left, right) / 2;
  }

  /**
   * The walk cycle's phase for a body standing, about to set off: the nearest whole number of half cycles, a foot's
   * mid-swing, so that foot goes at once and the other's window opens as soon as a run's acceleration leaves it out of
   * reach (a run's windows overlap; a walk's other foot waits for the first to land). From wherever a stop had left
   * the cycle, a set-off could find the first foot at its window's start: its quick first stride landed early in it
   * and went again once it settled, with the other in the air, and both landed together. Moving, or not stood long
   * enough to set off afresh (`STOOD`), the phase as it is.
   */
  setOff(phase: number): number {
    if (IK && this.rust) return this.rust.setOff(phase);
    if (!IK || this.moving || this.fresh) return phase;
    // (with both feet down at once too, as a reversal from a run stands a frame or two: the phase moved with a foot in
    // the air would move the foot; stood for the cycle to carry on through it, the foot ahead as the body braked stood
    // planted behind it as it sped up the other way, 85 cm behind the hips, while the other swung first)
    const bothDown = this.feet[0].state === 'plant' && this.feet[1].state === 'plant';
    if (this.standK < STOOD && !bothDown) return phase;
    // (the foot the body is leaving goes: the one further behind along the way it sets off, as a person steps first
    // with the foot behind. By the nearer half cycle, turned round from a run the foot left behind stayed planted 12
    // frames as the body sped up away from it, and was left 75 cm behind the hips)
    // (and a foot already in the air, a standing step, is that first stride: set off from the other's, the cycle sent
    // the planted foot up two frames after the step left, both in the air, a hop as he set off round a circle)
    const stepping = this.feet.findIndex((foot) => foot.state === 'timed');
    // (a runner's all but down lands, and the other goes: turning onto his aim as he set off, the foot he had just put
    // down went again two frames later for what was left of its window)
    const landing = this.runner && stepping >= 0 && this.feet[stepping].t > STEP_ALL_BUT_DOWN;
    const stepped = landing ? 1 - stepping : stepping;
    const first = stepped >= 0 ? stepped : this.footBehind();
    const half = first === null ? Math.round(phase / Math.PI) : this.nearestHalf(phase, first);
    const off = half * Math.PI - phase + (this.runsOff() ? this.runner!.setsOffOn * TAU : 0);
    // (the cycle read as not having moved for it: its rate would read the jump as a pace, or a backpedal)
    this.lastPhase += off;
    return phase + off;
  }

  /** Whether a runner standing is about to run off, any way but backwards. */
  private runsOff(): boolean {
    const goal = this.goal, ahead = Math.sin(this.lastYaw) * goal.x + Math.cos(this.lastYaw) * goal.z;
    return this.runner !== null && Math.hypot(goal.x, goal.z) > this.runner.runFrom && (ahead > -0.5 || this.facesWay);
  }

  /** The foot further behind its hip along the way the game sends the body (`intend`), or null with no way yet. */
  private footBehind(): number | null {
    const way = this.goal;
    const speed = Math.hypot(way.x, way.z);
    if (speed < 1e-3) return null;
    const hips = this.j.hips;
    hips.updateWorldMatrix(true, false);
    let first = 0, most = -Infinity;
    for (let i = 0; i < 2; i++) {
      _hipAt.copy(this.legs[i].thigh.position).applyMatrix4(hips.matrixWorld);
      const foot = this.feet[i].P;
      const behind = -((foot.x - _hipAt.x) * way.x + (foot.z - _hipAt.z) * way.z) / speed;
      if (behind > most) {
        most = behind;
        first = i;
      }
    }
    return first;
  }

  /** The whole number of half cycles nearest `phase` (in half cycles) at which foot `i` is mid-swing (`legU` 0.5: the
   *  left at even ones, the right at odd). */
  private nearestHalf(phase: number, i: number): number {
    const wanted = i === 0 ? 0 : 1;
    const near = Math.round(phase / Math.PI);
    if (((near % 2) + 2) % 2 === wanted) return near;
    return phase / Math.PI > near ? near + 1 : near - 1;
  }

  /** the walk cycle as the gait reads it: its phase (rad), how fast it moves (rad/s, signed, smoothed) and whether
   *  the legs walk backwards along the pelvis's line (read by the lab) */
  get cycleNow(): { phase: number; rate: number; backing: boolean } {
    if (this.rust) return this.rust.reads();
    return { phase: this.lastPhase, rate: this.dphase, backing: this.backing };
  }

  /** how far the pelvis is dropped for the feet to reach, and how far they asked for this frame (m, read by the lab) */
  get pelvisDrop(): { dropped: number; wanted: number } {
    if (this.rust) return this.rust.reads();
    return { dropped: this.drop, wanted: this.dropWanted };
  }

  /** how far the body leans forward this frame (rad): a pose that holds something at an angle in the world eases its
   *  arms by it */
  get lean(): number {
    if (IK && this.rust) return this.rust.lean;
    return IK ? this.leanX : 0;
  }

  /** how far the pelvis is turned off the way the body faces as the gait last turned it (rad: a strafe's hips turned
   *  to the way it goes): the walk cycle sways the hips out along the pelvis's own side */
  get hipsTurn(): number {
    if (IK && this.rust) return this.rust.hipsTurn;
    return IK ? this.twist : 0;
  }

  /**
   * Where a standing body puts its feet (a fighting stance, a step in): each foot's spot in the root's own frame
   * (x left, z forward, rig units) and how far it is turned out (rad, + to the left); null puts it under its hip.
   * A planted foot further than a few cm from its spot steps there, one foot at a time; moving, the gait ignores it.
   */
  /** Set by a pose each frame: a standing body's planted feet stay where they are, turning on their balls and lifting
   *  their heels as the body turns and leans over them, and never step (a punch: the trunk's turn behind a cross
   *  stepped the rear foot round after the pelvis, in the air through the whole blow, where a boxer's turns on its
   *  ball, the heel free). */
  rooted = false;
  /** braking as he strikes: he brakes on the feet he landed on, and takes a step only to somewhere (`BRACED_STEP`). Set
   *  each frame by the model (a runner's: the engine's port has none of it) */
  braced = false;
  /** striking, and steered nowhere: stopping sideways, he braces himself on a foot put down wide (`WIDE_PLANT`). Set
   *  each frame by the model, as `braced` is */
  bracesWide = false;
  /** the foot that braces him as he brakes (0 his left, 1 his right, -1 neither), and how far out it comes down (m) */
  private braceFoot = -1;
  /** whether he braces himself so in this stop, from its first frame on */
  private hasBraced = false;
  /** how long it has to come down in (s) */
  private braceIn = 0;
  /** whether it has left the ground for there */
  private braceUp = false;
  /** the foot that came down so in this stop, and bears him (-1 none yet) */
  private bracedOn = -1;
  private readonly braceOut = new Vec3();
  private readonly braceTo = new Vec3();
  /** Each foot's shape, once the legs have first been solved. */
  soles: FootShape[] | null = null;

  stance(i: number, x: number | null, z = 0, yaw = 0): void {
    if (this.rust) {
      this.rust.stance(i, x, z, yaw);
      this.readFeet();
      return;
    }
    const f = this.feet[i];
    if (x === null) {
      f.stand = null;
      f.syaw = 0;
      f.split = f.splitAcross = f.splitTurn = 0;
      return;
    }
    // (a spot the pose moves is stood on as it says: a split kept from a stop is for the stance it stopped in)
    const moved = !f.stand || Math.abs(f.stand.x - x) > 0.01 || Math.abs(f.stand.z - z) > 0.01 || f.syaw !== yaw;
    if (moved) f.split = f.splitAcross = f.splitTurn = 0;
    (f.stand ??= new Vec3()).set(x, 0, z);
    f.syaw = yaw;
  }

  /**
   * Call after the pose has put the hands where it wants them and before `update`: the hands' turn in the
   * world is kept through whatever `update` does to the body (the lean, the pelvis dropping), see `holdArms`.
   */
  captureArms(): void {
    if (!IK) return;
    if (this.rust) {
      this.rust.captureArms();
      return;
    }
    const j = this.j;
    updateJoints(j.root);
    j.handL.getWorldQuaternion(this.hq[0]);
    j.handR.getWorldQuaternion(this.hq[1]);
    this.armsCaptured = true;
  }

  /**
   * Call after `update`: each wrist turns back so the hand is turned in the world as `captureArms` saw it, and
   * a weapon or shield in it keeps its angle while the body leans and dips. The arms themselves follow the
   * body (pinning the hands' positions too folds the elbows up into the chest as the trunk leans onto them).
   * `weight` 0..1 blends over the hand as posed.
   */
  holdArms(weight = 1): void {
    if (IK && this.rust) {
      this.rust.holdArms(weight);
      return;
    }
    if (!IK || !this.armsCaptured) return;
    this.armsCaptured = false;
    if (weight <= 0) return;
    const j = this.j;
    updateJoints(j.root);
    for (let i = 0; i < 2; i++) {
      const shoulder = i === 0 ? j.shoulderL : j.shoulderR;
      const elbow = i === 0 ? j.elbowL : j.elbowR;
      const hand = i === 0 ? j.handL : j.handR;
      _q.copy(hand.quaternion);
      j.chest.getWorldQuaternion(_handTurn).multiply(shoulder.quaternion).multiply(elbow.quaternion).invert();
      _handTurn.multiply(this.hq[i]);
      hand.quaternion.copy(_q).slerp(_handTurn, weight);
    }
  }

  /** the next frame starts from the pose as it stands (a teleport, a respawn) */
  reset(): void {
    this.rust?.reset();
    this.placing = false;
    this.fresh = true;
  }

  /** The next frame starts from the pose as it stands, its hips not turned by what the body turned since these legs last
   *  had it: `reset` alone starts afresh once the hips are turned, and a partner whose pose came back from the worker
   *  (`poseApart.ts`) stood swung 51 degrees round for a frame. Call it with the rig posed where it is now: begun once to
   *  forget the turn, the rig put back, and begun again to plant each foot where the pose has it. */
  resume(phase: number): void {
    const posed = Object.values(this.j).filter((joint): joint is Node => joint instanceof Node)
      .map((joint) => ({ joint, at: joint.position.clone(), turn: joint.quaternion.clone() }));
    for (let begun = 0; begun < 2; begun++) {
      this.reset();
      this.update(RESUMES, phase, -1);
      for (const { joint, at, turn } of posed) {
        joint.position.copy(at);
        joint.quaternion.copy(turn);
      }
      this.j.root.updateMatrixWorld(true);
    }
  }

  /** Its feet as they're shod, read once a rig, whoever walks it: a villager's rig has no shoe to read, and the walker his
   *  way to the chess board makes for him read no foot at all (Odo 16 mm in the floor). */
  measureFeet(): FootShape[] {
    const { j } = this;
    if (!this.shape) SHOD.set(j, this.shape = SHOD.get(j) ?? [footShape(j.ankleL, j.root), footShape(j.ankleR, j.root)]);
    return this.shape;
  }

  /**
   * Take the legs over, after the pose and before anything reads their world matrices. `phase` is the walk
   * cycle's; `dead` the death progress (-1 alive: the fall stays as posed). `weight` blends both legs and the
   * body's lean, twist and pelvis over the pose; `legW` (left, right) blends one leg more: a leg under a half is
   * the pose's (a step in, a lunge), its foot planted where the pose puts it, while the other one steps.
   */
  update(dt: number, phase: number, dead: number, weight = 1, lean = 1, legW?: readonly [number, number]): void {
    this.placing = false;
    if (!IK) return;
    if (this.rust) {
      this.rust.update({ dt, phase, dead, weight, lean, legW }, this.active, this.rooted, () => this.shapeNumbers());
      this.readFeet();
      this.hurryDown(dt);
      return;
    }
    this.intended = this.goalSaid;
    this.goalSaid = false;
    this.goalSeen.lerp(this.intended ? this.goal : this.vNow, 1 - Math.exp(-GOAL_FOLLOW * Math.max(dt, 0)));
    if (this.runner) this.followGoalTurn(dt);
    if (!this.restingAt(_rest)) this.stopFrom = 0;
    else if (this.stopFrom === 0) this.stopFrom = Math.max(this.sp, 1e-3);
    if (dead >= 0 || !this.active) return this.letGo();
    if (dt <= 0) return;
    // only the chain down to the hips is brought up to date here (the renderer updates the rest): a crowd pays for
    // this every frame
    const root = this.j.root;
    root.updateWorldMatrix(true, false);
    // far off the ground (a leap, rising out of it at spawn): nothing to plant a foot on, the pose has the legs (the
    // body lags the dais steps by up to their height, which the pelvis and dragged feet absorb)
    const at = _rootAt.setFromMatrixPosition(root.matrixWorld);
    const aloft = Math.abs(at.y - groundHeight(at.x, at.z)) > 0.5;
    if (aloft) weight = 0;
    // a pose that owns the legs (a lunge, a charge) takes them from the IK: its own legs show, and the feet follow
    // them (restarting each frame where the pose has them) so the gait picks up from there when it gives them back
    this.w = damp(this.w, weight, 10, dt);
    // (and once more on the frame it gives them back: the pose has changed by then)
    if (weight < OWNED_BELOW || this.owned) this.fresh = true;
    this.owned = weight < OWNED_BELOW;
    this.taken = this.owned || (weight < this.asked && weight < TAKEN_BELOW);
    this.asked = weight;
    if (aloft) return this.w < OWNED_BELOW ? this.letGo() : this.fadeAloft(dt);
    const g = this.readBody(dt, phase, at);
    this.leanIntoMotion(g, lean);
    // (how fast the body keeps turning, smoothed over a third of a second: an attack's snap onto its aim doesn't
    // count, wheeling round to face the way it goes does, and lets a foot step out of turn; but not its turn with the
    // curve it goes round, last frame's: counted, running round in circles its feet stepped out of turn, and left the
    // ground and landed together five times in three laps)
    const turned = turnBetween(this.lastYaw, g.facing) - this.curve * this.sp * dt;
    this.yawRate = damp(this.yawRate, Math.abs(turned) / dt, 3, dt);
    this.lastYaw = g.facing;
    this.turnPelvis(g, lean);
    this.placePelvis(g);
    if (this.fresh || (g.rootX - this.last.x) ** 2 + (g.rootZ - this.last.z) ** 2 > 4) this.start(g);
    this.followMotion(g);
    for (let i = 0; i < 2; i++) this.stepFoot(g, i, legW);
    this.hurryForReach(g);
    this.followFeet(g);
    this.takeAlongFeetInAir(g);
    this.dropPelvis(g);
    this.j.hips.matrixWorld.decompose(_hipsAt, _hipsTurn, _hipsScale);
    _hipsForward.set(0, 0, 1).applyQuaternion(_hipsTurn);
    const hipsYaw = Math.atan2(_hipsForward.x, _hipsForward.z);
    for (let i = 0; i < 2; i++) this.solveLeg(g, i, hipsYaw);
    this.followThighs();
    this.hurryDown(dt);
  }

  /** The legs are the pose's alone, at once: the solver starts afresh on them, from none of its share. */
  private letGo(): void {
    this.fresh = true;
    this.w = 0;
    for (const f of this.feet) {
      f.turned.thigh.identity();
      f.turned.knee.identity();
      f.turned.ankle.identity();
      f.wasSolved = false;
    }
  }

  /** A body off the ground: its legs go to the pose from how they were last solved. (Let go at once as a leap took the
   *  ranger half a metre up, his thigh turned 16 degrees in that frame, `lab legturns`) */
  private fadeAloft(dt: number): void {
    for (let i = 0; i < 2; i++) {
      const leg = this.legs[i], f = this.feet[i];
      f.fk.thigh.copy(leg.thigh.quaternion);
      f.fk.knee.copy(leg.knee.quaternion);
      f.fk.ankle.copy(leg.ankle.quaternion);
      this.legOverPose(f, leg, true, dt);
    }
  }

  /**
   * How many times its own pace the walk cycle should move on (the hero's and every walker's cycle reads it): quicker
   * the further the body goes off the legs' line, its steps shorter and quicker, as a person's sidestep is, a stance
   * across the line covering only `ACROSS` of the ground one along it does. At the speed's own pace, strafing drawn
   * the body left most feet out of reach or across the pelvis a fifth of a window before their windows came round,
   * each stride early when its reach ran out, the left, right rhythm set by the reach and not the cycle: the steps 20
   * to 40% uneven, now and then a gallop.
   */
  get cadence(): number {
    if (!IK) return 1;
    return this.tempo * this.flightK * (this.rust ? this.rust.cadence : this.moving ? this.acrossK * (1 + (this.runner?.quickens ?? 0) * this.cuts) : 1);
  }

  /** Whether a foot is down, or comes down within `seconds` at the pace it goes. */
  downWithin(foot: Foot, seconds: number): boolean {
    if (foot.state === 'plant') return true;
    return (foot.state === 'timed' ? (1 - foot.t) * foot.dur : foot.landsIn) <= seconds;
  }

  /** How far the way he runs leans him to a side (rad), whatever his pose does besides: a strike throws its own weight. */
  get leansAside(): number { return this.leanZ + this.curveLeans; }

  /**
   * The cycle's quickening while a runner's next foot would come down later, after the last one's leg runs out behind
   * him, than his run's own flight and a little. A run's own strides ask nothing.
   *
   * Turned back, he came round over a foot out of its turn in the cycle and ran off it, and the next one's turn was
   * nearly half a cycle away: he hung in the air 17 frames, that foot held out under him. Quickened only from when he
   * was off the ground, it was hurried down in vain, 34 cm in a frame.
   */
  private hurryDown(dt: number): void {
    if (dt <= 0 || !this.runner) return;
    const root = _runsAt.setFromMatrixPosition(this.j.root.matrixWorld);
    const way = _runsWay.copy(root).sub(this.ranFrom).setY(0);
    const went = way.length(), speed = went / dt;
    way.normalize();
    this.ranFrom.copy(root);
    // (put somewhere else, not run there)
    if (went > PLACED) {
      this.flown = 0;
      this.flightK = 1;
      return;
    }
    const up = this.feet.filter((f) => f.state === 'swing' && !f.first);
    const stands = this.feet.find((f) => f.state === 'plant');
    const flying = up.length === 2;
    this.flown = flying ? this.flown + dt : 0;
    let wanted = 1;
    if (flying || (up.length === 1 && stands && speed > FLIES.from)) {
      const { duty, cycle } = this.frame, whole = cycle * this.flightK;
      // (how long the foot he stands on still bears him, and how long he is in the air after it)
      const behind = stands ? way.dot(_runsFrom.copy(root).sub(stands.P).setY(0)) : 0;
      const reach = FLIES.leg * legLength({ joints: this.j, root: this.j.root });
      const bears = stands ? Math.max(0, reach - behind) / speed : 0;
      const flight = Math.min(FLIGHT, Math.max(FLIES.least, FLIES.over * (0.5 - duty) * whole));
      const toLand = Math.min(...up.map((f) => (((1 - f.window) * (1 - duty)) % 1 + 1) % 1));
      wanted = toLand * whole / Math.max(dt, bears + flight - this.flown);
    }
    this.flightK = damp(this.flightK, Math.max(1, Math.min(FLIES.most, wanted)), FLIES.takes, dt);
  }

  /** A model's shorter or longer steps at the same ground speed, applied before the next stride. */
  tempo = 1;
  /** how far his gait is a run now (0 to 1), for the body over the legs (`walkCycle`) */
  running = 0;
  /** the share his arms are on their way through, at an even pace (`running`, eased at both ends) */
  private ran = 0;
  /** How far the gait at `speed` is a run, by this body's own changeover. */
  private runsAt(speed: number, leg: number): number {
    return runShare(speed, leg, this.runner ?? EVERY_WALKER);
  }

  /** a runner's push off and low hips, for a body that runs as a man does (`RUN_LEGS`); none, as every walker was */
  get runner(): RunLegs | null {
    return this.runs;
  }

  // (TODO: the engine's port hasn't these yet: a body that asks for them is stepped by the script)
  set runner(form: RunLegs | null) {
    this.runs = form;
    this.rust = form ? null : this.rust;
  }

  private runs: RunLegs | null = null;

  /** The feet as the engine left them, for what the game and the lab read of them (`feet`): their state, place,
   *  turn, stance, a stride's landing and progress and the lab's notes; and the frame's plan the lab reads. */
  private readFeet(): void {
    const read = this.rust!.feet();
    for (let i = 0; i < 2; i++) {
      const foot = this.feet[i];
      const from = read[i];
      foot.state = from.state;
      foot.P.set(from.x, from.y, from.z);
      foot.yaw = from.yaw;
      if (from.stand) (foot.stand ??= new Vec3()).set(from.stand.x, 0, from.stand.z);
      else foot.stand = null;
      foot.syaw = from.syaw;
      foot.B.set(from.bx, from.by, from.bz);
      foot.t = from.t;
      foot.dragged = from.dragged;
      foot.over = from.over;
      foot.window = from.window;
      foot.pitch = from.pitch;
      foot.leftFor = from.leftFor;
    }
    const plan = this.rust!.reads();
    this.frame.duty = plan.duty;
    this.frame.cycle = plan.cycle;
    this.frame.curve = plan.curve;
    this.frame.speed = plan.speed;
  }

  /** Each foot's shape as `readBody` reads it (sole, toe, heel, the left then the right), for the engine. */
  private shapeNumbers(): number[] {
    this.soles = this.measureFeet();
    return this.soles.flatMap((foot) => [foot.sole, foot.toe, foot.heel]);
  }

  /**
   * The hurry the planted feet ask of the cycle this frame: each one's window's time to come at the cycle's own pace
   * over its time till the body has it far behind. The strides go on by the cycle alone, so hurried, the foot in the
   * air comes down sooner as the planted one's turn comes round: both legs on together, one rhythm, as distance
   * matching drives a walk cycle by the ground it covers (Johansen 2009). Left to leave early once out of reach,
   * half the strides went out of turn, the rhythm set by each foot's reach running out, the steps 20 to 50% uneven
   * and now and then a gallop.
   */
  private hurryForReach(g: GaitFrame): void {
    let wanted = 1;
    if (this.moving && !this.restingAt(_rest)) {
      for (let i = 0; i < 2; i++) wanted = Math.max(wanted, this.hurryFor(g, i));
    }
    this.hurryK = damp(this.hurryK, Math.min(HURRY_MOST, wanted), HURRY_RATE, g.dt);
  }

  /** How many times the cycle's own pace planted foot `i` asks for (1 when it isn't planted, is in its window, or the
   *  body isn't leaving it behind). */
  private hurryFor(g: GaitFrame, i: number): number {
    const f = this.feet[i];
    if (f.state !== 'plant' || f.own || g.speed < STAND_SPEED) return 1;
    const toCome = this.toNextWindow(g, f.window);
    if (toCome >= 0 || toCome <= EARLY) return 1;
    const windowIn = -toCome * 2 * g.halfSwing * g.cycle * this.hurryK;
    _hipAt.copy(this.legs[i].thigh.position).applyMatrix4(this.j.hips.matrixWorld);
    const behind = -((f.P.x - _hipAt.x) * g.travel.x + (f.P.z - _hipAt.z) * g.travel.z);
    const left = this.farBehind(g) - behind;
    if (left <= 0) return HURRY_MOST;
    return windowIn / this.timeToCover(left, g.speed, Math.max(0, this.spRate));
  }

  /** How long the body takes to cover `distance` (m) from `speed` (m/s), speeding up at `accel` (m/s²). */
  private timeToCover(distance: number, speed: number, accel: number): number {
    if (accel < 1e-3) return distance / speed;
    return (Math.sqrt(speed * speed + 2 * accel * distance) - speed) / accel;
  }

  /** The cycle's quickening for the way the body goes against the legs' line this frame (`cadence`). */
  private followAcross(g: GaitFrame): void {
    const line = g.pelvisYaw + (this.backing ? Math.PI : 0);
    const off = turnBetween(line, Math.atan2(g.travel.x, g.travel.z));
    const along = Math.hypot(Math.cos(off), Math.sin(off) / ACROSS);
    const back = 1 + ((this.runner?.backPace ?? 1) - 1) * this.runsBack(g);
    this.acrossK = damp(this.acrossK, this.moving ? along * back : 1, ACROSS_RATE, g.dt);
  }

  /** How far forward each thigh points from straight down, in the hips' frame, as solved this frame (rad). */
  private followThighs(): void {
    const hips = this.j.hips;
    hips.updateWorldMatrix(true, false);
    this.legs.forEach((leg, i) => {
      leg.knee.updateWorldMatrix(true, false);
      _kneeAt.setFromMatrixPosition(leg.knee.matrixWorld);
      hips.worldToLocal(_kneeAt).sub(leg.thigh.position);
      this.thighsForward[i] = Math.atan2(_kneeAt.z, -_kneeAt.y);
    });
  }

  /** How far forward thigh `side` pointed from straight down in the hips' frame when last solved (rad): each arm
   *  swings against it (`walkCycle`), as a person's counters the leg on its side. By the walk cycle's clock, or by
   *  where in its swing a foot was, the arms swung with the leg on their own side whenever the feet were off the
   *  cycle, and a phase lagged a running swing of 12 frames by 5. */
  thighForward(side: number): number {
    if (this.rust) return this.rust.thighForward(side);
    return this.thighsForward[side];
  }

  // --- the body ----------------------------------------------------------------------------------------------------

  /** The frame's start: the root's matrix, scale and place, the legs' lengths and the way the body faces. */
  private readBody(dt: number, phase: number, rootAt: Vec3): GaitFrame {
    const j = this.j, g = this.frame;
    g.dt = dt;
    g.phase = phase;
    g.rootMatrix = j.root.matrixWorld;
    g.scale = _rootScale.setFromMatrixScale(g.rootMatrix).x;
    g.rootX = rootAt.x;
    g.rootZ = rootAt.z;
    this.soles = this.measureFeet();
    g.thigh = j.P.thighL;
    g.shin = j.P.shinL;
    g.legReach = (g.thigh + g.shin) * g.scale;
    _facing.set(0, 0, 1).transformDirection(g.rootMatrix);
    g.facing = Math.atan2(_facing.x, _facing.z);
    g.posedYaw = twistAngle(j.body.quaternion, UP);
    return g;
  }

  /** Leaning into the motion, like a body falling forward onto its feet, and back against a stop's braking from a
   *  run (`PUSH_LEAN`): the whole body tips about the ground under it, the head stays level. (By its speed alone, a
   *  body stopping from a run stayed leaning forward 10 degrees until it had stopped, over feet braking it ahead of it,
   *  and only then came upright. Leant so into every push, strafing drawn each reversal threw the trunk forward and
   *  back and dragged a planted foot: a runner alone leans into one, by a share of it, `pushLean`.) */
  private leanIntoMotion(g: GaitFrame, lean: number): void {
    const j = this.j, v = this.v;
    const forwardX = Math.sin(this.lastYaw), forwardZ = Math.cos(this.lastYaw);
    const ahead = forwardX * v.x + forwardZ * v.z;
    const aside = forwardZ * v.x - forwardX * v.z;
    // (by the game's own braking, known from the stop's first frame: by the velocity's change, smoothed, it peaked at
    // a third of it 7 frames late; as much as the stop was from a run's speed, read as it began: by the speed smoothed
    // slowly, a short sprint read as a walk)
    const stopping = this.restingAt(_rest);
    const pushed = stopping || (this.runner !== null && this.moving && this.intended);
    const braking = pushed ? this.brakingNow(_braking) : _braking.set(0, 0, 0);
    // (and as much as there is momentum left to lean against: by the game's easing a body all but stopped still slows
    // at several m/s², and it stood leant back 7 degrees as it came to rest)
    const running = this.runsAt(this.stopFrom, g.legReach) * smooth(this.vNow.length() / BRAKE_SPEED);
    const share = stopping || !this.runner ? PUSH_LEAN * running : this.runner.pushLean;
    const push = Math.atan((forwardX * braking.x + forwardZ * braking.z) / GRAVITY) * share;
    // (but not back into a push backwards: he backs away from what he faces upright, pushing off the foot before him.
    // Tipped back into it, he looked about to fall over his heels)
    const pushAhead = this.runner && !stopping && ahead < 0 ? Math.max(0, push) : push;
    const k = LEAN * lean * this.w;
    const forward = ahead * k + (this.forwardBalance ? Math.max(0, pushAhead) : pushAhead) * lean * this.w;
    // (and stood still, upright again quickly, as a body that has stopped stands: eased back at a moving body's rate,
    // it still leant back 2 degrees half a second after the stop, and a shot drawn then wheeling round to shoot behind
    // brought the bow arm through the string)
    this.leanX = damp(this.leanX, Math.max(this.forwardBalance ? 0 : -0.12, Math.min(0.3, forward)), this.moving ? 6 : 12, g.dt);
    // (a runner going sideways on his aim leans for what turns him, `leanIntoCurve`, and little for his speed: nothing
    // pushes a body that goes on as it was, and leant 5 degrees all the way it was still leaning so as he had to brake)
    const sideways = -aside * k * (this.runner?.asideLeans ?? 1);
    this.leanZ = damp(this.leanZ, Math.max(-0.12, Math.min(0.12, sideways)), 6, g.dt);
    j.body.rotation.x += this.leanX;
    j.body.rotation.z += this.leanZ;
    j.neck.rotation.x -= this.leanX * 0.5;
    j.head.rotation.x -= this.leanX * 0.3;
    if (this.runner) {
      const aims = this.intended ? Number(!this.facesWay) : this.aimHeld;
      this.aiming = damp(this.aiming, aims, 10, g.dt);
      this.leanIntoCurve(g, this.runner, stopping, lean);
    }
  }

  /** A runner leans into a curve with all of him, from his feet, as far as balances the push that turns him (`curveMost`
   *  at most: the game turns him harder than a body could), his head kept near level. (Upright, his legs alone went out
   *  sideways under a trunk that never tipped: running in an S he looked to pick his way round something on the road) */
  private leanIntoCurve(g: GaitFrame, form: RunLegs, stopping: boolean, lean: number): void {
    // (by the way his player steers him, known before he turns; another's hero by the curve he's seen to go)
    const steered = this.intended && this.leansToTurn && this.moving && !stopping;
    const push = steered ? this.brakingNow(_braking) : null;
    const left = push ? push.x * Math.cos(this.lastYaw) - push.z * Math.sin(this.lastYaw)
      : this.intended ? 0 : this.curve * this.sp * this.sp;
    // (how much of his way he has still to turn: twice his speed as he sets off back, none once he goes as he means to)
    const going = steered ? Math.hypot(this.goal.x, this.goal.z) : 0;
    // (by the speed he goes at, the square of it, as a turn's lean is: strafing at half a run's speed he leant as far as
    // at a full run, his trunk some 15 degrees over)
    const share = Math.min(1, (steered ? going : this.sp) / form.curveSpeed);
    const most = Math.max(1e-3, form.curveMost * share * share);
    const balanced = -most * Math.tanh(Math.atan(left / GRAVITY) / most);
    const wanted = this.facesWay || !this.intended ? balanced * this.keptUp(-balanced / most, form, g.dt) : balanced;
    const toTurn = going > 0.5 ? Math.hypot(this.goal.x - this.vNow.x, this.goal.z - this.vNow.z) / going : 0;
    const along = going > 0.5 ? (this.goal.x * this.vNow.x + this.goal.z * this.vNow.z) / (going * going) : 1;
    // (only out of a way he was going: setting off, his second step came down a third sooner than his first)
    const goes = this.cutFor > 0 || Math.hypot(this.vNow.x, this.vNow.z) > going / 2;
    this.cutFor = along < CUT_ALONG && goes ? CUT_LASTS : Math.max(0, this.cutFor - g.dt);
    const turns = this.cutFor > 0 ? smooth((toTurn - QUICK_FROM) / QUICK_OVER) * Math.abs(wanted) / most : 0;
    this.cuts = damp(this.cuts, turns, QUICK_RATE, g.dt);
    // At a reversal he's asking for a full run while nearly standing. Keep the
    // quick turning steps above, but bank only as far as his travel warrants.
    const travel = steered && form.curveAt ? Math.min(1, this.vNow.length() / form.curveAt) : 1;
    this.curveLeanTo = wanted * travel * travel;
    // (gathered and let go smoothly: a key pressed turns the push on at once)
    const dt = Math.min(g.dt, 0.05), rate = form.curveRate;
    this.curveLeanRate += (rate * rate * (this.curveLeanTo - this.curveLean) - 2 * rate * this.curveLeanRate) * dt;
    this.curveLean += this.curveLeanRate * dt;
    this.curveLeans = this.curveLean * lean * this.w;
    this.j.body.rotation.z += this.curveLeans;
    if (this.facesWay || !this.intended) {
      this.j.neck.rotation.z -= this.curveLeans * 0.5;
      this.j.head.rotation.z -= this.curveLeans * 0.35;
    } else {
      this.keepAimLevel(form);
    }
  }

  /** The share of a curve's lean he takes, turned `to` a side now (the share of his most, his left over 0): all of it in a
   *  turn he keeps to, and little swerving from side to side. A body tips over in some third of a second and as slowly
   *  back, so a runner who swerves quicker keeps it over the middle and his legs go from side to side under it. */
  private keptUp(to: number, form: RunLegs, dt: number): number {
    this.turnsFor += dt;
    const side = Math.abs(to) > SIDE_FROM ? Math.sign(to) : 0;
    if (side && side !== this.turnsTo) {
      this.turnedFor = this.turnsTo ? this.turnsFor : Infinity;
      this.turnsTo = side;
      this.turnsFor = 0;
    }
    const kept = Math.max(this.turnedFor, this.turnsFor);
    return form.swerves + (1 - form.swerves) * smooth((kept - form.swervesFrom) / form.swervesOver);
  }

  /** On his aim, his trunk leans less than his legs and his head hardly at all, whichever way his chest is turned to
   *  shoot: his legs drive out from under a body that goes on fighting. */
  private keepAimLevel(form: RunLegs): void {
    const { hips, spine, chest, neck, head } = this.j;
    const back = -this.curveLeans;
    // (about the way he faces, in each joint's own frame: an archer's chest is side on to it)
    _above.copy(hips.quaternion);
    this.tipAbout(spine, back * form.trunkStays);
    _above.multiply(spine.quaternion).multiply(chest.quaternion);
    this.tipAbout(neck, back * (AIM_HEAD - form.trunkStays) * 0.6);
    _above.multiply(neck.quaternion);
    this.tipAbout(head, back * (AIM_HEAD - form.trunkStays) * 0.4);
  }

  /** Turns `joint` by `angle` (rad) about the way the body faces, `_above` the turns from the body down to it. */
  private tipAbout(joint: Node, angle: number): void {
    _tipAxis.set(0, 0, 1).applyQuaternion(_tip.copy(_above).invert());
    joint.quaternion.premultiply(_tip.setFromAxisAngle(_tipAxis, angle));
  }

  /** A body that travels sideways to where it faces (aiming, casting) turns its pelvis and legs towards the way it
   *  goes, the chest staying on the aim, instead of crossing its feet. */
  private turnPelvis(g: GaitFrame, lean: number): void {
    const j = this.j;
    const pose = this.chestTwist();
    // (the way is first chosen as the body gets going, with the pose as it is then: followed slowly from standing, a
    // side-on draw begun with the strafe walked it forwards and turned round to backpedal half a second on, mid-stride,
    // leaving the planted foot dragged behind and taken up with the other in the air)
    const going = this.spSlow > 0.6;
    this.poseTwist = going ? damp(this.poseTwist, pose, POSE_TWIST_FOLLOW, g.dt) : pose;
    const [least, most] = this.trunkTurns(pose);
    const want = this.pelvisTurnWanted(g, lean, least, most, this.trunkTurns(this.poseTwist));
    // (no faster than hips really turn: flipped round at once between walking forwards and backpedalling, it twitches)
    const eased = damp(this.twist, want * this.w, 9, g.dt);
    const turned = Math.max(-TWIST_RATE * g.dt, Math.min(TWIST_RATE * g.dt, eased - this.twist));
    const facingTurned = this.facingSeen ? turnBetween(this.facingWas, g.facing) : 0;
    const fastest = PELVIS_TURN_MOST * g.dt;
    const inWorld = Math.max(-fastest, Math.min(fastest, facingTurned + turned));
    this.twist += inWorld - facingTurned;
    this.facingWas = g.facing;
    this.facingSeen = true;
    // (and never past the trunk's turn, however quickly the pose twists the chest: following it at the hips' own rate
    // alone, the spine turned 9 degrees past its range as a tapped shot's draw closed the chest)
    this.twist = Math.max(least * this.w, Math.min(most * this.w, this.twist));
    j.hips.rotation.y += this.twist;
    j.spine.rotation.y -= this.twist * 0.5;
    j.chest.rotation.y -= this.twist * 0.5;
  }

  /** How far the pelvis would turn towards the way the body goes (rad), within the trunk's turn (`least`, `most`); the
   *  way the legs walk chosen within its turn for the pose's twist followed slowly (`slow`). */
  private pelvisTurnWanted(g: GaitFrame, lean: number, least: number, most: number, slow: [number, number]): number {
    // (a quick reversal, left and right again, doesn't swing the pelvis round through the aim each time: it keeps its
    // line and the legs go backwards along it, turning round only if the body keeps going the new way)
    let want = 0;
    this.spSlow = damp(this.spSlow, this.sp, 3, g.dt);
    const going = this.spSlow > 0.6 && lean > 0;
    // (mid-reversal the smoothed velocity collapses and swings through every direction: the pelvis holds its turn till
    // it has one again)
    if (going && this.v.length() < 0.6 * this.sp) want = this.twist / Math.max(this.w, 1e-3);
    else if (going) want = this.pelvisTurnTowardsTravel(g, slow[0], slow[1]);
    else this.backing = false;
    return Math.max(least, Math.min(most, want));
  }

  /** The least and most the pelvis may turn (rad, as `pelvisTurnWanted`'s): within the trunk's turn, the pose's own
   *  twist of the chest on the hips and this one together; past it the legs step more across the way the pelvis faces,
   *  as a person's do. The two together twisted the spine 84 degrees. (A pose turning the chest side-on, an archer's
   *  at the shot, lets the hips turn round to his side, as an archer walks along his side-on line: held to `TWIST` of
   *  the aim, strafing drawn, his legs went 42 degrees off the pelvis's line, each stride cut short and pushed out
   *  wide at its middle.) */
  private trunkTurns(pose: number): [number, number] {
    if (!ROM_ON) return [-Infinity, Infinity];
    const w = Math.max(this.w, 1e-3);
    return [(pose - TRUNK) / w, (pose + TRUNK) / w];
  }

  /** The pose's own twist of the chest on the hips, about the up axis (rad). */
  private chestTwist(): number {
    return twistAngle(_q.copy(this.j.spine.quaternion).multiply(this.j.chest.quaternion), UP);
  }

  /** The pelvis's turn for the way the body travels: walking forwards or backwards along its line, whichever turns it
   *  less and keeps the legs nearer its line, with a reversal walked backwards a while. */
  private pelvisTurnTowardsTravel(g: GaitFrame, least: number, most: number): number {
    // (going round, towards where the way it goes will be by the time the pelvis has turned: turned after the way it
    // went, the pelvis lagged it by 40 to 60 degrees going round in circles drawn, and the feet landed out to the side)
    const ahead = this.curve * this.sp * CURVE_LEAD;
    const rel = turnBetween(g.facing, Math.atan2(this.v.x, this.v.z) + ahead);
    const back = turnBetween(0, rel + Math.PI);
    // (the legs walk along the pelvis's line, forwards or backwards: going back and to the side it turns the other way
    // and backpedals, rather than turning towards the way it goes and stepping sideways backwards across it; each way
    // as far as the trunk lets it turn)
    const forwards = Math.max(least, Math.min(most, pelvisTurnFor(rel)));
    const backwards = Math.max(least, Math.min(most, pelvisTurnFor(back)));
    const now = this.twist / Math.max(this.w, 1e-3);
    // (each way's cost: how far the legs go off the pelvis's line, and how far the pelvis has to turn to get there)
    const offForwards = Math.abs(rel - forwards), offBackwards = Math.abs(back - backwards);
    const costForwards = offForwards + TURN_COST * Math.abs(forwards - now);
    const costBackwards = offBackwards + TURN_COST * Math.abs(backwards - now) + (this.runner ? RUNS_BACK_COST : 0);
    // (a body turning to face the way it goes is only a moment from it: walked backwards as it turned round from a
    // run, the legs turned round twice in 13 frames, and a foot just down went again, out of turn)
    if (this.facesWay && this.intended) {
      this.backing = false;
    } else if (!this.backing && costBackwards + HYST < costForwards) {
      this.backing = true;
      this.backT = 0;
    } else if (this.backing) {
      // (a reversal's backing turns round once the body keeps going the new way and walking forwards fits it as well)
      this.backT += g.dt;
      const turnRound = this.backT > BACK_HOLD && offForwards <= offBackwards + 0.1;
      if (costForwards + HYST < costBackwards || turnRound) this.backing = false;
    }
    return (this.backing ? backwards : forwards) * smooth((this.spSlow - 0.6) / 1.2);
  }

  /** The pelvis's way, its side axis (no foot lands or swings across its middle, whatever way the body goes) and its
   *  middle in the world. */
  private placePelvis(g: GaitFrame): void {
    const j = this.j;
    g.pelvisYaw = g.facing + this.twist;
    g.pelvisSide.set(Math.cos(g.pelvisYaw), 0, -Math.sin(g.pelvisYaw));
    j.body.updateWorldMatrix(false, false);
    j.hips.updateWorldMatrix(false, false);
    g.pelvisAt.setFromMatrixPosition(j.hips.matrixWorld);
    g.leantHigh = Math.max(0.1, g.pelvisAt.y - j.body.matrixWorld.elements[13]);
    const aside = -Math.tan(this.curveLeans) * g.leantHigh;
    g.leant.set(Math.cos(g.facing) * aside, 0, -Math.sin(g.facing) * aside);
    g.pelvisAt.sub(g.leant);
  }

  /** The body's own velocity and the cycle's rate, smoothed, and the gait's timing from them. */
  private followMotion(g: GaitFrame): void {
    const dt = g.dt;
    _velocity.set(g.rootX - this.last.x, 0, g.rootZ - this.last.z).divideScalar(dt);
    const k14 = 1 - Math.exp(-dt * 14);
    this.vNow.copy(_velocity);
    this.readBrace();
    this.v.lerp(_velocity, k14);
    const spWas = this.sp;
    this.sp += (_velocity.length() - this.sp) * k14;
    this.spRate += ((this.sp - spWas) / dt - this.spRate) * k14;
    this.last.set(g.rootX, 0, g.rootZ);
    // (how far the cycle moved this frame, either way: a stride only ever goes on)
    this.dU = Math.abs(g.phase - this.lastPhase) / TAU;
    this.dphase += ((g.phase - this.lastPhase) / dt - this.dphase) * (1 - Math.exp(-dt * 14));
    this.rate += (Math.abs(g.phase - this.lastPhase) / dt - this.rate) * (1 - Math.exp(-dt * 14));
    this.lastPhase = g.phase;
    const speed = this.sp;
    g.speed = speed;
    const wasMoving = this.moving;
    // (while the pose gives the legs back, a body slower than `WHEEL_SPEED`, or whose cycle stands still, is moved by
    // its pose, not walking: slid forward off a log as he got up, up to 2 m/s, a hero took two strides in place; and
    // its feet are the pose's till it has stopped, or planted as he began, they were left 31 cm behind his hips)
    const still = this.w < WHOLE && this.rate < CYCLE_STILL;
    const posedAlong = still || (this.asked < WHOLE && speed < WHEEL_SPEED);
    this.slid = (still && speed > STAND_SPEED) || (this.w < WHOLE && Math.abs(g.posedYaw) > TURNED_OFF);
    this.moving = !posedAlong && speed > (this.moving ? STAND_SPEED : 0.55);
    this.justStopped = wasMoving && !this.moving;
    if (this.moving) for (const f of this.feet) f.split = f.splitAcross = f.splitTurn = 0;
    this.standK = damp(this.standK, this.moving ? 0 : 1, 6, dt);
    // the way it travels: the smoothed velocity's, or (through a reversal, when that is nearly nothing) the latest
    const lv = this.v.length();
    if (speed > 0.05) g.travel.copy(lv > 0.35 * speed ? this.v : _velocity).normalize();
    else g.travel.set(0, 0, 0);
    this.gv.copy(g.travel).multiplyScalar(speed);
    this.followCurve(g);
    this.followAcross(g);
    // the share of the cycle on the ground: less as the speed rises (a run has both feet in the air a while), so the
    // stance's travel stays within the legs' reach
    const firstCycle = TAU / Math.max(this.rate, 0.5);
    const runStance = this.asRunner(STANCE, (run) => AHEAD + run.behind);
    const stance = WALK_STANCE + (runStance - WALK_STANCE) * this.runsAt(speed, g.legReach);
    const reachDuty = Math.max(0.2, stance * g.legReach / Math.max(0.1, speed * firstCycle));
    g.duty = Math.min(dutyAt(speed, g.legReach, this.runner ?? EVERY_WALKER), reachDuty);
    // (taken up and let go over a third of a second: his legs change over in two or three frames as he sets off or
    // stops, and with them his arms went from hanging to a runner's bend, the elbow turning 77 degrees in a frame)
    const ran = this.moving ? this.runsAt(speed, g.legReach) : 0, most = g.dt / RUN_ARMS_EASE;
    this.ran += Math.max(-most, Math.min(most, ran - this.ran));
    this.running = smooth(this.ran);
    g.halfSwing = (1 - g.duty) / 2;
    g.cycle = TAU / Math.max(this.rate, 0.5);
    // at a run a planted foot creeps on with the body a little (SLIP of its speed), so the stance keeps to a range the
    // legs can take without the splits
    g.slip = SLIP * smooth((speed - 2) / 3.5);
    const ahead = WALK_AHEAD + (AHEAD - WALK_AHEAD) * this.runsAt(speed, g.legReach);
    g.landAhead = Math.min(speed * g.duty * g.cycle * 0.5 * (1 - g.slip), ahead * g.legReach);
  }

  /** The curve the body is on: how much the way it travels turns for the ground it covers, smoothed (a reversal's
   *  flip of the way doesn't count). */
  private followCurve(g: GaitFrame): void {
    // (mid-reversal the smoothed velocity collapses and swings through every way a little a frame: no curve, or a
    // running reversal's landing went out along one and the warrior's hip opened 10 degrees past its range)
    const reversing = this.v.length() < 0.6 * this.sp;
    const going = g.speed > 0.5 && !reversing && (g.travel.x !== 0 || g.travel.z !== 0);
    const yaw = Math.atan2(g.travel.x, g.travel.z);
    const turned = this.travelSeen && going ? turnBetween(this.travelWas, yaw) : 0;
    const most = CURVE_MOST * 0.9 / g.legReach;
    const now = Math.abs(turned) < CURVE_FLIP ? turned / (Math.max(0.5, g.speed) * g.dt) : 0;
    const wanted = going ? Math.max(-most, Math.min(most, now)) : 0;
    this.curve = damp(this.curve, wanted, CURVE_RATE, g.dt);
    g.curve = this.curve;
    this.travelWas = yaw;
    this.travelSeen = going;
  }

  // --- each foot ---------------------------------------------------------------------------------------------------

  /** One foot's frame: its stride or step, a planted foot tended, the ankle's target placed and its speed capped. */
  private stepFoot(g: GaitFrame, i: number, legW?: readonly [number, number]): void {
    const f = this.feet[i], leg = this.legs[i];
    f.fk.thigh.copy(leg.thigh.quaternion);
    f.fk.knee.copy(leg.knee.quaternion);
    f.fk.ankle.copy(leg.ankle.quaternion);
    const own = this.followPose(g, f, i, legW);
    // (the hip joint, and which side of the pelvis's middle this leg is)
    g.hip.copy(leg.thigh.position).applyMatrix4(this.j.hips.matrixWorld).sub(g.leant);
    const across = (g.hip.x - g.pelvisAt.x) * g.pelvisSide.x + (g.hip.z - g.pelvisAt.z) * g.pelvisSide.z;
    g.legSide = Math.sign(across) || (i === 0 ? 1 : -1);
    if (this.moving && !own) {
      // (a foot re-stepping does not take the other one's swing with it, or both leave the ground at once and the body
      // drops between them; at a walk the other waits)
      const resting = this.restingAt(_rest);
      if (this.runner && f.state === 'timed' && !f.fast && !resting) this.stepOnInto(g, f, i);
      if (f.state !== 'timed' && resting) this.walkFoot(g, f, i);
      else if (f.state !== 'timed') this.lockedFoot(g, f, i);
    } else if (f.state === 'swing') {
      this.finishStoppedStride(g, f, i);
    }
    if (f.state === 'timed') {
      // (wheeling round on its feet, a step in the air is put down at once, so the foot the turn leaves crossed can
      // step round: landed at its own pace, it held the other crossed under the turning pelvis for 8 frames; moving,
      // likewise when the planted leg is solved past a range, which waits for it to land: at its own pace, a re-step
      // on a sharp turn held the ranger's other hip crossed in 12 degrees past its range for 8
      // frames. Only a step taken on the move: a standing step the body set off under, brought down a frame sooner,
      // put the ranger's feet a third of a cycle apart for the rest of a run)
      const wheeling = !this.moving && this.yawRate > WHEEL_STEP;
      const otherStuck = this.moving && f.fast && this.feet[1 - i].state === 'plant' && this.feet[1 - i].pastRange;
      const hurry = otherStuck ? STUCK_HURRY : wheeling ? WHEEL_HURRY : 1;
      f.t += (g.dt / f.dur) * hurry;
      if (f.t >= 1) this.land(f, g.pelvisYaw + (this.moving ? 0 : f.syaw));
    }
    if (f.state === 'plant') this.tendPlantedFoot(g, f, i, own);
    const inAir = f.state === 'swing' || f.state === 'timed';
    if (inAir) f.air += g.dt;
    if (inAir) this.moveFootInAir(g, f, i);
    else this.placePlantedFoot(g, f, i);
    this.capFootSpeed(g, f, own);
    // (cleared where it is once its speed is capped: cleared where its swing would have put it, a foot the cap held
    // back over a step's edge was left at the height for the level beyond and went 9 to 12 cm into the riser)
    if (inAir) f.pos.y += this.clearStep(g, f, i, f.shownYaw, f.swung, g.pelvisYaw + (this.moving ? 0 : f.syaw));
  }

  /** A leg the pose owns: its foot stays where the pose puts it (and once more as it gives it back), so the gait picks
   *  up from there. Returns whether the pose owns it this frame. */
  private followPose(g: GaitFrame, f: Foot, i: number, legW?: readonly [number, number]): boolean {
    const share = legW ? legW[i] : 1, own = this.taken || this.slid || share < 0.5;
    f.lw = damp(f.lw, share, 10, g.dt);
    if (own || f.own) {
      const ankle = this.legs[i].ankle;
      ankle.updateWorldMatrix(true, false);
      _point.setFromMatrixPosition(ankle.matrixWorld);
      f.state = 'plant';
      f.P.set(_point.x, this.under(i, _point.x, _point.z, g.pelvisYaw, g.scale), _point.z);
      f.yaw = g.pelvisYaw;
      f.t = 0;
      f.stance = 0;
      // (what a swing it takes over had cleared is over with it: left, the next step began 11 cm off the floor)
      f.clear = 0;
    }
    f.own = own;
    return own;
  }

  /** Moving: a planted foot starts its stride in its window (or early, when the body is leaving it), a swinging one
   *  carries on by however far the cycle moved. */
  private walkFoot(g: GaitFrame, f: Foot, i: number): void {
    const other = this.feet[1 - i];
    const u = legU(g.phase, i), inWindow = Math.abs(u - 0.5) < g.halfSwing;
    const intoWindow = (u - (0.5 - g.halfSwing)) / (2 * g.halfSwing);
    const where = this.dphase < 0 ? 1 - intoWindow : intoWindow;
    f.window = where;
    // (a planted foot the body is about to leave out of reach before its turn takes its stride early, stretched to land
    // over a whole swing, rather than an extra step that would break the rhythm; the other may be in the air, as in a
    // run)
    const toCome = this.toNextWindow(g, where);
    const behind = f.state === 'plant' ? this.leftBehind(g, f) : '';
    const beforeWindow = !inWindow && toCome > EARLY && toCome < 0;
    // (but only a leg dragged, short of its foot even on its toes or past a range: one the body is leaving behind
    // waits for its window, which the cycle hurries round for it, `hurryForReach`; let go early, half the strides
    // left out of turn as each foot's reach ran out)
    const early = f.state === 'plant' && beforeWindow && other.state !== 'timed' && f.stance > STRIDE_AFTER
      && f.dragged;
    // (a foot only just down doesn't go again: a reversal can bring its window round at once; unless the body has left
    // it out of reach already, as the first step from standing lands behind a body on its way: held till it settled,
    // it stood on its toes 8 frames, the pelvis sinking 10 cm)
    const settled = f.stance > 0.5 * g.duty * g.cycle || (f.over && f.stance > STRIDE_AFTER);
    const otherStepping = other.state === 'timed' && g.duty > 0.45;
    const otherJustLeft = this.justLeft(g, f, other);
    // (at a walk a foot is always down: one waits for the other to land, on its toes if it must, rather than both
    // swinging at once; leaving early for its reach or the pelvis's line, half the time in the air. But not dragged:
    // held, a foot was left a metre behind the body as it set off, and jumped 44 cm in its first frame up)
    const walking = g.duty >= WALK_SUPPORT && other.state !== 'plant' && !f.dragged;
    // (braking to a stop, a foot down stays down until the other lands, on its toes if it must, as a person's does: let
    // go as at a run, the foot behind pushed off into the air with the other still coming down, and both landed
    // together, a hop at every stop from a run)
    const braking = f.state === 'plant' && other.state !== 'plant' && !f.dragged && this.restingAt(_rest);
    const held = otherStepping || otherJustLeft || walking || braking
      || (f.state === 'plant' && this.standsWhereItRests(g, f, i));
    // (a foot past its window, held there by the other's swing or a reversal, goes as soon as it may, late: counted
    // against the window to come alone, strafing drawn the feet ran a quarter of a window behind the cycle and never
    // caught up, every stride early or a re-step landing under the hip)
    // (but only one down since before its window began: one that landed in its window, near its end, went again as
    // soon as the window was over, six frames down, and its stride, squeezed into what was left, broke the rhythm)
    // (and in its window too: a foot that went early for it, landed in it and went again before its end strode twice
    // a window, the second stride squeezed into what was left, 12 frames at a run, with the other only just down)
    const downAll = f.stance > Math.max(0, where) * 2 * g.halfSwing * g.cycle;
    const late = !inWindow && where > 1 && where < 1 + LATE_SHARE * (1 / (2 * g.halfSwing) - 1) && downAll;
    // (stopping, a foot too far from where it will stand to stay brings itself up as the body brakes, as a person's
    // closing step does: left till the body stood, the rear foot's step was still in the air half a second after the
    // keys were let go, and a body wheeling round then to shoot behind swept it across in front of the other leg)
    const bothDown = f.state === 'plant' && other.state === 'plant';
    const closing = bothDown && f.stance > STRIDE_AFTER && !this.stillBraces(f) && this.closesStop(g, f, i);
    // (but a leg dragged goes all the same: held for its next window, the first stride from standing landed in its own
    // and stayed there as the body set off, dragged two metres behind, and its next stride left in a 33 cm jump)
    const once = downAll || f.dragged;
    if (((((inWindow && once) || late) && settled) || early || closing) && f.state === 'plant' && !held) {
      this.beginStride(g, f, early || closing ? toCome : where, early || closing);
      // (as quick as a first stride from standing: paced by a cycle winding down with the body, it took half a second)
      // (a heavy body's slower, by the grip it brakes with: whipped in under him in five frames, it looked blended)
      if (closing) f.pace = Math.max(f.pace, Math.sqrt(this.footing.brake / QUICK.brake) / FIRST_STRIDE);
      const why = early ? `early: ${behind}` : late ? 'late, past its window' : 'its window';
      f.leftFor = closing ? 'closing the stop' : why;
    } else if (f.state === 'swing') {
      this.carryOnStride(g, f, i);
    }
  }

  /**
   * Moving, and not being brought to a stop: the foot's state is the walk cycle's alone. It lifts as its window opens,
   * its swing is as far on as the phase is through the window, and it comes down as the window closes, each foot's
   * window half a cycle from the other's (`legU`). A biped's legs alternate because each has to catch the body's fall
   * in turn: a foot never chooses to go early, late or again, so the two never swing together. (Left to choose, early
   * for its reach, late past its window, held for the other, dragged, a re-step, every exception let a foot drift
   * off its half cycle, and the legs galloped: 302 in a check's 135 runs on main, and still 46 with forty of them
   * tuned.)
   */
  private lockedFoot(g: GaitFrame, f: Foot, i: number): void {
    const u = legU(g.phase, i), inWindow = Math.abs(u - 0.5) < g.halfSwing;
    const intoWindow = (u - (0.5 - g.halfSwing)) / (2 * g.halfSwing);
    const where = this.dphase < 0 ? 1 - intoWindow : intoWindow;
    f.window = where;
    if (f.state === 'plant') {
      // (but not the frame it came down: a reversal of the cycle can bring its window back at once)
      const early = !inWindow && this.leavesAtHipsEnd(g, f, i);
      if (!(inWindow || early) || f.stance < STRIDE_AFTER) return;
      // (a runner's that came down in this window, late in it, stays: gone again, it was up a frame or three, and the
      // other foot left with it)
      const downIn = f.stance < Math.max(0, where) * 2 * g.halfSwing * g.cycle;
      const stays = (where > LATE_IN_WINDOW || f.broughtDown) && !f.hipPast;
      // (nor does one go again with the other only just gone: changing direction every third of a second, both left
      // within a frame of each other, a hop; or about to go: hurried down as he changed sides, it was up again two
      // frames on, and the other a frame after it. But not once its own leg has run out: stopping, his cycle slows and
      // the other's turn never comes, and it skidded 6 cm waiting for it)
      const other = this.feet[1 - i], otherDue = this.dueIn(g, other);
      const otherGoes = other.state === 'plant' && otherDue > 0 && otherDue < HOP_GAP && f.legLeft > g.dt && !f.hipPast;
      if (this.runner && inWindow && downIn && (stays || otherGoes || this.justLeft(g, f, other))) return;
      // (nor right after the other stepped on its own, landed out of his reach as he turned round at a walk: both were up
      // together, a hop)
      const otherStepped = other.state === 'timed' && other.air < HOP_GAP && f.legLeft > g.dt && !f.hipPast;
      if (this.runner && inWindow && otherStepped) return;
      // (and his second waits for the first to land: both were up at once as he set off, on neither foot)
      if (this.feet[1 - i].first && this.feet[1 - i].state === 'swing') return;
      this.beginStride(g, f, where, early);
      f.tw0 = early ? this.toNextWindow(g, where) : Math.max(0, Math.min(0.9, where));
      f.leftFor = early ? 'dragged' : 'its window';
      return;
    }
    if (f.state !== 'swing') return;
    if (f.t < REAIM_UNTIL && f.dir.dot(g.travel) < 0.3) {
      this.reaimStride(g, f, i);
      const toCome = !inWindow && f.tw0 < 0;
      f.tw0 = toCome ? this.toNextWindow(g, where) : Math.max(0, Math.min(0.9, where));
      f.aimedAnew = !toCome;
    }
    // (a runner's no faster than a foot swings: the cycle turned round under him, the stride's window was behind it and
    // the foot came down in a frame, his knee turning 48 degrees. But one all but down as his way turned lands in the
    // time it had left: given a whole swing again, the other foot left before it was down, and both swung together from
    // then on, up 22 frames and landing at once, one of them dragged 35 cm)
    // (nor is one that left at its window's very end timed against the next, open before it is down: turned back, his foot
    // hung half way through its swing for 25 frames, till that window came to where it had left, and leapt 48 cm in one)
    const itsOwn = inWindow && !(this.runner && where < f.tw0);
    const through = f.first ? f.t + g.dt / this.runner!.setsOff : this.throughWindow(g, f, itsOwn, where);
    const pace = Math.max(1 / RUN_SWING_LEAST, f.aimedAnew ? f.pace : 0);
    const quickest = this.runner && !itsOwn && !f.first ? f.t + g.dt * pace : 1;
    const went = f.t;
    f.t = Math.min(1, Math.max(f.t, Math.min(through, quickest)));
    // (and one the leg he stands on is about to run out for hurries down, if it would come late at the pace it goes: a
    // reversal stops the cycle and the swing with it)
    const other = this.feet[1 - i], lands = (1 - f.t) / Math.max(1e-3, (f.t - went) / g.dt);
    // (sooner as he drives himself aside: with a flight of 0.2 s let by, and the other held till this was three quarters
    // on, the foot that drove him the other way at a strafe slid 5 frames on its toes, its knee straight, up to 6 cm)
    f.landsIn = lands;
    const late = other.drove ? other.legLeft + this.airLet(g) : CATCH_IN + FLIGHT;
    if (this.runner && other.state === 'plant' && other.legLeft <= CATCH_IN && lands > late) {
      f.t = Math.min(1, Math.max(f.t, went + g.dt / CATCH_SWING));
      f.landsIn = Math.min(lands, (1 - f.t) * CATCH_SWING);
    }
    // (and one all but down as the cycle turned round comes down once the other has gone: it waited for its window to
    // come back to where it was, 5 to 8 frames held out with nothing under him, his feet a metre apart)
    const waits = f.t <= went && f.t > CATCHES;
    if (this.runner && waits && !f.first && other.state !== 'plant') {
      f.t = Math.min(1, went + g.dt / RUN_SWING_LEAST);
      f.broughtDown = true;
    }
    if (f.t >= 1) {
      this.land(f, this.landingYaw(g, f));
      return;
    }
    f.dirYaw = angleDamp(f.dirYaw, Math.atan2(g.travel.x, g.travel.z), 10, g.dt);
    f.dir.set(Math.sin(f.dirYaw), 0, Math.cos(f.dirYaw));
    if (Number.isNaN(f.rel0)) f.rel0 = (f.pos.x - g.hip.x) * f.dir.x + (f.pos.z - g.hip.z) * f.dir.z;
  }

  /** Whether planted foot `i` leaves before its window, its hip at the end of its range: the body turned round and
   *  left it behind (waiting for the cycle, a hip stood 15 degrees past its range), the other foot not just gone. */
  private leavesAtHipsEnd(g: GaitFrame, f: Foot, i: number): boolean {
    const other = this.feet[1 - i];
    // (a runner's too with its leg run out of length: backing up out of a run ahead, the foot in front of him stayed
    // down till the cycle came round, his knee locked straight, and slid the last 4 to 7 cm. But never with the other
    // still on its way, which hurries down for it: let go then, he hung off both feet for a third of a second)
    const allButDown = f.drove ? other.landsIn <= this.airLet(g) : other.t > CATCHES;
    const caught = other.state === 'plant' || (other.state === 'swing' && allButDown);
    // (or with its own turn a frame or three off: turned square off his way he lands less far ahead of himself, and the
    // foot left behind waited its last frame out, his knee locked, and slid 6 cm in it)
    const outOfLeg = this.runner !== null && f.legLeft <= g.dt && (caught || this.dueIn(g, f) < DUE_SOON);
    return (f.hipPast || outOfLeg) && other.state !== 'timed' && !this.justLeft(g, f, other, outOfLeg && f.drove);
  }

  /** How long a runner may be off both feet as the leg he drove himself aside off leaves (s): as long as between the
   *  steps of the run he is in, left as early as a foot may (held to a jog's, a run's legs hurried at every step, 34 cm
   *  in a frame against 23). */
  private airLet(g: GaitFrame): number {
    return Math.max(CATCH_AIR, (2 * g.halfSwing - 0.5) * g.cycle + DUE_SOON);
  }

  /** How far through its stride a foot is that left at `tw0` of its window (under 0: before it), now at `where`. */
  private throughWindow(g: GaitFrame, f: Foot, inWindow: boolean, where: number): number {
    const whole = Math.max(1e-3, 1 - f.tw0);
    if (inWindow) return (where - f.tw0) / whole;
    // (left early, the window still to come; past it, the next one is further off than the stride has gone)
    const before = (this.toNextWindow(g, where) - f.tw0) / whole;
    return f.tw0 < 0 && before >= f.t ? before : 1;
  }

  /** Whether `other` left the ground too lately for planted foot `f` to go too (`HOP_GAP`, `GALLOP_GAP`). */
  private justLeft(g: GaitFrame, f: Foot, other: Foot, drivenOff = false): boolean {
    // (dragged at a run, only the hop's gap: waiting out the gallop's, a foot left behind by a run's reversal skidded on
    // with the body up to a metre, or held, its hip went 28 degrees past its extension)
    // (at any speed for the foot he drove himself aside off, its leg run out: he is all but still as he changes sides,
    // and it skidded 5 frames on its toes. The other is on its way down by then, no gallop)
    const running = this.runsAt(g.speed, g.legReach) > 0.5;
    // (a leg at its hip's end waits the gallop's too: let go after the hop's, a sharp turn galloped, 34 strides of the
    // gait check against 7, for a degree of his hip's range on a frame here and there)
    const gap = drivenOff || (f.dragged && running) ? HOP_GAP : Math.max(HOP_GAP, GALLOP_GAP * g.cycle);
    return other.state !== 'plant' && other.air < gap;
  }

  /** Where a foot is against its next window, from `where` against its last (in shares of a window: under 0 before
   *  it). Past a window's end it is counted against the one to come, a cycle on: counted against the one behind it
   *  until the phase wrapped round, a foot planted just after its window, as at a reversal, couldn't take its next
   *  stride early however far the body left it, and stood out of reach on its toes, the pelvis sinking onto it, for
   *  the first half of its stance (9 to 13 frames strafing drawn up and down the dais's steps): as if caught on a
   *  nail. */
  private toNextWindow(g: GaitFrame, where: number): number {
    return where > 1 ? where - 1 / (2 * g.halfSwing) : where;
  }

  /** How long it is till foot `f`'s next window opens (s; under 0 in one). */
  private dueIn(g: GaitFrame, f: Foot): number {
    return -this.toNextWindow(g, f.window) * 2 * g.halfSwing * g.cycle;
  }

  /** Whether the body is leaving a planted foot behind: out of reach, across the pelvis's middle, or further from its
   *  hip than the stance the gait plans leaves it (at a fast walk the stance's own end lay at the old 0.57 m, and a
   *  foot past its window went early into the other's, both swinging and landing together). */
  private leftBehind(g: GaitFrame, f: Foot): string {
    if (f.over) return 'out of reach';
    if (f.dragged) return 'dragged, or its leg past a range';
    if (this.lateral(f.P) < 0) return 'across the pelvis';
    if (Math.hypot(f.P.x - g.hip.x, f.P.z - g.hip.z) > this.farBehind(g)) return 'far behind';
    return '';
  }

  /** How far from its hip a planted foot is left far behind, moving (m). */
  private farBehind(g: GaitFrame): number {
    const planned = g.speed * g.duty * g.cycle * (1 - g.slip) - g.landAhead;
    return Math.max(0.9 * Math.max(0.55 * g.legReach, g.landAhead + 0.3 * g.legReach), BEHIND_SPARE * planned);
  }

  /** A stride from where the foot is, over what is left of its window; an early one over a whole swing's time, landing
   *  that much before its window ends (stretched to land at its end, an early stride took up to 1.8 swings, landed
   *  late, was left out of reach before its next turn and went early again: strafing drawn, the feet were both in the
   *  air half the time, the legs dangling under a body that glided on). */
  private beginStride(g: GaitFrame, f: Foot, where: number, early: boolean): void {
    const travel = g.travel, progress = Math.min(1, Math.max(0, where));
    f.state = 'swing';
    f.A.set(f.pos.x, f.P.y, f.pos.z);
    f.yawA = f.yaw;
    f.carry = 0;
    f.pitch0 = f.shown;
    f.pitchRate = this.runner ? Math.max(0, f.shown - f.shownBefore) / g.dt : 0;
    f.kneeYaw0 = f.kneeYaw;
    f.hipLeft = g.hip.y;
    f.rel0 = (f.pos.x - g.hip.x) * travel.x + (f.pos.z - g.hip.z) * travel.z;
    f.t = 0;
    f.broughtDown = false;
    f.aimedAnew = false;
    // (a run's stride begun late in its window lands at its end, keeping the rhythm's flight; a walk's takes a whole
    // swing, landing late by as much, and the walk's time on both feet takes the lateness back over the next steps:
    // squeezed into what was left of its window by waiting for the other foot to land, it landed short, the body
    // left it out of reach at once, and it went again early with the other still in the air, a step after step that
    // had both feet up a third of the time going round in circles drawn)
    const whole = early || g.duty >= WALK_SUPPORT;
    f.span = 2 * g.halfSwing * (whole ? 1 : Math.max(0.15, 1 - Math.min(0.85, progress)));
    // (and never shorter than a swing can be: begun at its window's very end, a running stride took 3 frames, the foot
    // rising 29 cm in one and moving 33 cm a frame)
    f.span = Math.max(f.span, SWING_LEAST / g.cycle);
    f.pace = 1 / Math.min(SWING_MOST, Math.max(SWING_LEAST, f.span * g.cycle));
    // (the first from standing is quick, as a person's is: over a walk's whole swing, the body on its way left the
    // other foot dragging and both were off the ground as he set off. But only the first: a run's second, leaving
    // with the first in the air, takes its whole swing and lands half a cycle after it; as quick, both landed 6 frames
    // apart and left again so, both legs swinging together through the first three strides, a gallop)
    const other = this.feet[this.feet[0] === f ? 1 : 0];
    if (f.fromStand && other.state === 'plant') f.pace = Math.max(f.pace, 1 / FIRST_STRIDE);
    // (and only where the cycle was set for it, past the middle of its swing: begun at its window's start, as he turned
    // onto his aim setting off, it was down long before the window closed and went again two frames later, a hop)
    f.first = f.fromStand && other.fromStand && progress > 0.5 && this.runsOff();
    f.fromStand = false;
    f.over = false;
    f.riserSide = 0;
    f.dirYaw = Math.atan2(travel.x, travel.z);
    f.dir.copy(travel);
  }

  /** The stride goes on by however far the cycle moves, whichever way it runs (a reversal turns the phase back:
   *  following it, the foot would swing back the way it came), landing at its end. */
  private carryOnStride(g: GaitFrame, f: Foot, i: number): void {
    // (the way the body goes turned round under a stride, quicker than the stride turns after it: the same stride is
    // aimed afresh from where the foot is, in the time it has left. Against the way it went as the stride began,
    // going round in circles turned it that far within a swing, and each swing began again near its end)
    // (a stride all but down lands where it was going: aimed again a frame from landing, at a reversal, a foot swung
    // on 5 frames more with the other stretched behind)
    if (f.t < REAIM_UNTIL && f.dir.dot(g.travel) < 0.3) this.reaimStride(g, f, i);
    // (a body stopping under it, it lands while there is speed to brake, as a person's braking steps quicken: at a
    // run's swing, half a second, the last foot came down 6 frames after the body was still, and with the other
    // pushing off as the keys were let go both were up 12 frames as the body braked from 5 m/s)
    const landIn = this.stopLandIn(g);
    if (landIn > 0) {
      const by = Math.max(STOPPED_LEAST, landIn), other = this.feet[1 - i];
      const second = other.state === 'swing' && this.landsSecond(f, other, by);
      const after = second ? this.landingIn(other, by) + BRAKE_STEP : 0;
      f.pace = Math.max(f.pace, (1 - f.t) / Math.max(by, after));
    }
    // (a walk's own swing brought it down as he stood: his boot hung a quarter of a second behind the other)
    if (i === this.braceFoot) {
      f.pace = Math.max(f.pace, Math.min(1 / WIDE_PLANT.swing, (1 - f.t) / Math.max(STOPPED_LEAST, this.braceIn)));
    }
    // (by the cycle, so a cycle hurried for the other foot's reach brings this one down sooner, and at no less than
    // `STALL_PACE` of the pace planned as it left, for a cycle stalling mid-reversal; a stop's at its own pace, the
    // cycle winding down with the body: by the cycle alone, its last stride hung in the air)
    // (and all of its pace while the body is brought to a stop: at half of it, once slowed past landing in a hurry, the
    // last strides came down late and the feet settled a tenth of a second later)
    const timed = (landIn > 0 || this.restingAt(_rest) ? 1 : STALL_PACE) * f.pace * g.dt;
    f.t = Math.min(1, f.t + Math.max(this.dU / f.span, timed));
    if (f.t >= 1) {
      this.land(f, this.landingYaw(g, f));
      return;
    }
    f.dirYaw = angleDamp(f.dirYaw, Math.atan2(g.travel.x, g.travel.z), 10, g.dt);
    f.dir.set(Math.sin(f.dirYaw), 0, Math.cos(f.dirYaw));
    if (Number.isNaN(f.rel0)) f.rel0 = (f.pos.x - g.hip.x) * f.dir.x + (f.pos.z - g.hip.z) * f.dir.z;
  }

  /** How soon a stride in the air lands, hurried to land within `by` (s). */
  private landingIn(f: Foot, by: number): number {
    return Math.min((1 - f.t) / Math.max(f.pace, 1e-3), by);
  }

  /** Whether stride `f` comes down after `other`, both hurried to land within `by` (as late, the one less far on). */
  private landsSecond(f: Foot, other: Foot, by: number): boolean {
    const mine = this.landingIn(f, by), theirs = this.landingIn(other, by);
    return mine > theirs + 1e-6 || (Math.abs(mine - theirs) <= 1e-6 && f.t < other.t);
  }

  /** A stride started again from where the foot is, the way the body now goes, in the time it has left; turned round
   *  at a run, in a quick swing's at least (the foot ahead is now behind, a whole stride from where it lands: in what
   *  it had left, 6 frames at a run's reversal, it came down under the hip, and the body left it 6 frames later with
   *  the other only just up, both legs swinging together; but a walk's lands as it was: held up longer, strafing drawn
   *  up and down the dais's step, the soles went into it twice as often). */
  private reaimStride(g: GaitFrame, f: Foot, i: number): void {
    const ground = this.under(i, f.pos.x, f.pos.z, f.yawA, g.scale);
    f.carry = Math.max(0, f.pos.y - ground - this.shape![i].sole * g.scale);
    f.A.set(f.pos.x, ground, f.pos.z);
    f.pitch0 = f.shown;
    f.pitchRate = 0;
    const turned = f.dir.dot(g.travel) < 0 ? this.runningShare(g) : 0;
    const least = REAIM_LEAST + (SWING_LEAST - REAIM_LEAST) * turned;
    f.span = Math.max(0.7 * g.halfSwing, f.span * (1 - f.t), least / g.cycle);
    f.pace = 1 / Math.max(least, (1 - f.t) / f.pace);
    f.t = 0;
    f.dirYaw = Math.atan2(g.travel.x, g.travel.z);
    f.dir.copy(g.travel);
    f.rel0 = NaN;
    f.riserSide = 0;
  }

  /** A runner's standing step still in the air as he sets off is his first stride, on from where the foot is (put down
   *  where he stood first, it went again two frames later for what was left of its swing, three or four frames). */
  private stepOnInto(g: GaitFrame, f: Foot, i: number): void {
    const u = legU(g.phase, i), where = (u - (0.5 - g.halfSwing)) / (2 * g.halfSwing);
    if (where < 0 || where > LATE_IN_WINDOW) return;
    f.state = 'swing';
    f.t = 0;
    f.tw0 = where;
    f.span = 2 * g.halfSwing * (1 - where);
    f.pace = 1 / Math.max(SWING_LEAST, f.span * g.cycle);
    f.yawA = f.shownYaw;
    f.kneeYaw0 = f.kneeYaw;
    f.hipLeft = g.hip.y;
    f.fromStand = f.fromRest = false;
    f.leftFor = 'its window';
    this.reaimStride(g, f, i);
  }

  /** It stopped mid-stride: the step is finished in time from where the foot is now, landing under the hip. */
  private finishStoppedStride(g: GaitFrame, f: Foot, i: number): void {
    f.yawA += turnBetween(f.yawA, g.pelvisYaw) * smooth(f.t);
    const ground = this.under(i, f.pos.x, f.pos.z, f.yawA, g.scale);
    f.carry = Math.max(0, f.pos.y - ground - this.shape![i].sole * g.scale);
    // (its height now holds what it cleared: that added again, a foot stopped in its stride jumped up 10 cm)
    f.clear = 0;
    f.pitch0 = f.shown;
    f.A.copy(f.pos);
    f.A.y = ground;
    f.state = 'timed';
    // (in the time its swing had left: begun afresh, a stride half done as the body stopped landed 12 frames late)
    f.dur = Math.max(STOPPED_LEAST, Math.min(0.22, (1 - f.t) / Math.max(f.pace, 1e-3)));
    f.t = 0;
    f.fast = f.fromRest = false;
  }

  /** A planted foot: it creeps at a run, pivots with the body, and steps when it has fallen too far from its spot (a
   *  turn, a sudden start), across the pelvis's middle, or out of reach. */
  private tendPlantedFoot(g: GaitFrame, f: Foot, i: number, own: boolean): void {
    const other = this.feet[1 - i], reach = g.legReach;
    f.stance += g.dt;
    f.drove = this.cuts > CUTTING || (f.drove && f.stance > g.dt);
    // (stood a while: slowed through a reversal, a body stands for a frame or two)
    if (!this.moving && this.standK > STOOD) f.fromStand = true;
    if (this.moving && g.slip > 0) {
      f.P.x += this.gv.x * g.slip * g.dt;
      f.P.z += this.gv.z * g.slip * g.dt;
    }
    // (a leg dragged while the other has only just left is held from going with it, a gallop, and its foot skids on
    // with the body meanwhile, as a foot caught behind a sudden turn does: held where it was, the hip went up to 28
    // degrees past its extension for a third of a second)
    // (not one bent too far at the ankle alone: that lifts its heel where it stands. Skidding, it bent no less, and a
    // foot under a warrior sunk low as he turned back went 21 cm along with him)
    if (this.moving && f.skids && this.justLeft(g, f, other)) {
      f.P.x += this.gv.x * g.dt;
      f.P.z += this.gv.z * g.dt;
    }
    // a foot pivots with the body when it turns, rather than staying across the leg (about the ball of the foot, which
    // stays where it is: turned about the ankle, the toes and heel would sweep the ground)
    if (this.justStopped && f.stand) this.keepSplit(g, f);
    const footYaw = g.pelvisYaw + (this.moving ? 0 : f.syaw + f.splitTurn), off = turnBetween(f.yaw, footYaw);
    // (a runner's no faster than a boot turns on the ground: as he stopped it went the 28 degrees to its stance in one
    // frame, and its toes 3.5 cm round after it in the next)
    const turns = Math.min(Math.abs(off) - YAW_MAX, this.runner ? PIVOTS * g.dt : Infinity);
    if (turns > 0) this.turnOnBall(f, i, f.yaw + Math.sign(off) * turns, g.scale);
    const spot = this.spotFor(g, f, i, footYaw);
    // (a runner's standing foot measured from where a step would put it, out from under him: stopped across the pelvis,
    // the spot it kept there was nearer the middle than any foot lands, and it stepped to where it stood five times over)
    if (this.runner && !this.moving) this.keepToSide(spot);
    const turnedOff = !this.moving && f.stand ? 0.15 * reach * Math.abs(turnBetween(f.yaw, footYaw)) : 0;
    const dev = Math.hypot(f.P.x - spot.x, f.P.z - spot.z) + turnedOff;
    // (a foot the pelvis has turned past, onto the other leg's side, steps back to its own: the legs never stay
    // crossed)
    const crossed = this.lateral(f.P) < -CROSS * g.scale;
    // (one the body has gone out of reach of steps at once, whatever the other foot is doing: dragged along, it would
    // slide; standing, only to somewhere else: on its spot already, the pelvis sinks onto it or the heel lifts)
    // (standing, not before the other is down: stepped while it was still in the air, both feet were up together
    // for 13 frames as the body stopped)
    // (moving, up on its toes, not as the other has just left: a turn left a foot out of reach a few frames after the
    // other went, and it stepped at once, the legs swinging together)
    // (nor the one he still braces himself on: the pelvis sinks onto it)
    const braces = this.stillBraces(f), leaves = dev > NEAR_STEP * reach && other.state === 'plant' && !braces;
    const goes = this.moving ? !this.justLeft(g, f, other) : leaves;
    const outOfReach = f.over && f.stance > 0.04 && goes && !this.standsWhereItRests(g, f, i);
    f.over = false;
    // (moving, a foot in trouble takes its stride early instead, in `walkFoot`: an extra step would break the left,
    // right rhythm; only one left far behind, or a body wheeling round on its feet, steps on its own)
    // (nor one the body has left behind: it waits for its window, which the cycle hurries round for it; stepped on its
    // own, it went out of turn. Wheeling round on its feet, only slowly: turning round from a run, a foot landed out of
    // reach stepped again seven frames on, the other only just up)
    const wheels = this.yawRate >= 3 && g.speed < WHEEL_SPEED;
    // (rooted, a punch's: his trunk turns over his feet where they stand, but only while he still faces about where
    // he was rooted. Turned to strike a foe on his other side, punch after punch, his feet never followed and his
    // legs were left crossed under him, from play: "attacking to another side puts him in awkward pose like this, he
    // would fall in real life". Past `ROOT_TURN` the feet step round after him, and he's rooted again where he then
    // stands)
    if (this.rooted && !this.wasRooted) this.rootedYaw = g.facing;
    this.wasRooted = this.rooted;
    const faced = Math.abs(turnBetween(this.rootedYaw, g.facing));
    if (faced >= ROOT_TURN && this.yawRate < 0.5 && f.state === 'plant' && other.state === 'plant' && !goes) this.rootedYaw = g.facing;
    const held = this.rooted && !this.moving && faced < ROOT_TURN;
    // (given back a leg by a pose still coming out of a sit or a blow, a standing foot stays where that left it till the
    // leg is all the solver's: the body is still on its way to where it will stand)
    // (but one the pose has carried him well away from steps after him all the same: up off a chair he backs away from
    // as he rises, both feet stood 60 cm out from his hips till they were his own, and he sank between them)
    const fromHip = Math.hypot(f.P.x - g.hip.x, f.P.z - g.hip.z);
    const carriedOff = Math.min(dev, fromHip) > CARRIED_OFF * reach;
    const given = !this.moving && this.w * f.lw < WHOLE && !carriedOff;
    if ((this.moving && !wheels) || own || held || given) return;
    // (moving, further than the stride's own early start: at a run a foot pushing off stays down till it is well
    // behind, and stepped here first, quickly, it left as a step rather than a stride, out of turn)
    const slack = this.brakesStriking ? BRACED_STEP * g.scale : this.standingSlack(f) * reach;
    const tooFar = this.moving ? this.farBehind(g) / 0.9 : slack;
    const otherDown = this.moving ? other.state !== 'timed' : other.state === 'plant';
    const settled = f.stance > (this.moving ? 0.12 : 0.05) && !braces;
    // (at a walk, not while the other foot is in the air, unless dragged: both off the ground at once is a hop)
    if (this.moving && g.duty >= WALK_SUPPORT && other.state !== 'plant' && !f.dragged) return;
    if (outOfReach || ((crossed || dev > tooFar) && otherDown && settled)) this.beginStep(g, f, spot, dev);
  }

  /** Where a planted foot should be: standing, the stance's spot (off any edge, onto the body's level); else under
   *  the hip. */
  private spotFor(g: GaitFrame, f: Foot, i: number, footYaw: number): Vec3 {
    const spot = !this.moving && f.stand ? this.standSpot(g, f, _spot) : _spot.copy(g.hip);
    if (!this.moving) this.onBodyLevel(spot, i, footYaw, g.scale, g.rootX, g.rootZ, true);
    return spot;
  }

  /** A standing foot's stance spot in the world (`out`), as far ahead of it as the body stopped with it
   *  (`keepSplit`). */
  private standSpot(g: GaitFrame, f: Foot, out: Vec3): Vec3 {
    out.copy(f.stand!);
    out.z += f.split;
    out.x += f.splitAcross;
    out.applyMatrix4(g.rootMatrix);
    return f === this.feet[this.braceFoot] ? out.add(this.braceOut) : out;
  }

  /** A body that stops with a planted foot a little ahead of or behind its stance's spot, along the way it faces, keeps
   *  it there (`SPLIT`), as a person stopping from a run stands with one foot forward: stepped back to its spot, the
   *  foot the run had just put down went forward and back, 10 to 20 cm, as the body stopped. Only till the pose moves
   *  the spot or the body moves on. */
  private keepSplit(g: GaitFrame, f: Foot): void {
    _local.copy(f.P);
    if (f === this.feet[this.braceFoot]) _local.sub(this.braceOut);
    _local.applyMatrix4(_rootInverse.copy(g.rootMatrix).invert());
    const leg = g.thigh + g.shin, along = _local.z - f.stand!.z, across = _local.x - f.stand!.x;
    const kept = Math.abs(across) < SPLIT_ACROSS * leg && Math.abs(along) < SPLIT * leg;
    f.split = kept ? along : 0;
    f.splitAcross = kept ? across : 0;
    // (and turned as it lies: a foot left behind by a stop still pointed down the run, and stepped in place to turn
    // out to its stance a moment after the body stood still)
    const turn = turnBetween(g.pelvisYaw + f.syaw, f.yaw);
    f.splitTurn = kept ? Math.max(-YAW_MAX, Math.min(YAW_MAX, turn)) : 0;
  }

  /** A timed step to `spot` (`dev` away), a quick one at a run. */
  private beginStep(g: GaitFrame, f: Foot, spot: Vec3, dev: number): void {
    f.state = 'timed';
    f.splitTurn = 0;
    f.t = 0;
    f.fast = this.moving;
    // (wheeling round on its feet, a standing body steps round quickly, as a person turns on the spot: at a standing
    // step's own pace, turned half round to shoot behind, a foot stood crossed under the pelvis for half a second and
    // the bow arm drew through the string)
    const wheeling = !this.moving && this.yawRate > WHEEL_STEP;
    // (its foot up at once: from rest, a step over in three frames never got it clear, and Hollis's boot went 15 cm
    // along the floor as he turned from his table, `lab scholarday --rounds uneven`)
    // (and one braced as he brakes: at a standing step's pace his boot hung 16 frames beside him as he leant back)
    const quickly = wheeling || this.brakesStriking;
    f.fromRest = !this.moving && !quickly;
    const standing = quickly ? Math.min(0.25, 0.12 + dev * 0.2) : Math.min(0.4, 0.16 + dev * 0.3);
    f.dur = this.moving ? Math.min(0.3, Math.max(0.12, (1 - g.duty) * g.cycle)) : standing;
    // (from where the ankle is: from where the foot was put down, a foot dragged or up on its toes jumped 34 cm in its
    // first frame up)
    f.A.set(f.pos.x, f.P.y, f.pos.z);
    f.yawA = f.yaw;
    f.carry = 0;
    f.pitch0 = f.shown;
    f.B.set(spot.x + g.travel.x * g.landAhead, 0, spot.z + g.travel.z * g.landAhead);
    f.stance = 0;
  }

  /** A foot in the air: its landing aimed, and the ankle on its arc from where it left to there. */
  private moveFootInAir(g: GaitFrame, f: Foot, i: number): void {
    const shape = this.shape![i], sc = g.scale, speed = g.speed;
    const landYaw = this.landingYaw(g, f);
    this.aimLanding(g, f, i, landYaw);
    const e = f.fast ? 0.6 * f.t * (2 - f.t) + 0.4 * smooth(f.t) : smooth(f.t), run = smooth((speed - 2) / 3.5);
    // (a run lifts the foot higher, and later in the swing: the heel comes up under the seat; a walk's only just clears
    // the ground: lifted as a jog's, 15 cm at a walk with a shot drawn, its knee folded up behind and it skipped. The
    // sole's clearance: a run's pointed toes lift the ankle over it, so half again as high as a jog's drove the thigh
    // up to 70 degrees in the swing, a runner's 41)
    const runLift = Math.min(0.2, Math.max(0.05, 0.04 + 0.03 * speed));
    const jogLift = runLift + (Math.min(runLift, AIMING_LIFT) - runLift) * this.skims();
    const height = (WALK_LIFT + (jogLift - WALK_LIFT) * this.runsAt(speed, g.legReach)) * sc;
    const rise = Math.sin(Math.PI * Math.pow(Math.min(1, f.t), 1 - 0.2 * run));
    // (a standing step's gently off the ground and onto it: up at a stride's full speed in its first frame, 2 cm, it
    // bent the straight leg it stood on 16 to 34 degrees at the knee in that frame, and as much in its last)
    const lifted = height * (standingStep(f) ? STANDING_LIFT * rise * rise : rise);
    // (a run's heel comes up behind the hips before the leg comes through, as a runner's does: `RUN_SWING_*`)
    const runner = f.state === 'swing' ? this.runnersShare(g, f) : 0;
    if (runner > 0) this.runnersSwing(g, f, _runSwing);
    // (a runner's foot goes up with his hips: swung over the ground's line alone, the leg was pulled straight as they
    // rose, six frames before it landed, and hung there)
    const hipUp = this.runner && runner > 0 ? this.hipRisen(g, f, e, i) : 0;
    const lift = runner > 0 ? lifted + (_runSwing.y + hipUp - lifted) * runner : lifted;
    f.pos.set(f.A.x + (f.B.x - f.A.x) * e, 0, f.A.z + (f.B.z - f.A.z) * e);
    if (f.state === 'swing' && speed > 0.5) this.swingInHipFrame(g, f, runner);
    // (back out to its own side over the first half of its swing: at once, a foot leaving from across the pelvis's
    // middle jumped 19 cm sideways in its first frame up)
    this.keepToSide(f.pos, smooth(f.t * 2), GAP + this.turnTrack());
    // (and passes the other leg a little further out, as it comes in to land: in a line all the way, it would brush
    // the other ankle)
    if (f.state === 'swing') this.keepToSide(f.pos, Math.sin(Math.PI * f.t), SWING_GAP);
    const groundA = f.A.y, groundB = this.under(i, f.B.x, f.B.z, landYaw, sc);
    // (the sole's line under the ankle, its lowest point on the swing's way)
    // (a runner's way through the air is his ankle's own: the tilt he left with alone, gone as he lands. Raised by its
    // pitch all through, his foot came down late and the knee opened 21 degrees a frame, a runner's 13)
    const pitched = this.tilt(shape, f.pitch) * sc;
    const leftBy = this.runner && runner > 0 ? this.tilt(shape, f.pitch0) * sc * (1 - f.t) : pitched;
    const tilt = pitched + (leftBy - pitched) * runner;
    f.swung = groundA + (groundB - groundA) * e + lift + f.carry * (1 - e) + tilt;
    f.pos.y = f.swung + shape.sole * sc;
    // (leaning into a curve, a lifted foot comes in with the leg: over the ground's line alone, it was out to the side of
    // the leg it hangs from, and the knee pushed the robe out)
    const high = (f.pos.y - g.leantFrom) / g.leantHigh * smooth(f.t / 0.3) * (1 - smooth((f.t - 0.75) / 0.25));
    f.pos.x += g.leant.x * high;
    f.pos.z += g.leant.z * high;
    // toe down as it leaves, up as it lands (but a standing step's flat, as it stands: come down on its heel, the foot
    // was flat a frame later, the ankle turning 11 degrees and the knee 14 in that frame)
    const heelFirst = standingStep(f) ? 0 : smooth((f.t - 0.7) / 0.3);
    f.pitch = 0.32 * (1 - smooth(f.t * 2.5)) - 0.2 * heelFirst;
    // (running backwards, near level and onto its toes, as it is put down: hung from the shin, his toes were under the
    // floor and his thigh lifted over them to 57 degrees; landed flat, the ankle went up 8 cm in a frame)
    const back = f.state === 'swing' ? this.runsBack(g) : 0;
    f.pitch += (this.stanceRoll() * smooth((f.t - 0.5) / 0.5) - f.pitch) * back;
    // (a run's pointed from its shin, as a runner's: its sole's line clears the ground by the pitch it is shown with;
    // posed from the shin after its swing was placed, the toes went into the floor in its first frame up, and the
    // floor's own levelling twisted the ankle 14 degrees past its range)
    // (a hero strafing keeps it near level: pointed from a shin already back, it lifted its ankle to clear its own toes,
    // which took the shin further back and the toes with it, to 33 cm: his shin level behind the leg he stood on)
    const pointed = (this.runner ? 1 - this.goesAcross(g) : 1) * (1 - this.skims()) * this.runsAt(speed, g.legReach) * (1 - back)
      * (1 - smooth((f.t - RUN_TOE_HOLD) / (RUN_TOE_LEVEL - RUN_TOE_HOLD)));
    const pointedBy = this.atPace(g, 'pointedJogs', 'pointed');
    if (pointed > 0) {
      const points = this.asRunner(RUN_TOE_OFF * (1 - smooth(f.t / RUN_TOE_SQUARE)), (run) =>
        this.atPace(g, 'pointJogs', 'point') * (1 - smooth((f.t - pointedBy) / (run.square - pointedBy))));
      const fromShin = f.shinBack + points;
      f.pitch += (fromShin - f.pitch) * pointed;
    }
    // (from the pitch the foot had as it left: a heel already peeled up carries on into the swing)
    const left = this.asRunner(smooth(f.t * 3), () => smooth(pointed > 0 ? f.t / pointedBy : f.t * 3));
    f.pitch = f.pitch0 + (f.pitch - f.pitch0) * left;
    // (and a runner's still goes up at the rate it left with, slowing into the swing: stopped dead as his toes left the
    // ground, the ankle's push of 20 degrees a frame ended in one)
    const since = f.t / f.pace + g.dt, carriesOn = 1 - since / (pointedBy / f.pace + g.dt);
    if (f.state === 'swing' && carriesOn > 0) f.pitch += f.pitchRate * since * carriesOn * carriesOn;
    // (the shin as the leg is solved this frame, not as it was: a knee folding up behind turns it 10 degrees a frame)
    f.shinShare = pointed * left;
    f.stance = 0;
  }

  /** How much higher than its swing has it (`swung`, the sole's line under the ankle) a foot in the air is held to
   *  clear what is under it and ahead of it on its way, each point of its sole as the foot is tipped: as a person
   *  lifts a foot over a step, rising as it nears it, and eased down once past (swung between the levels it left and
   *  lands on alone, a foot went through the dais step's riser, up to 17 cm deep for 9 frames; cleared as if level,
   *  the toe of a foot hanging from its shin still caught the step's edge 6 cm deep). The margin comes in as it leaves
   *  and goes as it lands, and as it lands it comes down onto the level it lands on (`landYaw` its way then: held up
   *  to the last frame over a step its heel had been over, a foot landing on the floor beside it dropped 15 cm). */
  private clearStep(g: GaitFrame, f: Foot, i: number, yaw: number, swung: number, landYaw: number): number {
    const shape = this.shape![i], sc = g.scale;
    const toX = f.B.x - f.pos.x, toZ = f.B.z - f.pos.z, way = Math.hypot(toX, toZ);
    const stairs = this.j.root.userData.onStairs;
    const looked = Math.min(way, (stairs ? 0.48 : CLEAR_AHEAD) * sc);
    const standing = standingStep(f), lands = standing ? STANDING_LANDS : CLEAR_LANDS;
    const landing = smooth((f.t - lands) / (1 - lands));
    // (a runner's toes skim the ground, read as they will be tipped this frame and from his ankle as it is, not from a
    // flat sole's height over it: held 11 cm too high under the hip with his toes hanging, his foot dropped at once as
    // they came up, and his knee snapped from 85 degrees to 37 in two frames)
    const runs = this.runner && f.state === 'swing' ? this.runnersShare(g, f) + this.runsBack(g) : 0;
    const clears = CLEAR + ((this.runner?.clears ?? CLEAR) - CLEAR) * runs;
    const margin = (standing ? STANDING_CLEAR : 1) * clears * sc * smooth(f.t / 0.25) * (1 - landing);
    const tip = f.tip + f.tipTurned * (stairs ? 1 : runs);
    const across = Math.cos(tip) * sc, down = Math.sin(tip) * sc;
    const sole = shape.sole * sc * (1 - Math.cos(tip)) * runs;
    let lowest = -Infinity;
    for (let k = 0; k <= CLEAR_STEPS; k++) {
      const ahead = looked * k / CLEAR_STEPS, s = way > 1e-6 ? ahead / way : 0;
      const x = f.pos.x + toX * s, z = f.pos.z + toZ * s;
      for (const along of [-shape.heel, 0, 0.5 * shape.toe, shape.toe]) {
        const ground = groundHeight(x + Math.sin(yaw) * along * across, z + Math.cos(yaw) * along * across);
        lowest = Math.max(lowest, ground + margin + along * down - sole - ahead * (stairs ? 0.72 : CLEAR_SLOPE));
      }
    }
    if (landing > 0) lowest += (this.under(i, f.pos.x, f.pos.z, landYaw, sc) - lowest) * landing;
    const need = Math.max(0, lowest - swung);
    if (this.runner && need < f.clear) {
      // (what a runner's foot is still held up by goes over the landing: let go of whole as it began, his foot dropped
      // 5 cm in a frame as he turned back)
      f.clear = need + (damp(f.clear, need, CLEAR_DOWN, g.dt) - need) * (1 - landing);
    } else {
      f.clear = need >= f.clear || landing > 0 ? need : damp(f.clear, need, CLEAR_DOWN, g.dt);
    }
    return f.clear;
  }

  /** How far a leg's foot is tipped toe down in the world (rad). */
  private tipOf(leg: LegJoints): number {
    _q.copy(_hipsTurn).multiply(leg.thigh.quaternion).multiply(leg.knee.quaternion).multiply(leg.ankle.quaternion);
    const ahead = _toFoot.set(0, 0, 1).applyQuaternion(_q);
    return Math.asin(Math.max(-1, Math.min(1, -ahead.y)));
  }

  /** How far along its stride a moving foot's landing (turned `yaw`) moves so its toes are over no higher level than
   *  the rest of its sole rests on: on up onto that level or back short of it, whichever is nearer, and the same way
   *  for the rest of the stride, so the landing doesn't flip between the two as the gait's prediction moves (m, along
   *  the stride; `f.B` is moved with it). Late in a swing it is where the foot is that lands, not the prediction: the
   *  leg's reach and the pelvis's side keep it off where the gait put it. (Landed where the gait put it, a foot coming
   *  down the dais's step backwards stood with its toes up to 16 cm inside the dais.) */
  private offRiser(g: GaitFrame, f: Foot, i: number, yaw: number): number {
    const sc = g.scale, way = f.state === 'swing' ? f.dir : g.travel, B = f.B;
    const late = f.state === 'swing' && f.t > 0.6;
    const atX = late ? f.pos.x - way.x * f.landShift : B.x, atZ = late ? f.pos.z - way.z * f.landShift : B.z;
    if (!this.straddles(i, atX, atZ, yaw, sc)) return 0;
    const sides = f.riserSide ? [f.riserSide] : [1, -1];
    for (let shift = RISER_STEP; shift <= RISER_SHIFT; shift += RISER_STEP) {
      for (const side of sides) {
        const along = shift * side * sc;
        if (this.straddles(i, atX + way.x * along, atZ + way.z * along, yaw, sc)) continue;
        f.riserSide = side;
        B.set(B.x + way.x * along, 0, B.z + way.z * along);
        return along;
      }
    }
    return 0;
  }

  /** Whether a foot at (x, z), turned `yaw`, has its toes over a higher level than the rest of its sole rests on. */
  private straddles(i: number, x: number, z: number, yaw: number, sc: number): boolean {
    return this.soleTop(i, x, z, yaw, sc) > this.under(i, x, z, yaw, sc) + 1e-3;
  }

  /** The highest level under any of a foot's sole at (x, z), turned `yaw`: its heel, ankle, ball and toes. */
  private soleTop(i: number, x: number, z: number, yaw: number, sc: number): number {
    const shape = this.shape![i];
    const toeX = x + Math.sin(yaw) * shape.toe * sc, toeZ = z + Math.cos(yaw) * shape.toe * sc;
    return Math.max(this.under(i, x, z, yaw, sc), groundHeight(toeX, toeZ));
  }

  /** Where a foot in the air will land: under where its hip will be by then, a half stance ahead (standing, on its
   *  stance's spot), on its own side of the pelvis's middle and, standing, off any edge. */
  private aimLanding(g: GaitFrame, f: Foot, i: number, landYaw: number): void {
    f.landTurn = 0;
    // (a phase that has all but stopped, turning round, would put the landing metres off)
    const left = f.state === 'swing' ? (1 - f.t) * (1 - g.duty) * g.cycle : (1 - f.t) * f.dur;
    const remain = Math.min(0.6, left);
    // (a stopping body's landing put where the foot will stand, as narrow by an edge as a standing foot's, and the
    // share of its speed the body will have as it lands)
    let resting = false;
    let stopShare = 1;
    if (!this.moving && f.stand && f.state === 'timed') {
      this.standSpot(g, f, f.B);
    } else {
      // (along the curve the body is on: going round in circles, a foot landed straight on from the way the body
      // went, outside the curve, and the body left it out of reach in half its stance)
      // (where the body will be, slowing as it is: aimed by its speed alone, a stopping body's last foot landed 41 cm
      // out ahead of it, and stepped back under it once it had stopped)
      const slowing = this.slowingOver(g, remain);
      const ahead = f.state === 'swing' ? g.landAhead * slowing.share : 0;
      _landWas.copy(f.B);
      const stopping = this.restingAt(_rest);
      const neutral = this.intended && this.moving && !stopping && f.state === 'swing';
      if (neutral) {
        this.neutralPoint(g, f, remain);
      } else {
        alongCurve(f.B, g.hip, Math.atan2(g.travel.x, g.travel.z), g.curve, slowing.covered + ahead);
        // (and as the game turns it towards its goal: by its way now alone, zigzagging drawn a foot landed where the
        // body still turning left it out of reach six frames on, and it went out of turn, a frame or two after the other)
        if (this.moving && !stopping) this.easedOff(f.B, remain);
      }
      const toRest = this.landWhereItRests(g, f, i, landYaw);
      // (the swing lands this far ahead of the hip along its way, `swingInHipFrame`: the neutral point's own)
      const landAhead = neutral ? this.neutralAhead : g.landAhead * (toRest !== 0 ? slowing.share : 1);
      f.landOff = landAhead + toRest;
      resting = toRest !== 0;
      stopShare = slowing.share;
      // (and late in a swing it settles sideways where it is, as a foot is put down on a spot: following the body's
      // way to the last frame, going round, it swung sideways 5 cm a frame, and the foot landed moving sideways and
      // stopped dead, its way turned 100 degrees in its last frame. Along the way it goes it keeps on with the body:
      // settled there too, a foot set down mid-swing as the body stopped landed where it would have been at speed)
      const settle = f.state === 'swing' ? smooth((f.t - LAND_SETTLE) / (1 - LAND_SETTLE)) : 0;
      if (settle > 0) this.settleSideways(f.B, g.travel, settle);
    }
    if (this.moving && !resting) this.drawToTrack(g, f.B);
    const backs = (this.runner?.backApart ?? 0) * this.runsBack(g);
    this.keepToSide(f.B, 1, resting ? EDGE_GAP : Math.max(GAP + Math.max(this.bracedOut(), this.turnTrack()), backs));
    if (this.moving) f.landShift = damp(f.landShift, this.offRiser(g, f, i, landYaw), 20, g.dt);
    // (a stopping body's stride lands on its landing, as far from the hip as that is now, not as far ahead of where
    // the hip will be: the hips come back over the body as its lean comes off, and the foot aimed by them landed 15 to
    // 20 cm past its spot)
    f.strokeK = damp(f.strokeK, resting ? stopShare : 1, 20, g.dt);
    // (standing, the step lands where the spot it is measured against is: off the edge)
    if (!this.moving) this.onBodyLevel(f.B, i, landYaw, g.scale, g.rootX, g.rootZ, true);
  }

  /**
   * A moving stride's landing (`f.B`) where the hip will be as it lands, `landIn` from now, and half the ground the
   * body covers over the stance after it further on (Raibert's neutral point, by the motion the game moves it with):
   * the hip passes over the foot halfway through its stance, the foot as far ahead as it lands as behind as it
   * leaves, whatever the body does meanwhile. Speeding up, it lands further ahead; braking, nearer; through a turn
   * round, the body covering next to nothing over the stance, nearly under the hips, which turn over it, a pivot. (A
   * half stance ahead by the speed, the braking step of a reversal from a run came down 40 cm ahead of the hips as
   * the body stopped, 40 cm behind them as it set off the other way, and the body left it 85 cm behind before its
   * turn came round.) Within the legs' reach ahead (`AHEAD`, a walk's `WALK_AHEAD`).
   */
  private neutralPoint(g: GaitFrame, f: Foot, landIn: number): void {
    predictMotion(this.vNow, this.goalIn(landIn), landIn, _predicted, this.footing);
    const landX = _predicted.at.x, landZ = _predicted.at.z;
    const leaveIn = landIn + g.duty * g.cycle;
    predictMotion(this.vNow, this.goalIn(leaveIn), leaveIn, _predicted, this.footing);
    let halfX = (_predicted.at.x - landX) / 2, halfZ = (_predicted.at.z - landZ) / 2;
    const half = Math.hypot(halfX, halfZ);
    // (a runner's foot lands pointing the way he'll go over it: pointed the way he faced as it landed, he turned on it
    // through a curve till his ankle ran out, and it slid)
    const turns = this.runner && this.facesWay && half > 0.05 ? turnBetween(g.facing, Math.atan2(halfX, halfZ)) : 0;
    f.landTurn = Math.max(-LAND_TURN, Math.min(LAND_TURN, turns));
    const most = (WALK_AHEAD + (AHEAD - WALK_AHEAD) * this.runsAt(g.speed, g.legReach)
      + ((this.runner?.backLands ?? AHEAD) - AHEAD) * this.runsBack(g)) * g.legReach;
    if (half > most) {
      halfX *= most / half;
      halfZ *= most / half;
    }
    // (a runner's first off from standing under him, for the push: half its stance's ground ahead, it braked him)
    const ahead = f.first ? this.runner!.setsOffAhead * g.legReach : half;
    if (half > ahead) {
      halfX *= ahead / half;
      halfZ *= ahead / half;
    }
    if (this.runner) {
      _half.set(halfX, 0, halfZ);
      const outside = this.plantOutside(g, this.runner, landIn, _half);
      // (eased there from where the foot was going: a key pressed moves its landing by 30 cm)
      f.outside = f.t > 0 ? damp(f.outside, outside, PLANT_EASE, g.dt) : outside;
      halfX += _side.x * f.outside;
      halfZ += _side.z * f.outside;
    }
    f.B.set(g.hip.x + landX + halfX, 0, g.hip.z + landZ + halfZ);
    this.neutralAhead = halfX * f.dir.x + halfZ * f.dir.z;
  }

  /**
   * How far to his left a runner's landing (`half` past where his hip will be) is moved out from under him where his
   * foot has to push him aside: his hips, leaning into the push, stay to the side it pushes them from the moment it is
   * down, wherever they still drift before they turn. (In the middle of the ground his hips cover over it, as for a
   * steady run, the foot that turned a strafe came down 10 to 25 cm on the side he was going to, where no foot can push
   * him there from: his body slid from side to side over legs that had nothing to do with it.)
   *
   * `_side` is his left then. By the keys as they are, not as the landings follow them (`goalSeen`): who turns knows which way.
   */
  private plantOutside(g: GaitFrame, form: RunLegs, landIn: number, half: Vec3): number {
    predictMotion(this.vNow, this.goal, landIn, _predicted, this.footing);
    const { x, z } = _predicted.v;
    // (his side as he'll face by then: running, the way he goes)
    const turned = this.facesWay && Math.hypot(x, z) > 1;
    const faces = turned ? Math.atan2(x, z) : g.facing;
    const side = _side.set(Math.cos(faces), 0, -Math.sin(faces));
    const lands = x * side.x + z * side.z;
    stepVelocity(_predicted.v, this.goal, PREDICT_DT, this.footing);
    const push = (_predicted.v.x * side.x + _predicted.v.z * side.z - lands) / PREDICT_DT;
    const hard = smooth((Math.abs(push) - PLANT_FROM) / PLANT_OVER);
    if (!hard) return 0;
    const way = Math.sign(push);
    // (how long he still drifts against the push, and how far)
    const against = Math.max(0, -lands * way);
    const turnsIn = against / Math.abs(push);
    const drifts = (against * turnsIn) / 2;
    const hips = Math.min(this.leantIn(g, form, landIn) * way, this.leantIn(g, form, landIn + turnsIn) * way - drifts);
    const past = half.dot(side) * way - (hips - form.plants * g.legReach);
    return -Math.max(0, past) * hard * way;
  }

  /** How far to his left his lean will have taken his hips in `time` (s), as it goes on towards the lean he is taking
   *  up. */
  private leantIn(g: GaitFrame, form: RunLegs, time: number): number {
    const rate = form.curveRate, off = this.curveLean - this.curveLeanTo;
    const lean = this.curveLeanTo + (off + (this.curveLeanRate + rate * off) * time) * Math.exp(-rate * time);
    return -Math.tan(lean) * g.leantHigh;
  }

  /** Moves a moving stride's landing `out` by where the body will be in `time` (s) as the game eases its velocity
   *  towards its goal (`intend`, the goal followed smoothly: `goalSeen`), beyond where its velocity now would take it. */
  private easedOff(out: Vec3, time: number): void {
    if (!this.intended) return;
    predictMotion(this.vNow, this.goalSeen, time, _predicted, this.footing);
    out.x += _predicted.at.x - this.vNow.x * time;
    out.z += _predicted.at.z - this.vNow.z * time;
  }

  /** The game's braking of the body this frame (m/s², `out`), as it moves it. */
  private brakingNow(out: Vec3): Vec3 {
    _stepped.x = this.vNow.x;
    _stepped.z = this.vNow.z;
    stepVelocity(_stepped, this.goal, PREDICT_DT, this.footing);
    return out.set((_stepped.x - this.vNow.x) / PREDICT_DT, 0, (_stepped.z - this.vNow.z) / PREDICT_DT);
  }

  /** How far the body goes over the next `time` (s), and its speed then as a share of its speed now: slowing, as the
   *  game slows it, by as much again for each share of its speed it loses (to rest, at most its speed over that
   *  rate); else at its speed now. */
  private slowingOver(g: GaitFrame, time: number): { covered: number; share: number } {
    // (a stop as the game eases it, from its first frame: going on, by the game's goal the landings followed each
    // turn of the keys at once, and going round in circles the ankles jerked a sixth more often)
    if (this.restingAt(_rest)) return this.easedOver(g, time);
    const speed = this.sp;
    // (speeding up, at the rate it is, up to the speed it is going for: at its speed now alone, a stride set off from
    // a turn round as the body sped up from 2 to 6 m/s landed out of reach, and stepped again seven frames on)
    if (this.spRate > 0 && this.intended) return this.speedingOver(speed, time);
    if (this.spRate >= 0 || speed < 1e-3) return { covered: speed * time, share: 1 };
    const rate = -this.spRate / Math.max(speed, 0.1);
    const share = Math.exp(-rate * time);
    return { covered: (speed / rate) * (1 - share), share };
  }

  /** How far a body speeding up from `speed` (m/s) at its rate now goes over the next `time` (s), no faster than its
   *  goal; its speed share stays 1 (the stride's reach ahead is the stance's at speed). */
  private speedingOver(speed: number, time: number): { covered: number; share: number } {
    const top = Math.max(speed, Math.hypot(this.goal.x, this.goal.z));
    const rate = this.spRate;
    const toTop = Math.min(time, (top - speed) / Math.max(rate, 1e-3));
    const covered = speed * toTop + 0.5 * rate * toTop * toTop + top * (time - toTop);
    return { covered, share: 1 };
  }

  /** How far the body goes over the next `time` (s) along the way it goes, and its speed then as a share of its
   *  speed now, as the game moves it towards its goal (`intend`), from the frame it starts. */
  private easedOver(g: GaitFrame, time: number): { covered: number; share: number } {
    const now = Math.max(0, this.vNow.x * g.travel.x + this.vNow.z * g.travel.z);
    predictMotion(this.vNow, this.goal, time, _predicted, this.footing);
    const covered = Math.max(0, _predicted.at.x * g.travel.x + _predicted.at.z * g.travel.z);
    if (now < 1e-3) return { covered, share: 1 };
    const then = Math.max(0, _predicted.v.x * g.travel.x + _predicted.v.z * g.travel.z);
    return { covered, share: Math.min(1, then / now) };
  }

  /** How long a body the game is bringing to a stop takes to slow to where its strides in the air land (s, as
   *  `intend` eases it: a run's to `STOP_LAND` of its speed, a walk's to a stand); 0 for one that isn't stopping or
   *  has slowed that far. */
  private stopLandIn(g: GaitFrame): number {
    if (!this.restingAt(_rest)) return 0;
    const speed = Math.hypot(this.vNow.x, this.vNow.z);
    const landBy = Math.max(STAND_SPEED, STOP_LAND * this.stopFrom * this.runsAt(this.stopFrom, g.legReach));
    if (speed <= landBy) return 0;
    return timeToSlow(this.vNow, this.goal, landBy, PREDICT_MOST, _slowedAt, this.footing);
  }

  /** Whether the game is bringing a moving body to a stop (`intend`), and if so where it comes to rest from where it
   *  is now (`out`, m over the ground). (Standing still is no stop: held as one, a foot the draw's lean left out of
   *  reach stayed, and the bow arm drew through the string.) */
  private restingAt(out: Vec3): boolean {
    if (!this.intended || !this.moving || this.goal.lengthSq() > STOP_GOAL * STOP_GOAL) return false;
    // (worked out once for the motion it is asked for: it is asked several times a frame)
    const seen = this.restFor;
    const same = seen.vx === this.vNow.x && seen.vz === this.vNow.z && seen.gx === this.goal.x && seen.gz === this.goal.z;
    if (!same) {
      timeToSlow(this.vNow, this.goal, RESTED_SPEED, PREDICT_MOST, _slowedAt, this.footing);
      this.restFound.set(_slowedAt.x, 0, _slowedAt.z);
      seen.vx = this.vNow.x;
      seen.vz = this.vNow.z;
      seen.gx = this.goal.x;
      seen.gz = this.goal.z;
    }
    out.copy(this.restFound);
    return true;
  }

  /** Braking as he strikes: his feet stay where they landed, but for a step to somewhere, and that a quick one. */
  private get brakesStriking(): boolean { return this.braced || this.hasBraced; }

  /** Has the foot on the side he goes to brace him as he begins to brake, and lets it go once it is down there. */
  private readBrace(): void {
    if (!this.bracesWide || !WIDE_PLANT.on) {
      this.braceFoot = -1;
      this.bracedOn = -1;
      this.hasBraced = false;
    } else if (this.braceFoot >= 0) {
      this.followBrace(this.feet[this.braceFoot]);
    } else if (!this.hasBraced && this.restingAt(_rest)) {
      this.beginBrace();
    }
  }

  /** The way he goes as he begins to brake says which foot braces him, and how far out. */
  private beginBrace(): void {
    const { facing, scale } = this.frame, speed = Math.hypot(this.vNow.x, this.vNow.z);
    const leftX = Math.cos(facing), leftZ = -Math.sin(facing);
    const aside = (this.vNow.x * leftX + this.vNow.z * leftZ) / Math.max(speed, 1e-3);
    if (speed < WIDE_PLANT.from || Math.abs(aside) < WIDE_PLANT.aside) return;
    this.braceFoot = aside > 0 ? 0 : 1;
    this.hasBraced = true;
    this.braceIn = WIDE_PLANT.within;
    this.braceUp = this.feet[this.braceFoot].state !== 'plant';
    this.braceTo.set(leftX * aside, 0, leftZ * aside).multiplyScalar(WIDE_PLANT.out * scale);
    if (this.braceUp) this.braceOut.set(0, 0, 0);
    else this.braceOut.copy(this.braceTo);
  }

  /** Whether `foot` is the one he braced himself on and still brings him to a stop: taken up again by the next blow's own
   *  step it had borne him for four frames. */
  private stillBraces(foot: Foot): boolean {
    return foot === this.feet[this.bracedOn] && foot.stance < WIDE_PLANT.stays;
  }

  /** The bracing foot on its way out, or still to leave. */
  private followBrace(foot: Foot): void {
    const up = foot.state !== 'plant', { dt } = this.frame;
    // (down there, it has done its work: the next blow's own step went out as wide of its stance too, and he fought on
    // in a lunge, his feet a metre apart)
    if (this.braceUp && !up) {
      this.bracedOn = this.braceFoot;
      this.braceFoot = -1;
      return;
    }
    this.braceUp = up;
    this.braceIn = Math.max(0, this.braceIn - dt);
    // (eased out while it is in the air: moved at once, a foot all but down jumped 20 cm)
    if (up) this.braceOut.lerp(this.braceTo, 1 - Math.exp(-WIDE_PLANT.eases * dt));
  }

  /** Where foot `i` will stand once a stopping body rests `rest` from where it is now: its stance's spot (else under
   *  its hip) round there, on the level the body rests on (`out`). */
  private spotAtRest(g: GaitFrame, f: Foot, i: number, rest: Vec3, yaw: number, out: Vec3): void {
    if (f.stand) {
      out.copy(f.stand).applyMatrix4(g.rootMatrix);
    } else {
      // (under the hip as the body stands: its lean's shift along the way it faces left out)
      const forwardX = Math.sin(g.facing), forwardZ = Math.cos(g.facing);
      const along = (g.hip.x - g.rootX) * forwardX + (g.hip.z - g.rootZ) * forwardZ;
      out.set(g.hip.x - forwardX * along, 0, g.hip.z - forwardZ * along);
    }
    out.x += rest.x;
    out.z += rest.z;
    if (i === this.braceFoot) out.add(this.braceOut);
    this.onBodyLevel(out, i, yaw, g.scale, g.rootX + rest.x, g.rootZ + rest.z, true);
  }

  /** A stopping body's landing never past where the foot will stand once the body rests (`spotAtRest`): drawn back
   *  along its way to there, and across onto it as it is drawn back (`REST_ACROSS`); a little short of it, drawn on
   *  onto it, the nearer the more (`REST_PULL`); further short, the body still goes on over the foot, and it stays.
   *  Returns how far that moved it along the stride's way (m). (Aimed where the hip would be at speed, the last stride
   *  landed 40 to 60 cm past where the body stopped and stepped back under it a quarter second later; by the dais's
   *  edge it landed down the step and stepped up onto the body's level once it stood. Drawn towards the spot by the
   *  share of the stop still to come before it landed, it let go of it as it landed and came down 25 to 35 cm past it.
   *  Landed 8 cm short, it stepped again for its spot once the body stood.) */
  private landWhereItRests(g: GaitFrame, f: Foot, i: number, yaw: number): number {
    if (!this.restingAt(_rest)) return 0;
    this.spotAtRest(g, f, i, _rest, yaw, _restSpot);
    const way = f.state === 'swing' ? f.dir : g.travel;
    const offX = f.B.x - _restSpot.x, offZ = f.B.z - _restSpot.z;
    const past = offX * way.x + offZ * way.z;
    // (braced, it comes down there whatever it would have fallen short by: short, it landed behind his other foot)
    if (this.hasBraced) {
      f.B.x -= offX;
      f.B.z -= offZ;
      return -past || 1e-6;
    }
    if (past <= 0) {
      const pull = 1 - smooth(-past / (REST_PULL * g.scale));
      f.B.x -= offX * pull;
      f.B.z -= offZ * pull;
      return -past * pull;
    }
    const across = smooth(past / (REST_ACROSS * g.scale));
    f.B.x -= way.x * past + (offX - way.x * past) * across;
    f.B.z -= way.z * past + (offZ - way.z * past) * across;
    return -past;
  }

  /** Whether a planted foot is already where it will stand once a stopping body rests: it takes no stride, even out
   *  of the leg's reach for a moment, as the body comes to rest over it (stepped by the walk cycle as the body slowed,
   *  it lifted and came down where it was; let go out of reach as it landed ahead of a body leaning back to brake, it
   *  stepped 8 cm). */
  private standsWhereItRests(g: GaitFrame, f: Foot, i: number): boolean {
    if (!this.restingAt(_rest)) return false;
    this.spotAtRest(g, f, i, _rest, g.pelvisYaw, _restSpot);
    return Math.hypot(f.P.x - _restSpot.x, f.P.z - _restSpot.z) < this.standingSlack(f) * g.legReach;
  }

  /** Whether a planted foot is too far from where it will stand once a stopping body rests to stay there (`SPLIT`
   *  along the way the body faces, a standing foot's slack across it). */
  private closesStop(g: GaitFrame, f: Foot, i: number): boolean {
    if (!f.stand || !this.restingAt(_rest)) return false;
    this.spotAtRest(g, f, i, _rest, g.pelvisYaw, _restSpot);
    const forwardX = Math.sin(g.facing), forwardZ = Math.cos(g.facing);
    const offX = f.P.x - _restSpot.x, offZ = f.P.z - _restSpot.z;
    if (this.hasBraced) return Math.hypot(offX, offZ) > (i === this.braceFoot ? WIDE_PLANT.short : BRACED_STEP) * g.scale;
    if (this.braced && !this.leftBehind(g, f) && Math.hypot(offX, offZ) < BRACED_STEP * g.scale) return false;
    const along = offX * forwardX + offZ * forwardZ, across = offX * forwardZ - offZ * forwardX;
    return Math.abs(along) > SPLIT * g.legReach || Math.abs(across) > this.standingSlack(f) * g.legReach;
  }

  /** The way a foot in the air lands turned: along the pelvis moving, as its stance turns it out standing, and as it
   *  will stand once a stopping body rests (landed along the pelvis, a stop's last foot stepped 3 cm to turn out). */
  private landingYaw(g: GaitFrame, f: Foot): number {
    return g.pelvisYaw + (this.moving && !this.restingAt(_rest) ? f.landTurn : f.syaw);
  }

  /** How fast a runner's goal keeps turning: the mouse swung as he runs, not a key pressed, which turns it at once. */
  private followGoalTurn(dt: number): void {
    const going = this.intended && this.facesWay && this.goal.lengthSq() > 1;
    const way = going ? Math.atan2(this.goal.x, this.goal.z) : NaN;
    const turned = going && !Number.isNaN(this.goalWay) ? turnBetween(this.goalWay, way) : 0;
    const rate = dt > 0 && Math.abs(turned) < CURVE_FLIP ? turned / dt : 0;
    this.goalTurn = damp(this.goalTurn, rate, GOAL_FOLLOW, Math.max(dt, 0));
    this.goalWay = way;
  }

  /** The goal a prediction `time` s on goes by: as seen, turned on by what it lags and by its mean turn over that time
   *  (a third of it, for where the body gets to: the later turns move it less). */
  private goalIn(time: number): Vec3 {
    const turn = this.goalTurn * (time / 3 + 1 / GOAL_FOLLOW);
    if (!turn) return this.goalSeen;
    const { x, z } = this.goalSeen, sin = Math.sin(turn), cos = Math.cos(turn);
    return _goalIn.set(x * cos + z * sin, 0, z * cos - x * sin);
  }

  /** How far a standing foot may be from its spot before it steps there (a share of the leg's reach). */
  private standingSlack(f: Foot): number {
    return f.stand ? 0.07 : 0.1;
  }

  /** Moves a landing `B` back towards where it was last frame (`_landWas`) across the way the body goes, by `share`. */
  private settleSideways(B: Vec3, travel: Vec3, share: number): void {
    _drift.subVectors(_landWas, B);
    const along = _drift.x * travel.x + _drift.z * travel.z;
    B.x += (_drift.x - travel.x * along) * share;
    B.z += (_drift.z - travel.z * along) * share;
  }

  /** How far ahead of the cycle each foot is in its strides: swinging, its window's place for how far through its
   *  swing it is, against the cycle's (kept while it stands, moving; eased towards none standing still). */
  private followFeet(g: GaitFrame): void {
    const backing = this.dphase < 0;
    const follow = 1 - Math.exp(-g.dt * FEET_FOLLOW);
    this.feet.forEach((f, i) => {
      let want = this.moving ? this.feetAhead[i] : 0;
      if (f.state === 'swing') {
        const across = f.t * 2 * g.halfSwing;
        const shouldBe = backing ? 0.5 + g.halfSwing - across : 0.5 - g.halfSwing + across;
        const off = shouldBe - legU(g.phase, i);
        want = (off - Math.round(off)) * TAU;
      }
      this.feetAhead[i] += turnBetween(this.feetAhead[i], want) * follow;
    });
  }

  /** The swing in the hip's frame, along the way it travels: it leaves with the stance's backward stroke, passes under
   *  the hip and reaches ahead, then paws back as it lands, so it never skids. */
  private swingInHipFrame(g: GaitFrame, f: Foot, runner: number): void {
    // (a stopping stride's stroke as slow as the body will be as it lands: at the body's speed now, a stride all but
    // down swung on 10 cm past where it was aimed)
    const swingTime = (1 - g.duty) * g.cycle, stroke = -(1 - g.slip) * g.speed * swingTime * f.strokeK;
    const s1 = f.t, s2 = s1 * s1, s3 = s2 * s1;
    const leaves = (2 * s3 - 3 * s2 + 1) * f.rel0;
    const strokeOut = STROKE_OUT + (RUN_STROKE_OUT - STROKE_OUT) * this.runsAt(g.speed, g.legReach);
    const outStroke = (s3 - 2 * s2 + s1) * strokeOut * stroke;
    // (where its landing is aimed: half a stance ahead at speed, as a stopping body will stand; landing half a stance
    // ahead of the hip whatever the body did, a stopping body's last stride landed 35 to 40 cm past where it rested)
    const lands = (-2 * s3 + 3 * s2) * (f.landOff + f.landShift);
    const inStroke = (s3 - s2) * STROKE_IN * stroke;
    const stroked = leaves + outStroke + lands + inStroke;
    const x = runner > 0 ? stroked + (_runSwing.x - stroked) * runner : stroked;
    const way = f.dir, along = (f.pos.x - g.hip.x) * way.x + (f.pos.z - g.hip.z) * way.z;
    f.pos.x += way.x * (x - along);
    f.pos.z += way.z * (x - along);
  }

  /** How far a stride follows a runner's swing (`RUN_SWING_*`): as far as the gait is a run, the body goes the way the
   *  pelvis faces (backing up or strafing, a heel kicked up behind the hips would be ahead of them or out to the side)
   *  and it is not a stopping body's stride (`strokeK`: a braking step comes down at once). */
  private runnersShare(g: GaitFrame, f: Foot): number {
    return this.runsAt(g.speed, g.legReach) * this.facingWay(g) * f.strokeK * (1 - this.skims());
  }

  /** How far his feet skim the ground now (`RunLegs.aimsLow`). */
  private skims(): number {
    return this.runner ? this.runner.aimsLow * this.aiming : 0;
  }

  /** How far the body goes the way its pelvis faces (1; 0 across it or back). */
  private facingWay(g: GaitFrame): number {
    const pelvisAhead = Math.sin(g.pelvisYaw) * g.travel.x + Math.cos(g.pelvisYaw) * g.travel.z;
    return smooth((pelvisAhead - TRACK_FACING) / (1 - TRACK_FACING));
  }

  /** How far the body goes across the way its pelvis faces (1; 0 the way it faces, or straight back). */
  private goesAcross(g: GaitFrame): number {
    const pelvisAhead = Math.sin(g.pelvisYaw) * g.travel.x + Math.cos(g.pelvisYaw) * g.travel.z;
    return 1 - smooth((Math.abs(pelvisAhead) - TRACK_FACING) / (1 - TRACK_FACING));
  }

  /** A runner's number between a jog's and a fast run's, by his pace (0 for any other body). */
  private atPace(g: GaitFrame, jogs: keyof RunLegs, fast: keyof RunLegs): number {
    const run = this.runner;
    return run ? run[jogs] + (run[fast] - run[jogs]) * this.howFast(g) : 0;
  }

  /** How far a runner (`runner`) is running backwards, away from the way his pelvis faces (0 to 1). */
  private runsBack(g: GaitFrame): number {
    if (!this.runner || !this.moving) return 0;
    const pelvisAhead = Math.sin(g.pelvisYaw) * g.travel.x + Math.cos(g.pelvisYaw) * g.travel.z;
    return this.runsAt(g.speed, g.legReach) * smooth((-pelvisAhead - TRACK_FACING) / (1 - TRACK_FACING));
  }

  /** A run's number: `runners` for a body that runs as a man does (`runner`) and goes the way it faces, `others` for
   *  any other. (Pushed off so going back too, the foot before him went up on its toes with its knee locked straight.) */
  private asRunner(others: number, runners: (run: RunLegs) => number): number {
    return this.runner ? others + (runners(this.runner) - others) * this.facingWay(this.frame) : others;
  }

  /** How far the hip is up from where it was as the foot left, but for the ground's own rise (m), let go of over the end
   *  of the swing. */
  private hipRisen(g: GaitFrame, f: Foot, along: number, i: number): number {
    const lands = this.under(i, f.B.x, f.B.z, g.pelvisYaw, g.scale);
    const risen = g.hip.y - f.hipLeft - (lands - f.A.y) * along;
    return Math.max(0, risen) * (1 - smooth((f.t - 0.8) / 0.2));
  }

  /** Where a runner's ankle is `f.t` through a swing, at this body's lengths (`out`): along the stride's way from the
   *  hip (m), its ends moved onto where the foot left and where it lands, and how high over the line between its
   *  heights as it left and as it lands (m). */
  private runnersSwing(g: GaitFrame, f: Foot, out: Vec2): void {
    const fast = this.howFast(g);
    const s = Math.min(1, Math.max(0, f.t));
    const left = this.runnersAnkle(g, fast, 0, _runLeft);
    const lands = this.runnersAnkle(g, fast, 1, _runLands);
    const now = this.runnersAnkle(g, fast, s, _runNow);
    const landsAt = f.landOff + f.landShift;
    if (this.runner) {
      this.turnedOntoEnds(f.rel0, landsAt, s, this.runner.joins, out);
      return;
    }
    // (joined over the whole swing, a foot that left 15 cm further behind held its thigh back at its range's end for six
    // frames, where a runner's drives forward)
    out.x = now.x + (f.rel0 - left.x) * (1 - s) + (landsAt - lands.x) * s;
    out.y = now.y - (left.y + (lands.y - left.y) * s);
  }

  /** How far a run is from a jog (0) to a fast one (1), by the speed at a man's size. */
  private howFast(g: GaitFrame): number {
    const asAMan = g.speed * 0.9 / Math.max(0.1, g.legReach);
    return Math.min(1, Math.max(0, (asAMan - RUN_SWING_JOG) / (RUN_SWING_FAST - RUN_SWING_JOG)));
  }

  /** A runner's swing (`_runLeft`, `_runNow`, `_runLands`) turned about his hip, so it sets off `from` and lands `to`
   *  (along his way, m) with his knee bent as the swing has it: moved along the ground instead, the leg was out of
   *  reach a fifth of the swing before it landed, and its knee snapped straight. He is on the swing's own way by
   *  `joins` of it (joined over the whole swing, a foot that left 15 cm further behind held its thigh back at its
   *  range's end for six frames, where a runner's drives forward). */
  private turnedOntoEnds(from: number, to: number, s: number, joins: number, out: Vec2): void {
    const onto = (at: Vec2, x: number): number => {
      const length = Math.hypot(at.x, at.y), most = 0.95 * length;
      return Math.asin(Math.max(-most, Math.min(most, x)) / length) - Math.atan2(at.x, -at.y);
    };
    const first = onto(_runLeft, from), last = onto(_runLands, to);
    const height = (at: Vec2, turn: number): number => at.y * Math.cos(turn) + at.x * Math.sin(turn);
    const turn = first * (1 - smooth(s / joins)) + last * s;
    const leaves = height(_runLeft, first), lands = height(_runLands, last);
    out.x = _runNow.x * Math.cos(turn) - _runNow.y * Math.sin(turn);
    out.y = height(_runNow, turn) - (leaves + (lands - leaves) * s);
  }

  /** A runner's ankle `s` through a swing, from the hip in the leg's own plane (`out`: along the way forward, and up;
   *  m at this body's lengths), at `fast` of the way from a jog's swing to a fast run's. */
  private runnersAnkle(g: GaitFrame, fast: number, s: number, out: Vec2): Vec2 {
    const jogThigh = curve(RUN_SWING_THIGH_JOG, s), fastThigh = curve(RUN_SWING_THIGH_FAST, s);
    const jogKnee = curve(RUN_SWING_KNEE_JOG, s), fastKnee = curve(RUN_SWING_KNEE_FAST, s);
    const thigh = (jogThigh + (fastThigh - jogThigh) * fast) * DEG;
    const shin = thigh - (jogKnee + (fastKnee - jogKnee) * fast) * DEG;
    const thighLength = g.thigh * g.scale, shinLength = g.shin * g.scale;
    return out.set(
      Math.sin(thigh) * thighLength + Math.sin(shin) * shinLength,
      -Math.cos(thigh) * thighLength - Math.cos(shin) * shinLength,
    );
  }

  /** A planted foot's ankle: the foot rolls over the ground instead of sliding on it (the heel stays put as the foot
   *  lands and flattens, the toes as the heel peels up, the ankle moving only round them). */
  private placePlantedFoot(g: GaitFrame, f: Foot, i: number): void {
    const shape = this.shape![i], sc = g.scale;
    f.pitch = this.stancePitch(i, g.phase, g.halfSwing);
    const roll = this.roll(shape, f.pitch) * sc;
    const y = f.P.y + shape.sole * sc + this.tilt(shape, f.pitch) * sc;
    f.pos.set(f.P.x + Math.sin(f.yaw) * roll, y, f.P.z + Math.cos(f.yaw) * roll);
  }

  /** No step moves a foot faster than a running swing does: when the plan jumps (the phase or the way the body goes
   *  turning round as an attack turns the body onto its aim while it strafes or backs up), the foot catches up over a
   *  few frames instead of teleporting. */
  private capFootSpeed(g: GaitFrame, f: Foot, own: boolean): void {
    if (f.seen && !own) {
      const dx = f.pos.x - f.last.x, dz = f.pos.z - f.last.z, d = Math.hypot(dx, dz);
      const most = (FOOT_V + FOOT_VK * g.speed) * g.scale * g.dt;
      if (d > most) {
        f.pos.x = f.last.x + dx * most / d;
        f.pos.z = f.last.z + dz * most / d;
      }
    }
    f.last.copy(f.pos);
    f.seen = !own;
  }

  /** How far `q` is out from the pelvis's middle on the side of the leg being stepped (m; under 0 across it). */
  private lateral(q: Vec3): number {
    const g = this.frame;
    return ((q.x - g.pelvisAt.x) * g.pelvisSide.x + (q.z - g.pelvisAt.z) * g.pelvisSide.z) * g.legSide;
  }

  /** How much further out a heavy body's feet land as it's sent back against its way (m at a man's scale). */
  private bracedOut(): number {
    const speed = Math.hypot(this.vNow.x, this.vNow.z), sent = Math.hypot(this.goal.x, this.goal.z);
    if (speed < 1e-3 || sent < 1e-3) return 0;
    const against = Math.max(0, -(this.vNow.x * this.goal.x + this.vNow.z * this.goal.z) / (speed * sent));
    return BRACED_OUT * Math.max(0, 1 - this.footing.brake / QUICK.brake) * against * Math.min(1, speed / BRACED_SPEED);
  }

  /** A tight corner carries the lifted boot inward with the bank. Open the
   * next stride during recovery, leaving the boot on the ground fixed. */
  private turnTrack(): number {
    const form = this.runner;
    if (!form?.curveTrack || !this.facesWay) return 0;
    return form.curveTrack * smooth(Math.abs(this.curveLeans) / form.curveMost);
  }

  /** Moves a moving foot's landing `q` in towards the pelvis's middle to a walk's or a run's track, if it is further
   *  out, as far as the body goes the way it faces (sideways, a person's feet aren't in a line: drawn in strafing
   *  with a shot drawn, a foot landed by the middle was across it once the pelvis turned, and went again early). */
  private drawToTrack(g: GaitFrame, q: Vec3): void {
    const track = (WALK_TRACK + (RUN_TRACK - WALK_TRACK) * this.runsAt(g.speed, g.legReach) + this.bracedOut()) * g.scale;
    const ahead = _trackAhead.set(0, 0, 1).transformDirection(g.rootMatrix);
    const facing = Math.max(0, ahead.x * g.travel.x + ahead.z * g.travel.z);
    const over = (this.lateral(q) - track) * smooth((facing - TRACK_FACING) / (1 - TRACK_FACING));
    if (over > 0) {
      q.x -= g.pelvisSide.x * g.legSide * over;
      q.z -= g.pelvisSide.z * g.legSide * over;
    }
  }

  /** Moves `q` out to `gap` from the pelvis's middle on the side of the leg being stepped, if it is nearer. */
  private keepToSide(q: Vec3, share = 1, gap = GAP): void {
    const g = this.frame, short = (gap * g.scale - this.lateral(q)) * share;
    if (short > 0) {
      q.x += g.pelvisSide.x * g.legSide * short;
      q.z += g.pelvisSide.z * g.legSide * short;
    }
  }

  /** Turns a planted foot to `yaw` about the ball of the foot, which stays where it is (or about its heel, when the
   *  ball is out over a lower level). */
  private turnOnBall(f: Foot, i: number, yaw: number, sc: number): void {
    // (a runner's boot turned as it comes down turns about its ankle, where his leg has it: turned about its ball, which
    // bears nothing yet, its heel swung 3 cm round to there in the next frame)
    const touching = this.runner && f.landing;
    const pivot = touching ? this.roll(this.shape![i], f.pitch) * sc : this.pivotAlong(f, i, sc);
    f.P.x += pivot * (Math.sin(f.yaw) - Math.sin(yaw));
    f.P.z += pivot * (Math.cos(f.yaw) - Math.cos(yaw));
    f.yaw = yaw;
  }

  /** A planted foot turned on its ball, and a runner's leg's `target` (the hips' own frame) moved to where that takes his
   *  ankle. (Left for the next frame, the ball went 1.5 cm round the ankle in this one and came back in that.) */
  private turnUnder(f: Foot, i: number, yaw: number, sc: number, target: Vec3): void {
    const { x, z } = f.P, was = f.yaw, roll = this.roll(this.shape![i], f.pitch) * sc;
    this.turnOnBall(f, i, yaw, sc);
    if (!this.runner) return;
    f.pos.x += f.P.x - x + roll * (Math.sin(yaw) - Math.sin(was));
    f.pos.z += f.P.z - z + roll * (Math.cos(yaw) - Math.cos(was));
    target.copy(f.pos).applyMatrix4(_hipsInverse);
  }

  /** Where along a planted foot its turn is about (m from the ankle, forwards): the ball of the foot, or its heel
   *  when the ball is out over a lower level, as a foot's is with its toes past a step's edge (turned about a ball in
   *  the air, the rest of the sole skidded 4 to 7 cm over the step). */
  private pivotAlong(f: Foot, i: number, sc: number): number {
    // (a runner's, his heel up, about the toes he stands on: about the ball, up off the ground, they went half a
    // centimetre round it a frame)
    const shape = this.shape![i], tiptoe = this.runner ? smooth(f.pitch / TIPTOE) : 0;
    const ball = lerp(BALL, 1, tiptoe) * shape.toe * sc;
    const ballX = f.P.x + Math.sin(f.yaw) * ball, ballZ = f.P.z + Math.cos(f.yaw) * ball;
    return groundHeight(ballX, ballZ) < f.P.y - 1e-3 ? -shape.heel * sc : ball;
  }

  // --- the pelvis and the legs -------------------------------------------------------------------------------------

  /** A body thrown away from its feet (an attack's lunge or lean, a hit) takes the ones in the air along sideways,
   *  rather than sinking to reach them; a planted one keeps its spot (rising onto its toes if it must, in `reachFor`)
   *  and steps: taken along, it would slide. */
  private takeAlongFeetInAir(g: GaitFrame): void {
    const reach = g.legReach;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i];
      const hip = _point.copy(this.legs[i].thigh.position).applyMatrix4(this.j.hips.matrixWorld);
      // as far out as the leg reaches with the pelvis dropped a little (a foot out wider or farther back would squat
      // the body)
      const dy = Math.max(0, hip.y - f.pos.y - 0.1 * reach), most = 0.97 * reach;
      const dx = f.pos.x - hip.x, dz = f.pos.z - hip.z, h = Math.hypot(dx, dz);
      let hmax = Math.min(0.7 * reach, Math.max(0.2 * reach, Math.sqrt(Math.max(0, most * most - dy * dy))));
      if (f.state === 'plant') hmax = Math.max(hmax, this.pushReach(g, f, i, hip, dx, dz, most));
      if (h > hmax && f.state === 'plant') {
        f.over = true;
      } else if (h > hmax) {
        const k = hmax / h;
        f.pos.x = hip.x + dx * k;
        f.pos.z = hip.z + dz * k;
      }
    }
  }

  /** Whether a planted foot up on its toes is pushing the body on: moving, behind its hip, its heel no higher than a
   *  run's push lifts it. */
  private pushingOff(g: GaitFrame, f: Foot, i: number): boolean {
    if (!this.moving) return false;
    const hip = _hipAt.copy(this.legs[i].thigh.position).applyMatrix4(this.j.hips.matrixWorld);
    const behind = (f.P.x - hip.x) * g.travel.x + (f.P.z - hip.z) * g.travel.z < 0;
    return behind && f.pitch < this.runPush(g);
  }

  /** How far a run's push off lifts the heel of a foot still down (rad): a walk's none, its foot going as soon as it
   *  is out of reach (held down to a run's push, a walk's hip went 18 degrees past its extension as the body turned
   *  off over it). */
  private runPush(g: GaitFrame): number {
    // (and a run's while it brakes to a stop, the foot behind held on its toes until the other lands; and as it sets
    // off for a run, by the speed it is getting up to: by its speed then, a walk's, the foot behind went as soon as the
    // body had left it 5 cm, with the first stride only just begun, and the two strides swung together)
    return this.pushPitch() * this.runningShare(g);
  }

  /** How far the gait is a run by the speed the body is at, getting up to (`intend`) or stopping from. */
  private runningShare(g: GaitFrame): number {
    const getting = this.intended ? Math.hypot(this.goal.x, this.goal.z) : 0;
    const speed = this.restingAt(_rest) ? Math.max(g.speed, this.stopFrom) : Math.max(g.speed, getting);
    return this.runsAt(speed, g.legReach);
  }

  /** How far behind its hip (along the ground, m) a planted foot is reached at a run's push off, its heel up as far as
   *  `runPush` lifts it, as `reachedAt` reaches it; 0 for a foot not behind its hip or a body not running. Reached
   *  flat, a runner's foot was out of reach 0.4 leg lengths behind the hip and left after two thirds of its stance:
   *  the stance came out short, the feet churned and each left the ground bent under the hips, with no push off. */
  private pushReach(
    g: GaitFrame, f: Foot, i: number, hip: Vec3, dx: number, dz: number, most: number,
  ): number {
    const push = this.runPush(g);
    if (!this.moving || !this.shape || push <= 0 || dx * g.travel.x + dz * g.travel.z >= 0) return 0;
    const shape = this.shape[i], sc = g.scale;
    const ankle = f.P.y + (shape.sole + this.tilt(shape, push)) * sc;
    const dy = Math.max(0, hip.y - ankle - 0.1 * g.legReach);
    return Math.sqrt(Math.max(0, most * most - dy * dy)) + this.roll(shape, push) * sc;
  }

  /** The pelvis stands as tall as the legs allow (the rig's rest pose has the knees bent by a third of a radian), and
   *  drops until both feet are in reach, never more than a crouch (a lunge or a leap takes the body away from its
   *  feet, and the feet then follow it). Leaves the hips' inverse in `_hipsInverse`. */
  private dropPelvis(g: GaitFrame): void {
    const j = this.j;
    // (not while both legs are the pose's: raised over them, a hero up from a fire straightened onto his toes, a knee
    // turning 15 degrees in its last frame, and settled back once the solver had his legs)
    const posed = this.feet[0].own && this.feet[1].own;
    this.risen = damp(this.risen, posed ? 0 : 1, RISES, g.dt);
    j.body.position.y += RISE * this.w * this.risen;
    j.body.updateWorldMatrix(false, false);
    j.hips.updateWorldMatrix(false, false);
    let need = 0;
    _hipsInverse.copy(j.hips.matrixWorld).invert();
    for (let i = 0; i < 2; i++) {
      // (the pose's own leg: its foot is where it reaches)
      if (this.feet[i].own) continue;
      const thigh = this.legs[i].thigh;
      const reached = this.feet[i].state === 'swing' && this.moving ? this.airReach(g, i) : this.reachedAt(g, i);
      const foot = _point.copy(reached).applyMatrix4(_hipsInverse);
      const dx = foot.x - thigh.position.x, dy = foot.y - thigh.position.y, dz = foot.z - thigh.position.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz), lmax = 0.98 * (g.thigh + g.shin);
      // (a runner's stride reaches out all but straight and the hips come down after it lands, as its knee takes the
      // weight: sunk for its reach as it came down, they fell 5 cm in the flight's last 3 frames and every foot
      // landed under them with its knee bent 36 degrees, a runner's 20)
      const airborne = this.feet[i].state === 'swing' && this.moving ? this.runnersShare(g, this.feet[i]) : 0;
      if (d > lmax) need = Math.max(need, (1 - airborne) * (d - lmax) / Math.max(0.35, -dy / d));
    }
    // (a runner's hips are held low all through instead, his knee giving under him: sunk for the push off's reach, they
    // were lowest in the air)
    const runs = this.runner && this.moving ? this.runsAt(g.speed, g.legReach) : 0;
    const planned = this.plannedDrop(g) * (1 - runs * this.facingWay(g));
    const sinks = this.atPace(g, 'sinkJogs', 'sink');
    need = Math.max(need, planned, sinks * g.legReach * runs);
    this.dropWanted = need;
    const dropped = damp(this.drop, Math.min(need, 0.2 * g.legReach + RISE), need > this.drop ? 30 : 9, g.dt);
    // (no quicker than a body sinks: a foot far out of reach as a run reversed sank the hips 5 cm in a frame; and from
    // still as the pose lets the legs go: up from a fire on straight legs, the ranger's fell 3 cm in three frames)
    const letGo = Math.min(1, Math.min(this.feet[0].sinceOwn, this.feet[1].sinceOwn) / TURN_GROWN);
    this.drop += Math.max(-DROP_RATE * g.dt, Math.min(letGo * DROP_RATE * g.dt, dropped - this.drop));
    const dip = this.drop * this.w;
    if (dip > 1e-4) {
      j.body.position.y -= dip;
      j.body.updateWorldMatrix(false, false);
      j.hips.updateWorldMatrix(false, false);
      _hipsInverse.copy(j.hips.matrixWorld).invert();
    }
  }

  /** Where a striding foot is reached from, for how far the pelvis sinks: as high as it is, but no further ahead of its
   *  hip than it lands nor behind it. Its leg eases into its stretch as it trails off the ground and as it reaches out
   *  before pawing back to land, and the hips don't sink for either: sunk for them, they came down 7 to 9 cm in each
   *  flight of a run, and every foot landed under them with its knee bent 45 degrees, a runner's 20. */
  private airReach(g: GaitFrame, i: number): Vec3 {
    const f = this.feet[i];
    _hipAt.copy(this.legs[i].thigh.position).applyMatrix4(this.j.hips.matrixWorld);
    const along = (f.pos.x - _hipAt.x) * g.travel.x + (f.pos.z - _hipAt.z) * g.travel.z;
    const ahead = Math.max(0, Math.min(g.landAhead, along)) - along;
    return _airAt.set(f.pos.x + g.travel.x * ahead, f.pos.y, f.pos.z + g.travel.z * ahead);
  }

  /** Where a foot is reached from, for how far the pelvis sinks: its ankle, or for a planted foot behind its hip, its
   *  ankle with the heel up as far as a push off lifts it (`peel` lifts it as far as the leg needs). Sunk for the foot
   *  flat, the hips fell 12 cm at the end of each stance of a walk strafing drawn and came back up as it left. */
  private reachedAt(g: GaitFrame, i: number): Vec3 {
    const f = this.feet[i];
    if (f.state !== 'plant' || !this.moving || !this.shape) return f.pos;
    _hipAt.copy(this.legs[i].thigh.position).applyMatrix4(this.j.hips.matrixWorld);
    const behind = (f.P.x - _hipAt.x) * g.travel.x + (f.P.z - _hipAt.z) * g.travel.z < 0;
    const pitch = Math.max(f.pitch, this.pushPitch());
    if (!behind || pitch <= f.pitch) return f.pos;
    const shape = this.shape[i], sc = g.scale, roll = this.roll(shape, pitch) * sc;
    const y = f.P.y + shape.sole * sc + this.tilt(shape, pitch) * sc;
    return _heelUp.set(f.P.x + Math.sin(f.yaw) * roll, y, f.P.z + Math.cos(f.yaw) * roll);
  }

  /**
   * How far the pelvis sinks, moving, for the stance the gait plans to stay within the legs' reach: a foot lands
   * `landAhead` before its hip and leaves the rest of the stance's ground behind it, its heel up for the push off.
   * A walk of long steps is a stalking walk, its knees bent all through: with the hips held at their height, each
   * foot went out of reach before its turn, took its stride early stretched to land on time, landed late and went
   * early again, and the feet hung in the air half the time (the pelvis sank only once a foot was out of reach).
   */
  private plannedDrop(g: GaitFrame): number {
    if (!this.moving || !this.shape) return 0;
    const sc = g.scale, behind = g.speed * g.duty * g.cycle * (1 - g.slip) - g.landAhead;
    if (behind <= 0) return 0;
    const lmax = 0.98 * (g.thigh + g.shin);
    let need = 0;
    for (let i = 0; i < 2; i++) {
      if (this.feet[i].own) continue;
      const shape = this.shape[i], push = this.pushPitch();
      _hipAt.copy(this.legs[i].thigh.position).applyMatrix4(this.j.hips.matrixWorld);
      const back = behind - this.roll(shape, push) * sc;
      const x = _hipAt.x - g.travel.x * back, z = _hipAt.z - g.travel.z * back;
      const y = groundHeight(x, z) + shape.sole * sc + this.tilt(shape, push) * sc;
      const foot = _leavesAt.set(x, y, z).applyMatrix4(_hipsInverse).sub(this.legs[i].thigh.position);
      const d = foot.length();
      if (d > lmax) need = Math.max(need, (d - lmax) / Math.max(0.35, -foot.y / d));
    }
    return Math.min(need, CROUCH_MOST * g.legReach);
  }

  /** A leg solved onto its foot's target: the foot lies level, turned as it was planted (or, in a swing, towards where
   *  the body faces) within the hip's turn and the ankle's twist, the knee bends over it, and the leg is blended over
   *  the pose. */
  private solveLeg(g: GaitFrame, i: number, hipsYaw: number): void {
    const f = this.feet[i], { thigh, knee, ankle } = this.legs[i];
    const target = this.reachFor(g, f, i);
    const landYaw = this.landingYaw(g, f);
    let yawNow = f.state === 'plant' ? f.yaw : f.yawA + turnBetween(f.yawA, landYaw) * smooth(f.t);
    // (standing only, and only ever outwards: a running knee pointed off the stride twists the thigh across the body;
    // but a planted foot's knee turns at least far enough for the foot to be within the ankle's twist on the shin:
    // left along the hips, the foot was twisted 50 degrees against it)
    let rel = turnBetween(hipsYaw, yawNow);
    // (a planted foot the hips have turned further from than the hip's turn and the ankle's twist on the shin together
    // pivots on its ball after them: held, the ankle twisted 37 degrees as the hips swung round over it mid-stride)
    const far = Math.abs(rel) - (HIP_TURN + KNEE_FOOT - PIVOT_EARLY);
    if (ROM_ON && f.state === 'plant' && far > 0 && this.shape) {
      this.turnUnder(f, i, f.yaw + -Math.sign(rel) * far, g.scale, target);
      yawNow = f.yaw;
      rel = turnBetween(hipsYaw, yawNow);
    }
    let kneeYaw = this.standK * (i === 0 ? Math.max(-0.1, Math.min(0.9, rel)) : Math.max(-0.9, Math.min(0.1, rel)));
    const overFoot = (foot: number): number =>
      Math.max(-HIP_TURN, Math.min(HIP_TURN, Math.max(foot - KNEE_FOOT, Math.min(foot + KNEE_FOOT, kneeYaw))));
    // (a runner's knee comes round over the way the foot will lie before it lands, and back after it has left: turned
    // there as it landed and let go as it left, his thigh twisted 18 degrees in a frame at every step he shot on)
    if (ROM_ON && this.runner && f.state === 'swing') {
      const leaves = 1 - smooth(f.t / KNEE_LEAVES), lands = smooth((f.t - KNEE_LANDS) / (1 - KNEE_LANDS));
      const landing = overFoot(turnBetween(hipsYaw, landYaw));
      kneeYaw += (f.kneeYaw0 - kneeYaw) * leaves + (landing - kneeYaw) * lands;
    }
    if (ROM_ON && f.state === 'plant') {
      kneeYaw = overFoot(rel);
    } else if (ROM_ON) {
      // (a foot in the air turns no further from the hips than the hip and the ankle let it: as the body wheeled round
      // onto a shot behind it, a stepping foot kept the way it left the ground and the hip turned 56 degrees, 11 past
      // its range; and moving, no further from the knee than the ankle lets it: a stride's foot turned onto a
      // strafe's way twisted 37)
      kneeYaw = Math.max(-HIP_TURN, Math.min(HIP_TURN, kneeYaw));
      const lim = Math.min(kneeYaw + KNEE_FOOT, Math.max(kneeYaw - KNEE_FOOT, rel)) - rel;
      if (lim) yawNow += lim;
    }
    f.kneeYaw = kneeYaw;
    _pole.set(Math.sin(kneeYaw) + (i === 0 ? 0.12 : -0.12), 0, Math.cos(kneeYaw));
    reachArm(thigh, knee, g.thigh, g.shin, target, _pole, -1);
    if (ROM_ON && f.state !== 'plant') this.holdHip(g, f, i, target);
    const shinBack = this.shinBack(this.legs[i], yawNow);
    if (f.state === 'swing') f.pitch += (shinBack - f.shinBack) * f.shinShare;
    f.shinBack = shinBack;
    f.shownBefore = f.shown;
    f.shown = f.pitch;
    f.shownYaw = yawNow;
    this.levelAnkle(f, this.legs[i], yawNow);
    // (and as far again as the ankle's twist on the shin, as measured, is past its range: with the leg stretched out
    // behind, the hips swinging back round over it at a reversal twisted it 13 degrees past all the same)
    if (ROM_ON && f.state === 'plant' && this.shape) {
      const twist = twistAngle(ankle.quaternion, UP), past = Math.abs(twist) - ANKLE_TWIST;
      if (past > 0) {
        this.turnUnder(f, i, f.yaw + -Math.sign(twist) * past, g.scale, target);
        if (this.runner) reachArm(thigh, knee, g.thigh, g.shin, target, _pole, -1);
        this.levelAnkle(f, this.legs[i], f.yaw);
      }
    }
    if (ROM_ON && f.state === 'plant' && this.shape) this.liftHeel(g, f, i);
    // (within the ankle's range: a foot in the air hangs from the shin, as a runner's does, rather than staying level
    // and turned to the way the body faces whatever the leg does; held level and turned, it bent 85 degrees up at the
    // ankle under a knee bent back, and twisted 100 degrees against it. A planted foot stays as it lies, but on its
    // edge under a shin leaning out further than the ankle rolls: turned on the floor its contact slid)
    if (f.state !== 'plant') {
      f.tipped = f.laid = false;
      clampAnkle(ankle.quaternion, i === 0, false);
    }
    else if (this.runner && ROM_ON && this.shape) this.standOnEdge(g, f, i);
    else clampAnkleRoll(ankle.quaternion, i === 0);
    const tipped = this.tipOf(this.legs[i]);
    f.tipTurned = tipped - f.tip;
    f.tip = tipped;
    if (f.state === 'plant') {
      this.noteHip(f, i);
      this.noteDragged(f, i, g.scale);
      f.lay.copy(ankle.matrixWorld);
      f.laid = this.runner !== null;
    } else {
      f.hipPast = false;
      f.hipForward = f.hipAside = NaN;
    }
    this.legOverPose(f, this.legs[i], f.own, g.dt);
  }

  /** A trailing foot can be left behind as the step shortens on release.
   * Flex the knee to bring it under the hip, retaining the ankle pitch. */
  gatherHeel(i: number): void {
    const past = HIP_BACK - this.hipFlexion(i);
    if (past <= 0) return;
    const { thigh, knee } = this.legs[i];
    thigh.quaternion.premultiply(_q.setFromAxisAngle(_tipAxis.set(1, 0, 0), -past));
    knee.rotation.x += past;
  }

  /** As the recovery hands back to a full stride, the filtered pelvis can
   * still be a little above the height used to solve the stance leg. */
  settleSupport(soleInset: number): void {
    if (!this.shape) return;
    // The corners of the bounding box extend past the rounded heel.
    // Read the weight-bearing strip down the middle of the boot.
    let gap = Infinity;
    for (let i = 0; i < 2; i++) {
      const contact = this.contacts[i];
      if (contact.state !== 'plant' && (contact.state !== 'swing' || contact.t < 0.96)) continue;
      const { sole, heel, toe } = this.shape[i];
      const ankle = this.legs[i].ankle;
      ankle.updateWorldMatrix(true, false);
      for (const z of [-heel * 0.8, toe * 0.88]) {
        const p = _corner.set(0, -sole, z).applyMatrix4(ankle.matrixWorld);
        gap = Math.min(gap, p.y - groundHeight(p.x, p.z));
      }
    }
    if (gap > 0.002 && gap < 0.032) {
      // Leave the body where it is when a broad toe already bears weight.
      const room = Math.min(this.soleGap(0), this.soleGap(1)) + soleInset;
      this.j.body.position.y -= Math.max(0, Math.min(0.014, room, gap - 0.002)) / this.frame.scale;
    }
  }

  /** The surface can fall away from both soles as the heel rolls over an
   * edge. Keep the lower boot bearing weight until the other takes it. */
  stairSupport(): void {
    this.clearSole(0, 0);
    this.clearSole(1, 0);
    if (!this.shape) return;
    const left = this.soleGap(0), right = this.soleGap(1);
    const i = left <= right ? 0 : 1;
    const gap = Math.min(left, right);
    if (gap < 0.005) return;
    const { thigh, knee, ankle } = this.legs[i], j = this.j;
    ankle.getWorldQuaternion(_above);
    const target = ankle.getWorldPosition(_target);
    target.y -= gap - 0.003;
    const a = j.P.thighL, b = j.P.shinL;
    const reach = j.hips.worldToLocal(target).sub(thigh.position);
    // Keep some knee flexion rather than locking the support leg.
    reach.setLength(Math.min(reach.length(), 0.985 * (a + b))).add(thigh.position);
    reachArm(thigh, knee, a, b, target, _pole.set(i ? -0.08 : 0.08, 0, 1), -1);
    ankle.quaternion.copy(knee.getWorldQuaternion(_tip).invert().multiply(_above));
    clampAnkle(ankle.quaternion, i === 0, true);
  }

  /** Sample across the boot. On short treads an edge can come up under
   * the middle of the sole even when both ends clear the floor. */
  private soleGap(i: number, catchLip = false): number {
    const shape = this.shape![i], ankle = this.legs[i].ankle;
    const half = (shape.heel + shape.toe) * SOLE_HALF;
    const f = this.j.root.userData.stairFlight as Flight | undefined;
    const intervals = f ? 16 : this.j.root.userData.onStairs ? 4 : 1;
    // During a pivot the turned toe can cross the lip between sole
    // samples. Check one sample spacing ahead before swinging clear.
    const guard = f && catchLip && !this.j.root.userData.stairPass ? (shape.heel + shape.toe) / intervals : 0;
    ankle.updateWorldMatrix(true, false);
    let gap = Infinity;
    for (let c = 0; c <= intervals; c++) {
      const along = (shape.toe + shape.heel) * c / intervals - shape.heel;
      for (let side = -1; side <= 1; side += 2) {
        const p = _corner.set(side * half, -shape.sole, along).applyMatrix4(ankle.matrixWorld);
        const level = f ? f.surface(p.z + guard * f.up) : groundHeight(p.x, p.z);
        if (catchLip && f) {
          // When the knee is still catching up, keep the toe on the near
          // side of the riser until it can clear it.
          if (level - p.y > 0.018 && level > f.low) {
            const lip = f.start + f.up * (Math.round((level - f.low) / f.rise) - 1) * f.run;
            gap = Math.min(gap, (lip - p.z) * f.up - guard - 0.003);
          }
        } else gap = Math.min(gap, p.y - level);
      }
    }
    return gap;
  }

  /** Finish a stopped or reversed step from the hip without snapping the knee shut. */
  clearRiser(i: number, f: Flight): void {
    if (!this.shape) return;
    const over = -this.soleGap(i, true);
    if (over <= 0) return;
    const { thigh, ankle } = this.legs[i];
    const height = thigh.getWorldPosition(_stepHip).y - ankle.getWorldPosition(_target).y;
    const turn = Math.min(0.27, Math.atan2(over, height));
    const axis = _tipAxis.set(1, 0, 0).applyQuaternion(this.j.hips.getWorldQuaternion(_tip).invert());
    thigh.quaternion.premultiply(_q.setFromAxisAngle(axis, f.up * turn));
  }

  /** Account for the finished boot roll and pitch. Raise a corner still
   * below a tread by bending the knee, keeping the foot's heading. */
  clearSole(i: number, margin: number, bendLimit = Infinity): void {
    const shape = this.shape?.[i];
    if (!shape) return;
    const { thigh, knee, ankle } = this.legs[i], j = this.j;
    const a = j.P.thighL, b = j.P.shinL;
    const stairs = j.root.userData.onStairs;
    const foot = this.feet[i];
    if (stairs && !j.root.userData.stairPass && foot.state === 'swing') {
      margin += 0.026 * smooth(foot.t / 0.2) * smooth((1 - foot.t) / 0.15);
    }
    for (let pass = 0; pass < (stairs ? 5 : 3); pass++) {
      const lift = Math.max(0, margin - this.soleGap(i));
      const target = ankle.getWorldPosition(_target);
      const hip = thigh.getWorldPosition(_stepHip);
      const high = hip.y - 0.42 * (a + b) * this.frame.scale;
      if (lift < 0.001 && (!stairs || target.y <= high)) return;
      ankle.getWorldQuaternion(_above);
      target.y += lift;
      if (stairs && target.y > high) {
        // A toe over a second riser can ask for the knee above the belt.
        // Bring this step closer before lifting it to the higher tread.
        target.y = high;
        target.x += (hip.x - target.x) * 0.38;
        target.z += (hip.z - target.z) * 0.38;
      }
      j.hips.worldToLocal(target);
      if (bendLimit < Math.PI && target.z < thigh.position.z) {
        // In a bank, carry the trailing boot a little farther behind at
        // toe-off if lifting it straight up would wrench the knee shut.
        const lengthSq = a * a + b * b + 2 * a * b * Math.cos(bendLimit);
        const back = Math.sqrt(Math.max(0, lengthSq - (target.x - thigh.position.x) ** 2 - (target.y - thigh.position.y) ** 2));
        target.z = Math.min(target.z, thigh.position.z - back);
      }
      const pole = stairs ? _pole.set(i ? -0.08 : 0.08, 0, 1)
        : j.hips.worldToLocal(knee.getWorldPosition(_pole)).sub(thigh.position);
      reachArm(thigh, knee, a, b, target, pole, -1);
      ankle.quaternion.copy(knee.getWorldQuaternion(_tip).invert().multiply(_above));
      clampAnkle(ankle.quaternion, i === 0, true);
    }
  }

  /** The leg as shown, as much of the way from the pose to the solver's as it is the solver's. */
  private legOverPose(f: Foot, leg: { thigh: Node; knee: Node; ankle: Node }, own: boolean, dt: number): void {
    const share = this.w * f.lw;
    if (own && f.sinceOwn > 0) f.takenFor = f.wasSolved ? 0 : Infinity;
    f.sinceOwn = own ? 0 : f.sinceOwn + dt;
    if (own) this.fadeTurn(f, dt);
    this.overPose(leg.thigh, f.fk.thigh, f.turned.thigh, share, f.sinceOwn, dt);
    this.overPose(leg.knee, f.fk.knee, f.turned.knee, share, f.sinceOwn, dt);
    this.overPose(leg.ankle, f.fk.ankle, f.turned.ankle, share, f.sinceOwn, dt);
    if (share < WHOLE) this.holdKnee(leg.knee, f.fk.knee);
    f.wasSolved = !own && share >= TAKEN_BELOW;
    if (own) return;
    f.was.thigh.copy(leg.thigh.quaternion);
    f.was.knee.copy(leg.knee.quaternion);
    f.was.ankle.copy(leg.ankle.quaternion);
  }

  /** The solver's turn of a leg the pose has, fading. The turn of a leg that was the solver's is to how it was last
   *  shown, the pose moving under it. (Left as the solver's last turn off the pose, and laid over that as it moved on,
   *  a pose that begins with a jump showed it whole: 48 degrees at a knee in Pounce's first frames, `lab legturns`) */
  private fadeTurn(f: Foot, dt: number): void {
    const { turned, was, fk } = f, held = f.takenFor < Infinity;
    f.takenFor += dt;
    const fades = 1 - Math.exp(-TURN_FADES * (held ? f.takenFor : dt));
    if (held) {
      turned.thigh.copy(fk.thigh).invert().multiply(was.thigh);
      turned.knee.copy(fk.knee).invert().multiply(was.knee);
      turned.ankle.copy(fk.ankle).invert().multiply(was.ankle);
    }
    turned.thigh.slerp(NO_TURN, fades);
    turned.knee.slerp(NO_TURN, fades);
    turned.ankle.slerp(NO_TURN, fades);
  }

  /** A knee between the pose and the solver bends no further than a knee does, nor backwards, but as far as its pose
   *  has it. (The solver's turn over a pose folding fast under it took a knee to 169 degrees in a charge) */
  private holdKnee(knee: Node, posed: Quat): void {
    const bent = twistAngle(knee.quaternion, KNEE_HINGE), asPosed = twistAngle(posed, KNEE_HINGE);
    const held = Math.max(Math.min(0, asPosed), Math.min(Math.max(KNEE_MOST, asPosed), bent));
    if (held !== bent) knee.quaternion.multiply(_solved.setFromAxisAngle(KNEE_HINGE, held - bent));
  }

  /**
   * `joint`, as solved, shown `share` of the way from the pose's `posed` to it: `turned` is how far the solver turns it
   * from there, fading while the pose owns the leg (`fadeTurn`), and eased towards the solver's while the leg is only
   * part its or the pose let it go only `sinceOwn` ago (s, 0 while it owns it).
   * (The pose was copied over the solved turn before that was read, so a leg was the pose's whole until its share came
   * to one, and jumped to the planted leg in that frame: 41 degrees at a thigh as a hero began to sit, `lab legturns`.)
   */
  private overPose(joint: Node, posed: Quat, turned: Quat, share: number, sinceOwn: number, dt: number): void {
    if (sinceOwn > 0) {
      _solved.copy(posed).invert().multiply(joint.quaternion);
      if (share >= WHOLE && sinceOwn >= TURN_GROWN) {
        turned.copy(_solved);
        return;
      }
      const shows = Math.min(TURN_SHOWS / (1 - share), TURN_GROWS * sinceOwn);
      turned.slerp(_solved, 1 - Math.exp(-shows * dt));
    }
    joint.quaternion.copy(posed).multiply(_solved.copy(NO_TURN).slerp(turned, share));
  }

  /** Whether a planted leg's hip will be past its range by the next frame, going on as it went this one: the body
   *  leaves a foot it pushed off from by up to 6 degrees a frame. */
  private noteHip(f: Foot, i: number): void {
    const forward = this.hipFlexion(i), aside = this.hipOut(i);
    const nextForward = Number.isNaN(f.hipForward) ? forward : 2 * forward - f.hipForward;
    const nextAside = Number.isNaN(f.hipAside) ? aside : 2 * aside - f.hipAside;
    f.hipForward = forward;
    f.hipAside = aside;
    f.hipPast = nextForward < HIP_BACK || nextAside < HIP_IN || nextAside > HIP_OUT;
  }

  /** A planted foot the leg falls short of (the body has gone beyond even its toes' reach) is dragged after it: its
   *  target becomes where the ankle is, so a stride leaves from there (from where the foot was put down, the first
   *  frame up jumped 44 cm as the body set off). One whose leg is solved past a range must go too: held while the
   *  other foot was up, the hips crossed in 15 degrees past, extended 8 past and the ankles bent 10 to 16 past. */
  private noteDragged(f: Foot, i: number, sc: number): void {
    const leg = this.legs[i];
    f.pastRange = ROM_ON && this.pastInStance(i);
    f.skids = f.dragged || (ROM_ON && this.hipPastRange(i));
    if (f.pastRange) f.dragged = true;
    leg.thigh.updateWorldMatrix(false, true);
    const ankle = leg.ankle.getWorldPosition(_ankleAt), landing = f.landing;
    f.landing = false;
    const short = ankle.distanceTo(f.pos) > DRAG_SLACK * sc;
    if (short) {
      f.dragged = f.skids = true;
      f.pos.copy(ankle);
    }
    // (a boot comes down where its leg has it and stands there: planted where its step was meant to end, 6 cm past the
    // leg's reach, it slid on to there as his hips came down after it)
    if (!landing || !this.runner || !this.shape || !(short || f.over)) return;
    const roll = this.roll(this.shape[i], f.pitch) * sc;
    f.P.x = f.pos.x - Math.sin(f.yaw) * roll;
    f.P.z = f.pos.z - Math.cos(f.yaw) * roll;
    f.last.copy(f.pos);
  }

  /** A planted foot under a shin leaning further over it than an ankle bends lifts its heel, pivoting on its toes,
   *  which stay where they lie, and the leg reaches for the ankle raised round them (laid flat, a foot landed behind
   *  a bent knee as the warrior backed up bent his ankle 11 degrees past). */
  private liftHeel(g: GaitFrame, f: Foot, i: number): void {
    // (again as the pitch moves the ankle, and the shin with it: once, the warrior's lower walk still bent it 12
    // degrees past)
    for (let pass = 0; pass < HEEL_PASSES; pass++) {
      if (!this.pitchWithinAnkle(g, f, i)) return;
    }
  }

  /** A runner's planted foot under a shin leaning out further than the ankle rolls tips onto its edge, and rolls along it
   *  as it tips: what it stands on now stays where that was a frame ago, the leg solved again for it. (Tipped about the
   *  ankle instead, the edge slid out from under him by 1 to 2 cm a frame as he drove himself aside off it, up to 8 cm in
   *  a stance; about one corner of its toe, up to 5 cm as he stopped, the weight going back along the sole.) One that
   *  comes down tipped stands on the edge where it came down. */
  private standOnEdge(g: GaitFrame, f: Foot, i: number): void {
    const leg = this.legs[i], ankle = leg.ankle, shape = this.shape![i];
    const stood = f.tipped, fromX = f.pos.x, fromZ = f.pos.z;
    leg.thigh.updateWorldMatrix(false, true);
    let ground = standsOn(shape, ankle, _edge);
    f.tipped = clampAnkleRoll(ankle.quaternion, i === 0) !== 0;
    if (!f.tipped && !stood) return;
    if (!f.laid) f.lay.copy(ankle.matrixWorld);
    for (let pass = 0; pass < EDGE_PASSES; pass++) {
      leg.thigh.updateWorldMatrix(false, true);
      const low = standsOn(shape, ankle, _edge);
      _edgeOff.copy(_edge).applyMatrix4(f.lay).sub(_edge.applyMatrix4(ankle.matrixWorld));
      _edgeOff.y = ground - low;
      if (pass === 0) {
        const sinks = _edgeOff.y * (1 - smooth(f.stance / EDGE_RISES));
        ground -= sinks;
        _edgeOff.y -= sinks;
      }
      if (f.stance === 0) {
        f.P.x -= _edgeOff.x;
        f.P.z -= _edgeOff.z;
        _edgeOff.x = _edgeOff.z = 0;
      }
      f.pos.add(_edgeOff);
      const target = _target.copy(f.pos).applyMatrix4(_hipsInverse);
      reachArm(leg.thigh, leg.knee, g.thigh, g.shin, target, _pole, -1);
      this.levelAnkle(f, leg, f.shownYaw);
      clampAnkleRoll(ankle.quaternion, i === 0);
    }
    // (flat again, it stays where it has rolled to)
    if (f.tipped || f.stance === 0) return;
    f.P.x += f.pos.x - fromX;
    f.P.z += f.pos.z - fromZ;
  }

  /** One pass of `liftHeel`: a planted foot bent up past its ankle's lift pitched up onto its toes by as much, one
   *  pointed down past it (up on its toes too far) pitched back down. Returns whether it pitched it. */
  private pitchWithinAnkle(g: GaitFrame, f: Foot, i: number): boolean {
    const leg = this.legs[i], ankle = leg.ankle;
    _ankleHeld.copy(ankle.quaternion);
    if (!clampAnkle(_ankleHeld, i === 0, true, true)) return false;
    // (a foot bent up too far has its toes come down the shin as it is held)
    const toesUp = _toes.set(0, 0, 1).applyQuaternion(ankle.quaternion).y;
    const bentUp = _toes.set(0, 0, 1).applyQuaternion(_ankleHeld).y < toesUp;
    const past = _ankleHeld.angleTo(ankle.quaternion) + HEEL_SPARE;
    const pitch = bentUp ? Math.min(HEEL_MOST, f.pitch + past) : Math.max(0, f.pitch - past);
    if (pitch === f.pitch) return false;
    const shape = this.shape![i], sc = g.scale;
    f.pitch = pitch;
    const roll = this.roll(shape, f.pitch) * sc;
    const y = f.P.y + shape.sole * sc + this.tilt(shape, f.pitch) * sc;
    f.pos.set(f.P.x + Math.sin(f.yaw) * roll, y, f.P.z + Math.cos(f.yaw) * roll);
    const target = _target.copy(f.pos).applyMatrix4(_hipsInverse);
    reachArm(leg.thigh, leg.knee, g.thigh, g.shin, target, _pole, -1);
    f.shown = f.pitch;
    this.levelAnkle(f, leg, f.yaw);
    return true;
  }

  /** A foot in the air keeps its hip within its ranges: its thigh is swung in or out to within the hip's abduction,
   *  then its knee folds until the thigh is within its extension. `target` is in the hips' frame. */
  private holdHip(g: GaitFrame, f: Foot, i: number, target: Vec3): void {
    const swung = this.holdHipSide(g, i, target);
    const folded = this.holdHipBack(g, f, i, target);
    if (swung || folded) f.pos.copy(target).applyMatrix4(this.j.hips.matrixWorld);
  }

  /** A foot in the air whose thigh the solve took further across the body or out to its side than a hip goes swings
   *  in or out about the hip until it is within (a running reversal flung the warrior's foot 2 degrees past across
   *  the body, the mage's 1 past out). True if it moved the foot. */
  private holdHipSide(g: GaitFrame, i: number, target: Vec3): boolean {
    const { thigh, knee } = this.legs[i], left = i === 0;
    const side = this.hipOut(i);
    const off = side < HIP_IN ? HIP_IN - side : side > HIP_OUT ? HIP_OUT - side : 0;
    if (!off) return false;
    target.sub(thigh.position).applyAxisAngle(_hipForward, left ? off : -off).add(thigh.position);
    reachArm(thigh, knee, g.thigh, g.shin, target, _pole, -1);
    return true;
  }

  /** A foot in the air whose thigh the solve took further back from the pelvis than a hip extends comes in towards
   *  the hip along its line, the knee folding further, until it is within (a leg left behind as the body sets off the
   *  other way kicks its heel up: reaching back for where the swing had it, a mage's tapping reversal took the hip 7
   *  degrees past). True if it moved the foot. */
  private holdHipBack(g: GaitFrame, f: Foot, i: number, target: Vec3): boolean {
    const { thigh, knee } = this.legs[i];
    const past = HIP_BACK - this.hipFlexion(i);
    // (eased in and out: all at once, a foot leaving from behind a hip past its extension jumped 34 cm up as it rose)
    f.fold = past > 0 ? Math.min(past, f.fold + FOLD_RATE * g.dt) : Math.max(0, f.fold - FOLD_RATE * g.dt);
    if (f.fold <= 0) return false;
    _toFoot.copy(target).sub(thigh.position);
    const reach = _toFoot.length();
    const fold = this.foldAt(g, reach);
    const wanted = Math.min(FOLD_MOST, fold + f.fold);
    const shorter = this.reachAtFold(g, wanted);
    if (shorter >= reach) return false;
    target.copy(thigh.position).addScaledVector(_toFoot, shorter / reach);
    reachArm(thigh, knee, g.thigh, g.shin, target, _pole, -1);
    return true;
  }

  /** Whether a planted leg is solved past a range a stance would take it: the hip's extension, its crossing in or
   *  opening out (a foot a reversal left out wide as the pelvis turned opened the warrior's hip 8 to 12 degrees past
   *  its range), or the ankle's bend either way. */
  private pastInStance(i: number): boolean {
    if (this.hipPastRange(i)) return true;
    _ankleHeld.copy(this.legs[i].ankle.quaternion);
    return clampAnkle(_ankleHeld, i === 0, true, true);
  }

  /** Whether a leg's hip, as solved now, is past its extension, or its turn across the body or out to its side. */
  private hipPastRange(i: number): boolean {
    const out = this.hipOut(i);
    return this.hipFlexion(i) < HIP_BACK || out < HIP_IN || out > HIP_OUT;
  }

  /** The hip's abduction as the leg is solved now (rad: out to its side; across the body, under 0). */
  private hipOut(i: number): number {
    const down = _thighDown.set(0, -1, 0).applyQuaternion(this.legs[i].thigh.quaternion);
    return Math.asin(Math.max(-1, Math.min(1, i === 0 ? down.x : -down.x)));
  }

  /** The hip's flexion as the leg is solved now (rad: the thigh forward of the pelvis; behind it, under 0). */
  private hipFlexion(i: number): number {
    const down = _thighDown.set(0, -1, 0).applyQuaternion(this.legs[i].thigh.quaternion);
    return Math.atan2(down.z, -down.y);
  }

  /** The angle between the thigh and the line from the hip to a foot `reach` from it (rad, the law of cosines). */
  private foldAt(g: GaitFrame, reach: number): number {
    const cos = (reach * reach + g.thigh * g.thigh - g.shin * g.shin) / (2 * reach * g.thigh);
    return Math.acos(Math.max(-1, Math.min(1, cos)));
  }

  /** How far from the hip a foot is when the thigh is `fold` from the line to it (m, the inverse of `foldAt`). */
  private reachAtFold(g: GaitFrame, fold: number): number {
    const across = g.thigh * Math.sin(fold);
    return g.thigh * Math.cos(fold) + Math.sqrt(Math.max(0, g.shin * g.shin - across * across));
  }

  /** The foot's target in the hips' frame, within the leg's reach: a foot in the air eases into the leg's full
   *  stretch (a knee snapping straight and stopping dead reads as a jerk); a planted one the body has pulled out of
   *  reach rises onto its toes, which stay put, rather than sliding after it, or is dragged after the body if even
   *  that won't do. */
  private reachFor(g: GaitFrame, f: Foot, i: number): Vec3 {
    const thigh = this.legs[i].thigh, hipsMatrix = this.j.hips.matrixWorld;
    const target = _target.copy(f.pos).applyMatrix4(_hipsInverse);
    _toFoot.copy(target).sub(thigh.position);
    const full = g.thigh + g.shin, rmax = 0.99 * full, soft = 0.93 * full;
    let reach = _toFoot.length();
    f.dragged = false;
    if (this.runner) f.legLeft = this.legLeftFor(g, f, i, _toFoot, rmax);
    if (f.state !== 'plant' && reach > soft) {
      const r = soft + (rmax - soft) * Math.tanh((reach - soft) / (rmax - soft));
      target.copy(thigh.position).addScaledVector(_toFoot, r / reach);
      f.pos.copy(target).applyMatrix4(hipsMatrix);
    } else if (f.state === 'plant' && this.lifted(g, f, i, reach, rmax)) {
      // (a foot the body runs on from rises onto its toes as it pushes off, still down, and goes once its heel is as
      // high as a push lifts it: taken up as soon as its heel lifted, a runner's foot left with the leg still bent
      // under the hips, two thirds of the way through its stance)
      f.over = !this.pushingOff(g, f, i);
      target.copy(f.pos).applyMatrix4(_hipsInverse);
    } else if (reach > rmax) {
      // (a runner's from where its raised heel has it: from where the foot lay flat, 20 cm further off, a foot left
      // behind as he turned back was dragged 24 cm in the frame it left the ground)
      if (this.runner && f.state === 'plant') {
        _toFoot.copy(f.pos).applyMatrix4(_hipsInverse).sub(thigh.position);
        reach = Math.max(rmax, _toFoot.length());
      }
      target.copy(thigh.position).addScaledVector(_toFoot, rmax / reach).applyMatrix4(hipsMatrix);
      if (f.state === 'plant') f.over = true;
      f.pos.x = target.x;
      f.pos.z = target.z;
      target.copy(f.pos).applyMatrix4(_hipsInverse);
    }
    return target;
  }

  /** How soon a runner's planted foot, `toFoot` from its hip, is out of his leg's reach however high its heel, the body
   *  going on as it does (s: a frame, `CATCH_IN`, or never): he takes it up the frame before (once out of reach it had
   *  slid a frame, 3.6 cm), and a foot in the air hurries down for it. */
  private legLeftFor(g: GaitFrame, f: Foot, i: number, toFoot: Vec3, rmax: number): number {
    const gone = _legGone.copy(toFoot).sub(f.fromHip);
    f.fromHip.copy(toFoot);
    if (f.state !== 'plant' || f.stance <= STRIDE_AFTER) return Infinity;
    const pitch = f.pitch, at = _footAt.copy(f.pos);
    let left = Infinity;
    for (const soon of [g.dt, CATCH_IN]) {
      _hipNext.copy(this.legs[i].thigh.position).addScaledVector(gone, -soon / g.dt);
      const out = _legTo.copy(at).applyMatrix4(_hipsInverse).distanceTo(_hipNext) > rmax
        && !this.peel(f, i, _hipNext, rmax, g.scale);
      f.pitch = pitch;
      f.pos.copy(at);
      if (!out) continue;
      left = soon;
      break;
    }
    return left;
  }

  /** Whether a planted foot `reach` from its hip has risen onto its toes to stay within its leg's reach (`rmax`) or, a
   *  runner's, within his knee's bend over the stance: its heel as high as a push lifts it where that bend asks more. */
  private lifted(g: GaitFrame, f: Foot, i: number, reach: number, rmax: number): boolean {
    const held = this.heldReach(g, f, i, reach, rmax), hip = this.legs[i].thigh.position;
    if (reach <= held) return false;
    return this.peel(f, i, hip, held, g.scale, rmax);
  }

  /** How far a leg's shin leans back from straight down along a heading `yaw` (rad: the pitch, heel up, of a foot
   *  square to it), as the leg is solved now. */
  private shinBack(leg: LegJoints, yaw: number): number {
    _shinTurn.copy(_hipsTurn).multiply(leg.thigh.quaternion).multiply(leg.knee.quaternion);
    const down = _shinDown.set(0, -1, 0).applyQuaternion(_shinTurn);
    return Math.atan2(-(down.x * Math.sin(yaw) + down.z * Math.cos(yaw)), -down.y);
  }

  /** The ankle turned so the foot lies with its pitch as shown and `yaw` in the world, whatever the leg above it
   *  does. */
  private levelAnkle(f: Foot, leg: LegJoints, yaw: number): void {
    _e.set(f.shown, yaw, 0, 'YXZ');
    _q2.setFromEuler(_e);
    _q.copy(_hipsTurn).multiply(leg.thigh.quaternion).multiply(leg.knee.quaternion).invert();
    leg.ankle.quaternion.copy(_q.multiply(_q2));
  }

  /** A planted foot out of the leg's reach `rmax` from the hip (`hip`, the hips' own frame) lifts its heel, pivoting on
   *  its toes, as far as it must (up to ~65 deg): its ankle's target and pitch are set; false if even that won't do.
   *  Where the heel's most leaves it over `rmax` and within `most`, it stays at its most. */
  private peel(f: Foot, i: number, hip: Vec3, rmax: number, sc: number, most = rmax): boolean {
    const top = this.asRunner(1.15, (run) => run.push + RUN_HEEL_SPARE);
    const lay = f.pitch, at = _peelFrom.copy(f.pos);
    let from = Math.max(0, f.pitch), was = this.peeledTo(f, i, hip, from, sc), nearest = from, near = was;
    for (let pitch = from; pitch <= top; pitch += 0.05) {
      const far = this.peeledTo(f, i, hip, pitch, sc);
      if (far < near) { nearest = pitch; near = far; }
      if (far <= rmax) {
        // (a runner's heel to where it is just within reach: up a step of 3 degrees at a time, it rose in jerks)
        const share = this.runner && was > far ? (was - rmax) / (was - far) : 1;
        this.peeledTo(f, i, hip, from + (pitch - from) * share, sc);
        return true;
      }
      from = pitch;
      was = far;
    }
    // (a runner's at the lift that brings it nearest: on a foot still turned across his way, as he turns back, the heel
    // lifts it sideways, further out of reach)
    if (this.runner) return this.peeledTo(f, i, hip, nearest, sc) <= most && most > rmax;
    f.pitch = lay;
    f.pos.copy(at);
    return false;
  }

  /** Puts a planted foot's ankle and pitch where its heel is up by `pitch`, its toes where they stand; returns how far
   *  that is from the hip (`hip`, the hips' own frame). */
  private peeledTo(f: Foot, i: number, hip: Vec3, pitch: number, sc: number): number {
    const shape = this.shape![i], r = this.roll(shape, pitch) * sc;
    const y = f.P.y + shape.sole * sc + this.tilt(shape, pitch) * sc;
    f.pitch = pitch;
    f.pos.set(f.P.x + Math.sin(f.yaw) * r, y, f.P.z + Math.cos(f.yaw) * r);
    return _peelAt.copy(f.pos).applyMatrix4(_hipsInverse).distanceTo(hip);
  }

  // --- the foot and the ground -------------------------------------------------------------------------------------

  /** How far forward the ankle moves when the foot is pitched by `p` about the edge it stands on (the toes for a heel
   *  up, the heel for a toe up), that edge staying put. */
  private roll(shape: FootShape, p: number): number {
    return (p > 0 ? shape.toe : -shape.heel) * (1 - Math.cos(p)) + shape.sole * Math.sin(p);
  }

  /** How much a foot pitched by `p` (toe down positive) must be raised so its toe or heel stays out of the floor. */
  private tilt(shape: FootShape, p: number): number {
    const a = Math.abs(p);
    return shape.sole * (Math.cos(a) - 1) + (p > 0 ? shape.toe : shape.heel) * Math.sin(a);
  }

  /** How far a planted foot is pitched up onto its toes as it pushes off (rad): further at a run. */
  private pushPitch(): number {
    return 0.35 + (this.asRunner(0.95, (run) => run.push) - 0.35) * smooth((this.sp - 2) / 3.5);
  }

  /** How far a planted foot rolls up onto its toes over its stance's end of its own (rad): the rest of a push off's
   *  heel lift is the leg's reach (`peel`), so the knee straightens as the heel rises (rolled up to the whole push
   *  of its own, the knee was bent 50 degrees as the foot left). */
  private stanceRoll(): number {
    // (a runner's none: his heel rises as his knee straightens, `heldReach`)
    return 0.35 + (this.asRunner(0.6, () => 0) - 0.35) * smooth((this.sp - 2) / 3.5);
  }

  /** How far leg `i` is into its stance by the walk cycle's phase (0 as it lands, 1 as it leaves, over 1 in the air). */
  private intoStance(i: number, phase: number, halfSwing: number): number {
    const into = (((legU(phase, i) - (0.5 + halfSwing)) % 1) + 1) % 1;
    return into / Math.max(0.05, 1 - 2 * halfSwing);
  }

  /** How far from its hip a runner's planted foot is let go before its heel rises (the leg's length, m), `most` for
   *  any other body: his knee straightens from its bend under his weight to its bend as he leaves the ground. (With the
   *  heel rolled up on a clock of its own, the knee bent 30 degrees more in two frames and straightened again.) */
  private heldReach(g: GaitFrame, f: Foot, i: number, reach: number, most: number): number {
    const run = this.runner;
    const sp = run && this.moving ? this.intoStance(i, g.phase, g.halfSwing) : 0;
    if (!run || sp < RUN_LOADED - RUN_LOADS) {
      f.loadedReach = reach;
      return most;
    }
    // (from the bend his weight has given it, no deeper than a run's: speeding up he stands straighter, and held to a
    // run's bend all at once his heel went up 15 degrees and the knee bent 22 in a frame)
    const cos = (f.loadedReach ** 2 - g.thigh * g.thigh - g.shin * g.shin) / (2 * g.thigh * g.shin);
    const loaded = Math.max(run.leaves, Math.min(run.loaded, Math.acos(Math.max(-1, Math.min(1, cos)))));
    const bend = loaded + (run.leaves - loaded) * Math.max(0, Math.min(1, (sp - RUN_LOADED) / (1 - RUN_LOADED)));
    const length = Math.sqrt(g.thigh * g.thigh + g.shin * g.shin + 2 * g.thigh * g.shin * Math.cos(bend));
    return most + (Math.min(most, length) - most) * this.runsAt(g.speed, g.legReach) * this.facingWay(g);
  }

  /** A planted foot's pitch over the stance, moving: heel down at the landing, toe pushing off at its end (the walk
   *  cycle's own phase). */
  private stancePitch(i: number, phase: number, halfSwing: number): number {
    if (!this.moving) return 0;
    // (the leg a runner sets off from drives him on straight till his first step lands: rolled up by the cycle, whose
    // window opens before that, its knee bent 47 degrees and straightened again in a frame)
    if (this.feet[1 - i].first) return 0;
    const sp = this.intoStance(i, phase, halfSwing);
    const at = 0.75 - 0.15 * smooth((this.sp - 2) / 3.5);
    if (sp > at && sp < 1) return this.stanceRoll() * smooth((sp - at) / (1 - at));
    // (a runner's toes no further up than they came down: by his cycle alone, a boot put down flat ahead of its window
    // tipped back onto its heel in a frame once that opened, 1.5 cm over the ground)
    const landed = this.runner ? Math.min(0, this.feet[i].pitch) : -Infinity;
    if (sp < 0.15) return Math.max(landed, -0.2 * (1 - smooth(sp / 0.15)));
    return 0;
  }

  /**
   * The ground a foot turned `yaw` with its ankle over (x, z) stands on: the highest level under its heel, its ankle or
   * the ball of the foot, which bear its weight. Over an edge it rests on the edge, the rest of it out over the lower
   * level, as on a stair (by the level under the ankle alone, a foot whose ball or heel was over the dais stood on the
   * step below with its toes or heel up to 25 cm into the riser).
   */
  private under(i: number, x: number, z: number, yaw: number, sc: number): number {
    const shape = this.shape?.[i];
    if (!shape) return groundHeight(x, z);
    const sx = Math.sin(yaw) * sc, sz = Math.cos(yaw) * sc, ball = BALL * shape.toe;
    const heel = groundHeight(x - sx * shape.heel, z - sz * shape.heel);
    if (this.j.root.userData.onStairs) {
      // A boot can span two narrow treads. Keep the whole toe clear of the
      // next riser even with the foot turned out slightly.
      const half = SOLE_HALF * (shape.toe + shape.heel);
      const X = x + sx * shape.toe, Z = z + sz * shape.toe;
      return Math.max(heel, groundHeight(x, z), groundHeight(X, Z),
        groundHeight(X + sz * half, Z - sx * half), groundHeight(X - sz * half, Z + sx * half),
        groundHeight(x - sx * shape.heel + sz * half, z - sz * shape.heel - sx * half),
        groundHeight(x - sx * shape.heel - sz * half, z - sz * shape.heel + sx * half));
    }
    return Math.max(groundHeight(x, z), heel, groundHeight(x + sx * ball, z + sz * ball));
  }

  /**
   * Moves a standing foot's spot `p` (x, z), turned `yaw`, to the nearest place where its ball is on the level the body
   * over (bx, bz) stands on and no part of its sole (heel, ankle, toes) is over a higher one, as a person by a ledge
   * keeps a foot on it rather than reaching down the step with it; else to the nearest where it rests with its toes
   * over nothing higher. With `keepSide`, each place but the spot itself is first put where a step would land on it
   * (on its own side of the pelvis's middle), so the foot lands where its spot is. (Stood on the level under its
   * ankle, a foot was put down the dais's step with its toes or heel up to 25 cm into the riser; slid along itself onto
   * the level under its ball, its spot jumped 20 cm as the ball crossed the edge, or lay out of the leg's reach down
   * the step; drawn in towards the body, a step landed it back out on its own side; each time the foot stepped for its
   * spot again and again.)
   */
  private onBodyLevel(
    p: Vec3, i: number, yaw: number, sc: number, bx: number, bz: number, keepSide: boolean,
  ): void {
    const shape = this.shape?.[i];
    if (!shape) return;
    const level = groundHeight(bx, bz), sx = Math.sin(yaw), sz = Math.cos(yaw);
    const ball = BALL * shape.toe * sc, margin = EDGE_MARGIN * sc, toes = (shape.toe + EDGE_MARGIN) * sc;
    // (on the body's level: its ball well inside the level's edge, nothing of it over a higher one)
    const onLevel = (x: number, z: number): boolean => {
      const ballX = x + sx * ball, ballZ = z + sz * ball;
      if (groundHeight(ballX, ballZ) !== level) return false;
      for (const [u, v] of MARGIN_DIRS) {
        const x = ballX + (sx * u + sz * v) * margin, z = ballZ + (sz * u - sx * v) * margin;
        if (groundHeight(x, z) !== level) return false;
      }
      for (const along of [-shape.heel - EDGE_MARGIN, 0, shape.toe + EDGE_MARGIN]) {
        if (groundHeight(x + sx * along * sc, z + sz * along * sc) > level + 1e-3) return false;
      }
      return true;
    };
    // (else on whatever it rests on there, its toes over nothing higher: up the step a body stands at, its toes kept to
    // its own side of the pelvis's middle went into the riser wherever it was put on the body's level)
    const restsThere = (x: number, z: number): boolean => {
      return groundHeight(x + sx * toes, z + sz * toes) <= this.under(i, x, z, yaw, sc) + 1e-3;
    };
    const x0 = p.x, z0 = p.z;
    for (const fits of [onLevel, restsThere]) {
      for (let ring = 0; ring <= EDGE_RINGS; ring++) {
        const round = ring ? EDGE_ROUND : 1, r = ring * EDGE_RING * sc;
        for (let k = 0; k < round; k++) {
          const a = k / round * TAU;
          _candidate.set(x0 + Math.sin(a) * r, 0, z0 + Math.cos(a) * r);
          // (the spot itself as it is: where it fits, nothing changes)
          if (ring && keepSide) this.keepToSide(_candidate, 1, EDGE_GAP);
          if (fits(_candidate.x, _candidate.z)) {
            p.x = _candidate.x;
            p.z = _candidate.z;
            return;
          }
        }
      }
    }
  }

  /** The foot down where its ankle came down, which a capped step may have left short of its target: it never slides
   *  on after it lands; the spot is the flat foot's, under the heel it lands on. */
  private land(f: Foot, yaw: number): void {
    const i = this.feet.indexOf(f), sc = this.j.root.scale.x, shape = this.shape?.[i];
    const r = shape ? this.roll(shape, f.pitch) * sc : 0;
    f.state = 'plant';
    f.air = 0;
    f.first = false;
    f.fold = 0;
    f.P.set(f.pos.x - Math.sin(yaw) * r, 0, f.pos.z - Math.cos(yaw) * r);
    f.P.y = this.under(i, f.P.x, f.P.z, yaw, sc);
    f.yaw = yaw;
    f.t = 0;
    f.stance = 0;
    f.carry = 0;
    f.clear = 0;
    f.landShift = 0;
    // (its speed is capped from where it came down: from where its swing had aimed it, out of the leg's reach, the cap
    // took the boot he had just put down back towards there and let it go again, 31 cm over the ground in three frames
    // as a great sword's blow wound up)
    if (this.runner) f.last.copy(f.pos);
    f.landing = true;
  }

  /** The gait started afresh: each foot planted where the pose has it (a lunge's stance stays put, and the re-steps
   *  bring it in), off any edge, and the body's motion forgotten. */
  private start(g: GaitFrame): void {
    const sc = this.j.root.scale.x;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i];
      this.legs[i].ankle.getWorldPosition(_ankleAt);
      this.onBodyLevel(_ankleAt, i, g.pelvisYaw, sc, g.rootX, g.rootZ, false);
      f.state = 'plant';
      f.split = f.splitAcross = f.splitTurn = 0;
      f.P.set(_ankleAt.x, this.under(i, _ankleAt.x, _ankleAt.z, g.pelvisYaw, sc), _ankleAt.z);
      f.yaw = f.yawA = g.pelvisYaw;
      f.t = 0;
      f.stance = 0;
      f.clear = 0;
      f.seen = false;
    }
    this.last.set(g.rootX, 0, g.rootZ);
    this.leanX = this.leanZ = 0;
    this.curveLean = this.curveLeanRate = this.curveLeans = this.curveLeanTo = 0;
    this.turnsTo = this.turnsFor = 0;
    this.turnedFor = Infinity;
    this.cuts = 0;
    this.cutFor = 0;
    this.goalWay = NaN;
    this.goalTurn = 0;
    this.v.set(0, 0, 0);
    this.gv.set(0, 0, 0);
    this.sp = 0;
    this.twist = 0;
    this.poseTwist = 0;
    this.facingSeen = false;
    this.dphase = 0;
    this.rate = 0;
    this.curve = 0;
    this.travelSeen = false;
    this.spRate = 0;
    this.feetAhead.fill(0);
    this.thighsForward.fill(0);
    this.lastPhase = g.phase;
    this.moving = false;
    this.drop = 0;
    this.fresh = false;
  }
}

/** the farthest a head turns to look at something (m) */
const MAX_LOOK = 20;

/**
 * The head looks at something: the chest, neck and head turn onto a world point (20 / 30 / 50; the neck and head nod
 * 40 / 60), within what a neck allows, eased so it glances rather than snaps, and back ahead when the point is behind
 * the body or out of range. Applied on top of the pose (after `animate`), so it moves only the head and what rides on
 * it; the spine and arms stay as the pose put them. Works from the body's position and facing alone, so it reads no
 * matrices.
 */
export class LookAt {
  private yaw = 0;
  private pitch = 0;
  /** the eyes' height above the root, at the pose's rest */
  private readonly eyeH: number;
  /** a casual look round while he stands idle with nothing to look at (`seed`: whose; none, no glances) */
  readonly glance: Glance | null;

  constructor(private readonly j: Joints, seed?: string) {
    this.eyeH = j.body.position.y + j.hips.position.y + j.spine.position.y + j.chest.position.y + j.neck.position.y
      + j.head.position.y;
    this.glance = seed === undefined ? null : new Glance(j, seed);
  }

  reset(): void {
    this.yaw = 0;
    this.pitch = 0;
    this.glance?.reset();
  }

  /** `from` the body's spot (x, ground y, z) and `facing`; `target` a world point, or null to look ahead; `weight`
   *  0..1; `idle`: standing with nothing cast or aimed, when with no target he glances round now and then */
  update(dt: number, from: Vec3, facing: number, target: Vec3 | null, weight = 1, idle = false): void {
    if (!IK || dt <= 0) return;
    this.track(dt, from, facing, target, weight, idle);
    this.apply();
  }

  /** Smoothing depends on every step even if nobody reads the joints this step. */
  track(dt: number, from: Vec3, facing: number, target: Vec3 | null, weight = 1, idle = false): void {
    this.glance?.update(dt, idle && !target);
    const j = this.j, sc = j.root.scale.x;
    let ty = 0, tp = 0;
    if (target && weight > 0) {
      const dx = target.x - from.x, dz = target.z - from.z, d = Math.hypot(dx, dz);
      if (d > 0.5 && d < MAX_LOOK) {
        let a = Math.atan2(dx, dz) - facing;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        // behind the shoulders it looks ahead again rather than wringing the neck
        if (Math.abs(a) < 1.9) {
          ty = Math.max(-1.15, Math.min(1.15, a)) * (1 - smooth((Math.abs(a) - 1.2) / 0.7));
          tp = Math.max(-0.45, Math.min(0.45, Math.atan2(from.y + this.eyeH * sc - target.y, d)));
        }
      }
    }
    this.yaw = damp(this.yaw, ty * weight, 7, dt);
    this.pitch = damp(this.pitch, tp * weight, 7, dt);
  }

  /** Add the tracked turn once, just after posing the body. */
  apply(): void {
    const j = this.j;
    // (the turn starts low: the chest takes a share, the neck and head the rest)
    j.chest.rotation.y += this.yaw * 0.2;
    j.neck.rotation.y += this.yaw * 0.3;
    j.head.rotation.y += this.yaw * 0.5;
    j.neck.rotation.x += this.pitch * 0.4;
    j.head.rotation.x += this.pitch * 0.6;
  }
}
