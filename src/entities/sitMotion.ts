// A hero sits down with what he carries and gets up with it as the pose studio agreed it with the owner: his weapons
// leaned on the log, laid on the ground, stood on their end in his hand or hung on his back. The motions are the
// studio's own, baked into tracks (`data/sitMotions/`, `npm run pose -- --bake`), and this plays them over his class's
// pose, so what was approved on a clip is what the game shows.
//
// A track is of a seat 0.6 m high and one weapon of its kind. On another, his arms go as baked and carry the piece with
// them, but what stands or lies on the floor stays on it, and a hand kept on it is brought to it.
import { alongIt, outOfLegs, type LegsReach } from './sitOffLegs';
import { Mat4, Mesh, Node, Quat, Vec3 } from '../engine/api/index.ts';
import type { AnimState } from '../types';
import { clamp, smooth } from '../util.ts';
import { tunable } from '../core/tuning.ts';
import { readTrack, type BakedMotion, type BakedPiece, type Track } from './bakedMotion.ts';
import { clampWrist, shoulderExcess } from './models/anatomy.ts';
import { turnHook } from './models/beltHook.ts';
import { bringArm, turnInWorld } from './models/bringArm.ts';
import { KeptPlaces } from './keptPlace.ts';
import type { Hand } from './models/hands';
import type { Joints } from './models/rig';
import { stand, type Stance } from './models/stance.ts';

/** a piece he holds as he begins, which hand has it, and its hook on his belt if it has one */
export interface Held { node: Node; left?: boolean; belt?: { ring: Node; at: number } }

/** where he sits, for what stands on the floor by him: the floor's height, how far he is and his feet are ahead of where
 *  he'll sit (m), and what he sits on, its line so far behind him and so high */
export interface SitPlace { floor: number; ahead: number; feet: number; top: number; behind: number;
  /** how far ahead of his hips the straight edge is that he leans gear on (a bed's side); none: a log's round side */
  edge?: number;
  /** how far ahead of his hips its front is, asked so far aside of him, at a height over the floor (m); none: it's round */
  front?: (aside: number) => (height: number) => number;
  /** the ground's height at a place, where he sits on it (it slopes: a bow laid level went 4 cm into it); none: `floor` */
  ground?: (x: number, z: number) => number }

export const FRAMES = 60;
/** how far ahead of where he sits his feet were as a motion was posed, on a seat and on the ground (m) */
const posedFeet = ({ from }: BakedMotion): number => (from.startsWith('fire-') ? 0.62 : 0.45);
/** how long his pose takes to come out of the motion once he's up, and into it (s) */
const EASES = 0.4;
/** how long after he's up what stood by him is held out of his legs, on its way to where his class carries it, and over how
 *  much of the end of that it's let go (s): let go as he came out of the motion, his bow's string swung through his coat */
const OFF_LEGS = { for: 0.8, lets: 0.3 };
/** A low pair starts beside his hips. Sweep outside his thighs as the points rise. */
const PAIR_ENTRY = tunable('sitPairEntry', { time: 0.6, out: 0.27 });
const PAIR_ROOM = tunable('sitPairRoom', { bed: 0.085, lift: 0.08, fire: 0.06 });
const OUT = new Vec3(0, 0, 1);
/** the share of that after which what he carries is drawn in them: later, he stood with his fists round nothing, sooner
 *  a staff swung up from behind him. A two-hander, held at both ends, still swung 43 degrees where a sword turned 15 */
const NEARLY = { oneHanded: 0.75, twoHanded: 0.95 };
/** how far from its place a piece begins to be set by his hips and no longer by his feet (m) */
const SETTLES = 0.6;
/** how far out he holds what stands by him (of his arm's length) */
const REACHES = 0.94;
/** how deep the edge of a bed is that gear leans on (m) */
const RAIL = 0.3;
/** how close to the ground a piece's foot is before it's put right on it (m) */
const NEAR_FLOOR = 0.12;
/** how long before it stands on the ground, and after, its foot is on its way there (frames): put there as it landed, a
 *  shield fell 10 cm in one on a lower log */
const LANDING = 24;
/** a canary's: what leans is left at the height it was posed at, as it was */
export const FLOOR_CANARY = { asPosed: false };
/** how near the ground what's in his hand begins to be lifted off it (m): lifted only once in it, a long sword swung up
 *  from where it leaned let his hand drop 20 cm and stop dead as its tip came clear, and his elbow went 10 cm in a frame */
const SHIES = 0.1;
/** how much nearer the seat than posed a piece may lean (m): on a low log its place was so far behind him that his
 *  shoulder was 27° past its range, where a gap of some cm behind the piece isn't seen */
const LEANS_BACK = 0.04;
const RAD = Math.PI / 180;
/** an elbow is swung round by this much at a time to ease a shoulder, and no further than that (degrees) */
const SWING = 3;
const SWINGS = 60;
/** how fast it's swung (degrees a frame of the motion): sought anew each frame, the best way round changed from one side to
 *  the other between two of them, and his elbow went 38 cm */
const SWINGS_BY = 7;
/** the share of how far his hand is held up, to keep a piece out of the ground, still left a frame of the motion after
 *  it's clear, and what is let go at once (m): his arm nearly straight, a sword's tip 6 cm in the ground bent his elbow
 *  out by 11, and all of it went in the frame the tip came clear */
const LETS_DOWN = { left: 0.75, least: 0.0005 };
/** a piece his hand has this high up stands on its end, and tips with him (m) */
const TIPS = 0.5;
/** the middle of a fist, from the hand's joint (the hand's own frame) */
const PALM = new Vec3(0, -0.08, -0.02);

/** a place and a turn, and no size */
interface Rigid { at: Vec3; turn: Quat }
const rigid = (): Rigid => ({ at: new Vec3(), turn: new Quat() });

interface Piece {
  node: Node;
  left: boolean;
  /** how it sat in his drawn hand as he began */
  inHand: Rigid;
  /** what of it was drawn, shown again though his gear says he holds nothing */
  drawn: { node: Node; at: Vec3; turn: Quat }[];
  /** what's furthest from its grip each way (its own frame, sized as in the world), and points all over it */
  ends: Vec3[];
  points: Vec3[];
  /** places all along what stands on the ground by him, where he's dressed in more than he was posed in (sitOffLegs.ts) */
  along?: Vec3[];
  /** where it was posed to stand or lie as he sits, once it's asked for */
  rests?: Rigid;
  /** how much further ahead it leans here than on the seat it was posed on (m), once it's known */
  ahead: number | null;
  /** how far it's held up out of the ground now, and was as this frame of the motion began (m) */
  heldUp: { frame: number; was: number; now: number };
  /** its hook on his belt, a short weapon's */
  belt?: Held['belt'];
  baked: BakedPiece;
}

const _values: number[] = [], _size = new Vec3(), _parent = rigid(), _want = rigid(), _other = rigid(), _grip = rigid();
const _q = new Quat(), _p = new Vec3(), _m = new Mat4(), _one = new Vec3(1, 1, 1), _aside = new Vec3();

/** `node`'s place and turn in the world, its size left out. */
function rigidOf(node: Node, out: Rigid): Rigid {
  node.matrixWorld.decompose(out.at, out.turn, _size);
  return out;
}

/** `inner` as `outer` has it, into `out`. */
function within(outer: Rigid, inner: Rigid, out: Rigid): Rigid {
  _p.copy(inner.at).applyQuaternion(outer.turn).add(outer.at);
  _q.copy(outer.turn).multiply(inner.turn);
  out.at.copy(_p);
  out.turn.copy(_q);
  return out;
}

/** What undoes `of`. */
function undone(of: Rigid): Rigid {
  const turn = of.turn.clone().invert();
  return { at: of.at.clone().negate().applyQuaternion(turn), turn };
}

/** A track of places at `frame`. */
function placeAt(track: Track, frame: number, out: Rigid): Rigid {
  readTrack(track, 7, frame, _values);
  out.at.fromArray(_values, 0);
  out.turn.fromArray(_values, 3).normalize();
  return out;
}

const lerped = (into: Rigid, to: Rigid, share: number): void => {
  into.at.lerp(to.at, share);
  into.turn.slerp(to.turn, share);
};

/** What his class stands otherwise the moment his gear says his hands are empty: his elbow went 10 cm with it. */
const trunkOf = (j: Joints): Node[] => [j.spine, j.chest, j.neck, j.head];

export class SitMotion {
  private motion: BakedMotion | null = null;
  private pieces: Piece[] = [];
  /** the last arms played, his pose eased out of them once it's over */
  private readonly played = new Map<Node, Quat>();
  private readonly playedHands = new Map<Node, Quat>();
  private since = Infinity;
  /** his arms as he began, walking up: eased from there into the motion's own */
  private readonly began = new Map<Node, Quat>();
  /** the hands that held nothing as it ended */
  private emptied: ('L' | 'R')[] = [];
  private readonly fists = { L: new Map<Node, Quat>(), R: new Map<Node, Quat>() };
  private shown: Node[] = [];
  private homes: { node: Node; at: Vec3; turn: Quat }[] = [];
  /** each hand's bend at the wrist onto a shield's grip (`models/shieldGrip.ts`), none for what else it holds: the motions
   *  were made with that hand straight on from its forearm, and turned with it, the shield turned 14° in a frame */
  private readonly bent = { L: new Quat(), R: new Quat() };
  private readonly holdsShield = { L: false, R: false };
  /** the hands' bones as his model left them, under the ease */
  private readonly eased = new Map<Node, Quat>();
  private frame = 0;
  /** what's out of his hands */
  private readonly kept = new KeptPlaces();

  get busy(): boolean { return !!this.motion || this.since < EASES || (this.leaving.length > 0 && this.since < OFF_LEGS.for); }
  /** Whether his arms, easing out of what they did, are as good as where he carries what he holds. */
  nearlyThere(twoHanded: boolean): boolean {
    const share = twoHanded ? NEARLY.twoHanded : NEARLY.oneHanded;
    return !this.motion && this.since >= EASES * share;
  }

  /** Begins `motion` with what he holds now, in the pose he's in: call before his gear says he holds nothing. */
  begin(motion: BakedMotion, j: Joints, hands: { L: Hand; R: Hand }, held: readonly Held[]): void {
    j.root.updateMatrixWorld(true);
    this.motion = motion;
    this.leaving = [];
    this.drink.share = 0;
    this.since = Infinity;
    for (const joint of trunkOf(j)) this.began.set(joint, joint.quaternion.clone());
    for (const side of ['L', 'R'] as const) {
      for (const joint of armJointsOf(j, side)) this.began.set(joint, joint.quaternion.clone());
      hands[side].vis.traverse((bone) => { this.began.set(bone, bone.quaternion.clone()); });
      Object.assign(this.swung[side], { frame: 0, was: 0, now: 0, most: 0 });
      this.fists[side].clear();
      this.holdsShield[side] = false;
      hands[side].vis.traverse((bone) => { this.fists[side].set(bone, bone.quaternion.clone()); });
    }
    this.pieces = held.flatMap(({ node, left, belt }) => {
      const baked = motion.pieces[node.name === 'shield' || (left && held.length > 1) ? 'offhand' : 'weapon'];
      if (!baked) return [];
      const { vis } = hands[left ? 'L' : 'R'];
      if (node.name === 'shield') {
        this.bent[left ? 'L' : 'R'].copy(vis.quaternion);
        this.holdsShield[left ? 'L' : 'R'] = true;
      }
      const inHand = within(undone(rigidOf(vis, _parent)), rigidOf(node, _want), rigid());
      const drawn: Piece['drawn'] = [];
      node.traverseVisible((part) => {
        drawn.push({ node: part, at: part.position.clone(), turn: part.quaternion.clone() });
      });
      const heldUp = { frame: 0, was: 0, now: 0 };
      const stands = baked.floor && !baked.leans && !motion.both && j.root.userData.legsReach;
      const back = undone(rigidOf(node, _want));
      const along = stands ? alongIt(node, (at) => at.applyQuaternion(back.turn).add(back.at)) : undefined;
      return [{ node, left: !!left, inHand, drawn, ...shapeOf(node), along, ahead: null, heldUp, belt, baked }];
    });
    if (motion.both) this.closeAsRight(hands);
  }

  /** His left fist closed as his right one is, mirrored: it hangs open while he carries a two-hander on his shoulder. */
  private closeAsRight(hands: { L: Hand; R: Hand }): void {
    const bonesOf = ({ vis, f, thumb }: Hand): Node[] => [vis, ...thumb.j, ...f.flatMap(({ j }) => j)];
    const right = bonesOf(hands.R);
    bonesOf(hands.L).forEach((bone, k) => {
      const { x, y, z, w } = this.fists.R.get(right[k])!;
      this.fists.L.set(bone, new Quat(x, -y, -z, w));
    });
  }

  /** He has it all in hand again, or the sit is over however it ends. */
  end(): void {
    this.restore();
    if (this.motion) {
      this.easesOut(this.pieces);
      this.leaving = this.pieces.filter(({ along }) => !!along);
    }
    this.motion = null;
    for (const { node, belt } of this.pieces) {
      node.userData.hung = false;
      if (belt) turnHook(belt.ring);
    }
    this.pieces = [];
  }

  /** His arms and hands eased from the pose he's in into his class's, what he carries just gone or about to be back
   *  with no motion: his hand went 68 cm in the frame a maul was drawn no more. */
  easeFrom(j: Joints, hands: { L: Hand; R: Hand }): void {
    this.remember(j, hands);
    this.easesOut([]);
  }

  /** From now on his arms ease out of what they last did, and each hand that holds nothing. */
  private easesOut(held: readonly { left?: boolean }[]): void {
    this.since = 0;
    this.emptied = (['L', 'R'] as const).filter((side) => !held.some(({ left }) => !!left === (side === 'L')));
  }

  /** Before his model poses: his pieces as it left them. */
  restore(): void {
    for (const { node, at, turn } of this.homes) {
      node.position.copy(at);
      node.quaternion.copy(turn);
    }
    this.homes = [];
    for (const [bone, turn] of this.eased) bone.quaternion.copy(turn);
    this.eased.clear();
    for (const node of this.shown) node.visible = false;
    this.shown = [];
  }

  /** This frame of it as a model takes it (`AnimState.puts`), `seconds` into the motion. */
  poses(
    j: Joints, hands: { L: Hand; R: Hand }, seconds: number, place: SitPlace, dt: number,
  ): NonNullable<AnimState['puts']> {
    this.frame = seconds * FRAMES;
    if (!this.motion) this.since += dt;
    const right = this.motion && !this.pieces.some(({ left }) => !left) ? 1 : 0;
    return {
      freeR: this.motion ? right : 1,
      eases: this.motion ? undefined : this.since,
      body: (drinks) => {
        if (!this.motion) return this.easeOut(j);
        this.leaveToDrink(j, drinks, dt);
        this.showPieces();
        this.bend(j);
        for (const joint of trunkOf(j)) this.easeIn(joint, this.easedIn());
        this.arms(j, hands);
        j.root.updateMatrixWorld(true);
      },
      things: () => {
        if (!this.motion) {
          this.easeHands(hands);
          return this.easePast(j, hands);
        }
        // (set again: his class bends a hand to an empty fist's range after his arms are posed)
        this.arms(j, hands);
        j.root.updateMatrixWorld(true);
        this.kept.clear();
        for (const piece of this.pieces) this.place(piece, j, hands, place);
        this.keepLeft(j, hands);
        this.layOnLegs(j, hands);
        // (what he let go of hangs from that hand still: settled on his knee, it took his bow's end 4 cm into the ground)
        this.kept.putBack(j.root);
        this.remember(j, hands);
      },
      stays: () => {
        if (this.motion) this.kept.putBack(j.root);
      },
    };
  }

  /** His arms eased from the motion's last into how he carries it. */
  private easeOut(j: Joints): void {
    const stays = 1 - smooth(clamp(this.since / EASES, 0, 1));
    for (const [joint, turn] of this.played) joint.quaternion.slerp(turn, stays);
    j.root.updateMatrixWorld(true);
  }

  /** The hands with nothing in them eased the same: his palm turned 85° in a frame as he was up. */
  private easeHands(hands: { L: Hand; R: Hand }): void {
    const stays = 1 - smooth(clamp(this.since / EASES, 0, 1));
    if (stays <= 0) return;
    for (const side of this.emptied) {
      hands[side].vis.traverse((bone) => {
        const turn = this.playedHands.get(bone);
        if (!turn) return;
        // (put back before his model poses again: a hand round a handle is closed once, as he takes it up, not every
        // frame, and eased over itself it stayed as it was in the chair)
        this.eased.set(bone, bone.quaternion.clone());
        bone.quaternion.slerp(turn, stays);
      });
    }
  }

  /** what stood by him, on its way from there to how his class carries it (`easePast`) */
  private leaving: Piece[] = [];
  /** That kept out of his legs on the way: his bow's string swung through his thigh as he was up. */
  private easePast(j: Joints, hands: { L: Hand; R: Hand }): void {
    const share = smooth(clamp((OFF_LEGS.for - this.since) / OFF_LEGS.lets, 0, 1));
    if (share <= 0) this.leaving = [];
    if (!this.leaving.length) return;
    j.root.updateMatrixWorld(true);
    const worn = j.root.userData.legsReach as LegsReach, reach = { ...worn, thigh: worn.coat };
    for (const { node, left, along } of this.leaving) {
      const { vis } = hands[left ? 'L' : 'R'], held = within(undone(rigidOf(vis, _parent)), rigidOf(node, _want), rigid());
      const out = outOfLegs(along!, _want.at, _want.turn, j, reach, _aside).multiplyScalar(share);
      node.userData.heldOut = out.length();
      _want.at.add(out);
      if (out.lengthSq() > 1e-8) this.bringHand(j, vis, left, { at: _want.at.clone(), turn: _want.turn.clone() }, held, 1);
    }
  }

  private remember(j: Joints, hands: { L: Hand; R: Hand }): void {
    for (const { vis } of [hands.L, hands.R]) {
      vis.traverse((bone) => {
        this.playedHands.set(bone, (this.playedHands.get(bone) ?? new Quat()).copy(bone.quaternion));
      });
    }
    for (const joint of [...trunkOf(j), ...armJointsOf(j, 'L'), ...armJointsOf(j, 'R')]) {
      this.played.set(joint, (this.played.get(joint) ?? new Quat()).copy(joint.quaternion));
    }
  }

  private showPieces(): void {
    for (const { drawn } of this.pieces) {
      for (const { node, at, turn } of drawn) {
        this.homes.push({ node, at: node.position.clone(), turn: node.quaternion.clone() });
        // (a staff's crystal goes on turning on its mount)
        if (!node.userData.sitAnimated && !node.parent?.userData.sitAnimated) {
          node.position.copy(at);
          node.quaternion.copy(turn);
        }
        if (node.visible) continue;
        node.visible = true;
        this.shown.push(node);
      }
    }
  }

  /** His feet, hips and back. */
  private bend(j: Joints): void {
    const { stance, back } = this.motion!;
    if (stance) {
      const now = readTrack(stance, 6, this.frame, []);
      stand(j, now.slice(0, 5) as unknown as Stance, now[5] % 1);
    }
    if (!back) return;
    const [bent, turned, leaned] = readTrack(back, 3, this.frame, _values);
    j.spine.rotation.x += bent * RAD;
    j.spine.rotation.y += turned * RAD;
    j.spine.rotation.z += leaned * RAD;
  }

  private arms(j: Joints, hands: { L: Hand; R: Hand }): void {
    const { arms, fists } = this.motion!;
    const eased = this.easedIn();
    for (const side of ['L', 'R'] as const) {
      const [closed] = readTrack(fists[side], 1, this.frame, _values);
      // (it only closes what his pose has open: laid twice a frame, it's closed no further by the second)
      for (const [bone, fist] of this.fists[side]) {
        const open = this.openAt(bone);
        bone.quaternion.copy(open).slerp(fist, closed);
        this.easeIn(bone, eased);
      }
      const joints = armJointsOf(j, side);
      const now = readTrack(arms[side], 12, this.frame, _values);
      joints.forEach((joint, k) => { joint.quaternion.fromArray(now, k * 4).normalize(); });
      joints[2].quaternion.multiply(_q.copy(hands[side].vis.quaternion).invert());
      if (this.holdsShield[side]) this.bendOnto(joints[2], hands[side].vis, side, closed);
      for (const joint of joints) this.easeIn(joint, eased);
      if (eased < 1 && this.pair) {
        const away = PAIR_ENTRY.out * Math.sin(Math.PI * eased);
        joints[0].quaternion.premultiply(_q.setFromAxisAngle(OUT, side === 'L' ? away : -away));
      }
      // (laid on his leg all the while, the tavern's mug never came to his lips)
      const drunk = this.drinking(side);
      if (drunk > 0) joints.forEach((joint, k) => { joint.quaternion.slerp(this.drink.arm[k], drunk); });
    }
    this.opened.clear();
  }

  /** The hand `drawn` on `wrist` bent onto the shield's grip as far as it's `closed`, no further than a wrist goes. */
  private bendOnto(wrist: Node, drawn: Node, side: 'L' | 'R', closed: number): void {
    const bend = new Quat().slerp(this.bent[side], closed);
    const onForearm = wrist.quaternion.clone().multiply(bend).multiply(drawn.quaternion);
    clampWrist(onForearm.clone(), side === 'L', onForearm);
    wrist.quaternion.copy(onForearm.multiply(_q.copy(drawn.quaternion).invert())).normalize();
  }

  /** How far each elbow is swung to ease his shoulder, and was as this frame began (degrees). */
  private readonly swung = { L: { frame: 0, was: 0, now: 0, most: 0 }, R: { frame: 0, was: 0, now: 0, most: 0 } };

  /** The way `side`'s elbow is swung now, on its way to the `best`, as far as it may go in the frames since the last. */
  private swingTo(side: 'L' | 'R', best: number): number {
    const swung = this.swung[side];
    // (his arms are posed twice a frame: the second from where the first began)
    if (this.frame !== swung.frame) {
      swung.was = swung.now;
      swung.most = SWINGS_BY * Math.max(0, this.frame - swung.frame);
      swung.frame = this.frame;
    }
    swung.now = swung.was + clamp(best - swung.was, -swung.most, swung.most);
    return swung.now;
  }

  /** How far he is from how he stood as he began into the motion's own pose. */
  private easedIn(): number { return smooth(clamp(this.frame / FRAMES / (this.pair ? PAIR_ENTRY.time : EASES), 0, 1)); }

  private get pair(): boolean {
    return !!this.motion?.from.endsWith('-pair') || this.motion?.from === 'belt-swordSword';
  }

  /** `node` still on its way from where it was as he began. */
  private easeIn(node: Node, eased: number): void {
    const from = eased < 1 && this.began.get(node);
    if (from) node.quaternion.copy(_q.copy(from).slerp(node.quaternion, eased));
  }

  /** each finger's turn as his class posed it this frame, before a fist was laid over it */
  private readonly opened = new Map<Node, Quat>();
  private openAt(bone: Node): Quat {
    let open = this.opened.get(bone);
    if (!open) this.opened.set(bone, open = bone.quaternion.clone());
    return open;
  }

  /** the arm he drinks with, as his drink poses it this frame, and how far it's left to that */
  private readonly drink: { side: 'L' | 'R'; share: number; arm: Quat[] } = { side: 'L', share: 0, arm: [] };

  /** The arm that `drinks` (none: his last) kept as his class posed it, and given over to it or taken back. */
  private leaveToDrink(j: Joints, drinks: 'L' | 'R' | undefined, dt: number): void {
    const { drink } = this;
    if (drinks) drink.side = drinks;
    drink.share = clamp(drink.share + (drinks ? dt : -dt) / EASES, 0, 1);
    drink.arm = armJointsOf(j, drink.side).map((joint) => joint.quaternion.clone());
  }

  /** How far `side`'s arm is his drink's now. */
  private drinking(side: 'L' | 'R'): number { return this.drink.side === side ? smooth(this.drink.share) : 0; }

  /** `piece` where the motion has it: in his hand, on the floor or on his back, or between two of them. */
  private place(piece: Piece, j: Joints, hands: { L: Hand; R: Hand }, on: SitPlace): void {
    const { baked, node, left } = piece;
    const drawn = hands[left ? 'L' : 'R'].vis;
    const [onFloor, onChest, gripped] = readTrack(baked.held, 3, this.frame, []);
    // (as this one sits in his fist, moved in it as the studio's was)
    within(piece.inHand, placeAt(baked.hand, this.frame, _grip), _grip);
    within(rigidOf(drawn, _parent), _grip, _want);
    if (onChest > 0 && baked.chest) {
      within(rigidOf(baked.belt ? j.hips : j.chest, _parent), placeAt(baked.chest, this.frame, _other), _other);
      if (baked.belt && piece.belt) this.intoHook(baked.belt, piece.belt);
      lerped(_want, _other, onChest);
    }
    if (onFloor > 0 && baked.floor) {
      this.floorPlace(piece, j, on);
      if (gripped > 0 && !baked.leans) this.tipAlong(piece, j, on, gripped);
      lerped(_want, _other, onFloor);
    }
    let kept = Math.max(onFloor, onChest) * gripped;
    if (onFloor * gripped > 0 && !baked.leans) this.withinReach(piece, j, drawn, onFloor * gripped);
    // (on a lower seat his hand comes lower than it was posed: what it holds stays out of the ground, and he with it)
    const shies = SHIES * (1 - Math.max(onFloor, onChest)) * this.easedIn();
    const under = liftedOff(-clearOf(piece.ends, _want, on), shies);
    const up = this.holdUp(piece, under, gripped);
    if (up > 0) {
      _want.at.y += up;
      kept = gripped;
    }
    if (piece.along) {
      const out = outOfLegs(piece.along, _want.at, _want.turn, j, j.root.userData.legsReach as LegsReach, _aside).multiplyScalar(gripped);
      node.userData.heldOut = out.length();
      _want.at.add(out);
      kept = Math.max(kept, gripped * smooth(Math.min(1, out.length() / 0.02)));
    }
    if (kept > 0.01) this.bringHand(j, drawn, left, _want, _grip, kept);
    put(node, _want);
    if (baked.belt && piece.belt) {
      turnHook(piece.belt.ring, onChest > 0 ? { grip: _want.at, turn: _want.turn, at: piece.belt.at } : undefined);
    }
    // (for the lab: out of his hand on purpose)
    node.userData.hung = Math.max(onFloor, onChest) > 0;
    if (gripped < 0.01 && onFloor + onChest > 0.99) {
      this.kept.keep(node, onChest > onFloor ? (baked.belt ? j.hips : j.chest) : null);
    }
  }

  /** How far `piece` is held up, `under` the ground by so much: all of that at once, and let down over a few frames
   *  while his hand has it. */
  private holdUp({ heldUp }: Piece, under: number, gripped: number): number {
    // (his arms are posed twice a frame: the second from where the first began)
    if (this.frame !== heldUp.frame) {
      const since = Math.abs(this.frame - heldUp.frame);
      const left = heldUp.now * LETS_DOWN.left ** since;
      heldUp.was = left > LETS_DOWN.least ? left : 0;
      heldUp.frame = this.frame;
    }
    heldUp.now = Math.max(under, heldUp.was * gripped, 0);
    return heldUp.now;
  }

  /** What hangs on his belt (`_other`) moved from the hook it was posed in to his own, `hook`: his is a little wider of him
   *  with no coat on, and each weapon hangs by a point of its own. */
  private intoHook({ ring, at }: { ring: [number, number, number]; at: number }, hook: { ring: Node; at: number }): void {
    const posed = _p.fromArray(ring).applyQuaternion(_parent.turn).add(_parent.at);
    _other.at.sub(posed).add(hook.ring.getWorldPosition(_size));
    _other.at.addScaledVector(_p.set(0, 1, 0).applyQuaternion(_other.turn), at - hook.at);
  }

  /** What he keeps hold of where it stands (`_want`) brought within his arm's reach: sat higher than he was posed, his
   *  hand fell short of it. A heavy one comes nearer him along the ground, a light one is held up off it. */
  private withinReach(piece: Piece, j: Joints, drawn: Node, share: number): void {
    const [shoulder, elbow] = armJointsOf(j, piece.left ? 'L' : 'R').map((joint) => rigidOf(joint, rigid()).at);
    const hand = rigidOf(drawn, rigid()).at;
    const most = (shoulder.distanceTo(elbow) + elbow.distanceTo(hand)) * REACHES;
    const short = within(_want, undone(_grip), rigid()).at.sub(shoulder).negate();
    const far = short.length();
    if (far <= most) return;
    if (this.motion!.both) {
      const level = Math.hypot(short.x, short.z);
      const near = Math.sqrt(Math.max(0, most * most - short.y * short.y));
      short.setY(0).multiplyScalar(Math.max(0, level - near) / Math.max(level, 1e-6));
    } else short.multiplyScalar(1 - most / far);
    const settled = piece.baked.floor ? 1 - this.offItsPlace(piece, this.posedAt(piece)) : 0;
    _want.at.addScaledVector(short, share * settled);
  }

  /** Where `piece` was posed on the floor this frame. */
  private posedAt = (piece: Piece): Rigid => placeAt(piece.baked.floor!, this.frame, rigid());

  /** Where the floor has `piece` now (world, into `_other`). */
  private floorPlace(piece: Piece, j: Joints, on: SitPlace): void {
    const { baked, ends } = piece;
    placeAt(baked.floor!, this.frame, _other);
    // (what stands by his feet stands by them on a deeper seat too: by where he'd sit, a greatsword set down before him
    // came 13 cm nearer on the campfire's log and went into his belly; but by his hips where it stands as he sits, or
    // his arm was held straight out to it)
    // (what leans goes by the seat's front only as it nears it: moved so all the way, an axe let down before a bed's
    // foot brought his forearm 11 cm into his chest)
    const off = this.offItsPlace(piece, _other);
    const byFeet = on.feet - posedFeet(this.motion!);
    if (baked.leans) piece.ahead ??= this.leansAhead(piece, on);
    // Leave the bedside clear where he swings his legs onto the quilt.
    if (this.motion!.from === 'bed-pair') _other.at.x += (piece.left ? 1 : -1) * PAIR_ROOM.bed * (1 - off);
    _other.at.z += byFeet * off + (baked.leans ? piece.ahead! * (1 - off) : 0);
    rigidOf(j.root, _parent);
    _parent.at.addScaledVector(_p.set(0, 0, 1).applyQuaternion(_parent.turn), -on.ahead).setY(on.floor);
    within(_parent, _other, _other);
    const low = clearOf(ends, _other, on);
    const till = Math.min(...baked.lands.map(([from, to]) => Math.max(from - this.frame, this.frame - to, 0)));
    const lands = low < NEAR_FLOOR && till < LANDING ? smooth(1 - till / LANDING) : 0;
    // (what leans comes all the way down as it nears its place, however short: posed with a long staff, a mage's rod
    // was left upright in the air beside his bed, its foot 68 cm off the boards)
    if (low < 0) _other.at.y -= low;
    else _other.at.y -= low * Math.max(lands, baked.leans && !FLOOR_CANARY.asPosed ? 1 - off : 0);
  }

  /** What he keeps hold of tipped on its end with him as he gets up or sits (`_other`): it stands where it does by his
   *  hips, and his feet are nearer or further than he was posed. Kept upright, he rose past it on a bench, his hand left
   *  behind his shoulder. */
  private tipAlong(piece: Piece, j: Joints, on: SitPlace, share: number): void {
    const high = _other.at.y - on.floor;
    if (high < TIPS) return;
    const [sat] = readTrack(this.motion!.sat, 1, this.frame, _values);
    const stands = 1 - this.offItsPlace(piece, this.posedAt(piece));
    const ahead = (on.feet - posedFeet(this.motion!)) * stands * (1 - sat) * share;
    const facing = _p.set(0, 0, 1).applyQuaternion(rigidOf(j.root, _parent).turn);
    const across = new Vec3(facing.z, 0, -facing.x).normalize();
    const turn = new Quat().setFromAxisAngle(across, Math.atan2(ahead, high));
    const foot = lowestOf(piece.ends, _other);
    _other.at.sub(foot).applyQuaternion(turn).add(foot);
    _other.turn.premultiply(turn);
  }

  /** How far `piece`, at `now`, still is from where it stands or lies as he sits: 0 there, 1 from `SETTLES` off it. */
  private offItsPlace(piece: Piece, now: Rigid): number {
    piece.rests ??= placeAt(piece.baked.floor!, this.motion!.rests[0], rigid());
    return smooth(clamp(now.at.distanceTo(piece.rests.at) / SETTLES, 0, 1));
  }

  /** How much further ahead than baked `piece` is to stand to lean just clear of what he sits on (m). */
  private leansAhead(piece: Piece, on: SitPlace): number {
    const rests = placeAt(piece.baked.floor!, this.motion!.rests[0], rigid());
    const under = lowest(piece.ends, rests);
    const radius = on.top / 2;
    // (under each part of it: a log's side is uneven, and an axe slanted across 30 cm of one was 7 cm into its bark)
    const fronts = new Map<number, (height: number) => number>();
    const frontAt = (x: number) => {
      const aside = Math.round(x / FRONT_EVERY) * FRONT_EVERY;
      let front = fronts.get(aside);
      if (!front) fronts.set(aside, front = on.front!(aside));
      return front;
    };
    let ahead = -Infinity;
    for (const point of piece.points) {
      _p.copy(point).applyQuaternion(rests.turn).add(rests.at);
      if (on.edge !== undefined) {
        // (a maul's head goes in under the rail)
        const down = on.top - (_p.y - under);
        if (down > 0 && down < RAIL) ahead = Math.max(ahead, on.edge - _p.z);
        continue;
      }
      if (on.front) {
        ahead = Math.max(ahead, frontAt(_p.x)(_p.y - under) - _p.z + FRONT_CLEAR);
        continue;
      }
      const over = Math.abs(_p.y - under - radius);
      if (over < radius) ahead = Math.max(ahead, Math.sqrt(radius * radius - over * over) - on.behind - _p.z);
    }
    return Number.isFinite(ahead) ? Math.max(-LEANS_BACK, ahead) : 0;
  }

  /** His arm brought `share` of the way to where his hand has `piece` as `grip` says, his wrist no further than it
   *  bends: past that the piece slants in his fist. */
  private bringHand(j: Joints, drawn: Node, left: boolean, piece: Rigid, grip: Rigid, share: number, eases = true): void {
    const goal = within(piece, undone(grip), rigid());
    const joints = armJointsOf(j, left ? 'L' : 'R');
    if (rigidOf(drawn, rigid()).at.distanceTo(goal.at) < 1e-4) return;
    const palmAt = () => PALM.clone().applyMatrix4(drawn.matrixWorld);
    const size = drawn.getWorldScale(new Vec3());
    const held = PALM.clone().multiply(size).applyQuaternion(goal.turn).add(goal.at);
    const to = palmAt().lerp(held, share);
    // (never quite straight, or no straighter than it's posed: a hand drawn back a centimetre from there threw his
    // elbow out by 13 in a frame, and a posed arm drawn back to this as his hand closed threw it out by 11)
    const [shoulder, elbow] = joints.map((joint) => rigidOf(joint, rigid()).at);
    const whole = shoulder.distanceTo(elbow) + elbow.distanceTo(palmAt());
    const most = Math.max(whole * REACHES, shoulder.distanceTo(palmAt()));
    if (to.distanceTo(shoulder) > most) to.sub(shoulder).setLength(most).add(shoulder);
    const turned = drawn.getWorldQuaternion(new Quat()).slerp(goal.turn, share);
    const settle = () => {
      for (let round = 0; round < 3; round++) {
        bringArm(joints, palmAt, to);
        // (his forearm moved: his hand turned back to how it has the piece)
        const onForearm = joints[2].parent!.getWorldQuaternion(new Quat()).invert().multiply(turned);
        clampWrist(onForearm.clone(), left, onForearm);
        joints[2].quaternion.copy(onForearm.multiply(_q.copy(drawn.quaternion).invert())).normalize();
        joints[2].updateMatrixWorld(true);
      }
      bringArm(joints, palmAt, to);
    };
    settle();
    const side = left ? 'L' : 'R';
    if (eases) easeShoulder(joints, left, to, settle, this.swung[side].now, (best) => this.swingTo(side, best));
  }

  /** His empty hands on his thighs as they lie on this seat: by the arm alone, a hand came down 13 cm into a leg that
   *  lay higher than where it was posed. */
  private layOnLegs(j: Joints, hands: { L: Hand; R: Hand }): void {
    for (const side of ['L', 'R'] as const) {
      const rests = this.motion!.onLegs?.[side];
      if (!rests) continue;
      const on = readTrack(rests.on, 1, this.frame, _values)[0] * (1 - this.drinking(side));
      if (on <= 0.01) continue;
      const thigh = rigidOf(side === 'L' ? j.thighL : j.thighR, _want);
      const grip = placeAt(rests.hand, this.frame, _grip);
      // On the ground the bigger Warrior rests on the raised knee. On a stool he
      // lifts the hand away from his thigh before reaching back for the weapon.
      if (this.motion!.from === 'fire-pair') thigh.at.y += PAIR_ROOM.fire + PAIR_ROOM.lift * (1 - on);
      if (this.motion!.from === 'back-pair') thigh.at.y += PAIR_ROOM.lift * (1 - on) * 4;
      this.bringHand(j, hands[side].vis, side === 'L', thigh, grip, on, false);
    }
  }

  /** His left hand on a two-hander his right one has. */
  private keepLeft(j: Joints, hands: { L: Hand; R: Hand }): void {
    const { both } = this.motion!;
    const [weapon] = this.pieces;
    if (!both || !weapon) return;
    const [on] = readTrack(both.on, 1, this.frame, _values);
    if (on <= 0.01) return;
    weapon.node.updateMatrixWorld(true);
    // (moved, his arm would take what hangs from it along: a two-hander hangs from his right)
    this.bringHand(j, hands.L.vis, true, rigidOf(weapon.node, _want), placeAt(both.hand, this.frame, _grip), on);
  }
}

/** An arm whose shoulder is past its range eased back into it: its elbow swung round the line from his shoulder to
 *  `to`, no further than it takes and on the side it's `swung` to already where either will do; `follow` says how much
 *  of it there's time for. `settle` puts his hand back on what it holds. */
function easeShoulder(
  joints: Node[], left: boolean, to: Vec3, settle: () => void, swung: number, follow: (best: number) => number,
): void {
  const [shoulder] = joints;
  const past = () => shoulderExcess(shoulder.quaternion, left);
  let least = past();
  if (least <= 0 && Math.abs(swung) < 0.1) {
    follow(0);
    return;
  }
  const start = joints.map((joint) => joint.quaternion.clone());
  const line = to.clone().sub(new Vec3().setFromMatrixPosition(shoulder.matrixWorld)).normalize();
  const swing = (by: number) => {
    joints.forEach((joint, k) => joint.quaternion.copy(start[k]));
    shoulder.updateMatrixWorld(true);
    turnInWorld(shoulder, new Quat().setFromAxisAngle(line, by * RAD));
    settle();
    return past();
  };
  let best = 0;
  for (let by = SWING; by <= SWINGS && least > 0; by += SWING) {
    for (const way of swung < 0 ? [-by, by] : [by, -by]) {
      const now = swing(way);
      if (now < least) [least, best] = [now, way];
    }
  }
  swing(follow(best));
}

/** `node` put at `want` in the world, its size its own. */
function put(node: Node, want: Rigid): void {
  _m.compose(want.at, want.turn, _one);
  const inside = node.parent!.matrixWorld.clone().invert().multiply(_m);
  inside.decompose(node.position, node.quaternion, _size);
  node.updateMatrixWorld(true);
}

const armJointsOf = (j: Joints, side: 'L' | 'R'): Node[] => (
  side === 'L' ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR]
);

const WAYS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vec3(x, y, z))));

/** How high the lowest of `ends` is with their piece at `place` (world). */
function lowest(ends: readonly Vec3[], place: Rigid): number {
  let low = Infinity;
  for (const end of ends) low = Math.min(low, _p.copy(end).applyQuaternion(place.turn).y);
  return low + place.at.y;
}

/** How high the lowest of `ends` is over the floor under it, their piece at `place` (world). */
function clearOf(ends: readonly Vec3[], place: Rigid, { floor, ground }: SitPlace): number {
  if (!ground) return lowest(ends, place) - floor;
  let low = Infinity;
  for (const end of ends) {
    _p.copy(end).applyQuaternion(place.turn).add(place.at);
    low = Math.min(low, _p.y - ground(_p.x, _p.z));
  }
  return low;
}

/** How far up what is `deep` in the ground is lifted out of it, begun `shies` over it so it's eased into and out of. */
const liftedOff = (deep: number, shies: number): number => (
  Math.abs(deep) < shies ? (deep + shies) ** 2 / (4 * shies) : Math.max(0, deep)
);

/** The lowest of `ends` itself, so. */
function lowestOf(ends: readonly Vec3[], place: Rigid): Vec3 {
  const at = ends.map((end) => end.clone().applyQuaternion(place.turn).add(place.at));
  return at.reduce((a, b) => (b.y < a.y ? b : a));
}

/** how far apart a seat's front is read along what leans on it (m) */
const FRONT_EVERY = 0.12;
/** how far off a seat's front as read a piece leans (m): its bark and ledges stand out between the places read */
const FRONT_CLEAR = 0.015;
/** how many points of a piece are kept to lean it by */
const POINTS = 240;

/** What of `node` as drawn is furthest from its grip each way, and points all over it, in its own turn and the
 *  world's size. */
function shapeOf(node: Node): { ends: Vec3[]; points: Vec3[] } {
  const all: Vec3[] = [];
  const back = undone(rigidOf(node, _want));
  const best = WAYS.map(() => ({ far: -Infinity, at: new Vec3() }));
  const corner = new Vec3();
  node.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    const { position } = part.geometry.attributes;
    for (let k = 0; k < position.count; k++) {
      corner.fromBufferAttribute(position, k).applyMatrix4(part.matrixWorld).applyQuaternion(back.turn).add(back.at);
      all.push(corner.clone());
      WAYS.forEach((way, i) => {
        const far = way.dot(corner);
        if (far > best[i].far) { best[i].far = far; best[i].at.copy(corner); }
      });
    }
  });
  const every = Math.max(1, Math.floor(all.length / POINTS));
  return { ends: best.map(({ at }) => at), points: all.filter((_, k) => k % every === 0) };
}
