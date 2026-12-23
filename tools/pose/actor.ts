// A hero alone, taken through a motion: his model posed by its own code (standing, sitting down), his arms, back and
// gear laid over it from the motion's keys (`AnimState.over`, where the game lays its own).
import { Mat4, Mesh, Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import { wristAngles, wristTurn } from '../../src/entities/models/anatomy.ts';
import { buildModel } from '../../src/entities/models/index.ts';
import type { AnimState, Gear, Model, SitState } from '../../src/types.ts';
import { armJoints, setArm, solveArm, vectorOf, type ArmAngles, type Solved } from './arm.ts';
import type { ArmKey, Motion, Place } from './motion.ts';
import { smooth } from '../../src/util.ts';
import { alignTurns, listAt, numberAt, type Key } from './tracks.ts';

const STEP = 1 / 60;
const RAD = Math.PI / 180;
/** how long he stands before the motion, for his gear and his clothes to settle, and an archer to put back the arrow on
 *  his string (s) */
const SETTLES = 3;
/** how long his fingers take to open and to close (s), and a piece let go to drop the last of the way */
const FINGERS = 0.22;
const DROPS = 0.12;
/** how much higher his fist lets go of what he lays down (m): his fingers are under it */
const LETS_GO = 0.03;
/** the hips' pivot over a seat's top, and by the ground (`SEAT` in world/seatKit.ts); his feet ahead of it (m) */
const HIP_OVER = 0.11;
const GROUND = { hip: 0.13, foot: 0.62 };
const SEATED_FOOT = 0.45;

type Side = 'L' | 'R';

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
  /** the way its front went as he laid it: on whichever flat was nearer */
  front: Vec3;
  /** and the way it pointed */
  up: Vec3;
  /** what's furthest from its grip, for what it lies on and what it passes through (its own frame) */
  corners: Vec3[];
}

/** An arm as a pose has it: the shoulder's turn and the elbow's (four numbers each), the wrist's three angles. */
type ArmPose = number[];

/** what's read off a motion as it plays */
export interface Read {
  solved: { side: Side; at: number; to: string; arm: Solved }[];
  /** how deep each piece went under the ground, and when (m, s) */
  under: Record<string, { depth: number; at: number }>;
}

export class Actor {
  readonly model: Model;
  readonly read: Read = { solved: [], under: {} };
  private pieces: Piece[] = [];
  private fists: Record<Side, Map<Node, Quat>> = { L: new Map(), R: new Map() };
  private stood: Record<Side, ArmPose> = { L: [], R: [] };
  /** each arm key's arm once it's solved, by its place in the list */
  private readonly solved: Record<Side, (ArmPose | undefined)[]> = { L: [], R: [] };
  private readonly angles: Record<Side, (ArmAngles | undefined)[]> = { L: [], R: [] };
  private clock = 1;

  constructor(readonly motion: Motion) {
    this.model = buildModel(motion.hero);
    this.model.root.scale.setScalar(1);
    this.model.setGear?.(gearOf(motion, true));
    for (let t = 0; t < SETTLES; t += STEP) this.animate(null);
    this.model.root.updateMatrixWorld(true);
    this.hold();
    this.model.setGear?.(gearOf(motion, false));
  }

  /** What he holds, taken as he stands: each piece in its hand, each fist, each arm. */
  private hold(): void {
    const { model, motion } = this;
    const weapon = motion.weapon ? model.tip?.parent : null;
    const offhand = motion.shield ? model.root.getObjectByName('shield') : null;
    if (weapon) this.pieces.push(this.pieceOf('weapon', weapon, motion.hero === 'ranger' ? 'L' : 'R'));
    if (offhand) this.pieces.push(this.pieceOf('offhand', offhand, 'L'));
    for (const side of ['L', 'R'] as const) {
      this.drawn(side).traverse((bone) => { this.fists[side].set(bone, bone.quaternion.clone()); });
      this.stood[side] = this.armNow(side);
    }
  }

  private pieceOf(name: Piece['name'], node: Node, side: Side): Piece {
    const parts: Piece['parts'] = [];
    const corners: Vec3[] = [];
    const into = node.matrixWorld.clone().invert();
    node.traverseVisible((part) => {
      parts.push({ node: part, at: part.position.clone(), turn: part.quaternion.clone() });
      if (!(part instanceof Mesh)) return;
      const local = into.clone().multiply(part.matrixWorld);
      const { position } = part.geometry.attributes;
      for (let k = 0; k < position.count; k += 3) {
        corners.push(new Vec3().fromBufferAttribute(position, k).applyMatrix4(local));
      }
    });
    const inHand = this.drawn(side).matrixWorld.clone().invert().multiply(node.matrixWorld);
    const held = node.matrixWorld.clone();
    return { name, side, node, parts, inHand, held, front: new Vec3(), up: new Vec3(0, 1, 0), corners };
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
    const { armL = [], armR = [], seconds } = this.motion;
    const due = [...armL.map((key, k) => ({ key, k, side: 'L' as Side })),
      ...armR.map((key, k) => ({ key, k, side: 'R' as Side }))]
      .filter(({ key: [, to] }) => to !== 'stood' && to !== 'rest')
      .sort((a, b) => a.key[0] - b.key[0]);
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
    const goal = this.goalOf(place, piece);
    const grip = new Vec3();
    const turn = new Quat();
    goal.decompose(grip, turn, new Vec3());
    if (place.on) grip.y += LETS_GO;
    // (solved with his fist closed as it is while it carries: his open hand is turned otherwise on its joint)
    const drawn = this.drawn(side);
    drawn.quaternion.copy(this.fists[side].get(drawn)!);
    const before = this.angles[side].slice(0, k).findLast((angles) => angles);
    const hands = { L: this.drawn('L'), R: this.drawn('R') };
    const arm = solveArm(j, side === 'L', {
      inHand: piece.inHand,
      drawn,
      grip,
      points: place.round ? undefined : new Vec3(0, 1, 0).applyQuaternion(turn),
      faces: place.faces || place.on ? new Vec3(0, 0, 1).applyQuaternion(turn) : undefined,
      either: !place.faces,
      outline: outlineOf(piece.corners),
    }, hands, before);
    setArm(j, side === 'L', arm.angles, drawn.quaternion);
    this.solved[side][k] = this.armNow(side);
    this.angles[side][k] = arm.angles;
    this.read.solved.push({ side, at, to: typeof to === 'string' ? to : 'a place', arm });
  }

  private placeOf(to: ArmKey): Place {
    return typeof to === 'string' ? this.motion.places[to] : to;
  }

  /** Where `place` has `piece` (world). */
  private goalOf(place: Place, piece: Piece): Mat4 {
    const y = vectorOf(place.points).normalize();
    if (place.round && place.faces) {
      if (place.chest) y.copy(piece.up).transformDirection(this.model.joints!.chest.matrixWorld.clone().invert());
      else y.copy(piece.up);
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
    if (place.on) out.setPosition(this.laidOn(place, piece, out));
    return place.chest ? out.premultiply(this.model.joints!.chest.matrixWorld) : out;
  }

  /** The grip's place with the piece's lowest point on the ground or the seat. */
  private laidOn(place: Place, piece: Piece, turned: Mat4): Vec3 {
    const top = place.on === 'seat' ? this.motion.seat?.top ?? 0 : 0;
    const scale = piece.node.getWorldScale(new Vec3()).x;
    const flat = turned.clone().setPosition(new Vec3());
    const lowest = Math.min(...piece.corners.map((corner) => {
      return corner.clone().multiplyScalar(scale).applyMatrix4(flat).y;
    }));
    return new Vec3(place.grip[0], top - lowest, place.grip[2]);
  }

  /** The motion at `t`. */
  private step(t: number): void {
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
    for (const piece of this.pieces) this.readUnder(piece, t);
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
    const { back } = this.motion;
    if (back) {
      const [bent, turned, leaned] = listAt(back.map(([at]) => at), back.map(([, value]) => value), t);
      j.spine.rotation.x += bent * RAD;
      j.spine.rotation.y += turned * RAD;
      j.spine.rotation.z += leaned * RAD;
    }
    this.layArm('L', t, this.motion.armL);
    this.layArm('R', t, this.motion.armR);
    j.root.updateMatrixWorld(true);
    for (const piece of this.pieces) this.layPiece(piece, t);
  }

  private layArm(side: Side, t: number, keys: Key<ArmKey>[] | undefined): void {
    if (!keys) return;
    const rest = this.armNow(side);
    const closed = this.closedAt(side, t);
    for (const [bone, fist] of this.fists[side]) bone.quaternion.slerp(fist, closed);
    const poses = keys.map(([, to], k) => {
      if (to === 'rest') return [...rest];
      return [...(this.solved[side][k] ?? this.stood[side])];
    });
    alignTurns(poses, 0);
    alignTurns(poses, 4);
    const [shoulder, elbow, hand] = armJoints(this.model.joints!, side === 'L');
    const now = listAt(keys.map(([at]) => at), poses, t);
    shoulder.quaternion.fromArray(now, 0).normalize();
    elbow.quaternion.fromArray(now, 4).normalize();
    wristTurn(now[8], now[9], now[10], side === 'L', hand.quaternion)
      .multiply(this.drawn(side).quaternion.clone().invert());
  }

  /** How far his fist is closed at `t`: while it holds its piece, opening as it lets go, closing before it takes. */
  private closedAt(side: Side, t: number): number {
    const piece = this.pieces.find((each) => each.side === side);
    if (!piece) return 0;
    const keys = this.motion.pieces?.[piece.name];
    if (!keys) return 1;
    const closed = (at: number) => (this.whereIs(piece, at) === 'hand' ? 1 : 0);
    const [last] = keys.findLast(([at]) => at <= t) ?? [-FINGERS];
    if (!closed(t)) {
      const next = keys.find(([at, where]) => at > t && where === 'hand');
      const closing = next ? 1 - Math.min(1, (next[0] - t) / FINGERS) : 0;
      return Math.max(1 - Math.min(1, (t - last) / FINGERS), closing);
    }
    return 1;
  }

  private whereIs(piece: Piece, t: number): string {
    return this.motion.pieces?.[piece.name]?.findLast(([at]) => at <= t)?.[1] ?? 'hand';
  }

  /** Whether `piece` is only just back in his hand, still coming off where it lay. */
  private justTook(piece: Piece, t: number): boolean {
    const last = this.motion.pieces?.[piece.name]?.findLast(([at]) => at <= t);
    return !!last && last[0] > 0 && t - last[0] < DROPS;
  }

  /** `piece` in his hand, or where it was laid. */
  private layPiece(piece: Piece, t: number): void {
    for (const { node } of piece.parts) node.visible = true;
    const where = this.whereIs(piece, t);
    if (where === 'hand') piece.held.multiplyMatrices(this.drawn(piece.side).matrixWorld, piece.inHand);
    const inHand = piece.held;
    if (where === 'hand' && !this.justTook(piece, t)) {
      piece.front.set(0, 0, 1).transformDirection(inHand);
      piece.up.set(0, 1, 0).transformDirection(inHand);
    }
    const world = where === 'hand' ? inHand : this.goalOf(this.motion.places[where], piece);
    const at = new Vec3();
    const turn = new Quat();
    world.decompose(at, turn, new Vec3());
    // (just let go or just taken: the last of the way from the one to the other)
    const keys = this.motion.pieces?.[piece.name] ?? [];
    const last = keys.findLast(([from]) => from <= t);
    const takes = this.motion.places[where]?.takes ?? DROPS;
    const share = last ? smooth(Math.min(1, (t - last[0]) / takes)) : 1;
    if (last && share < 1) {
      const was = keys[keys.indexOf(last) - 1]?.[1] ?? 'hand';
      const from = was === 'hand' ? inHand : this.goalOf(this.motion.places[was], piece);
      const fromAt = new Vec3();
      const fromTurn = new Quat();
      from.decompose(fromAt, fromTurn, new Vec3());
      at.copy(fromAt.lerp(at, share));
      turn.copy(fromTurn.slerp(turn, share));
    }
    const parent = piece.node.parent!;
    const held = new Mat4().compose(at, turn, new Vec3(1, 1, 1)).premultiply(parent.matrixWorld.clone().invert());
    held.decompose(piece.node.position, piece.node.quaternion, new Vec3());
  }

  /** The deepest `piece` has been under the ground. */
  private readUnder(piece: Piece, t: number): void {
    const lowest = Math.min(...piece.corners.map((corner) => corner.clone().applyMatrix4(piece.node.matrixWorld).y));
    const most = this.read.under[piece.name];
    if (!most || -lowest > most.depth) this.read.under[piece.name] = { depth: -lowest, at: t };
  }
}

/** The furthest of `corners` in each of a ring of ways: enough to say how low a piece turned any way reaches. */
function outlineOf(corners: Vec3[]): Vec3[] {
  const ways: Vec3[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) ways.push(new Vec3(x, y, z));
  const furthest = ways.map((way) => corners.reduce((a, b) => (b.dot(way) > a.dot(way) ? b : a)));
  return [...new Set(furthest)];
}

/** The gear a motion's hero wears, his hands `full` or free. */
function gearOf(motion: Motion, full: boolean): Gear {
  return {
    weapon: full ? motion.weapon ?? null : null,
    twoHanded: full && !!motion.twoHanded,
    shield: full && !!motion.shield,
    offWeapon: full ? motion.offWeapon ?? null : null,
    helm: false, chest: true, hands: true, rarity: {},
  };
}
