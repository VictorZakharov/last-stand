// One of the village's folk whole, his body in its clothes as Bulwark's people module makes it (grow.worker.ts), moved
// by the game's own rig. His hips, back and head stand as the harness made them; each arm
// and leg is bent between his own joint and where the rig has his hand or foot, so what he holds stays in his hand; what
// hangs (Bertram's apron, Odo's) is swung by the module's cloth, 240 bones after his joints.
// Drawn by bodyDrawn.ts: this much is a worker's too, where a partner's body is stood off the page (bodyApart.ts).
import { Bone, Mat4, Maths, Node, Quat, Skeleton, Vec3 } from '../../../engine/api/index.ts';
import { loadPeople } from '../../../engine/people';
import { rigidLocals } from '../../../engine/pkg/bulwark.js';
import { tunable } from '../../../core/tuning';
import type { HandJoints } from '../hands';
import { fitHandle, type HandleFit } from './handleFit';
import type { Joints } from '../rig';
import type { GrownBody } from './growing';
import { handSkin, type SkinOn } from './handSkin';
import { LapCloth } from './lapCloth';
import { TWISTS } from './twists';
import type { Grows } from './who';
import type { SatOn } from './worn';

/** The man he's put on: his rig, his hands as posed, and how far under the rig's ankles it stands on the floor (m). */
export interface BodyOnHim { joints: Joints; hands: readonly [HandJoints, HandJoints]; sole: number }

/** each one's head beside the size he was made with, about where it turns on his neck: right for his height, it looked
 *  too big over his shoulders from a talk's 2 m. `dressedHead`: all of them, for trying a size by eye */
const HEADS: Readonly<Partial<Record<Grows, number>>> = {
  bertram: 0.88, odo: 0.94, ranger: 1.03, 'ranger-tracker': 1.03, 'ranger-elder': 1.03,
};
const HEAD = tunable('dressedHead', { size: 1 });

/** Whether what hangs swings, and how near he must be for it (m): at any distance in his room. Let go past 7 m it went
 *  back to how his legs carry it in one frame, up to 29 cm as he walked, and took 14 to 22 ms to be hung again. */
export const HANGS = { on: true, near: 100, seat: true };
/** Where he's seen from, on the page (bodyDrawn.ts): a worker knows of no camera, and swings it. */
export const SEEN: { from: (() => Vec3) | null } = { from: null };
/** What stands someone's body where it isn't drawn: all of `GrownBody` but its parts, and how high his soles are. */
export interface BodyStood { who: Grows; grown: GrownBody; low: number }
/** Cloth that's to be seen for the first time hangs first: so many frames of it (the engine lets it down over a few, then
 *  brings it in over half a second), as many a frame of the game's as fit in `most` (ms), everyone's together: nine men
 *  come at once had 4 ms each, 25 of one frame. Walked in on, Hollis had a corner of his coat over his table for three
 *  quarters of a second. */
export const HANGS_FIRST = { frames: 60, most: 4 };
/** ...and in the lab so many a frame, whatever they take: by the clock its runs of one tree hung him differently. */
const HANGS_FIRST_IN_LAB = 8;
/** what of this frame's has gone, and when it began (ms) */
const hanging = { since: -Infinity, gone: 0 };
/** Whether there's still time this frame for cloth to hang first. */
function timeToHang(): boolean {
  const now = performance.now(), inLab = '__labClock' in globalThis;
  // (the lab's clock stands still within a frame; no frame of the game's is shorter than its first's turn)
  if (inLab ? now !== hanging.since : now - hanging.since > 2 * HANGS_FIRST.most) Object.assign(hanging, { since: now, gone: 0 });
  return hanging.gone < (inLab ? HANGS_FIRST_IN_LAB : HANGS_FIRST.most);
}
/** Who lays his hands on his lap as he gets up and sits (`overLap`). */
const LAPS: ReadonlySet<Grows> = new Set<Grows>(['hollis']);
/** Sat: his hips under this much of their height stood. */
const SAT_BELOW = 0.8;
/** What of a frame he took on the page (ms), for the lab: his joints, and what hangs. */
const pageNow = (): number =>
  (globalThis as { __labClock?: { realNow(): number } }).__labClock?.realNow() ?? performance.now();
export const BODY_COST = { joints: 0, cloth: 0, frames: 0 };

/** how far under his hips what hangs is held to another standing of it (`apartBy`), of the harness's metres */
const HEM = 0.3;
/** how many cells hang (`HangingCloth.bones`), and how much further than straight an arm or leg reaches before it's lengthened */
const CELLS = 240, STRAIGHT = 0.9995;
/** which way his thumb's nail faces at rest (his left, x across him; by the module's own colours of it) */
const NAIL = [-0.1, -0.4, 0.9] as const;
/** and which way its last bone lies: bent 21° from the one before as he was made, which came on top of the rig's bend, and a
 *  hand at rest held its thumb out like a hook */
const THUMB_TIP = [-0.68, -0.73, 0.08] as const;
/** The rig's open hand holds its thumb 30° before its palm, a loop in the air beside a man's own hanging hand (his target's
 *  lies along it): there it's turned back by `by` (rad), and round a handle, as far before the palm as `held`, `over` outwards:
 *  his own is stouter, and its tip was in the forefinger's. */
const THUMB_RESTS = { by: -0.42, open: 0.55, held: 0.74, over: 0.16 };
/** His own hand is fitted to a handle (handleFit.ts) as the rig's closes on one: its middle finger's root bent over `from`
 *  (less is one that hangs or hooks a string), not over `to` (one shut in the palm). */
const GRIPS = { from: 0.45, to: 1.18 };
/** The rig may leave a hanging arm turned about itself by 66 degrees, its elbow no guide as it's straight: the cloth over his
 *  shoulder went round with it, and came through the leather on it. He turns by `share` of it up to `low` from hanging
 *  (rad), by all of it from `high`. */
const SHOULDER_TURN = { share: 0.3, low: 0.7, high: 1.7 };
const DOWN = new Vec3(0, -1, 0), BACK = new Vec3(0, 0, 1);
/** about how far apart the points his hands' skin is read by are (his own metres) */
const SKIN_APART = 0.004;
const SIDES = [{ side: 'L', s: 1 }, { side: 'R', s: -1 }] as const;
/** a bone's place, turn and size */
const BONE = 10;
const cellLocals = new Float64Array(CELLS * BONE);

/** A finger of his: its three joints' numbers, the rig's own three, and each joint's turn from its rest to the rig's (straight
 *  down the hand, its nail to the hand's back). */
interface Finger { at: [number, number, number]; of: Node[]; straight: Quat[] }
interface Limb {
  s: number; root: number; mid: number; end: number; long: [number, number];
  /** each part's turn from how it hangs at rest to straight down */
  straight: [Quat, Quat];
  game: { root: Node; mid: Node; end: Node };
  fingers: Finger[];
  /** an arm's: its hand's turn from its rest to the rig's, his forearm's way at rest, his hand's turn about it now, and
   *  the bones that share it (twists.ts) */
  fits: Quat; about: Vec3; twist: number; twists: Bone[];
  /** an arm's: how its hand goes on each handle it has held, by the handle's radius, and the one it's on now, how much of it */
  grips: Map<number, HandleFit>; grip: HandleFit | null; held: number;
}

/** The turn that takes `way` to `to` and `side` as near `toSide` as it then goes. */
function turnTo(way: Vec3, side: Vec3, to: Vec3, toSide: Vec3): Quat {
  const frame = (along: Vec3, beside: Vec3): Mat4 => {
    const y = along.clone().normalize(), z = beside.clone().addScaledVector(y, -beside.dot(y)).normalize();
    return new Mat4().makeBasis(new Vec3().crossVectors(y, z), y, z);
  };
  return new Quat().setFromRotationMatrix(frame(to, toSide).multiply(frame(way, side).transpose()));
}

/** His body on him: its skeleton, stood a frame at a time as the rig stands (`frame`). */
export class DressedBody {
  /** what his skeleton stands in: the harness's metres, at his size, under his rig's root */
  readonly place = Object.assign(new Node(), { name: 'dressed' });
  /** his head's bone (what grows on his head hangs on it, from where the harness has it: `headFrom`) */
  readonly head: Bone;
  readonly headFrom: Mat4;
  readonly skeleton: Skeleton;
  /** his head's skin's three bones, the back's twice: its shader reads the head's as the third */
  readonly neckSkeleton: Skeleton;
  /** his size beside the harness's */
  readonly size: number;
  private readonly bones: Bone[] = [];
  private readonly rest: Vec3[];
  private readonly inverses: Mat4[];
  private readonly arms: Limb[];
  private readonly legs: Limb[];
  private readonly hips: number;
  private readonly back: number;
  private readonly at: number;
  /** how much further under his ankles the rig's soles are than his shoes' (the harness's metres) */
  private readonly lift: number;
  private readonly worldWas = new Quat();
  private readonly toPlace = new Mat4();
  private readonly skins: (SkinOn[] | null)[] = [null, null];
  private lap: LapCloth | null = null;
  private cloth: import('../../../engine/pkg-people/people').HangingCloth | null = null;
  private hung = false;
  /** how many frames of it are still to hang before it's as he wears it */
  private toHang = HANGS_FIRST.frames;
  /** what the cloth was last told of a seat, and by what it was swung, for the lab */
  seat: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  get told(): { stands: Float32Array; carried: Float32Array; names: readonly string[] } {
    return { stands: this.stands, carried: this.carried, names: this.grown.names };
  }
  private readonly carried: Float32Array;
  private readonly stands = new Float32Array(16);
  private time = 0;

  /** the numbers his cloth hangs by, kept to hang it anew */
  private hangs: Float32Array | null = null;
  private readonly low: number;

  /** `low`: how high his soles are, where `grown` comes without its parts. */
  constructor(readonly grown: GrownBody, private readonly him: BodyOnHim, readonly who: Grows, low?: number) {
    this.low = low ?? soleOf(grown);
    const { joints: j } = him, { names, rest, inverses } = grown;
    const at = (name: string): number => names.indexOf(name);
    this.rest = names.map((_, joint) => new Vec3().fromArray(rest, 3 * joint));
    this.inverses = names.map((_, joint) => new Mat4().fromArray(inverses, 16 * joint));
    [this.hips, this.back, this.at] = [at('hips'), at('back'), at('head')];
    const hipsUp = j.P.hipY, neckUp = hipsUp + j.spine.position.y + j.chest.position.y + j.neck.position.y + j.head.position.y;
    this.size = neckUp / this.rest[this.at].y;
    this.place.scale.setScalar(this.size);
    // (none of his rig's: listed with it as his gear changed, no pose of his mirror's fitted him again and he stood frozen)
    this.place.userData.unposed = true;
    j.root.add(this.place);
    for (const name of names) this.bones.push(this.boneOf(name));
    // (room for what hangs in every one: Odo's apron hangs in his finest alone, and he's put on in the soonest first)
    for (let cell = 0; cell < CELLS; cell++) this.bones.push(this.boneOf(`cell ${cell}`));
    const binds = [...this.inverses, ...this.bones.slice(names.length).map(() => new Mat4())];
    const turned = SIDES.map(({ side }) => Array.from({ length: TWISTS }, (_, n) => {
      const bone = this.boneOf(`twist ${n + 1}.${side}`);
      this.bones.push(bone);
      binds.push(this.inverses[at(`forearm.${side}`)]);
      return bone;
    }));
    this.skeleton = new Skeleton(this.bones, binds);
    this.head = this.bones[this.at];
    this.headFrom = this.inverses[this.at];
    const back = this.bones[this.back];
    this.neckSkeleton = new Skeleton([back, back, this.head], [binds[this.back], binds[this.back], binds[this.at]]);
    this.carried = new Float32Array(16 * names.length);
    this.lift = this.rest[at('foot.L')].y - this.low - him.sole / this.size;
    this.arms = SIDES.map(({ side, s }) => this.limb(['arm', 'forearm', 'hand'], side, s,
      { root: j[`shoulder${side}`], mid: j[`elbow${side}`], end: j[`hand${side}`] }));
    this.legs = SIDES.map(({ side, s }) => this.limb(['thigh', 'shin', 'foot'], side, s,
      { root: j[`thigh${side}`], mid: j[`knee${side}`], end: j[`ankle${side}`] }));
    for (const [arm, limb] of this.arms.entries()) {
      const hand = him.hands[arm], { side, s } = SIDES[arm], own = (name: string): Vec3 => this.rest[at(`${name}.${side}`)];
      const across = own('finger2-1').clone().sub(own('finger5-1')), down = own('finger3-1').clone().sub(own('hand'));
      const theirs = [hand.f[0], hand.f[3], hand.f[1]].map(({ j }) => j[0].position);
      limb.fits = turnTo(down, across, theirs[2].clone(), theirs[0].clone().sub(theirs[1]));
      limb.twists = turned[arm];
      const back = new Vec3(0, 0, 1).applyQuaternion(limb.fits.clone().invert());
      const nail = new Vec3(s * NAIL[0], NAIL[1], NAIL[2]), tip = new Vec3(s * THUMB_TIP[0], THUMB_TIP[1], THUMB_TIP[2]);
      limb.fingers = [hand.thumb, ...hand.f].map((digit, finger) => {
        const joints = [1, 2, 3].map((n) => at(`finger${finger + 1}-${n}.${side}`)) as Finger['at'];
        const ways = [1, 2].map((n) => this.rest[joints[n]].clone().sub(this.rest[joints[n - 1]]).normalize());
        return { at: joints, of: digit.j, straight: [ways[0], ways[1], finger ? ways[1] : tip].map((way) => turnTo(way, finger ? back : nail, DOWN, BACK)) };
      });
    }
    this.hang(grown.cloth);
    // (gathered as he's put on, behind his door: some 10 ms, a dropped frame as he first got up)
    if (LAPS.has(who)) this.lap = this.lapOf();
    this.frame(0);
  }

  /** What hangs swung from `numbers` (none for none), where nothing of his does yet. */
  hang(numbers: Float32Array): void {
    if (this.hung || !numbers.length) return;
    this.hung = true;
    this.hangs = numbers;
    this.hangAnew();
  }
  /** His cloth let down again from where he stands now: it was swung elsewhere meanwhile, or not at all. */
  hangAnew(): void {
    const { hangs } = this;
    if (hangs) void loadPeople().then((module) => { this.cloth = new module.HangingCloth(hangs); });
  }

  /** What stands him in a worker. */
  get apart(): BodyStood {
    const { names, rest, inverses } = this.grown;
    return { who: this.who, low: this.low, grown: { names, rest, inverses, cloth: this.hangs ?? new Float32Array(), parts: [], ms: 0 } };
  }
  /** How each of his bones stands, `BONE` numbers each (`Node.placeBy`), and them stood so. */
  stood(): Float32Array {
    const numbers = new Float32Array(BONE * this.bones.length);
    for (const [at, { position: p, quaternion: q, scale: s }] of this.bones.entries()) {
      numbers.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z], BONE * at);
    }
    return numbers;
  }
  standBy(numbers: Float32Array): void {
    const { bones, at: head } = this;
    if (numbers.length !== BONE * bones.length) return;
    // (his head alone is read here, for what hangs on it: told a bone at a time, nine men's took 2 ms of each frame)
    const { link } = this.place;
    if (link) {
      link.laid(bones, numbers, 0);
      bones[head].placeBy(numbers, BONE * head);
    } else for (let at = 0; at < bones.length; at++) bones[at].placeBy(numbers, BONE * at);
  }

  /** How far two standings of him are apart: his joints by the number, which must be none, and what hangs by where each
   *  cell carries a point `HEM` under his hips (mm at his size; a cell's numbers are its move from how it was made): it
   *  swings from when its module came and by the clock, so no two let down are the same. */
  apartBy(mine: Float32Array, sent: Float32Array | undefined): { most: number; where: string; hangs: number } {
    if (sent?.length !== mine.length) return { most: Infinity, where: 'his grown body', hangs: 0 };
    const first = BONE * this.grown.names.length, last = first + BONE * CELLS;
    let most = 0, at = 0, hangs = 0;
    for (let i = 0; i < mine.length; i++) {
      if (i === first) i = last;
      const by = Math.abs(mine[i] - sent[i]);
      if (!(by <= most)) [most, at] = [Number.isNaN(by) ? Infinity : by, i];
    }
    const carries = (numbers: Float32Array, i: number, out: Vec3): Vec3 =>
      out.copy(this.rest[this.hips]).setY(this.rest[this.hips].y - HEM).applyQuaternion(turn.fromArray(numbers, i + 3)).add(segment.fromArray(numbers, i));
    for (let i = first; i < last; i += BONE) {
      hangs = Math.max(hangs, 1000 * this.size * carries(mine, i, tmp).distanceTo(carries(sent, i, across)));
    }
    return { most, where: `his body's ${this.bones[Math.floor(at / BONE)].name}`, hangs };
  }

  private boneOf(name: string): Bone {
    const bone = Object.assign(new Bone(), { name: `dressed ${name}` });
    this.place.add(bone);
    return bone;
  }

  private limb(parts: [string, string, string], side: string, s: number, game: Limb['game']): Limb {
    const [root, mid, end] = parts.map((name) => this.grown.names.indexOf(`${name}.${side}`));
    const ways = [this.rest[mid].clone().sub(this.rest[root]), this.rest[end].clone().sub(this.rest[mid])];
    return {
      s, root, mid, end, game, fingers: [], twist: (-s * Math.PI) / 2, twists: [], fits: new Quat(), about: ways[1].clone().normalize().negate(), grips: new Map(), grip: null, held: 0,
      long: [ways[0].length(), ways[1].length()],
      straight: ways.map((way) => new Quat().setFromUnitVectors(way.clone().normalize(), DOWN)) as [Quat, Quat],
    };
  }

  /** Where the rig stands now read, which `turnOf` and `placeOf` are told from. */
  private stand(): void {
    this.place.getWorldQuaternion(this.worldWas).invert();
    this.toPlace.copy(this.place.matrixWorld).invert();
  }

  /** The way `of` (a joint of the rig) is turned in `place`. */
  private readonly turnOf = (of: Node, out: Quat): Quat => of.getWorldQuaternion(out).premultiply(this.worldWas);
  /** Where `of` is in `place`, as its world was last read. */
  private readonly placeOf = (of: Node, out: Vec3): Vec3 => out.setFromMatrixPosition(of.matrixWorld).applyMatrix4(this.toPlace);

  /** His hand's skin (`arm`: 0 his left, 1 his right) with its bones as the rig has that hand now, before the rest of him
   *  is stood: for a pose that keeps it out of what it lies on. */
  skinOfHand(arm: 0 | 1): readonly SkinOn[] {
    const limb = this.arms[arm], { vis } = this.him.hands[arm], hand = this.bones[limb.end], skin = this.handSkinOf(arm);
    this.stand();
    hand.quaternion.copy(this.turnOf(vis, hand.quaternion)).multiply(limb.fits);
    this.placeOf(vis, hand.position);
    limb.grip = null;
    this.fingers(limb);
    for (const { bone } of skin) bone.updateWorldMatrix(false, false);
    return skin;
  }

  private handSkinOf(arm: 0 | 1): readonly SkinOn[] {
    return this.skins[arm] ??= handSkin(this.grown, this.bones, this.inverses, SIDES[arm].side, SKIN_APART);
  }

  private lapOf = (): LapCloth => new LapCloth(this.grown, this.bones, this.inverses, CELLS);
  /** What he wears over his lap, each point where it was last drawn (his root's frame, m), three numbers each: for a hand
   *  laid on his thigh. */
  overLap(): Float32Array {
    return (this.lap ??= this.lapOf()).read(this.size);
  }

  /** Him stood as his rig stands this frame, and what hangs swung (`dt` on). */
  frame(dt: number, satOn: SatOn | null = null): void {
    const began = pageNow(), { joints: j } = this.him, { bones, rest } = this;
    this.stand();
    const { turnOf, placeOf } = this;
    const hips = bones[this.hips], back = bones[this.back], head = bones[this.at];
    turnOf(j.hips, hips.quaternion);
    placeOf(j.hips, hips.position).add(tmp.set(0, rest[this.hips].y - j.P.hipY / this.size, 0).applyQuaternion(hips.quaternion));
    turnOf(j.chest, back.quaternion);
    back.position.copy(rest[this.back]).sub(rest[this.hips]).applyQuaternion(hips.quaternion).add(hips.position);
    turnOf(j.head, head.quaternion);
    head.scale.setScalar((HEADS[this.who] ?? 1) * HEAD.size);
    head.position.copy(rest[this.at]).sub(rest[this.back]).applyQuaternion(back.quaternion).add(back.position);
    for (const [arm, limb] of this.arms.entries()) {
      const { game } = limb, { vis } = this.him.hands[arm], root = bones[limb.root];
      root.position.copy(rest[limb.root]).sub(rest[this.back]);
      // (his shoulder slid as the rig's shoulder girdle slides it)
      const { rest: hung } = game.root.userData as { rest?: Vec3 };
      if (hung) root.position.add(tmp.copy(game.root.position).sub(hung).multiplyScalar(1 / this.size));
      root.position.applyQuaternion(back.quaternion).add(back.position);
      // (his hand's way first: reading it brings his arm's places up to this frame's)
      const posed = turnOf(vis, bones[limb.end].quaternion);
      placeOf(vis, bones[limb.end].position);
      this.grips(limb, arm as 0 | 1, posed);
      this.bend(limb, placeOf(game.mid, pole));
      this.hand(limb, posed);
    }
    for (const limb of this.legs) {
      const foot = bones[limb.end], root = bones[limb.root];
      root.position.copy(rest[limb.root]).sub(rest[this.hips]).applyQuaternion(hips.quaternion).add(hips.position);
      turnOf(limb.game.end, foot.quaternion);
      placeOf(limb.game.end, foot.position).add(tmp.set(0, this.lift, 0).applyQuaternion(foot.quaternion));
      this.bend(limb, placeOf(limb.game.mid, pole));
    }
    const stood = pageNow();
    this.swing(dt, satOn);
    BODY_COST.joints += stood - began;
    BODY_COST.cloth += pageNow() - stood;
    BODY_COST.frames++;
  }

  /** `turned` with its down brought to `pointing` the shortest way. */
  private along(turned: Quat, pointing: Vec3): Quat {
    return turned.premultiply(turn.setFromUnitVectors(down.copy(DOWN).applyQuaternion(turned), pointing));
  }
  /** An upper arm's turn about itself, beside how it hangs from his back, brought to what his shoulder follows. */
  private lessTurned(turned: Quat, pointing: Vec3): void {
    const back = this.bones[this.back].quaternion;
    const { share, low, high } = SHOULDER_TURN, off = down.copy(DOWN).applyQuaternion(back).angleTo(pointing);
    const follows = share + (1 - share) * Maths.smoothstep(off, low, high);
    if (follows < 1) turned.copy(this.along(hangs.copy(back), pointing).slerp(whole.copy(turned), follows));
  }

  /** `limb` bent from its root to its end towards `pole`, its two parts as long as his own (longer, both alike, where
   *  the rig reaches further than he can). */
  private bend(limb: Limb, towards: Vec3): void {
    const [root, mid] = [this.bones[limb.root], this.bones[limb.mid]], end = this.bones[limb.end].position;
    const way = across.subVectors(end, root.position), far = Math.max(way.length(), 1e-6), whole = (limb.long[0] + limb.long[1]) * STRAIGHT;
    const longer = Math.max(1, far / whole), upper = limb.long[0] * longer, lower = limb.long[1] * longer;
    way.divideScalar(far);
    const along = (upper * upper - lower * lower + far * far) / (2 * far), out = Math.sqrt(Math.max(0, upper * upper - along * along));
    const aside = tmp.subVectors(towards, root.position);
    aside.addScaledVector(way, -aside.dot(way));
    if (aside.lengthSq() < 1e-8) aside.set(0, 0, 1);
    mid.position.copy(root.position).addScaledVector(way, along).addScaledVector(aside.normalize(), out);
    for (const [part, bone, to, long, of] of [
      [0, root, mid.position, limb.long[0], limb.game.root], [1, mid, end, limb.long[1], limb.game.mid],
    ] as const) {
      const pointing = segment.subVectors(to, bone.position), reach = pointing.length();
      pointing.divideScalar(reach);
      this.along(this.turnOf(of, bone.quaternion), pointing);
      if (part === 0 && limb.twists.length) this.lessTurned(bone.quaternion, pointing);
      bone.quaternion.multiply(limb.straight[part]);
      bone.scale.set(1, reach / long, 1);
    }
  }

  /** His hand as the rig's is turned (`posed`, its fingers down, its thumb across), his forearm turned some of the way
   *  with it. */
  private hand(limb: Limb, posed: Quat): void {
    const forearm = this.bones[limb.mid], hand = this.bones[limb.end];
    hand.quaternion.copy(posed).multiply(limb.fits);
    const own = turn.copy(forearm.quaternion).invert().multiply(hand.quaternion);
    let about = 2 * Math.atan2(own.x * limb.about.x + own.y * limb.about.y + own.z * limb.about.z, own.w);
    while (about - limb.twist > Math.PI) about -= 2 * Math.PI;
    while (about - limb.twist < -Math.PI) about += 2 * Math.PI;
    limb.twist = about;
    for (const [n, bone] of limb.twists.entries()) {
      bone.position.copy(forearm.position);
      bone.scale.copy(forearm.scale);
      bone.quaternion.copy(forearm.quaternion).multiply(turn.setFromAxisAngle(limb.about, (about * (n + 1)) / TWISTS));
    }
    this.fingers(limb);
  }

  /** What his hand on `arm` holds, as the rig's (turned `posed`) does, and his wrist as far off it as his own palm is deep. */
  private grips(limb: Limb, arm: 0 | 1, posed: Quat): void {
    const { holds, vis, f } = this.him.hands[arm], root = f[1].j[0].rotation.x, end = this.bones[limb.end], k = vis.scale.x;
    limb.held = holds ? Maths.clamp(Math.min((root - GRIPS.from) / 0.12, (GRIPS.to - root) / 0.04), 0, 1) : 0;
    limb.grip = holds ? limb.grips.get(holds.r) ?? null : null;
    if (holds && !limb.grip && limb.held === 1) {
      const wrist = new Vec3().copy(end.position), turned = new Quat().copy(posed), was = new Quat().copy(end.quaternion);
      const handle = {
        at: new Vec3(0, holds.y, holds.z).multiplyScalar(k / this.size).applyQuaternion(turned).add(wrist),
        way: new Vec3(1, 0, 0).applyAxisAngle(ACROSS.set(0, 0, 1), -holds.slant).applyQuaternion(turned), r: holds.r / this.size,
      };
      const digits = limb.fingers.map(({ at }) => at.map((joint) => this.bones[joint]));
      const long = limb.fingers.map(({ at }) => this.rest[at[0]].distanceTo(this.rest[at[1]]));
      limb.grip = fitHandle(this.handSkinOf(arm), digits, long, handle, (fit) => {
        limb.grip = fit;
        end.position.copy(wrist).add(tmp.set(0, 0, fit.off).applyQuaternion(turned));
        end.quaternion.copy(turned).multiply(limb.fits);
        this.fingers(limb);
      });
      limb.grips.set(holds.r, limb.grip);
      end.position.copy(wrist);
      end.quaternion.copy(was);
    }
    if (limb.grip) end.position.add(tmp.set(0, 0, limb.grip.off * limb.held).applyQuaternion(posed));
  }

  /** Each finger of his hand bent as the rig's is, from his own knuckles. */
  private fingers(limb: Limb): void {
    const { rest, bones } = this;
    for (const [digit, finger] of limb.fingers.entries()) {
      let from = limb.end;
      const back = digit ? null : this.thumbRests(finger.of[0]);
      let more = 0;
      for (let n = 0; n < 3; n++) {
        const bone = bones[finger.at[n]], parent = bones[from];
        bone.position.copy(rest[finger.at[n]]).sub(rest[from]).applyQuaternion(parent.quaternion).add(parent.position);
        finger.of[n].getWorldQuaternion(bone.quaternion).premultiply(this.worldWas);
        if (limb.grip) more += limb.grip.more[digit][n] * limb.held;
        if (more) bone.quaternion.multiply(turn.setFromAxisAngle(ACROSS.set(1, 0, 0), more));
        bone.quaternion.multiply(finger.straight[n]);
        if (back) bone.quaternion.premultiply(back);
        from = finger.at[n];
      }
    }
  }

  /** How far his thumb is turned back from the rig's, in his own frame: about the way across his hand. */
  private thumbRests(root: Node): Quat {
    const { x, y, z, w } = root.quaternion, before = 2 * (y * z + w * x);
    const open = Maths.clamp((THUMB_RESTS.held - before) / (THUMB_RESTS.held - THUMB_RESTS.open), 0, 1);
    root.parent!.getWorldQuaternion(palm).premultiply(this.worldWas);
    return rests.setFromAxisAngle(ACROSS.set(1, 0, 0).applyQuaternion(palm), Maths.lerp(THUMB_RESTS.over, THUMB_RESTS.by, open));
  }

  /** What hangs swung, by his joints as they stand. */
  private swing(dt: number, satOn: SatOn | null): void {
    const { cloth, bones, inverses, carried } = this, joints = inverses.length;
    if (!cloth) return;
    this.time += dt;
    for (let joint = 0; joint < joints; joint++) {
      const bone = bones[joint];
      into.compose(bone.position, bone.quaternion, bone.scale).multiply(inverses[joint]).toArray(carried, 16 * joint);
    }
    this.place.matrixWorld.toArray(this.stands);
    cloth.set_around(0, 0, 0, this.him.joints.root.getWorldPosition(tmp).y);
    const { hips, P } = this.him.joints, ground = tmp.y;
    // (the chair he's on as whoever sits him down has it, never one guessed from how low he is: Odo lowered to his crate
    // was told of one, which his apron, up on his thighs, happened to clear)
    const sat = HANGS.seat && satOn && hips.getWorldPosition(segment).y - ground < SAT_BELOW * P.hipY;
    this.seat = sat ? [...satOn] : [0, 0, 0, 0, 0, 0];
    cloth.set_seat(...this.seat);
    const near = HANGS.on && !(SEEN.from && tmp.distanceTo(SEEN.from()) >= HANGS.near) ? 1 : 0;
    let hung = cloth.bones(this.time, this.stands, carried, near);
    for (; near && this.toHang > 0 && timeToHang(); this.toHang--) {
      const began = performance.now();
      this.time += 1 / 60;
      hung = cloth.bones(this.time, this.stands, carried, near);
      hanging.gone += '__labClock' in globalThis ? 1 : performance.now() - began;
    }
    // Keep the page's joints current for lap reads and worker snapshots. placeBy copies each
    // transform, so the next character can use the same buffer.
    const cells = Math.min(CELLS, rigidLocals(hung, cellLocals));
    for (let cell = 0; cell < cells; cell++) bones[joints + cell].placeBy(cellLocals, BONE * cell);
  }
}

/** How high the soles of the shoes he wears now are, him stood as he was made (the harness's metres): under nothing,
 *  as it's his bare feet that stand at nothing (they were taken to be there, and he stood 25 mm in the floor). */
function soleOf({ names, parts }: GrownBody): number {
  const feet = ['foot.L', 'foot.R'].map((name) => names.indexOf(name));
  let low = 0;
  for (const { mesh: { positions }, joints, weights } of parts) {
    for (let at = 0; at < positions.length / 3; at++) {
      if (feet.includes(joints[4 * at]) && weights[4 * at] > 0.9) low = Math.min(low, positions[3 * at + 1]);
    }
  }
  return low;
}

const into = new Mat4(), tmp = new Vec3(), pole = new Vec3(), across = new Vec3(), segment = new Vec3(), down = new Vec3();
const turn = new Quat(), hangs = new Quat(), whole = new Quat(), palm = new Quat(), rests = new Quat(), ACROSS = new Vec3();
