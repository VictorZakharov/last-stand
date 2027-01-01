/**
 * A runner's form above the hips: how far his arms, his shoulders and his head move at a run and in what order, in one
 * place, and how his legs push off (their cadence, contact, thigh and knee through the stride are `ik.ts`'s). The arms
 * swing as a chain, the forearm after the upper arm and the hand after the forearm (`armSway.ts`).
 *
 * Where the numbers are from: Hinrichs 1987 (the arms' reach at a run), Koo et al. 2025 (the chest turning some 30
 * degrees in all on the pelvis), Jung and Kang 2026 (an elbow opening and closing 49 degrees), Pontzer et al. 2009
 * (arms swung by the body under them, not by a clock) and Hamill, Lim et al. 2020 (the head turning against the trunk).
 */
import { tunable } from '../../core/tuning';

/** A run's form, as `walkCycle` swings it. Angles in rad, lags in rad of the stride. */
export interface RunForm {
  /** a free upper arm's swing either way, and how far behind the trunk's line its middle is */
  arm: number;
  armBack: number;
  /** how far out from his side a free arm hangs, so its forearm passes his hip clear (closer, the arm's fit pushed the
   *  forearm off his side and the wrist jolted twice a stride), and how far in it turns as it comes forward, the hand
   *  towards the middle of his chest */
  armOut: number;
  armIn: number;
  /** the elbow's bend at the middle of its swing, and how much more it bends in front and less behind */
  elbow: number;
  elbowSwing: number;
  /** how long after the upper arm the forearm swings, and the hand; and how far a loose hand flops either way */
  elbowLag: number;
  handLag: number;
  handFlop: number;
  /** how far a loose hand droops from the forearm's line (straight on it, its flop ran into the wrist's end of range at
   *  every stride and stopped there) */
  handDroop: number;
  /** the shoulders' turn in the world either way, against the hips', the hips' with the leg that reaches, and the share
   *  of the turn between them the waist takes (all of it in the chest, his back turned like a lid on a still body) */
  shoulders: number;
  hips: number;
  waist: number;
  /** how far the hips rise in the air and fall under his weight, a step (rig units, lowest to highest) */
  rise: number;
  /** the share of the shoulders' turn and tilt the neck and head take back, so he looks where he runs */
  headHeld: number;
}

export const RUN_FORM: RunForm = tunable('runForm', {
  arm: 0.66, armBack: 0.1, armOut: 0.24, armIn: 0.14,
  elbow: 1.52, elbowSwing: 0.28,
  elbowLag: 0.7, handLag: 1.2, handFlop: 0.24, handDroop: 0.14,
  shoulders: 0.23, hips: 0.13, waist: 0.45, rise: 0.062,
  headHeld: 0.9,
});

/** A run's legs, as `LegIK` steps them for a body that asks (`LegIK.runner`). */
export interface RunLegs {
  /** how far behind its hip a foot was put down when it leaves (leg lengths): on its toes, its heel up, the hip and the
   *  knee opened behind him (left at 0.42, a flat foot's reach, it was down 0.12 s where a runner's is 0.16, and never
   *  pushed off) */
  behind: number;
  /** how far its heel is up at most as it leaves (rad) */
  push: number;
  /** the knee's bend under his weight and as the foot leaves (rad): it straightens from one to the other over the
   *  stance's second half, the heel rising as far as that asks */
  loaded: number;
  leaves: number;
  /** how far the foot points from square to its shin just after it leaves (rad), the push followed through, at a fast
   *  run and at a jog; and the shares of the swing it points by, and is square again by */
  point: number;
  pointJogs: number;
  pointed: number;
  pointedJogs: number;
  square: number;
  /** the share of its swing by which a foot is on a runner's way through the air, from wherever it left */
  joins: number;
  /** how far his toes clear the ground as they pass under him (m) */
  clears: number;
  /** how much lower the hips run than they stand, so the knee gives under his weight (leg lengths), and at a jog (as
   *  high as at a run, his leg fell 3 cm short of where a jog's foot lands: its knee snapped straight a fifth of the
   *  swing before, 28 degrees in a frame, and hung there) */
  sink: number;
  sinkJogs: number;
  /** he walks up to the first speed and runs from the second (m/s at a man's size): a person changes over at about
   *  2.2. (Walking on to 3.4 as every other walker does, a hero slowed to 3 m/s by a shot took 4 steps a second, his
   *  knees snapping straight as each foot landed) */
  walkTop: number;
  runFrom: number;
  /** off from standing: how long his first step takes (s), short and down under him, so it drives him on as he leans into
   *  the start; and how far into the cycle he sets off, past the middle of that foot's swing (in cycles), so it lands
   *  where the cycle has it and every step after keeps its time. (By its window, which widens as he speeds up, it hung
   *  4 frames all but down, held out ahead of him, and landed 31 to 34 cm before his hips) */
  setsOff: number;
  setsOffOn: number;
  /** how far ahead of his hips that step lands (leg lengths): his feet push him on from behind him */
  setsOffAhead: number;
  /** how far he leans into a push, off from standing or turned round, and back against braking: the share of the lean
   *  that would balance it (his whole body, from his feet) */
  pushLean: number;
  /** how far he leans into a curve at most (rad), as much as balances it below that; the speed he runs at to lean so far
   *  (m/s: the same turn at half of it takes a quarter of the lean); and how quickly he takes the lean up (1/s) */
  curveMost: number;
  curveSpeed: number;
  /** Also limit banking by the speed on the ground during a pivot (m/s for full lean). */
  curveAt: number;
  /** Extra room on each side of the centre line at full bank, in metres. */
  curveTrack: number;
  curveRate: number;
  /** the share of that lean he takes swerving from side to side, a turn kept to for `swervesFrom` or less (s); and how
   *  much longer he keeps to one that has all of it */
  swerves: number;
  swervesFrom: number;
  swervesOver: number;
  /** how far out from under his hips a foot that pushes him aside comes down (leg lengths) */
  plants: number;
  /** how much quicker his steps are as he drives himself aside, going back the other way at most: a cut is made in quick
   *  steps (at a jog's own pace, the foot that turned him was down 0.4 s and his leg ran out of length behind him) */
  quickens: number;
  /** the share of such a lean his trunk takes back while he is on his aim */
  trunkStays: number;
  /** the share of a walker's lean by his speed he keeps going sideways */
  asideLeans: number;
  /** backwards: how much quicker his steps are than the same speed's forwards, and how far behind him a foot lands at
   *  most (leg lengths), on its toes */
  backPace: number;
  backLands: number;
  /** backwards, how far out from his middle each foot lands at least (m at a man's scale; 0: under its hip) */
  backApart: number;
  /** how far his feet keep to the ground while he attacks on the move (0: his heel comes up behind him as a jogger's; 1:
   *  they skim it, as a shooter's who walks his aim along) */
  aimsLow: number;
}

export const RUN_LEGS: RunLegs = tunable('runLegs', {
  behind: 0.87, push: 1.25, loaded: 0.75, leaves: 0.38, point: 0.44, pointJogs: 0.25, pointed: 0.12, pointedJogs: 0.2,
  square: 0.6, joins: 0.28, clears: 0.015, sink: 0.035, sinkJogs: 0.061, walkTop: 2, runFrom: 2.6, setsOff: 0.125, setsOffOn: 0.11, setsOffAhead: 0.05, pushLean: 0.25,
  curveMost: 0.3, curveSpeed: 6, curveRate: 12, curveAt: 0, curveTrack: 0,
  swerves: 0.3, swervesFrom: 0.35, swervesOver: 0.45, plants: 0.1,
  quickens: 0.5, trunkStays: 0.35, asideLeans: 0.35,
  backPace: 1.2, backLands: 0.4, backApart: 0, aimsLow: 0,
});

/** The Ranger's: on his aim his feet skim the ground, as an archer's who walks his shot along (jogging under a drawn bow,
 *  his boot was kicked up to his knee as he was about to turn). */
export const RANGER_LEGS: RunLegs = tunable('rangerLegs', {
  ...RUN_LEGS, aimsLow: 1, curveMost: 0.159, curveAt: 5.2, curveTrack: 0.09, pushLean: 0.1,
});

/** The coat shortens the Mage's steps. Keep the staff closer to vertical as he turns. */
export const MAGE_LEGS: RunLegs = tunable('mageLegs', {
  ...RUN_LEGS, curveMost: 0.14, curveAt: 4.8, curveTrack: 0.085, pushLean: 0.08,
});

/** The Warrior's: his trunk is thrown into each push and sat back against each stop by his weight (`carriage.ts`), so his
 *  legs don't lean him by it again (by both, he hung so far out over the foot he pushed from that it slid 29 cm as he turned
 *  back). Backing up as he strikes, he keeps a fighter's stance (under his hips, his feet came down on one line with his
 *  knees together, his blows throwing his hips over them). */
export const WARRIOR_LEGS: RunLegs = tunable('warriorLegs', {
  ...RUN_LEGS, pushLean: 0, backApart: 0.16, curveMost: 0.155, curveAt: 4.6, curveTrack: 0.095,
});

/** A run with a staff in one hand (rad). */
export interface StaffRun {
  /** the upper arm's swing either way, and how far further back its middle is than at a walk: his elbow drives back past
   *  his ribs as the free one does; and its swing through his own eyes, where no body swings with it (at the whole, the
   *  staff's head went off the top of the screen every other step) */
  arm: number;
  armSeen: number;
  back: number;
  /** how much further the elbow is bent than at a walk, and the share of the arm's swing it takes back, so the forearm
   *  stays near level */
  bend: number;
  level: number;
  /** how far the staff leans ahead of him, its head clear of his face, and out from him; and how firmly it is kept
   *  there in the world while the arm works under it (1: it never tips) */
  lean: number;
  out: number;
  steady: number;
}

export const STAFF_RUN: StaffRun = tunable('staffRun', {
  arm: 0.38, armSeen: 0.19, back: 0.3, bend: 0.65, level: 0.5, lean: 0.12, out: 0.04, steady: 0.95,
});

/** A run with a bow in one hand. */
export interface BowRun {
  /** the share of a free arm's swing and bend the arm that carries it takes (at 0.3 the bent forearm lifted the hand, the
   *  wrist could tip the bow no lower, and its top limb came up over his mouth at every stride) */
  pump: number;
  /** how far its top limb is held up from level ahead (rad), the bent arm's wrist within its range; how much of the
   *  forearm's swing it follows, and the middle of that swing (rad, forward from hanging). (Swung with the forearm, it
   *  stood upright before his eyes at every stride) */
  up: number;
  follow: number;
  middle: number;
}

export const BOW_RUN: BowRun = tunable('bowRun', { pump: 0.12, up: 0.1, follow: 0.35, middle: 0.45 });

/** A loose fist at a run: each finger's bends from its knuckle to its tip, and how far the thumb is across them (rad). */
export const RUN_FIST = tunable('runFist', { bends: [1.4, 1.7, 0.9], thumb: 0.95 });
