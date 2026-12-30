// The village's map held in the hero's own hands, through his eyes (ui/villageMap.ts shows it before the camera in
// every other view): the real sheet (ui/villageMapLeaves.ts) laid in his eyes' space, where the flat one would lie
// on the screen, so its names stand on it. He opens it as two hands open a folded map (ui/villageMapFold.ts): they
// bring it up between them, a closed concertina the whole sheet tall, held by the sides of its two ends and leant
// back, and draw it apart till it stands flat. Each hand holds its own end's side from first to last, near the fold
// across, turned with its leaf: both arms solved to it (armIK.ts), the hand holding it as a sheet is held
// (models/sheetHold.ts) with its side edge in the web of the hand, the fingers in over its back, the thumb lying
// flat on its face and the heel of the hand out beside it.
// Any hero's: his own arms and hands, whatever he holds in them put out of sight meanwhile. Posed over the class's
// own arms by a hook its model calls once its hands are posed (`AnimState.over`).
import { Mat4, Node, Quat, Vec3 } from '../engine/api/index.ts';
import type { Model } from '../types';
import {
  layLeaves, leafPoint, leavesNode, putLeavesAway, type LaidLeaves, type MapLeaves,
} from '../ui/villageMapLeaves';
import { recall, remembered, solveArm, type ArmMemory } from './models/armIK';
import type { Hand } from './models/hands';
import { holdSheet, SHEET_GRIP as GRIP } from './models/sheetHold';
import { AS_THEY_ARE, armsLayerOf, eyesSpace, fromScreen, seeArmsCloser, type Closer } from './viewModel';
import { handsBefore, noHandsBefore } from './heldThumbs';
import { WHOLE } from '../ui/villageMapZoom';
import { tunable } from '../core/tuning';

/** how wide the sheet is held (m) where the view lets it, and the nearest and farthest it's held from the eyes: a
 *  fighter's shoulders are 40 cm under his eyes (a mage's 32), so at 43 cm, where his narrower view had a sheet 42
 *  cm wide, his straight arms fell 2% short of its sides at the height of his eyes, his open hands before the map;
 *  at 35 they were stretched 95% there, and are 89% to its sides at its middle; drawn a little taller since, at 35 his
 *  left arm locked straight and its hand stopped 4 mm short of its hold (`lab ui --states villageMapHeld`) */
const HELD_WIDE = 0.42, AHEAD = [0.3, 0.335];
/** the narrowest sheet his hands hold (m): on a screen held upright the view is too narrow for one his arms reach
 *  (35 cm from his eyes it was 27 cm across on a tablet and 18 on a phone, its corners past a fighter's straight arm, his
 *  hands short of it and before the map), so there it unfolds before his eyes as in the other views */
const HELD_LEAST = 0.287;
/** a harness's: false, the sheet in his hands stays where it lies whole as the flat one is brought closer, as it was */
export const HELD_CLOSER = { follows: true };
/** the hands' hold with the concertina closed and with the sheet drawn out whole, eased from one to the other as
 *  it's drawn apart: how far each hand leans in from upright (rad), how far in from its end of the sheet its thumb's
 *  root lies (a share of a leaf's width, out past the end where it's less than 0), how far up from the fold across
 *  it (a share of half the sheet's height), and how far the thumb lies out from the fingers' way (rad, across them
 *  where it's less than 0). A hand's palm is to its leaf's back and its fingers in behind the paper; its heel stands
 *  out beside the sheet's end and its thumb comes round the edge onto the face, laid across towards the fingers:
 *  9% of a leaf out (about 10 mm) and 0.3 across. Held 0.3 of a leaf in, the hand was behind the paper from heel to
 *  fingertip and the sheet's plane cut it: through the eyes the paper's edge sliced the heel and the thumb's root
 *  off the fingers, and a mage's bare hand read as "a two-pronged claw on a pink stump", a ranger's glove as ragged
 *  ends (`lab ui --states villageMapHeld` reads each heel beside the sheet, its canary the old hold). Drawn apart
 *  it's 22% out: at 9% every knuckle stood 2 cm or more behind the paper and through the eyes the hand was a thumb
 *  on a stub (from the owner: "mage's hands dont look like hands at all"); out there the index's side rises up the
 *  sheet's edge beside the thumb's web, as a hand holding a sheet shows it to its own eyes. The hands are
 *  at the sheet's middle, a little under the fold across: there his wrists are under his eyes and his thumbs clear
 *  of the compass in its corner. Closed, they're all but upright: leant in 0.5 there, a fighter's wrist was bent 30
 *  degrees to its little finger's side and his wrappings were wrung into teeth (a review: "shredded"). Drawn apart
 *  they lean in 0.7: at 0.9 his thumbs lay over the names nearest them. `turned` is how far each hand turns with
 *  its leaf (all the way: a harness's canary leaves them unturned). Five ways were built before this one. The half behind thrown
 *  up over the sheet's top with a toss of hands that held its lower corners, the owner turned down: "if he's
 *  holding with both hands, there is no way map will unfold up by itself". Four failed an adversarial review each:
 *  the sheet's lower half folded up behind its upper and let drop as its top was tipped away, his hands on the
 *  upper half (the half fell through the heel of each hand: no hold keeps a hand 20 cm tall on half of a sheet 27
 *  cm tall); a packet a leaf wide brought up in the left hand alone, its leaves swinging out one by one with
 *  nothing holding their free ends ("a sheet unfolding itself with hands attached"); the right hand coming up to
 *  the end of what had landed (its fingers before a landing leaf, its arm at full stretch short of its hold); and
 *  open hands laid up the packet's back ("nobody holds a folded packet that way") */
const HOLD = tunable('mapHold', {
  lean: [0.2, 0.7], up: [-0.05, -0.05], splay: [-0.3, -0.3], turned: 1,
  // (each hand's place from its end, in from it, a share of a leaf: out past it by 0.09 to 0.22, each hand held
  // the sheet's very edge, its thumb on the margin; from the owner: "can you slide the map further into hands")
  in: [0, -0.04],
  // (each palm turned from his eyes towards the sheet's middle (rad), as a hand holding a sheet up to read faces
  // it partly: square to his eyes, each forearm was turned 103 to 109 degrees over, past the 90 a forearm turns,
  // and the mage's skin wrung at the wrist (from the owner: "you dont see warped forearms or what ?"). The
  // wrist's bend weighs nothing in the elbow's choice: the arm's ranges bound it. Weighed (1 a degree, from when
  // the palm's slant was held and a wrist bent 84 to 97 degrees mid-unfold), it had the mage's and the ranger's
  // elbows hang straight under their hands as the packet came up, to spare the wrists what the next four frames
  // bent them by anyway, then swing 46 degrees out as it was stood up, 9 cm more in a frame than the one before)
  roll: 0.5,
  // (where each elbow would rather be: this far round the line from its shoulder to its wrist (rad), from
  // straight under that line as his eyes see it out to the arm's own side, down and out beside the sheet; and what
  // that's worth in the elbow's choice, in degrees of the arm's ranges passed from there to the far side of its
  // circle. An angle on the circle, where the arm's ranges leave an elbow room the whole way from the packet's
  // coming up to the sheet's lying flat (`lab ui --states villageMapElbows` maps that room frame by frame): as a
  // way in the eyes' space ([-0.75, -1, 0.15]) it came out 24 degrees round with his hands low on the packet and
  // 67 with them apart, in and out of that room. Each frame's elbow is solved afresh (`holdWith`). Worth the arm
  // solve's own 8, the mage's and the ranger's elbows rose in before the chest as their hands turned with the
  // leaves, and for some nine frames of the unfolding both forearms lay across the frame's foot over the sheet's
  // lower third, then jumped back out in one (from the owner: "ensure no slop like this, just for few frames but
  // annoying"). No weight cured it: worth 40 while the packet came up and 100 from the sheet's being drawn apart
  // on, each elbow was seen 22 cm inside its wrist for a dozen frames, then 50 cm back out in one; at 200 they
  // jumped 17 cm as the map went; at 400 the ranger's wrists were bent 63 degrees to their sides (30 their range).
  // The fault was the palm's slant: `eased`. The fighter's elbows have nowhere else to be, his arms all but at
  // their reach)
  swivel: 0.96, keep: 100,
  // (how far back from `roll` the palm's slant on the sheet may be eased while its leaf is turned edge on to his
  // eyes (rad; none once the leaf lies flat): `holdWith`)
  eased: 0.5,
});
/** what his right hand's hold has over his left's: lean (rad), in from its end (a share of a leaf) and up (m), and
 *  its thumb's way out (rad).
 *  Two hands never hold alike: held as mirror images the thumbs stood as two pegs, and with a quarter of this
 *  between them a review still read "exact mirror images". The right is the lower and the more upright, its thumb
 *  laid further across; both stand as far out from their ends, the heel of each beside the sheet */
const UNEVEN = tunable('mapUneven', { lean: -0.1, in: 0, up: -0.03, splay: -0.1 });
/** how far both arms swing down at the shoulders, about his eyes' left-right line, to take what he holds out of his
 *  sight before it's put away, and to bring it back up after (rad): both arms turned alike about the one line
 *  through his shoulders, so a two-hander's grip moves whole, as a weapon is lowered. It starts slowly and falls
 *  faster, as an arm let drop does (`ease`, the power of the lowering's share), and is down by `down` of its time,
 *  held there out of sight till what he holds is put away: what's seen of it is its start, which an even swing
 *  passed in a tenth of a second where a little of it takes the weapon out of sight (the fighter's axe, close to his
 *  eyes, gone at 0.25 rad of 1.6; from the review: "the axe vanishes on opening and snaps into view on closing").
 *  Going back it's the same run backwards: up quickly from below, slowing as it comes into sight. `lab ui --states
 *  villageMapSwap` reads what he holds out of the frame as it's put away and as it comes back, and how long it's seen
 *  moving (its canary: none of the swing, put away where his arms stood). **Its head leads it down**: before his arms
 *  fall his wrists tip it forward (`tip`, rad: a wrist's throw from cocked back to its little finger's side) while
 *  his arms lift a little (`lift`, rad, at the shoulders, against the swing), both about the same line and done by
 *  `lead` of the lowering's time, so what he holds turns over in his sight, its head away from his eyes, his hand
 *  coming up into view under it, and his arms then take it down; coming back his hands bring it up turned over,
 *  a little high, and its head rights itself as they settle. Turned at the shoulders alone the review saw the axe
 *  "on a straight vertical rail"; tipped 0.6 rad as slowly as the arms fell, two more saw no difference on the axes:
 *  his hand is under the frame's foot at rest, so the head was cut by it before the tip had come to much. His
 *  elbows opened with the tip instead of the lift, his hands dropped and the axe was gone in 7 frames. `lead` 0 is
 *  none of it, the lab's canary. A two-hander's lower hand is carried with the haft (`lowerTwoHanded`; `carry` 0,
 *  the lab's canary, leaves it to its own arm's turns, off the haft) */
const LOWER = tunable('mapLower', { swing: 1.6, ease: 3, down: 0.85, lift: 0.35, tip: 0.8, lead: 0.45, carry: 1 });

let held: MapLeaves | null = null;
/** what he held in his hands, put out of sight while he holds the map */
const putAway = new Set<Node>();

/** What the map's module says of the sheet this frame: in his hands (`state`), or not (null). */
export function holdMap(state: MapLeaves | null): void {
  if (held && !state) letGo();
  held = state;
}

/** The hook `model`'s pose calls over its own arms while the map is in his hands (`AnimState.over`), if it is and he
 *  has hands to hold it. */
export function mapPoseOf(model: Model): (() => void) | undefined {
  const state = held;
  if (!state || !model.joints || !model.hands) return undefined;
  return () => poseHolding(model, state);
}

/** Whether his hands are emptied for the map: what he held is out of sight, and lights nothing meanwhile. */
export const handsEmptied = (): boolean => putAway.size > 0;

/** The sheet out of sight, and what he held back in his hands. */
function letGo(): void {
  handBack();
  noHandsBefore();
  seeArmsCloser(null);
  putLeavesAway();
}

/** What he held back in his hands. */
function handBack(): void {
  for (const thing of putAway) thing.visible = true;
  putAway.clear();
}

const _side = new Vec3(), _parentTurn = new Quat(), _swing = new Quat(), _rotation = new Mat4();
/** each arm swung down (left, right): its shoulder's turn and its wrist's */
interface Lowered { shoulder: Quat; wrist: Quat }
const lowered: Lowered[] = [{ shoulder: new Quat(), wrist: new Quat() }, { shoulder: new Quat(), wrist: new Quat() }];

/** How far down his arms have swung (0..1) at `share` of the lowering's time, eased in. */
function swungAt(share: number): number {
  const down = Math.min(1, share / LOWER.down);
  return down ** LOWER.ease;
}

/** How far his arms have lifted and his wrists tipped (0..1) at `share` of the lowering's time: done by `lead` of
 *  it, eased at both ends; none with no lead. */
function ledAt(share: number): number {
  if (LOWER.lead <= 0) return 0;
  const led = Math.min(1, share / LOWER.lead);
  return led * led * (3 - 2 * led);
}

/** `joint`'s turn turned `angle` about the left-right line of his eyes' `space`, in its parent's frame as posed. */
function turnedAbout(joint: Node, space: Node, angle: number, into: Quat): Quat {
  _parentTurn.setFromRotationMatrix(_rotation.extractRotation(joint.parent!.matrixWorld)).invert();
  _side.set(1, 0, 0).transformDirection(space.matrixWorld).applyQuaternion(_parentTurn);
  _swing.setFromAxisAngle(_side, angle);
  return into.copy(joint.quaternion).premultiply(_swing);
}

/** Each arm swung down at `share` of the lowering's time (`LOWER`), about the left-right line of his eyes' `space`
 *  (left, right): its shoulder turned (up a little by the lift, then down) and its wrist tipped, the arms
 *  themselves left as they are; null with none of the swing. The shoulder's turn is about that line and leaves the
 *  line where it was, so the wrist's turn about it is read in its parent's frame as the pose has it. */
function loweredTurns(model: Model, space: Node, share: number): Lowered[] | null {
  if (share <= 0) return null;
  const swung = swungAt(share), led = ledAt(share);
  const joints = model.joints!;
  const arms = [[joints.shoulderL, joints.handL], [joints.shoulderR, joints.handR]];
  arms.forEach(([shoulder, wrist], index) => {
    turnedAbout(shoulder, space, LOWER.lift * led - LOWER.swing * swung, lowered[index].shoulder);
    turnedAbout(wrist, space, -LOWER.tip * led, lowered[index].wrist);
  });
  return lowered;
}

/** `down`'s turns on an arm's joints. */
function lower(shoulder: Node, wrist: Node, down: Lowered): void {
  shoulder.quaternion.copy(down.shoulder);
  wrist.quaternion.copy(down.wrist);
}

const _onRight = new Mat4(), _lowerAt = new Vec3(), _lowerTurn = new Quat(), _lowerScale = new Vec3();
const _elbowWay = new Vec3(), _elbowAt = new Vec3();

/** A two-hander held in both hands swung down (`down`, his arms' turns so): the right arm takes it down and the left
 *  hand goes with the haft, kept where it stood on the right hand's frame in the class's own pose and solved there
 *  by the arm's IK, as a person's lower hand follows the haft when the head is let fall forward. Each arm turned at
 *  its own joints, the haft (in the right hand) turned about the right arm's and the left hand about the left's, and
 *  slid 10 cm along it (`lab ui --states villageMapSwap` reads it). Solved over the warrior's own solve of that arm,
 *  it's kept out of its memory (`remember`): his next frame's solve started from this one's elbow and fell 2 cm
 *  short of the haft. Once what he held is put away, there's no haft to hold, and the arm swings as the other does. */
function lowerTwoHanded(model: Model, down: Lowered[]): void {
  const joints = model.joints!;
  joints.shoulderL.updateMatrixWorld(true);
  joints.shoulderR.updateMatrixWorld(true);
  _onRight.copy(joints.handR.matrixWorld).invert().multiply(joints.handL.matrixWorld);
  lower(joints.shoulderL, joints.handL, down[0]);
  lower(joints.shoulderR, joints.handR, down[1]);
  joints.shoulderL.updateMatrixWorld(true);
  joints.shoulderR.updateMatrixWorld(true);
  // (the left elbow's way as its own turns leave it: where the solve would rather have it)
  joints.elbowL.getWorldPosition(_elbowAt);
  joints.shoulderL.getWorldPosition(_elbowWay);
  _elbowWay.subVectors(_elbowAt, _elbowWay).normalize();
  _onRight.premultiply(joints.handR.matrixWorld).decompose(_lowerAt, _lowerTurn, _lowerScale);
  solveArm(joints, true, {
    wrist: _lowerAt, hand: _lowerTurn, pole: _elbowWay, shoulder: joints.shoulderL.position, free: true,
    remember: false,
  });
}

/** Everything in his hands but the hands themselves out of sight. */
function emptyHands(model: Model): void {
  const { handL, handR } = model.joints!;
  const hands = [model.hands!.L.vis, model.hands!.R.vis];
  for (const joint of [handL, handR]) {
    for (const thing of joint.children) {
      if (hands.includes(thing) || !thing.visible) continue;
      thing.visible = false;
      putAway.add(thing);
    }
  }
}

/** A hand's hold on the sheet (the eyes' space): where its side edge lies in the web of the hand, how far its leaf
 *  is turned there (rad, its far edge away) and leant back (rad, its top away), how far its fingers lean in from
 *  upright up the leaf's back, and how far its thumb lies out from its fingers' way (rad). */
interface Hold {
  at: Vec3;
  turn: number;
  tip: number;
  lean: number;
  splay: number;
}

/** Both hands' holds this frame, and how far the arms have left the class's own pose. */
interface Holds {
  left: Hold;
  right: Hold;
  weight: number;
}

const _held = new Vec3(), _from = new Vec3(), _along = new Vec3(), _under = new Vec3(), _aside = new Vec3();
const _own = new Vec3();
/** each arm's hold as last posed, for the lab's map of it (tools/lab/page/uiVillageMapSwivel.ts): its palm's slant
 *  on the sheet (rad, towards the sheet's middle) and where its elbow would rather point (the world) */
export const MAP_ARMS = { left: { slant: 0, pole: new Vec3() }, right: { slant: 0, pole: new Vec3() } };
/** an arm that remembers no solve before */
const NOTHING: ArmMemory = {};

const _at = new Vec3();
const smooth = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const lerp = (from: number, to: number, share: number): number => from + (to - from) * share;

/** How far ahead of the eyes a sheet `wide` of the window's width is held: as wide in the hands as `HELD_WIDE` where
 *  that's within reach. */
function aheadFor(wide: number): number {
  const across = fromScreen([1, 0, 1], _at).x;
  return Math.min(AHEAD[1], Math.max(AHEAD[0], HELD_WIDE / (2 * wide * across)));
}

/** Whether a sheet `wide` of the window's width can be held in his hands in this view: wide enough at the
 *  farthest it's held. */
export function mapHoldable(wide: number): boolean {
  const across = fromScreen([1, 0, 1], _at).x;
  return 2 * wide * across * AHEAD[1] >= HELD_LEAST;
}

/** How much closer he sees the sheet, his hands and his arms as he brings the map closer: as many times as the flat one, about
 *  the same place. He holds it as he does whole: nothing of him is posed for it. From the owner: "bug, hands sync in 1st
 *  person, when zooming" (the sheet was left where it lay whole and the flat one grew over his hands), and of the sheet
 *  brought nearer his eyes instead, up to 1.4 times, his arms solved for it anew and his hands going out with its ends past
 *  that: "hands/arms should not get smaller as I zoom in", "forearms cannot bend when I zoom in, they have no joins". */
function closerOf({ view, wide, tall }: MapLeaves): Closer {
  if (!HELD_CLOSER.follows) return AS_THEY_ARE;
  const { zoom, x, y } = view, aside = (zoom - 1) / 2;
  return { times: zoom, across: 2 * wide * (x + aside), up: -2 * tall * (y + aside) };
}

/** The hands' holds on the sheet as it `lies`: each on its own end's side, by the fold across, in from the edge
 *  along its leaf and turned with it, leant in more the further apart the two are drawn. */
function holdsOn(lies: LaidLeaves, state: MapLeaves, holds: Holds): Holds {
  const { fold } = lies, last = fold.turns.length - 1;
  const apart = smooth(fold.opened[0]);
  const keyed = (keys: number[]): number => lerp(keys[0], keys[1], apart);
  const inFrom = keyed(HOLD.in) * lies.leaf, inRight = inFrom + UNEVEN.in * lies.leaf * apart;
  const up = keyed(HOLD.up) * lies.half;
  const { left, right } = holds;
  left.tip = right.tip = fold.lean;
  left.turn = fold.turns[0] * HOLD.turned;
  leafPoint(lies, 0, inFrom, up, left.at);
  right.turn = fold.turns[last] * HOLD.turned;
  leafPoint(lies, last, lies.leaf - inRight, up + UNEVEN.up * apart, right.at);
  left.lean = keyed(HOLD.lean);
  left.splay = keyed(HOLD.splay);
  right.lean = left.lean + UNEVEN.lean * apart;
  right.splay = left.splay + UNEVEN.splay * apart;
  holds.weight = state.fade ?? fold.stowed;
  return holds;
}

/** A hand's grip on the sheet in the world's metres. */
interface Grip {
  board: number;
  end: number;
}
const gripNow: Grip = { board: 0, end: 0 };

/** `hand`'s grip on the sheet, sized by it: `scale` the model's own. */
function gripOf(hand: Hand, scale: number): Grip {
  const size = hand.vis.scale.x * scale;
  let stoutest = 0;
  for (const finger of hand.f) stoutest = Math.max(stoutest, finger.r);
  gripNow.board = GRIP.over * stoutest * size;
  gripNow.end = GRIP.end * size;
  return gripNow;
}

const _fingers = new Vec3(), _palm = new Vec3(), _across = new Vec3(), _back = new Vec3(), _down = new Vec3();
const _wrist = new Vec3(), _pole = new Vec3(), _turn = new Quat(), _basis = new Mat4();
const _was = [new Quat(), new Quat(), new Quat()];

/** `way` leant back with the sheet, its top away by `tip` rad. */
function tipBack(way: Vec3, tip: number): void {
  const up = way.y, near = way.z;
  way.y = up * Math.cos(tip) + near * Math.sin(tip);
  way.z = near * Math.cos(tip) - up * Math.sin(tip);
}

/** The hand's own frame for a `palm` (its length back from the fingers `_fingers`, its back away from the palm's
 *  way) into `_turn`, and the wrist that puts the sheet's edge at `held` in it into `_wrist`. */
function seatHand(palm: Vec3, held: Vec3, reach: number, grip: Grip): void {
  _down.copy(_fingers).negate();
  _back.copy(palm).negate().addScaledVector(_down, palm.dot(_down)).normalize();
  _across.crossVectors(_down, _back);
  _turn.setFromRotationMatrix(_basis.makeBasis(_across, _down, _back));
  _wrist.copy(held).addScaledVector(_across, -reach).addScaledVector(_fingers, -grip.end);
  _wrist.addScaledVector(palm, -grip.board);
}

/** Where an elbow would rather point from its `shoulder` (the world), into `_pole`: `HOLD.swivel` round the line
 *  from the shoulder to the `wrist`, from straight under that line as his eyes see it (`space`) out to the arm's
 *  own side. */
function poleFor(shoulder: Node, wrist: Vec3, space: Node, side: number): void {
  shoulder.parent!.localToWorld(_from.copy(shoulder.position));
  _along.copy(wrist).sub(_from).normalize();
  _under.set(0, -1, 0).transformDirection(space.matrixWorld);
  _under.addScaledVector(_along, -_under.dot(_along)).normalize();
  _aside.crossVectors(_along, _under);
  if (_aside.dot(_own.set(-side, 0, 0).transformDirection(space.matrixWorld)) < 0) _aside.negate();
  _pole.copy(_under).multiplyScalar(Math.cos(HOLD.swivel)).addScaledVector(_aside, Math.sin(HOLD.swivel));
}

/** One arm taken to its `hold` on the sheet (the eyes' space of `space`), by `weight` of the way from the class's own
 *  pose, or from it swung down (`down`, its joints' turns so), its hand pinching the sheet there. The hold is
 *  solved from the class's own pose either way: solved from the arm swung down, it was turned another way. */
function holdWith(model: Model, space: Node, left: boolean, hold: Hold, weight: number, down: Lowered | null): void {
  const joints = model.joints!, hand: Hand = left ? model.hands!.L : model.hands!.R;
  const shoulder = left ? joints.shoulderL : joints.shoulderR;
  const elbow = left ? joints.elbowL : joints.elbowR, wrist = left ? joints.handL : joints.handR;
  if (weight <= 0) {
    if (down) lower(shoulder, wrist, down);
    return;
  }
  const side = left ? 1 : -1, scale = model.root.scale.x, grip = gripOf(hand, scale);
  // (the fingers up the leaf's back, leant in along it, the palm to its back: to the eyes once it lies flat)
  const across = side * Math.sin(hold.lean), turned = Math.cos(hold.turn), away = Math.sin(hold.turn);
  _fingers.set(across * turned, Math.cos(hold.lean), -across * away);
  _palm.set(away, 0, turned);
  tipBack(_fingers, hold.tip);
  tipBack(_palm, hold.tip);
  _fingers.transformDirection(space.matrixWorld);
  _palm.transformDirection(space.matrixWorld);
  // (the wrist where the hold puts the sheet's lower edge in the hand: `grip.end` down it at the thumb's root, where
  // the thumb goes round it, so its pad lies on the paper and the heel of the hand below it)
  const reach = hand.thumb.j[0].position.x * hand.vis.scale.x * scale;
  space.localToWorld(_held.copy(hold.at));
  // (the palm's slant on the sheet, about the fingers' way through the edge it holds: `HOLD.roll` with the leaf
  // flat, and while the leaf is turned, anywhere from there back by `HOLD.eased` (to none: the palm flat on the
  // leaf), the arm's solve choosing it with the elbow. A hand's hold on a sheet's edge leaves it that turn: the
  // sheet slants in it. Held at `HOLD.roll` throughout, the places round its circle an elbow could be within the
  // arm's ranges parted in two as the leaves were drawn apart: in under the sheet alone while they were still
  // turned (the ranger's, frames 46 to 52 of the map's coming), out beside it alone from frame 64, and no place
  // between that both had. So whatever the elbow's own place was worth, it jumped 50 cm from one to the other,
  // and for a dozen frames before each forearm ran in under the sheet along the screen's foot, its wrist bent 60
  // degrees (from the owner, of his gloved hand there: "can you see this ? lol"). Eased, the room out beside the
  // sheet is there from the first frame the hold stands to the last, 45 to 60 degrees round, and the elbow stays
  // in it: 13 cm out from its wrist at the least, no jump, no range passed, on every hero
  // (tools/lab/page/uiVillageMapSwivel.ts maps it))
  const free = 0.5 * HOLD.eased * Math.abs(Math.sin(hold.turn));
  const slant = side * (HOLD.roll - free);
  seatHand(_palm.applyAxisAngle(_fingers, slant), _held, reach, grip);
  poleFor(shoulder, _wrist, space, side);
  _was[0].copy(shoulder.quaternion);
  _was[1].copy(elbow.quaternion);
  _was[2].copy(wrist.quaternion);
  const turns = free > 0 ? { axis: _fingers, range: free, at: _held } : undefined;
  const goal = { wrist: _wrist, hand: _turn, pole: _pole, shoulder: shoulder.position, free: true, roll: turns };
  // (solved afresh, the arm remembering no elbow before: a solve looks round its last elbow alone while the
  // ranges hold there, and as his hands rose with the packet the elbow stayed where it had been, inside them)
  const own = remembered(shoulder);
  recall(shoulder, NOTHING);
  const fit = solveArm(joints, left, { ...goal, glide: 1, keep: HOLD.keep });
  recall(shoulder, own);
  const said = left ? MAP_ARMS.left : MAP_ARMS.right;
  said.slant = side * (slant + fit.roll);
  said.pole.copy(_pole);
  if (weight > 0.3) holdSheet(hand, grip.board / scale, GRIP.thick / scale, hold.splay, slant + fit.roll);
  if (weight >= 1) return;
  if (down) {
    _was[0].copy(down.shoulder);
    _was[2].copy(down.wrist);
  }
  shoulder.quaternion.copy(_was[0].slerp(shoulder.quaternion, weight));
  elbow.quaternion.copy(_was[1].slerp(elbow.quaternion, weight));
  wrist.quaternion.copy(_was[2].slerp(wrist.quaternion, weight));
}

const holdsNow: Holds = {
  left: { at: new Vec3(), turn: 0, tip: 0, lean: 0, splay: 0 },
  right: { at: new Vec3(), turn: 0, tip: 0, lean: 0, splay: 0 },
  weight: 0,
};

/** `model` posed holding the map as `state` has it: the sheet stood in his view, his hands emptied and his arms taken
 *  to it. Called from his own pose, once his arms and hands are posed. */
function poseHolding(model: Model, state: MapLeaves): void {
  const root = model.root, joints = model.joints!;
  const space = leavesNode(state.paper);
  if (space.parent !== root) root.add(space);
  root.updateMatrixWorld(true);
  eyesSpace(root, joints.neck, space);
  const closer = closerOf(state);
  seeArmsCloser(closer);
  const ahead = aheadFor(state.wide);
  const lies = layLeaves({ ...state, view: WHOLE }, fromScreen, ahead, armsLayerOf(model), true);
  space.updateMatrixWorld(true);
  const holds = holdsOn(lies, state, holdsNow);
  const down = loweredTurns(model, space, state.lowered);
  if (state.emptied) emptyHands(model);
  else handBack();
  if (down && holds.weight <= 0 && !state.emptied && LOWER.carry && model.lowerGrip?.held) {
    lowerTwoHanded(model, down);
    return;
  }
  holdWith(model, space, true, holds.left, holds.weight, down?.[0] ?? null);
  holdWith(model, space, false, holds.right, holds.weight, down?.[1] ?? null);
  // (told apart from the flat map only while that's over them)
  if (state.view.zoom > 1) handsBefore(model, ahead);
  else noHandsBefore();
}
