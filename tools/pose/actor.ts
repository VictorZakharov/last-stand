// A hero alone, taken through a motion: his model posed by its own code (standing, sitting down), his arms, back and
// gear laid over it from the motion's keys (`AnimState.over`, where the game lays its own).
import { Mat4, Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import {
  bodyShape, breaches, measureBody, overlaps, wristAngles, wristTurn, type BodyShape, type Limb, shoulderAngles,
} from '../../src/entities/models/anatomy.ts';
import { buildModel } from '../../src/entities/models/index.ts';
import type { AnimState, Gear, Model, SitState } from '../../src/types.ts';
import { armJoints, handTwist, setArm, solveArm, vectorOf, type ArmAngles, type Solved } from './arm.ts';
import {
  flippedAt, followsAt, nearOf, stretchesHeld, takesOf, wayAt, withHaft, type Stretch,
} from './kept.ts';
import { stand, type Stance } from '../../src/entities/models/stance.ts';
import type { Hand } from '../../src/entities/models/hands.ts';
import { HoldOn, keepOut } from './holdOn.ts';
import { turnHook } from '../../src/entities/models/beltHook.ts';
import type { OnBelt } from '../../src/entities/sitMotions.ts';
import type { ArmKey, Motion, Place } from './motion.ts';
import { smooth } from '../../src/util.ts';
import type { Sample, Way } from './flow.ts';
import {
  armOnly, barOf, beltShape, clearOfSeat, depthInBody, depthInLimb, depthInSeat, depthInSolids, pointsOver, throughFace,
} from './touch.ts';
import { alignTurns, between, listAt, numberAt, swingAt, type Key } from './tracks.ts';

const STEP = 1 / 60;
/** how deep a piece is in something before it's counted as in it (m) */
const IN_IT = 0.02;
const RAD = Math.PI / 180;
const DOWN = new Vec3(0, -1, 0);
/** how far past its stop a joint is let go unsaid (degrees) */
const PAST = 5;
/** how long he stands before the motion, for his gear and his clothes to settle, and an archer to put back the arrow on
 *  his string (s) */
export const SETTLES = 3;
/** how long his fingers take to open and to close (s) */
const FINGERS = 0.22;
/** how far his fist opens for a piece to swing in it, and closes on a shield's rim (0 to 1) */
const LOOSE = 0.35;
/** his left arm is solved to a two-hander's haft so often while it's on it (s) */
const HAFT_EVERY = 0.15;
/** how far apart his hands are on each two-hander (m) */
const APART: Record<string, number> = { Greatsword: 0.19, Greataxe: 0.24, Maul: 0.24 };
/** what each two-hander weighs (kg; from the owner: 20, then "maybe make it 10kg"), and how far from his grip its
 *  weight is (m) */
const HEFT: Record<string, { weighs: number; out: number }> = {
  Greatsword: { weighs: 10, out: 0.33 }, Greataxe: { weighs: 10, out: 0.74 }, Maul: { weighs: 10, out: 0.83 },
};
/** a two-handed sword's hilt ends so far up from his grip, a fist's half width below its guard (m): past it, blade */
const HILT_TOP = 0.06;
const ON_RIM = 0.6;
/** his palm in the drawn hand's frame */
const PALM = new Mat4().makeTranslation(0, -0.08, 0);
/** how many of a piece's points an arm is solved with */
const SOLVED_WITH = 70;
/** how much higher his fist lets go of what he lays down (m): his fingers are under it */
const LETS_GO = 0.03;
/** the hips' pivot over a seat's top, and by the ground (`SEAT` in world/seatKit.ts); his feet ahead of it (m) */
export const HIP_OVER = 0.11;
/** Hip and foot placement for a ground pose. */
export const GROUND = { hip: 0.13, foot: 0.62 };
/** Foot offset for a seated pose. */
export const SEATED_FOOT = 0.45;

type Side = 'L' | 'R';

/** Whether what's put at `place` goes with his body from then on. */
const onBody = (place: Place): boolean => !!place.chest || !!place.belt || !!place.hook;

/** A piece of his gear: its node, the hand that holds it and how it sits in the drawn hand. */
interface Piece {
  name: 'weapon' | 'offhand';
  side: Side;
  node: Node;
  /** its parts as he held it: his gear says he holds nothing from then on, so his body poses with free hands */
  parts: { node: Node; at: Vec3; turn: Quat }[];
  inHand: Mat4;
  /** where his hand had it last (world): what it drops from, his hand open and gone */
  held: Mat4;
  /** every stretch of the motion his fist is on it */
  gripped: Stretch[];
  /** the way its front went as he laid it: on whichever flat was nearer */
  front: Vec3;
  /** and the way it pointed */
  up: Vec3;
  /** its place on his belt, a short weapon's */
  belt?: OnBelt;
  /** how deep each limb of the arm that holds it is in it as he stands: a shield's strapped to it */
  strapped: Map<string, number>;
  /** what's furthest from its grip, for what it lies on and what it passes through (its own frame) */
  corners: Vec3[];
}

/** An arm as a pose has it: the shoulder's turn and the elbow's (four numbers each), the wrist's three angles. */
type ArmPose = number[];

/** Where a joint or a piece is, the way it points (its own +y), and where that is in his chest's frame. */
export interface Spot { at: number[]; points: number[]; chest: number[] }

/** Where his drawn hands (left, right), his pieces, his chest and his hips are at a frame (world). */
export interface Drawn { hands: Vec3[]; pieces: PlaceNow[]; chest: PlaceNow; hips: PlaceNow }
/** Position and rotation sampled at the current time. */
export interface PlaceNow { at: Vec3; turn: Quat }

/** One of his pieces as a frame has it: where (world, seven numbers: a place and a turn), the drawn hand that holds it,
 *  the place it's at or on its way to, and how high its lowest point is (m). */
export interface LaidPiece { at: number[]; drawn: number[]; where: string; low: number; corners: Vec3[] }

/** All that a frame of the motion lays over his body's own pose, for the game to lay it (bake.ts). */
export interface Laid {
  elbows: Record<Side, Vec3>;
  sat: number;
  back: number[];
  stance: number[];
  arms: Record<Side, number[]>;
  fists: Record<Side, number>;
  onHaft: number;
  handL: number[];
  /** how far each empty hand is at rest on his leg, and that thigh as the drawn hand sees it */
  onLeg: Record<Side, { share: number; hand: number[]; thigh: number[] }>;
  chest: number[];
  hips: number[];
  /** where each piece's hook on his belt is, and how far up the piece from its grip it hangs */
  rings: (number[] | null)[];
  hangs: (number | null)[];
  pieces: Partial<Record<'weapon' | 'offhand', LaidPiece>>;
}

/** how deep a piece went into something at worst and when (m, s), and each stretch of time it was past `IN_IT` */
export interface Into { piece: string; what: string; depth: number; at: number; spans: [number, number][] }

/** what's read off a motion as it plays */
export interface Read {
  solved: { side: Side; at: number; to: string; arm: Solved }[];
  /** the deepest each piece went into the ground, the seat or his body, and when (m, s), by what it was in */
  into: Record<string, Into>;
  /** how twisted each hand was on its arm at worst, and when; and as he stands */
  twist: Record<string, { most: number; at: number; stood: number }>;
  /** how high each upper arm was raised from hanging at most (degrees), and when, but over his shoulder */
  raised: Record<string, { most: number; at: number }>;
  /** how far each fist was turned from what it held at most (degrees), and what a two-hander asked
   *  of his hands (N m) */
  hold: Record<string, { most: number; at: number }>;
  load: Record<string, { most: number; at: number }>;
  /** each joint that went past its stop: how far (degrees), and when it was worst */
  joints: Record<string, { most: number; at: number }>;
  /** each piece, step by step */
  moves: Record<string, Sample[]>;
  /** and each of his drawn hands */
  hands: Record<Side, { t: number; at: Way }[]>;
}

/** A hero posed from the studio’s motion tracks. */
export class Actor {
  readonly model: Model;
  readonly read: Read = {
    solved: [], into: {}, twist: {}, raised: {}, hold: {}, load: {}, moves: {}, joints: {}, hands: { L: [], R: [] },
  };
  private pieces: Piece[] = [];
  private fists: Record<Side, Map<Node, Quat>> = { L: new Map(), R: new Map() };
  private stood: Record<Side, ArmPose> = { L: [], R: [] };
  /** each arm key's arm once it's solved, by its place in the list */
  private readonly solved: Record<Side, (ArmPose | undefined)[]> = { L: [], R: [] };
  private readonly angles: Record<Side, (ArmAngles | undefined)[]> = { L: [], R: [] };
  private clock = 1;
  private readonly shape: BodyShape;
  /** his belt, where something goes onto it */
  private readonly belt: BodyShape;
  /** an archer's quiver, on his back */
  private readonly quiver: Limb | null;
  /** a two-hander as his left hand has it (its own frame) */
  private second: Mat4 | null = null;

  /** what this frame laid over his body: his back (degrees), his feet and hips, how far each fist is closed */
  private readonly laid = { back: [0, 0, 0], stance: [0, 0, 0, 0, 0, 0], fists: { L: 0, R: 0 } };
  private now = 0;

  /** each hand on what it's kept on, moment after moment */
  private readonly holds: Record<Side, HoldOn>;

  readonly motion: Motion;

  constructor(told: Motion) {
    const motion = told.both ? { ...told, armL: withHaft(told.armL ?? [], told.both, HAFT_EVERY) } : told;
    this.motion = motion;
    this.model = buildModel(motion.hero);
    this.model.root.scale.setScalar(1);
    this.model.setGear?.(gearOf(motion, true));
    for (let t = 0; t < SETTLES; t += STEP) this.animate(null);
    this.model.root.updateMatrixWorld(true);
    this.hold();
    const joints = this.model.joints!;
    this.holds = { L: new HoldOn(joints, true, this.drawn('L')), R: new HoldOn(joints, false, this.drawn('R')) };
    this.shape = bodyShape(joints, { L: this.drawn('L'), R: this.drawn('R') });
    const hangs = Object.values(motion.places).some(({ hook }) => hook);
    this.belt = beltShape(joints, hangs ? motion.hero : '');
    const quiver = this.model.root.getObjectByName('quiver');
    this.quiver = quiver ? barOf(quiver, 'quiver') : null;
    for (const piece of this.pieces) {
      const points = worldOf(piece);
      for (const limb of this.shape.limbs) piece.strapped.set(limb.name, depthInLimb(points, limb));
    }
    this.model.setGear?.(gearOf(motion, false));
  }

  /** What he holds, taken as he stands: each piece in its hand, each fist, each arm. */
  private hold(): void {
    const { model, motion } = this;
    const weapon = motion.weapon ? model.tip?.parent : null;
    const other = model.stows?.().find(({ node, left }) => left && node !== weapon)?.node;
    const offhand = motion.shield || motion.offWeapon ? other : null;
    if (weapon) this.pieces.push(this.pieceOf('weapon', weapon, motion.hero === 'ranger' ? 'L' : 'R'));
    if (offhand) this.pieces.push(this.pieceOf('offhand', offhand, 'L'));
    if (weapon && motion.hero === 'warrior' && motion.twoHanded) {
      // (his left fist as his right one, mirrored, nearer the butt)
      const [held] = this.pieces;
      this.second = MIRROR.clone().multiply(held.inHand).multiply(MIRROR);
    }
    for (const side of ['L', 'R'] as const) {
      this.drawn(side).traverse((bone) => { this.fists[side].set(bone, bone.quaternion.clone()); });
      this.stood[side] = this.armNow(side);
    }
    if (this.second) this.closeAsRight();
  }

  /** His left fist made his right one's mirror image: it hangs open as he stands, the haft in his right alone. */
  private closeAsRight(): void {
    const bonesOf = ({ vis, f, thumb }: Hand) => [vis, ...thumb.j, ...f.flatMap(({ j }) => j)];
    const right = bonesOf(this.model.hands!.R);
    bonesOf(this.model.hands!.L).forEach((bone, k) => {
      const { x, y, z, w } = this.fists.R.get(right[k])!;
      this.fists.L.set(bone, new Quat(x, -y, -z, w));
    });
  }

  private pieceOf(name: Piece['name'], node: Node, side: Side): Piece {
    const parts: Piece['parts'] = [];
    node.traverseVisible((part) => {
      parts.push({ node: part, at: part.position.clone(), turn: part.quaternion.clone() });
    });
    const inHand = this.drawn(side).matrixWorld.clone().invert().multiply(node.matrixWorld);
    const held = node.matrixWorld.clone();
    const corners = pointsOver(node);
    const strapped = new Map<string, number>();
    const { pieces, places, seconds } = this.motion;
    const gripped = stretchesHeld(pieces?.[name] ?? [], places, seconds);
    const ways = { front: new Vec3(), up: new Vec3(0, 1, 0) };
    const belt = this.model.stows?.().find((each) => each.node === node)?.belt;
    return { name, side, node, parts, inHand, held, gripped, corners, ...ways, strapped, belt };
  }

  private drawn(side: Side): Node {
    return this.model.hands![side].vis;
  }

  /** His arm as it is now. */
  private armNow(side: Side): ArmPose {
    const [shoulder, elbow, hand] = armJoints(this.model.joints!, side === 'L');
    const turn = hand.quaternion.clone().multiply(this.drawn(side).quaternion);
    const { pronation, flexion, radial } = wristAngles(turn, side === 'L');
    return [...shoulder.quaternion.toArray(), ...elbow.quaternion.toArray(), pronation, flexion, radial];
  }

  /** The motion from its start to `until` (s), `each` called after every `every`th step. */
  async play(until: number, every: number, each: (t: number) => Promise<void>): Promise<void> {
    const steps = Math.round(until / STEP);
    for (let k = 0; k <= steps; k++) {
      this.step(k * STEP);
      if (k % every === 0) await each(k * STEP);
    }
  }

  /** Every arm key that reaches somewhere solved, each on the body as it is at that moment. */
  solve(): void {
    const { armL = [], armR = [] } = this.motion;
    const arms = [...armL.map((key, k) => ({ key, k, side: 'L' as Side })),
      ...armR.map((key, k) => ({ key, k, side: 'R' as Side }))]
      .filter(({ key: [, to] }) => to !== 'stood' && to !== 'rest')
      .sort((a, b) => a.key[0] - b.key[0]);
    // (his left hand goes where his right one has the haft, so his right arm comes first)
    this.solveInTurn(arms.filter(({ key: [, to] }) => to !== 'haft'));
    this.solveInTurn(arms.filter(({ key: [, to] }) => to === 'haft'));
  }

  private solveInTurn(due: { key: Key<ArmKey>; k: number; side: Side }[]): void {
    const { seconds } = this.motion;
    for (let t = 0; t <= seconds && due.length; t += STEP) {
      this.step(t);
      while (due.length && due[0].key[0] <= t + STEP / 2) {
        const { key, k, side } = due.shift()!;
        this.solveKey(side, k, key);
      }
    }
  }

  private solveKey(side: Side, k: number, [at, to]: Key<ArmKey>): void {
    const j = this.model.joints!;
    const place = this.placeOf(to);
    const piece = this.pieces.find((each) => each.side === side) ?? this.pieces[0];
    const goal = to === 'haft' ? this.haftFor(piece, at) : this.goalOf(place, piece);
    const asked = !place.swings && !place.kept && (place.faces || place.on);
    const empty = place.rim ? this.rimOf(place.rim) : place.thigh !== undefined && this.onThigh(side, place.thigh);
    if (empty) goal.setPosition(empty.add(vectorOf(place.grip)));
    const grip = new Vec3();
    const turn = new Quat();
    goal.decompose(grip, turn, new Vec3());
    if (place.on) grip.y += LETS_GO;
    // (solved with his fist closed as it is while it carries: his open hand is turned otherwise on its joint)
    const drawn = this.drawn(side);
    drawn.quaternion.copy(this.fists[side].get(drawn)!);
    const before = this.angles[side].slice(0, k).findLast((angles) => angles);
    const laid = this.pieces.filter((each) => this.whereIs(each, at) !== 'hand')
      .flatMap((each) => outlineOf(each.corners).map((corner) => corner.clone().applyMatrix4(each.node.matrixWorld)));
    const hands = { L: this.drawn('L'), R: this.drawn('R') };
    // (his left hand holds a two-hander where it always does)
    const own = piece.side === side;
    const slides = own ? place.holds ?? 0 : 0;
    // (loose in his fist it's turned as it stands there, not as he held it: his fist goes to the point it's held by)
    if (place.swings && slides) grip.setFromMatrixPosition(goal.clone().multiply(slidBy(slides, piece)));
    const arm = solveArm(j, side === 'L', {
      inHand: empty ? PALM : this.inHandOf(side, piece).clone()
        .multiply(own && place.flipped ? OVER : ONE).multiply(slidBy(place.swings ? 0 : -slides, piece)),
      drawn,
      grip,
      points: place.round ? undefined : new Vec3(0, 1, 0).applyQuaternion(turn),
      faces: asked ? new Vec3(0, 0, 1).applyQuaternion(turn) : undefined,
      either: !place.faces,
      loose: !!place.swings,
      goesOn: to === 'haft' && this.motion.armL![k - 1]?.[1] === 'haft',
      slants: to === 'haft' || (own && !!place.kept),
      low: place.low || to === 'haft',
      rests: place.thigh === 1,
      // (swung to its place it isn't as his fist has it: a sword read so, through the log, pushed his arm 30 cm off)
      outline: empty || place.swings ? [] : outlineOf(piece.corners),
      depthOf: (points) => this.depthOf(points) + this.armDepth(side, piece, points, laid),
    }, hands, before, to === 'haft' ? [] : this.knownFor(side, to));
    setArm(j, side === 'L', arm.angles, drawn.quaternion);
    this.solved[side][k] = this.armNow(side);
    this.angles[side][k] = arm.angles;
    this.read.solved.push({ side, at, to: typeof to === 'string' ? to : 'a place', arm });
  }

  /** `piece` as his hand on that `side` has it: a two-hander is in both. */
  private inHandOf(side: Side, piece: Piece): Mat4 {
    return piece.side !== side && this.second ? this.second : piece.inHand;
  }

  /** How far his left hand is closed on a two-hander's haft at `t`. */
  private onHaft(t: number): number {
    const { both } = this.motion;
    return this.second && both?.length ? nearOf(both, t, FINGERS) : 0;
  }

  /** Where each of his hands is. */
  private readHands(t: number): void {
    for (const side of ['L', 'R'] as const) {
      const at = new Vec3().setFromMatrixPosition(this.drawn(side).matrixWorld).toArray() as unknown as Way;
      this.read.hands[side].push({ t, at });
    }
  }

  /** How far his left hand has slid from where it holds the haft, while it does. */
  private readHaft(t: number): void {
    if (!this.second || this.onHaft(t) < 1) return;
    const [weapon] = this.pieces;
    const held = this.drawn('L').matrixWorld.clone().multiply(this.second);
    const slid = new Vec3().setFromMatrixPosition(held);
    const off = slid.distanceTo(new Vec3().setFromMatrixPosition(this.haftFor(weapon, t)));
    this.keepDeepest('his left hand', 'off the haft', off, t);
  }

  /** How far his fist is from the piece it's kept on, while it stands or goes from one place to the next. */
  private readKept(piece: Piece, t: number): void {
    if (this.asCarried(piece, t) || nearOf(piece.gripped, t, 1) < 1) return;
    const off = this.fistOn(piece).distanceTo(this.heldPoint(piece, t));
    this.keepDeepest(`his hand ${piece.side}`, `off the ${piece.name} it's kept on`, off, t);
  }

  /** How far each upper arm is raised, but where he reaches over his shoulder for his back: an elbow above his
   *  shoulder to hold what's in front of him is a shoulder nobody rests. */
  private readRaised(t: number): void {
    for (const side of ['L', 'R'] as const) {
      const keys = (side === 'L' ? this.motion.armL : this.motion.armR) ?? [];
      const next = keys.findIndex(([at]) => at > t);
      const near = keys.slice(Math.max(0, next - 1), next + 1).map(([, to]) => to);
      const reaches = near.some((to) => to !== 'stood' && to !== 'rest' && onBody(this.placeOf(to)));
      if (next < 0 || reaches) continue;
      const [shoulder] = armJoints(this.model.joints!, side === 'L');
      const { elevation } = shoulderAngles(shoulder.quaternion, side === 'L');
      const worst = this.read.raised[side] ??= { most: 0, at: 0 };
      if (elevation > worst.most) Object.assign(worst, { most: elevation, at: t });
    }
  }

  /** The arms already solved to the place `to` on that `side`: a search from nothing can miss what it found before. */
  private knownFor(side: Side, to: ArmKey): ArmAngles[] {
    const keys = (side === 'L' ? this.motion.armL : this.motion.armR) ?? [];
    return this.angles[side].filter((angles, k): angles is ArmAngles => !!angles && keys[k][1] === to);
  }

  /** Where his joints and what he holds are now, by name (world, m; `in` his chest's frame too, as a `chest` place). */
  whereNow(): Record<string, Spot> {
    const j = this.model.joints!;
    const nodes: Record<string, Node> = {
      'chest': j.chest, 'head': j.head, 'hip R': j.thighR, 'knee R': j.kneeR, 'hip L': j.thighL, 'knee L': j.kneeL,
    };
    for (const side of ['R', 'L'] as const) {
      const [shoulder, elbow, hand] = armJoints(j, side === 'L');
      Object.assign(nodes, { [`shoulder ${side}`]: shoulder, [`elbow ${side}`]: elbow, [`hand ${side}`]: hand });
    }
    for (const { name, node } of this.pieces) nodes[name] = node;
    const chest = j.chest.matrixWorld.clone().invert();
    return Object.fromEntries(Object.entries(nodes).map(([name, { matrixWorld }]) => {
      const at = new Vec3().setFromMatrixPosition(matrixWorld);
      const points = new Vec3(0, 1, 0).transformDirection(matrixWorld);
      return [name, { at: at.toArray(), points: points.toArray(), chest: at.applyMatrix4(chest).toArray() }];
    }));
  }

  /** Where his drawn hands and his pieces are now (world), for the game's playing of it to be held to. */
  whereDrawn(): Drawn {
    const placeOf = (node: Node) => {
      const [at, turn] = [new Vec3(), new Quat()];
      node.matrixWorld.decompose(at, turn, new Vec3());
      return { at, turn };
    };
    return {
      hands: [placeOf(this.drawn('L')).at, placeOf(this.drawn('R')).at],
      pieces: this.pieces.map(({ node }) => placeOf(node)),
      chest: placeOf(this.model.joints!.chest),
      hips: placeOf(this.model.joints!.hips),
    };
  }

  /** This frame as the game is to lay it, `placeOf` a node's place and turn in the world. */
  laidNow(placeOf: (node: Node) => { at: Vec3; turn: Quat }): Laid {
    const j = this.model.joints!;
    const row = (node: Node) => {
      const { at, turn } = placeOf(node);
      return [...at.toArray(), ...turn.toArray()];
    };
    const arm = (side: Side) => {
      const [shoulder, elbow, hand] = armJoints(j, side === 'L');
      const turned = hand.quaternion.clone().multiply(this.drawn(side).quaternion);
      return [shoulder.quaternion, elbow.quaternion, turned].flatMap((turn) => turn.toArray());
    };
    const onLeg = (side: Side) => ({
      share: this.onLeg(side, this.now),
      hand: row(this.drawn(side)),
      thigh: row(side === 'L' ? j.thighL : j.thighR),
    });
    const pieces = this.pieces.map((piece) => {
      const low = footOf(piece.corners, piece.node.matrixWorld).y;
      const laid = {
        at: row(piece.node), drawn: row(this.drawn(piece.side)), where: this.whereIs(piece, this.now), low,
        corners: outlineOf(piece.corners).map((corner) => corner.clone().applyMatrix4(piece.node.matrixWorld)),
      };
      return [piece.name, laid];
    });
    return {
      sat: this.sitAt(this.now)?.w ?? 0,
      back: [...this.laid.back],
      stance: [...this.laid.stance],
      arms: { L: arm('L'), R: arm('R') },
      fists: { ...this.laid.fists },
      onHaft: this.onHaft(this.now),
      handL: row(this.drawn('L')),
      onLeg: { L: onLeg('L'), R: onLeg('R') },
      chest: row(j.chest),
      hips: row(j.hips),
      rings: this.pieces.map(({ belt }) => (
        belt ? [...belt.ring.getWorldPosition(new Vec3()).toArray(), 0, 0, 0, 1] : null)),
      hangs: this.pieces.map(({ belt }) => belt?.at ?? null),
      elbows: { L: placeOf(j.elbowL).at, R: placeOf(j.elbowR).at },
      pieces: Object.fromEntries(pieces),
    };
  }

  /** How deep `points` (world) are in the ground, the seat and his body, all told (m). */
  private depthOf(points: Vec3[]): number {
    if (!points.length) return 0;
    const under = Math.max(0, -Math.min(...points.map(({ y }) => y)));
    return under + depthInSeat(points, this.motion.seat) + depthInBody(points, this.model.joints!, this.shape).depth;
  }

  /** How deep his arm is in what it holds (`points`), more than it's strapped to it, and in what he has `laid` down. */
  private armDepth(side: Side, piece: Piece, points: Vec3[], laid: Vec3[]): number {
    return this.shape.limbs.filter(({ name }) => name.endsWith(` ${side}`) && !name.startsWith('hand'))
      .reduce((sum, limb) => {
        const own = Math.max(0, depthInLimb(points, limb) - piece.strapped.get(limb.name)!);
        return sum + own + depthInLimb(laid, limb);
      }, 0);
  }

  /** How far his hand is at rest on his thigh at `t`: 1 there, on its way from and to it a share. */
  private onLeg(side: Side, t: number): number {
    const keys = side === 'L' ? this.motion.armL : this.motion.armR;
    if (!keys?.length) return 0;
    // (a place said from his hip joint is only on its way by it: held to his thigh there, his hand strayed 11 cm in the
    // game)
    const rests = ([, to]: Key<ArmKey>) => (this.motion.places[to as string]?.thigh ? 1 : 0);
    const next = keys.findIndex(([at]) => at > t);
    if (next < 0) return rests(keys.at(-1)!);
    if (next === 0) return rests(keys[0]);
    const [from, to] = [keys[next - 1], keys[next]];
    // (near his leg alone: halfway to the ground, a hand still held to his knee took his elbow round the other way)
    const by = (t - from[0]) / (to[0] - from[0]);
    if (rests(from) && rests(to)) return 1;
    return smooth(Math.max(0, 2 * (rests(from) ? 1 - by : by) - 1)) * Math.max(rests(from), rests(to));
  }

  /** The top of his thigh on that `side`, `along` it to the knee. */
  private onThigh(side: Side, along: number): Vec3 {
    const j = this.model.joints!;
    const hip = new Vec3().setFromMatrixPosition((side === 'L' ? j.thighL : j.thighR).matrixWorld);
    const knee = new Vec3().setFromMatrixPosition((side === 'L' ? j.kneeL : j.kneeR).matrixWorld);
    return hip.lerp(knee, along).add(new Vec3(0, j.P.thighR * 1.1, 0));
  }

  /** His palm on the top of his shield as the place named has it. */
  private rimOf(name: string): Vec3 {
    const shield = this.pieces.find(isShield);
    if (!shield) throw new Error('a hand on the rim of a shield he hasn\'t got');
    const at = this.goalOf(this.motion.places[name], shield);
    const points = shield.corners.map((corner) => corner.clone().applyMatrix4(at));
    return points.reduce((a, b) => (b.y > a.y ? b : a));
  }

  private placeOf(to: ArmKey): Place {
    if (to === 'haft') return HAFT;
    return typeof to === 'string' ? this.motion.places[to] : to;
  }

  /** Where `place` has `piece` (world). */
  private goalOf(place: Place, piece: Piece): Mat4 {
    const y = vectorOf(place.points).normalize();
    if (place.round && place.faces) {
      y.copy(piece.up);
      const carrier = this.carrierOf(place);
      if (carrier) y.transformDirection(carrier.matrixWorld.clone().invert());
      y.projectOnPlane(vectorOf(place.faces).normalize()).normalize();
    }
    const front = vectorOf(place.faces ?? (Math.abs(y.y) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    // (nothing said of its face: a blade or a bow lies on its flat, its own +x up)
    const x = place.faces ? new Vec3().crossVectors(y, front).normalize() : front.projectOnPlane(y).normalize();
    const z = new Vec3().crossVectors(x, y);
    if (!place.faces && z.dot(piece.front) < 0) {
      x.negate();
      z.negate();
    }
    const out = new Mat4().makeBasis(x, y, z).setPosition(vectorOf(place.grip));
    if (place.hook) out.setPosition(this.hungAt(piece, y).add(vectorOf(place.grip)));
    if (place.on) out.setPosition(this.laidOn(place, piece, out));
    const carrier = this.carrierOf(place);
    return carrier ? out.premultiply(carrier.matrixWorld) : out;
  }

  /** The joint that carries what's put at `place`: his chest what's on his back, his hips what's on his belt. */
  private carrierOf(place: Place): Node | null {
    const { chest, hips } = this.model.joints!;
    if (place.belt || place.hook) return hips;
    return place.chest ? chest : null;
  }

  /** Where `piece`'s grip is as it hangs in its hook, pointing along `way` (his hips' frame). */
  private hungAt(piece: Piece, way: Vec3): Vec3 {
    const { belt } = piece;
    if (!belt) throw new Error(`no hook on his belt for his ${piece.name}`);
    const ring = belt.ring.getWorldPosition(new Vec3());
    return this.model.joints!.hips.worldToLocal(ring).addScaledVector(way, -belt.at);
  }

  /** Each hook's ring turned to what lies in it. */
  private turnHooks(t: number): void {
    for (const { belt, node, name } of this.pieces) {
      const goes = this.motion.pieces?.[name] ?? [];
      if (!belt || !goes.some(([at, where]) => at <= t && this.motion.places[where]?.hook)) continue;
      const [grip, turn] = [new Vec3(), new Quat()];
      node.matrixWorld.decompose(grip, turn, new Vec3());
      turnHook(belt.ring, { grip, turn, at: belt.at });
    }
  }

  /** The grip's place with the piece's lowest point on the ground or the seat, and leaning on the seat if it does. */
  private laidOn(place: Place, piece: Piece, turned: Mat4): Vec3 {
    const top = place.on === 'seat' ? this.motion.seat?.top ?? 0 : 0;
    // (a left hand's piece is the right's mirrored, its scale below nought: as it is, a mace lay under the ground)
    const scale = Math.abs(piece.node.getWorldScale(new Vec3()).x);
    const flat = turned.clone().setPosition(new Vec3());
    const lowest = Math.min(...piece.corners.map((corner) => {
      return corner.clone().multiplyScalar(scale).applyMatrix4(flat).y;
    }));
    const grip = new Vec3(place.grip[0], top - lowest, place.grip[2]);
    if (place.foot) {
      const other = this.goalOf(this.motion.places[place.foot], piece);
      const foot = footOf(piece.corners, other).sub(footOf(piece.corners, flat));
      grip.set(foot.x, grip.y, foot.z);
    }
    if (!place.leans) return grip;
    const at = turned.clone().setPosition(grip);
    const points = piece.corners.map((corner) => corner.clone().multiplyScalar(scale).applyMatrix4(at));
    grip.z += clearOfSeat(points, this.motion.seat);
    return grip;
  }

  /** The motion at `t`. */
  private step(t: number): void {
    this.now = t;
    for (const { parts } of this.pieces) {
      for (const { node, at, turn } of parts) {
        node.position.copy(at);
        node.quaternion.copy(turn);
      }
    }
    const sit = this.sitAt(t);
    // (he stands where his feet will be, and goes back onto the seat over them)
    this.model.root.position.z = this.ahead * (1 - (sit?.w ?? 0));
    this.animate(sit, () => this.lay(t));
    this.model.root.updateMatrixWorld(true);
    this.turnHooks(t);
    this.readArms(t);
    this.readHands(t);
    this.readRaised(t);
    this.readHaft(t);
    for (const piece of this.pieces) {
      this.readInto(piece, t);
      this.readMove(piece, t);
      if (isShield(piece)) this.readFace(piece, t);
      this.readKept(piece, t);
      this.readHold(piece, t);
    }
  }

  private animate(sit: SitState | null, over?: () => void): void {
    this.clock += STEP;
    const state: AnimState = {
      t: this.clock, dt: STEP, phase: 0, move: 0, action: null, hit: 0, dead: -1, nocked: 0, sit, over,
    };
    this.model.animate(state);
  }

  /** How far ahead of where he'll sit he stands (m). */
  private get ahead(): number {
    const { sit, seat } = this.motion;
    if (!sit || !seat) return 0;
    return seat.kind === 'ground' ? GROUND.foot : SEATED_FOOT;
  }

  /** How far sat he is at `t`, on the motion's seat. */
  private sitAt(t: number): SitState | null {
    const { sit, seat } = this.motion;
    if (!sit || !seat) return null;
    const w = numberAt(sit.map(([at]) => at), sit.map(([, value]) => value), t);
    if (w <= 0) return null;
    const lies = seat.kind === 'ground';
    return {
      w, before: 1, after: 0,
      hip: lies ? GROUND.hip : (seat.top ?? 0.6) + HIP_OVER,
      foot: lies ? GROUND.foot : SEATED_FOOT,
    };
  }

  /** The motion's keys laid over his body's pose. */
  private lay(t: number): void {
    const j = this.model.joints!;
    this.stand(t);
    const { back } = this.motion;
    if (back) {
      const [bent, turned, leaned] = listAt(back.map(([at]) => at), back.map(([, value]) => value), t);
      this.laid.back = [bent, turned, leaned];
      j.spine.rotation.x += bent * RAD;
      j.spine.rotation.y += turned * RAD;
      j.spine.rotation.z += leaned * RAD;
    }
    this.layArm('L', t, this.motion.armL);
    this.layArm('R', t, this.motion.armR);
    j.root.updateMatrixWorld(true);
    for (const side of ['L', 'R'] as const) {
      if (!this.onPiece(side, t)) keepOut(j, side === 'L', this.drawn(side), this.ownShape(side));
    }
    for (const piece of this.pieces) this.layPiece(piece, t);
    for (const piece of this.pieces) this.follow(piece, t);
    this.followHaft(t);
  }

  /** His feet and hips as the motion's `stance` has them, a foot lifted while it goes out or in. */
  private stand(t: number): void {
    const { stance } = this.motion;
    if (!stance) return;
    const now = listAt(stance.map(([at]) => at), stance.map(([, value]) => value), t) as Stance;
    const k = stance.findLastIndex(([at]) => at <= t);
    const steps = k >= 0 && k + 1 < stance.length && Math.abs(stance[k + 1][1][3] - stance[k][1][3]) > 0.02;
    const share = steps ? (t - stance[k][0]) / (stance[k + 1][0] - stance[k][0]) : 0;
    this.laid.stance = [...now, share];
    stand(this.model.joints!, now, share);
  }

  private layArm(side: Side, t: number, keys: Key<ArmKey>[] | undefined): void {
    if (!keys) return;
    const rest = this.armNow(side);
    const piece = this.pieces.find((each) => each.side === side);
    const swung = piece && this.swungAt(piece, t);
    const closed = Math.max(this.closedAt(side, t) * (1 - LOOSE * (swung ? swung.by : 0)), this.onRim(keys, t));
    this.laid.fists[side] = closed;
    for (const [bone, fist] of this.fists[side]) bone.quaternion.slerp(fist, closed);
    const poses = keys.map(([, to], k) => {
      if (to === 'rest') return [...rest];
      return [...(this.solved[side][k] ?? this.stood[side])];
    });
    poses.forEach(aimed);
    alignTurns(poses, 4);
    const [shoulder, elbow, hand] = armJoints(this.model.joints!, side === 'L');
    const now = listAt(keys.map(([at]) => at), poses, t);
    shoulder.quaternion.copy(turnedAs(now));
    elbow.quaternion.fromArray(now, 4).normalize();
    const twist = handTwist(now.slice(8));
    const worst = this.read.twist[side] ??= { most: 0, at: 0, stood: handTwist(this.stood[side].slice(8)) };
    if (twist > worst.most) Object.assign(worst, { most: twist, at: t });
    wristTurn(now[8], now[9], now[10], side === 'L', hand.quaternion)
      .multiply(this.drawn(side).quaternion.clone().invert());
  }

  /** How far his fist is closed at `t`: while it's on its piece, opening as it lets go, closing before it takes. */
  private closedAt(side: Side, t: number): number {
    const piece = this.pieces.find((each) => each.side === side);
    if (!piece) return side === 'L' ? this.onHaft(t) : 0;
    const { opens } = flippedAt(this.motion.pieces?.[piece.name] ?? [], this.motion.places, t);
    return nearOf(piece.gripped, t, FINGERS) * (1 - 0.7 * opens);
  }

  /** How far his hand is closed on a shield's rim at `t`. */
  private onRim(keys: Key<ArmKey>[], t: number): number {
    const held = keys.filter(([, to]) => {
      if (to === 'stood' || to === 'rest') return false;
      const { rim, open } = this.placeOf(to);
      return rim && !open;
    }).map(([at]) => at);
    // (the moments come in runs, one going down and one coming up: near any two close together is on the rim)
    const away = Math.min(...held.map((at, k) => {
      const next = held[k + 1] - at < 0.8 ? held[k + 1] : at;
      return Math.max(at - t, t - next, 0);
    }));
    return ON_RIM * Math.max(0, 1 - away / FINGERS);
  }

  private whereIs(piece: Piece, t: number): string {
    return this.motion.pieces?.[piece.name]?.findLast(([at]) => at <= t)?.[1] ?? 'hand';
  }

  /** Whether `piece` is only just back in his hand, still coming off where it lay. */
  private justTook(piece: Piece, t: number): boolean {
    const keys = this.motion.pieces?.[piece.name] ?? [];
    const k = keys.findLastIndex(([at]) => at <= t);
    if (k < 1 || keys[k][1] !== 'hand') return false;
    return t - keys[k][0] < takesOf(keys, this.motion.places, k);
  }

  /** Whether `piece` is in his hand as he carries it, not still on the last of one move there: taken for carried then,
   *  a maul went up to his shoulder with his fist closed on air beside it, and nothing read it. */
  private asCarried(piece: Piece, t: number): boolean {
    if (this.whereIs(piece, t) !== 'hand') return false;
    const keys = this.motion.pieces?.[piece.name] ?? [];
    const from = keys[keys.findLastIndex(([at]) => at <= t) - 1]?.[1];
    return !(this.motion.places[from]?.through && this.justTook(piece, t));
  }

  /** Whether his hand is brought to a piece this moment, its place not its own. */
  private onPiece(side: Side, t: number): boolean {
    if (side === 'L' && this.second && this.onHaft(t) > 0) return true;
    return this.pieces.some((piece) => {
      return piece.side === side && this.keeps(piece) && !this.asCarried(piece, t) && followsAt(piece.gripped, t) > 0;
    });
  }

  /** His body with one arm's pairs. */
  private ownShape(side: Side): BodyShape {
    return armOnly(this.shape, side === 'L');
  }

  /** His arm brought to `piece` while his hand is kept on it out of his hold: it goes as it goes, and he with it. */
  private follow(piece: Piece, t: number): void {
    const by = this.asCarried(piece, t) || !this.keeps(piece) ? 0 : smooth(followsAt(piece.gripped, t));
    if (by <= 0) {
      this.holds[piece.side].release();
      return;
    }
    const gripOf = () => this.fistOn(piece);
    const to = gripOf().lerp(this.heldPoint(piece, t), by);
    // (it hangs from his hand's node: put back where it was once his arm has moved)
    const world = piece.node.matrixWorld.clone();
    const { by: over, opens } = flippedAt(this.motion.pieces![piece.name]!, this.motion.places, t);
    const along = new Vec3(0, over > 0.5 ? -1 : 1, 0).transformDirection(world);
    const wayOf = () => this.fistWay(piece.side, piece);
    this.holds[piece.side].bring({ gripOf, to, wayOf, along, closes: by * (1 - opens), by, turning: opens > 0 });
    const held = world.premultiply(piece.node.parent!.matrixWorld.clone().invert());
    held.decompose(piece.node.position, piece.node.quaternion, new Vec3());
    piece.node.updateMatrixWorld(true);
  }

  /** Where his left fist closes on a two-hander (world): nearer its butt than his right. Read there, at his hand: at
   *  the grip, 24 cm along, a fist turned 25° from the haft was 10 cm beside it and called 0. */
  private haftFor(weapon: Piece, t: number): Mat4 {
    const up = this.slidAt(weapon, t, 'holdsLeft') - (APART[this.motion.weapon!] ?? 0.2);
    return weapon.node.matrixWorld.clone().multiply(slidBy(up, weapon));
  }

  /** His left arm brought to a two-hander's haft while its hand is on it. */
  private followHaft(t: number): void {
    const by = smooth(this.onHaft(t));
    if (!this.second) return;
    if (by <= 0) {
      this.holds.L.release();
      return;
    }
    const [weapon] = this.pieces;
    const gripOf = () => new Vec3().setFromMatrixPosition(this.drawn('L').matrixWorld.clone().multiply(this.second!));
    const to = gripOf().lerp(new Vec3().setFromMatrixPosition(this.haftFor(weapon, t)), by);
    const along = new Vec3(0, 1, 0).transformDirection(weapon.node.matrixWorld);
    this.holds.L.bring({ gripOf, to, wayOf: () => this.fistWay('L', weapon), along, closes: by, by });
  }

  /** The way what his fist closes round goes through it (world). */
  private fistWay(side: Side, piece: Piece): Vec3 {
    const held = this.drawn(side).matrixWorld.clone().multiply(this.inHandOf(side, piece));
    return new Vec3(0, 1, 0).transformDirection(held);
  }

  /** How far each fist is turned from what it holds, and what a two-hander weighs on his hands: a haft laid across his
   *  fingers is no hold, and nobody holds a maul out in one hand. */
  private readHold(piece: Piece, t: number): void {
    const points = new Vec3(0, 1, 0).transformDirection(piece.node.matrixWorld);
    const { opens } = flippedAt(this.motion.pieces?.[piece.name] ?? [], this.motion.places, t);
    const swung = this.swungAt(piece, t);
    if (nearOf(piece.gripped, t, 1) === 1 && opens === 0) {
      const off = this.fistWay(piece.side, piece).angleTo(points) / RAD;
      const [least, by] = [Math.min(off, 180 - off), swung ? 'swinging in' : 'across'];
      this.keepWorst(this.read.hold, `the ${piece.name} ${by} his hand ${piece.side}`, least, t);
    }
    if (piece.name === 'weapon' && this.motion.weapon === 'Greatsword') {
      const grip = new Vec3().setFromMatrixPosition(piece.node.matrixWorld);
      const past = this.heldPoint(piece, t).sub(grip).dot(points) - HILT_TOP;
      this.keepDeepest(`his hand ${piece.side}`, 'the blade, past its guard', past, t);
    }
    const heft = HEFT[this.motion.weapon ?? ''];
    if (!heft || piece.name !== 'weapon' || nearOf(piece.gripped, t, 1) < 1) return;
    const where = this.whereIs(piece, t);
    const at = where === 'hand' ? undefined : this.motion.places[where];
    // (his shoulder bears it as he carries it and as it goes over onto his back; the ground once it's there, not on its
    // way: passed over then, a sword held out at arm's length was never read)
    const landed = at?.on && footOf(piece.corners, piece.node.matrixWorld).y < 0.04;
    if (!at || landed || onBody(at)) return;
    const middle = new Vec3().setFromMatrixPosition(piece.node.matrixWorld).addScaledVector(points, heft.out);
    const hips = new Vec3().setFromMatrixPosition(this.model.joints!.hips.matrixWorld);
    this.keepWorst(this.read.load, 'his back', Math.hypot(middle.x - hips.x, middle.z - hips.z) * 100, t);
    // (his right hand may be up it, near the middle of its weight: what's left of the way there is what he bears)
    const held = this.heldPoint(piece, t);
    const out = Math.hypot(middle.x - held.x, middle.z - held.z);
    const hands = this.onHaft(t) > 0.5 ? 'both hands' : 'one hand';
    this.keepWorst(this.read.load, hands, heft.weighs * 9.8 * out, t);
  }

  private keepWorst(into: Record<string, { most: number; at: number }>, what: string, value: number, t: number): void {
    const worst = into[what] ??= { most: 0, at: 0 };
    if (value > worst.most) Object.assign(worst, { most: value, at: t });
  }

  /** Whether his hand is kept on `piece` anywhere in the motion. */
  private keeps(piece: Piece): boolean {
    return !!this.motion.pieces?.[piece.name]?.some(([, where]) => this.motion.places[where]?.kept);
  }

  /** Where `piece`'s grip would be, in the fist of its side (world). */
  private fistOn(piece: Piece): Vec3 {
    return new Vec3().setFromMatrixPosition(this.drawn(piece.side).matrixWorld.clone().multiply(piece.inHand));
  }

  /** Where on `piece` his hand is kept at `t` (world): its grip, or slid along it from there. */
  private heldPoint(piece: Piece, t: number): Vec3 {
    const slid = slidBy(this.slidAt(piece, t, 'holds'), piece);
    return new Vec3().setFromMatrixPosition(piece.node.matrixWorld.clone().multiply(slid));
  }

  /** How far up `piece` a hand has slid at `t` (m), on its way from one place's hold to the next's. */
  private slidAt(piece: Piece, t: number, hand: 'holds' | 'holdsLeft'): number {
    const { places } = this.motion;
    const keys = this.motion.pieces?.[piece.name] ?? [];
    const k = keys.findLastIndex(([at]) => at <= t);
    const now = places[keys[k]?.[1]]?.[hand] ?? 0;
    const was = places[keys[k - 1]?.[1]]?.[hand] ?? 0;
    const share = k < 0 ? 1 : smooth(Math.min(1, (t - keys[k][0]) / takesOf(keys, places, k)));
    return was + (now - was) * share;
  }

  /** `piece` in his hand, or where it was laid. */
  private layPiece(piece: Piece, t: number): void {
    for (const { node } of piece.parts) node.visible = true;
    const where = this.whereIs(piece, t);
    if (where === 'hand') piece.held.multiplyMatrices(this.drawn(piece.side).matrixWorld, piece.inHand);
    const inHand = piece.held;
    // (which flat it lies on is chosen as it starts to swing there, once: chosen again on the way, it jerked round)
    if (where === 'hand' && !this.justTook(piece, t) && !this.swungAt(piece, t)) {
      piece.front.set(0, 0, 1).transformDirection(inHand);
      piece.up.set(0, 1, 0).transformDirection(inHand);
    }
    const world = where === 'hand' ? inHand : this.goalOf(this.motion.places[where], piece);
    const at = new Vec3();
    const turn = new Quat();
    world.decompose(at, turn, new Vec3());
    // (just let go or just taken: the last of the way from the one to the other)
    const way = wayAt(this.motion.pieces?.[piece.name] ?? [], this.motion.places, t);
    if (way?.stops.length === 2) {
      const [was] = way.stops;
      const share = smooth(between(way.times, t).share);
      const from = was === 'hand' ? inHand : this.goalOf(this.motion.places[was], piece);
      const fromAt = new Vec3();
      const fromTurn = new Quat();
      from.decompose(fromAt, fromTurn, new Vec3());
      // (swung to its way already as he lets go)
      if (was === 'hand' && this.motion.places[where]?.swings) fromTurn.copy(turn);
      at.copy(fromAt.lerp(at, share));
      turn.copy(fromTurn.slerp(turn, share));
    } else if (way) {
      this.flowThrough(way, piece, inHand, t, at, turn);
    }
    this.swing(piece, t, turn);
    // (turned about on its end from one place on the ground to the next, its end stays on the ground)
    if (way || where !== 'hand') {
      const under = footOf(piece.corners, new Mat4().compose(at, turn, new Vec3(1, 1, 1))).y;
      const next = way ? way.times.findIndex((when) => when > t) : -1;
      const stays = !!way && [way.stops[next - 1], way.stops[next]].every((stop) => this.motion.places[stop]?.on);
      at.y -= stays ? under : Math.min(0, under);
    }
    const parent = piece.node.parent!;
    const held = new Mat4().compose(at, turn, new Vec3(1, 1, 1)).premultiply(parent.matrixWorld.clone().invert());
    held.decompose(piece.node.position, piece.node.quaternion, new Vec3());
  }

  /** Where `piece` is on a way of several places at `t`, into `at` and `turn`: one curve, at rest at its ends alone. */
  private flowThrough(
    way: { stops: string[]; times: number[] }, piece: Piece, inHand: Mat4, t: number, at: Vec3, turn: Quat,
  ): void {
    const stops = way.stops.map((where) => {
      (where === 'hand' ? inHand : this.goalOf(this.motion.places[where], piece)).decompose(at, turn, new Vec3());
      return [at.x, at.y, at.z, turn.x, turn.y, turn.z, turn.w];
    });
    alignTurns(stops, 3);
    const now = swingAt(way.times, stops, t);
    at.fromArray(now, 0);
    turn.fromArray(now, 3).normalize();
  }

  /** `turn`, `piece`'s in his hand at `t`, on its way to or from how it stands where it swings in his grip. */
  private swing(piece: Piece, t: number, turn: Quat): void {
    const share = this.swungAt(piece, t);
    if (!share) return;
    const goal = new Quat();
    this.goalOf(share.place, piece).decompose(new Vec3(), goal, new Vec3());
    turn.slerp(goal, share.by);
  }

  /** How far `piece` has swung in his hand at `t`, and the place it swings for (none: held as he holds it). */
  private swungAt(piece: Piece, t: number): { place: Place; by: number } | null {
    if (this.whereIs(piece, t) !== 'hand') return null;
    const keys = this.motion.pieces?.[piece.name] ?? [];
    const next = keys.find(([at]) => at > t);
    const place = next && this.motion.places[next[1]];
    if (next && place?.swings && next[0] - t < place.swings) {
      const { swings, swung = 0 } = place;
      return { place, by: smooth(Math.min(1, (swings - next[0] + t) / (swings - swung))) };
    }
    const k = keys.findLastIndex(([at]) => at <= t);
    const from = k > 0 ? this.motion.places[keys[k - 1][1]] : undefined;
    // (it swings once it has come to his hand)
    const held = t - keys[k][0] - (keys[k][2] ?? from?.takes ?? 0);
    if (from?.swings && held < from.swings) {
      const { swings, swung = 0 } = from;
      return { place: from, by: smooth(Math.min(1, (swings - held) / (swings - swung))) };
    }
    return null;
  }

  /** How deep `limb` is in `piece` (`points`) and has no business to be: past how it's strapped to him while he holds
   *  it, and a hand but for the one that holds it, lets it go or takes it. */
  private limbIn(piece: Piece, points: Vec3[], limb: Limb, t: number): number {
    const own = limb.name.endsWith(` ${piece.side}`);
    const held = this.whereIs(piece, t) === 'hand';
    if (limb.name === 'hand L' && this.onHaft(t) > 0) return 0;
    if (limb.name.startsWith('hand') && own && (nearOf(piece.gripped, t, 1) === 1 || this.handBusy(piece, t))) return 0;
    const depth = depthInLimb(points, limb);
    return own && held ? depth - piece.strapped.get(limb.name)! : depth;
  }

  /** Whether the hand that holds `piece` has only just let it go, is about to take it, or has it by its rim. */
  private handBusy(piece: Piece, t: number): boolean {
    const near = (this.motion.pieces?.[piece.name] ?? []).some(([at]) => Math.abs(at - t) < FINGERS * 2);
    if (nearOf(piece.gripped, t, FINGERS * 2) > 0) return true;
    return near || this.onRim((piece.side === 'L' ? this.motion.armL : this.motion.armR) ?? [], t) > 0;
  }

  /** How deep his arms are in his own body and the seat at `t`: all the way through, not only where they're solved. */
  private readArms(t: number): void {
    const drawn = { L: this.drawn('L'), R: this.drawn('R') };
    for (const { name, by } of breaches(measureBody(this.model.joints!, drawn), PAST)) {
      this.keepWorst(this.read.joints, name, by, t);
    }
    for (const limb of this.shape.limbs) {
      const name = `his ${limb.name}`;
      const along = alongLimb(limb);
      const seat = depthInSeat(along, this.motion.seat);
      this.keepDeepest(name, 'the seat', seat > 0 ? seat + limb.r : 0, t);
      this.keepDeepest(name, 'the ground', limb.r - Math.min(...along.map(({ y }) => y)), t);
    }
    const pairs = this.shape.limbs.filter(({ name }) => !name.startsWith('upper'))
      .flatMap((limb) => this.shape.solids.map((solid): [Limb, typeof solid] => [limb, solid]));
    for (const { limb, solid, depth } of overlaps({ ...this.shape, pairs })) {
      this.keepDeepest(`his ${limb}`, `his ${solid}`, depth, t);
    }
  }

  private keepDeepest(piece: string, what: string, depth: number, at: number): void {
    this.keep(`${piece} ${what}`, piece, what, depth, at);
  }

  /** One reading of `depth` at `at`: its worst kept, and how long it lasts. */
  private keep(key: string, piece: string, what: string, depth: number, at: number): void {
    if (depth <= 0) return;
    const kept = this.read.into[key] ??= { piece, what, depth: 0, at, spans: [] };
    if (depth > kept.depth) Object.assign(kept, { depth, at });
    if (depth <= IN_IT) return;
    const last = kept.spans.at(-1);
    if (last && at - last[1] < STEP * 1.5) last[1] = at;
    else kept.spans.push([at, at]);
  }

  /** Each bone of his arm, from the elbow to his fingers' ends, end to end (world). */
  private bonesOf(side: Side): [Vec3, Vec3][] {
    const [, elbow, hand] = armJoints(this.model.joints!, side === 'L');
    const at = (node: Node) => new Vec3().setFromMatrixPosition(node.matrixWorld);
    const bones: [Vec3, Vec3][] = [[at(elbow), at(hand)]];
    this.drawn(side).traverse((bone) => {
      if (!bone.parent) return;
      const [from, to] = [at(bone.parent), at(bone)];
      if (from.distanceTo(to) < 1e-4) return;
      // (a finger's last joint: its end is as far again)
      bones.push([from, bone.children.length ? to : to.clone().lerp(from, -0.8)]);
    });
    return bones;
  }

  /** How far each arm goes through the shield's face at `t`. */
  private readFace(piece: Piece, t: number): void {
    for (const side of ['L', 'R'] as const) {
      const depth = throughFace(this.bonesOf(side), piece.corners, piece.node.matrixWorld);
      const key = `${piece.name} face ${side}`;
      this.keep(key, 'shield\'s face', `${side === 'L' ? 'left' : 'right'} hand`, depth, t);
    }
  }

  private readMove(piece: Piece, t: number): void {
    const { matrixWorld } = piece.node;
    const grip = new Vec3().setFromMatrixPosition(matrixWorld).toArray() as [number, number, number];
    const points = new Vec3(0, isShield(piece) ? 0 : 1, isShield(piece) ? 1 : 0)
      .transformDirection(matrixWorld).toArray() as [number, number, number];
    const coming = this.justTook(piece, t);
    const where = this.whereIs(piece, t);
    // (his shoulder bears it as he carries it, the ground once it's down)
    // (lying on his back it goes as he does)
    const onHim = !coming && !!this.motion.places[where] && onBody(this.motion.places[where]);
    const borne = piece.name === 'weapon' && !!HEFT[this.motion.weapon ?? ''] && where !== 'hand' && !onHim
      && footOf(piece.corners, piece.node.matrixWorld).y > 0.04;
    // (his arm still goes with it a moment after he lets it go, and before he takes it)
    const slid = followsAt(piece.gripped, t) > 0.5 ? this.slidAt(piece, t, 'holds') : undefined;
    (this.read.moves[piece.name] ??= []).push({ t, grip, points, where, coming, borne, slid });
  }

  /** The deepest `piece` has been in the ground, the seat and his body. */
  private readInto(piece: Piece, t: number): void {
    const points = worldOf(piece);
    const body = depthInBody(points, this.model.joints!, this.shape);
    const depths: [string, number][] = [
      ['the ground', -Math.min(...points.map(({ y }) => y))],
      ['the seat', depthInSeat(points, this.motion.seat)],
      [`his ${body.part}`, body.depth],
      ['his belt', depthInSolids(points, this.belt).depth],
      ['his quiver', this.quiver ? depthInLimb(points, this.quiver) : 0],
      ...this.shape.limbs.map((limb): [string, number] => [`his ${limb.name}`, this.limbIn(piece, points, limb, t)]),
    ];
    for (const [what, depth] of depths) {
      this.keep(`${piece.name} ${what}`, piece.name, what, depth, t);
    }
  }
}

const ONE = new Mat4();
/** the haft of a two-hander wherever it is, for his left hand */
const HAFT: Place = { grip: [0, 0, 0], points: [0, 1, 0] };
const MIRROR = new Mat4().makeScale(-1, 1, 1);
/** a piece turned end for end in his hand */
const OVER = new Mat4().makeRotationFromQuaternion(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), Math.PI));

const isShield = ({ node }: Piece): boolean => node.name === 'shield';

/** A piece's grip moved so far (m, world) up its length. */
function slidBy(along: number, piece: Piece): Mat4 {
  const scale = Math.abs(piece.node.getWorldScale(new Vec3()).y);
  return new Mat4().setPosition(new Vec3(0, along / scale, 0));
}


/** `piece`'s points where it is (world). */
function worldOf(piece: Piece): Vec3[] {
  return piece.corners.map((corner) => corner.clone().applyMatrix4(piece.node.matrixWorld));
}

/** Points along the middle of `limb` (world). */
function alongLimb({ a, pa, b, pb }: Limb): Vec3[] {
  const from = pa.clone().applyMatrix4(a.matrixWorld);
  const to = pb.clone().applyMatrix4(b.matrixWorld);
  return Array.from({ length: 9 }, (_, k) => from.clone().lerp(to, k / 8));
}

/** The lowest of `corners` with their piece as `at` has it. */
function footOf(corners: Vec3[], at: Mat4): Vec3 {
  return corners.map((corner) => corner.clone().applyMatrix4(at)).reduce((a, b) => (b.y < a.y ? b : a));
}

/** `corners` thinned to what an arm is solved with: the furthest each way, and some of the rest. */
function outlineOf(corners: Vec3[]): Vec3[] {
  const ways = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vec3(x, y, z))));
  const furthest = ways.map((way) => corners.reduce((a, b) => (b.dot(way) > a.dot(way) ? b : a)));
  const every = Math.max(1, Math.floor(corners.length / SOLVED_WITH));
  return [...new Set([...furthest, ...corners.filter((_, k) => k % every === 0)])];
}

/** The gear a motion's hero wears, his hands `full` or free. */
export function gearOf(motion: Motion, full: boolean): Gear {
  const worn: Gear = {
    weapon: motion.weapon ?? null,
    twoHanded: !!motion.twoHanded,
    shield: !!motion.shield,
    offWeapon: motion.offWeapon ?? null,
    helm: false, chest: true, hands: true, rarity: {},
  };
  // (put by, as the game says it: with nothing said, a mage's wand was drawn as his staff)
  return full ? worn : { ...worn, weapon: null, twoHanded: false, shield: false, offWeapon: null, putBy: worn };
}

/** An arm's pose with its shoulder said by the way the upper arm goes and its turn about itself (radians), in place:
 *  between two places each stays inside a shoulder's range, where the turn from one to the other
 *  went 167° out of it. */
function aimed(pose: ArmPose): void {
  const turn = new Quat().fromArray(pose).normalize();
  const way = DOWN.clone().applyQuaternion(turn);
  const own = new Quat().setFromUnitVectors(DOWN, way).invert().multiply(turn);
  const about = 2 * Math.atan2(own.y, own.w);
  pose.splice(0, 4, way.x, way.y, way.z, Math.atan2(Math.sin(about), Math.cos(about)));
}

/** The shoulder's turn of an arm said so. */
function turnedAs([x, y, z, about]: number[]): Quat {
  const way = new Vec3(x, y, z).normalize();
  return new Quat().setFromUnitVectors(DOWN, way).multiply(new Quat().setFromAxisAngle(new Vec3(0, 1, 0), about));
}
