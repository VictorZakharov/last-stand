// Odo's day in his shop (merchant.ts poses his body from it; world/houses/merchant.ts gives him its places and the things he
// handles): what he's doing and where his feet stand, a frame at a time. Behind his counter he works at one task after
// another (from Kenneth: "sometimes doing something else like stocking or checking something out... It should be
// different tasks"): jars from the crate stocked onto a shelf, the shelves dusted, a dagger picked up and looked over,
// a coin weighed on his scale, a line written in his ledger. Now and then he glances at whoever is in his shop. A
// customer coming in, or up to his counter, has him set down what he holds, walk to his desk and greet them ("when
// player comes in he leaves those tasks and goes right to desk to help customer"); once nobody stands at the counter
// for a while, and no trade is open, he goes back to work. Talked to away from his desk he stays where he is. Each task is a generator run a frame at a time, so it reads
// as the steps a person takes, and dropping it mid-way is how he's interrupted.
// His body moves smoothly to where he goes (`Walker`), never faster than feet planted under it and stepped would keep
// up (each foot stays where it was set down until it falls too far behind where it should stand, then steps there);
// the legs merchant.ts draws are the heroes' gait's (folkGait.ts), which plants and steps them under that body. Every place is in the shop's frame (`S`: the room's group, his root's parent); what his hands do is in his
// root's frame, worked out each frame from where he stands.
import { Box3, Mat4, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { AT_COUNTER_WITHIN } from '../../data/talkShots';
import { clamp, damp, mulberry, seedOfBeat, smooth } from '../../util';
import { bookShape, pageHeight, type BookShape } from './book';

/** A place he stands, facing `yaw` (0 faces +z, the shop's door, over his counter); `faced`: sidestepped to, facing
 *  that way all the way there. */
export interface Spot { x: number; z: number; yaw: number; faced?: boolean }

/** A thing he handles: lying in the shop (its parent the shop's group) or in one of his hands. */
export interface Thing {
  obj: Node;
  /** where it belongs, and where it lies now while it isn't held (the shop's frame) */
  home: { pos: Vec3; turn: Quat };
  at: { pos: Vec3; turn: Quat };
  /** how it sits in a hand: its origin and its turn in the hand's frame */
  grip: { pos: Vec3; turn: Quat };
  /** its turn set down on the counter, about his facing (a jar stands, a blade lies flat) */
  laid: Quat;
  /** how far the fingers close on it (`poseHand`'s curl): round a handle a full fist, over a jar's neck less */
  curl: number;
  held: 'L' | 'R' | null;
}

/** His shop as he works in it: all in its frame. */
export interface OdoShop {
  /** the counter's top, the z of its near (his) and far edges, and where a customer stands up to it */
  counter: { top: number; near: number; far: number; front: Vec3 };
  /** where he serves from */
  desk: Spot;
  /** the top coin on the scale's near pan, the ledger's middle (where he writes), and the ledger as it lies */
  pan: Vec3; ledger: Vec3; book: Ledger;
  /** the scale's parts (his hand keeps clear of them: the lab reads them) */
  scale: ScaleParts;
  /** the gem he takes from the tray to look over (`obj` lying at `at`), and the tray (its foot's middle on the
   *  counter, its rim's radius and its velvet's top over its foot) */
  gem: { obj: Node; at: Vec3 };
  bowl: { at: Vec3; r: number; floor: number };
  /** the jars on the crate, the shelf's places they go to, where he stands to look along it, and the crate's corner
   *  he goes round to its front */
  stock: { stand: Spot; corner: Spot; crates: CrateOf[]; jars: Thing[]; slots: Vec3[]; hold: JarHold };
  /** the line along the middle of the way behind the counter (z) he walks along, clear of the counter and the shelves */
  aisle: number;
  /** the duster in its pot, where he stands to take it, and where he dusts from (the shelves' front, its rows) */
  dust: { duster: Thing; take: Spot; spots: Spot[]; front: number; rows: number[]; boards: Box3[] };
  /** the dagger lying on the counter, and where he stands to take it */
  blade: { dagger: Thing; stand: Spot };
}

/** A crate of the two his jars stand on, one on the other: the middle of its foot, its size and its turn (m, the shop's
 *  frame). */
export interface CrateOf { x: number; y: number; z: number; w: number; h: number; d: number; turn: number }

/** How he holds a jar round its belly: its widest `belly` over its foot, across his palm `cy` down his hand and `gap`
 *  off its plane (his hand's own units: models/hands.ts `wrapRound`). */
export interface JarHold { belly: number; cy: number; gap: number }

/** A balance scale's parts as solids (the shop's frame): its base's drums (each its foot's middle, radius and
 *  height), its rods (the post, the fork, the beam, the pointer's plate, each chain: a segment and a radius) and its
 *  pans (each its floor's middle, its rim's radius and the rim's height over the floor). */
export interface ScaleParts {
  drums: { at: Vec3; r: number; h: number }[];
  rods: { a: Vec3; b: Vec3; r: number; what?: string }[];
  pans: { at: Vec3; r: number; h: number }[];
}

/** His ledger lying open on the counter (the shop's frame): the middle of its cover's foot, its turn about the up
 *  (its spine along its own z), how wide it lies open (book.ts `bookShape`'s size) and its cover's thickness. */
export interface Ledger { at: Vec3; turn: number; size: number; cover: number }

/** the ledger's cover's half width (across its spine) and half depth (along it), as a share of its size */
const COVER_HALF = { across: 0.52, along: 0.36 };
/** how far off the ledger's edges a hand is still held over it (m): past them its top falls away as far as the hand
 *  is off it, so a hand coming onto the pages or going off them rises over the edge, never through it */
const LEDGER_EDGE = 0.06;

/** What's worked out once of a ledger: its pages' shape, its turn's cosine and sine, and its top's highest. */
interface LedgerMade { shape: BookShape; c: number; s: number; highest: number }
const made = new WeakMap<Ledger, LedgerMade>();
function madeOf(book: Ledger): LedgerMade {
  let m = made.get(book);
  if (!m) {
    const shape = bookShape(book.size);
    const highest = book.at.y + book.cover + shape.edge + shape.crest + shape.printed;
    made.set(book, m = { shape, c: Math.cos(book.turn), s: Math.sin(book.turn), highest });
  }
  return m;
}

/** The highest the ledger's top stands (the shop's frame): a point over it is clear of it. */
export const ledgerHighest = (book: Ledger): number => madeOf(book).highest;

/** (x, z) of the shop's frame in the ledger's own: across its spine and along it */
function inLedger(book: Ledger, x: number, z: number): { across: number; along: number } {
  const { c, s } = madeOf(book), dx = x - book.at.x, dz = z - book.at.z;
  return { across: dx * c - dz * s, along: dx * s + dz * c };
}

/** The ledger's top at (across, along) of its own frame, on it. */
function topIn(book: Ledger, across: number, along: number): number {
  const shape = madeOf(book).shape;
  const onPages = Math.abs(across) <= shape.half && Math.abs(along) <= shape.depth / 2;
  const top = onPages ? pageHeight(shape, Math.abs(across) / shape.half) + shape.printed : 0;
  return book.at.y + book.cover + top;
}

/** How deep the point `at` of the shop's frame is in the ledger (m; 0 or less outside it): its least way out of its
 *  cover or of its pages' block, up through their top where they lie (down in the gutter, up to their crest and down
 *  to the fore-edge, book.ts) or out through an edge. Read straight down alone, a fingertip a millimetre inside a
 *  fore-edge read as a centimetre into the pages. */
export function ledgerDepth(book: Ledger, at: Vec3): number {
  const { across, along } = inLedger(book, at.x, at.z);
  const shape = madeOf(book).shape, foot = book.at.y, y = at.y;
  const sideways = (wide: number, deep: number) => Math.min(wide - Math.abs(across), deep - Math.abs(along));
  const cover = Math.min(foot + book.cover - y, y - foot,
    sideways(book.size * COVER_HALF.across, book.size * COVER_HALF.along));
  const pages = Math.min(topIn(book, across, along) - y, y - foot - book.cover, sideways(shape.half, shape.depth / 2));
  return Math.max(cover, pages);
}

/** What a hand over (x, z) of the shop's frame must keep over: the ledger's top where it's on it, falling away past
 *  its edges as far as it's off them (`LEDGER_EDGE`), -Infinity further off. */
export function ledgerFloor(book: Ledger, x: number, z: number): number {
  const { across, along } = inLedger(book, x, z);
  const wide = book.size * COVER_HALF.across, deep = book.size * COVER_HALF.along;
  const onAcross = clamp(across, -wide, wide), onAlong = clamp(along, -deep, deep);
  const off = Math.hypot(across - onAcross, along - onAlong);
  return off > LEDGER_EDGE ? -Infinity : topIn(book, onAcross, onAlong) - off;
}

/** What an arm does this frame: from its rest (hanging, or on the counter at his desk) to `at` by `w`. */
export interface ArmGoal {
  w: number;
  /** the wrist, and the hand's turn (his root's frame) */
  at: Vec3; turn: Quat;
  curl: number; drum: number;
  /** how far its fingers fan (0.15 as a hand rests) */
  spread: number;
  /** how far its fingers are wrapped round a jar's belly (0 to 1: merchant.ts `wrapRound`), as it closes on one or
   *  lets one go (holding one, all the way) */
  round: number;
}

/** What his body does this frame, set fresh each frame by the task under way. */
export interface Doing {
  L: ArmGoal; R: ArmGoal;
  /** his arms' rest: hanging at his sides, or on the counter (at his desk) */
  onCounter: boolean;
  /** leaning forward (rad), lowering his hips (m), turning his chest (rad) */
  bend: number; crouch: number; twist: number;
  /** where he looks (his root's frame) */
  look: Vec3;
  /** a nod (0 to 1, down and back), the coin, the gem and the quill held, his right hand in a pinch for the coin or
   *  the gem */
  nod: number; coin: boolean; gem: boolean; quill: boolean; pinch: 'coin' | 'gem' | null;
  /** where the duster's feathers brush the shelf, while they do (the shop's frame: it raises the dust) */
  dusting: Vec3 | null;
}

/** What he's given each frame: where the customers in the shop stand (the shop's frame, on the floor), and whether a
 *  trade is open. */
export interface OdoScene {
  customers: readonly Vec3[]; trading: boolean; listener?: Vec3;
  /** in a party: what his day goes by, as the game that leads his shop has it (world/roomLives/merchant.ts), and where
   *  the customer he has his eye on and the one who talks to him stand; alone, all read from `customers` */
  heed?: OdoHeed; watched?: Vec3; talker?: Vec3;
  /** others are in his shop too (a remark said to one of them slows his work for none) */
  together?: boolean;
}
/** What of the heroes in his shop his day goes by: how many are in, whether one is at the counter, and whether all are
 *  well off it. */
export interface OdoHeed { in: number; near: boolean; far: boolean }

/** Odo at a beat of his day (a task begun, a customer gone to, a way of waiting at his desk): enough for another game
 *  to go on from it as this one does (net/placeLife.ts). Plain data. */
export interface OdoWhole {
  /** his day's seed, the beat's number and what it begins */
  seed: number; n: number; begins: 'task' | 'serve' | 'wait';
  /** his place, facing and speed */
  at: [x: number, z: number, yaw: number, vx: number, vz: number];
  asked: OdoTask | null; last: OdoTask | null; stocked: boolean; weighed: number;
  /** what isn't where it belongs, by its place in `things`: the hand it's in, where it lies and its turn */
  things: [number, 'L' | 'R' | null, number[], number[]][];
  /** the glance, the customers before, how long to his going to one (s, -1: none calls), how long they've been off the
   *  counter and how long he's stood at his desk (s) */
  glance: [next: number, left: number]; before: number; call: number; far: number; here: number;
}

export type OdoTask = 'stock' | 'dust' | 'inspect' | 'weigh' | 'write';
/** the ways he waits at his desk */
export type Waiting = 'rest' | 'lean' | 'belt' | 'read';
const TASKS: readonly OdoTask[] = ['write', 'stock', 'weigh', 'dust', 'inspect'];

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const UP = new Vec3(0, 1, 0), X = new Vec3(1, 0, 0), Y = UP, Z = new Vec3(0, 0, 1);
/** 0 outside [a, b], 1 inside it, eased in and out over `rise` at each end */
export const span = (t: number, a: number, b: number, rise: number): number =>
  smooth(clamp((t - a) / rise, 0, 1)) * (1 - smooth(clamp((t - (b - rise)) / rise, 0, 1)));
/** where `t` is between a and b (0 to 1) */
export const along = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const fx = new Vec3(), fy = new Vec3(), fz = new Vec3(), basis = new Mat4();
/** A hand's turn (his root's frame): its fingers along `fingers`, its palm facing `palm`. */
export function handTurn(fingers: Vec3, palm: Vec3, out: Quat): Quat {
  fy.copy(fingers).normalize().negate();
  fz.copy(palm).negate();
  fz.addScaledVector(fy, -fz.dot(fy)).normalize();
  fx.crossVectors(fy, fz);
  return out.setFromRotationMatrix(basis.makeBasis(fx, fy, fz));
}

/** a customer: how near the counter's front calls him to his desk (m), how far off they must stand for him to go back
 *  to work (and for how long, s), and how long he keeps at his task once called (s) */
export const SERVE = { near: 1.7, far: 2.6, after: 6, finish: 1.6 };

/** how far apart his feet stand from his middle, how fast he walks and turns, a step's time and lift */
export const GAIT = { stance: 0.105, speed: 0.6, accel: 1.2, turn: 2.4, step: 0.46, lift: 0.055, lead: 0.2 };
/** a step's foot: how far its toes are ahead of the ankle and its heel behind (m), how high the ankle stands over the
 *  floor (merchant.ts's `ANKLE_H`), the heel's lift as the toes push off and the toes' as the heel lands (rad) */
const FOOT = { toe: 0.15, heel: 0.075, ankle: 0.086, push: 0.42, strike: 0.28 };
/** a step's parts (shares of it): the heel peeling up off the toes, the swing through, the heel down and the foot
 *  rolled flat onto the floor */
const ROLL = { off: 0.2, land: 0.85 };

/** How far the ankle moves (along the foot, up) as the foot turns `pitch` (+ heel up about its toes, - toes up about
 *  its heel): a foot rolls over its toes and its heel, never through the floor. */
function rolled(pitch: number, out: { along: number; up: number }): { along: number; up: number } {
  const { toe, heel, ankle } = FOOT;
  if (pitch >= 0) {
    out.along = toe * (1 - Math.cos(pitch)) + ankle * Math.sin(pitch);
    out.up = toe * Math.sin(pitch) + ankle * (Math.cos(pitch) - 1);
  } else {
    const q = -pitch;
    out.along = heel * Math.cos(q) - ankle * Math.sin(q) - heel;
    out.up = heel * Math.sin(q) + ankle * (Math.cos(q) - 1);
  }
  return out;
}
const _roll = { along: 0, up: 0 };
/** how near a foot must stand to where it should before it's left there: walking, and settling still */
const STEP_AT = { moving: 0.07, still: 0.035, turn: 0.28 };

interface Foot {
  /** where it stands (or, stepping, where it is now), its heading, how high it's lifted, its toes' pitch */
  x: number; z: number; yaw: number; lift: number; pitch: number;
  step: { fx: number; fz: number; fyaw: number; tx: number; tz: number; tyaw: number; k: number; dur: number; len: number } | null;
  /** how long since it last landed (s) */
  down: number;
}

/** His body's place and his feet, stepped to keep under it. */
export class Walker {
  x: number; z: number; yaw: number;
  vx = 0; vz = 0;
  /** the velocity he's being taken to this frame (m/s, the shop's frame: his legs are told it, `LegIK.intend`) */
  wantX = 0; wantZ = 0;
  goal: Spot;
  feet: [Foot, Foot];
  /** the hips' bob and sway this frame, from the steps */
  bob = 0; sway = 0;
  /** how long he has stood still (s), and which foot stepped last */
  private still = 0;
  private last = 1;

  constructor(at: Spot) {
    this.x = at.x; this.z = at.z; this.yaw = at.yaw;
    this.goal = { ...at };
    const foot = (s: number): Foot => {
      const [x, z] = this.ideal(s, at.x, at.z, at.yaw, 0, 0);
      return { x, z, yaw: at.yaw, lift: 0, pitch: 0, step: null, down: 1 };
    };
    this.feet = [foot(1), foot(-1)];
  }

  /** stood at `at` at once, his feet under him */
  place(at: Spot): void {
    this.x = at.x; this.z = at.z; this.yaw = at.yaw; this.vx = this.vz = this.wantX = this.wantZ = 0;
    this.goal = { ...at };
    this.feet.forEach((f, i) => {
      [f.x, f.z] = this.ideal(i === 0 ? 1 : -1, at.x, at.z, at.yaw, 0, 0);
      f.yaw = at.yaw; f.lift = f.pitch = 0; f.step = null; f.down = 1;
    });
  }

  get speed(): number { return Math.hypot(this.vx, this.vz); }
  get stepping(): boolean { return !!(this.feet[0].step || this.feet[1].step); }
  /** whether he stands at his goal, turned to it, his feet settled under him */
  get arrived(): boolean {
    const d = Math.hypot(this.goal.x - this.x, this.goal.z - this.z);
    return d < 0.02 && Math.abs(wrap(this.goal.yaw - this.yaw)) < 0.05 && this.speed < 0.05 && !this.stepping
      && this.feet.every((f, i) => this.error(f, i === 0 ? 1 : -1, 0) < STEP_AT.still + 0.01);
  }

  /** where foot `s` (1 his left, -1 his right) would stand under a body at (x, z) facing yaw, moving (vx, vz) */
  private ideal(s: number, x: number, z: number, yaw: number, vx: number, vz: number, lead = GAIT.lead): [number, number] {
    const c = Math.cos(yaw), si = Math.sin(yaw), ox = s * GAIT.stance;
    return [x + ox * c + vx * lead, z - ox * si + vz * lead];
  }

  private error(f: Foot, s: number, lead: number): number {
    const [ix, iz] = this.ideal(s, this.x, this.z, this.yaw, this.vx, this.vz, lead);
    return Math.hypot(f.x - ix, f.z - iz) + 0.25 * Math.abs(wrap(f.yaw - this.yaw));
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const g = this.goal, dx = g.x - this.x, dz = g.z - this.z, d = Math.hypot(dx, dz);
    // (toward his goal, slowing to stop on it; never faster than his feet keep up, and turned to his way before he
    // sets off along it: walked off at once, a foot was left half a metre behind his body)
    const behind = Math.max(this.error(this.feet[0], 1, 0), this.error(this.feet[1], -1, 0));
    const offWay = d > 0.3 && !g.faced ? Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) : 0;
    const keepUp = clamp(1 - (behind - 0.22) / 0.15, 0.15, 1) * clamp(1 - (offWay - 0.5) / 1.0, 0.15, 1);
    const want = d > 0.004 ? Math.min(GAIT.speed * keepUp, Math.sqrt(2 * GAIT.accel * 0.7 * d)) : 0;
    this.wantX = d > 0.004 ? (dx / d) * want : 0;
    this.wantZ = d > 0.004 ? (dz / d) * want : 0;
    let ax = this.wantX - this.vx, az = this.wantZ - this.vz;
    const a = Math.hypot(ax, az), most = GAIT.accel * dt;
    if (a > most) { ax *= most / a; az *= most / a; }
    this.vx += ax; this.vz += az;
    this.x += this.vx * dt; this.z += this.vz * dt;
    if (d < 0.004 && this.speed < 0.02) { this.x = g.x; this.z = g.z; this.vx = this.vz = 0; }
    // (he faces the way he walks, turning to his goal's facing as he comes to it; he sidesteps a short way, and all
    // of it where he's to go `faced`)
    const travel = Math.atan2(dx, dz), k = g.faced ? 0 : smooth(clamp((d - 0.3) / 0.4, 0, 1));
    const face = g.yaw + wrap(travel - g.yaw) * k;
    const turn = clamp(wrap(face - this.yaw) * 4, -GAIT.turn, GAIT.turn);
    this.yaw = wrap(this.yaw + turn * dt);
    // --- the feet ---
    const moving = this.speed > 0.05 || Math.abs(turn) > 0.15;
    this.still = moving ? 0 : this.still + dt;
    this.bob = 0; this.sway = 0;
    for (const [i, f] of this.feet.entries()) {
      f.down += dt;
      const st = f.step;
      if (!st) continue;
      st.k = Math.min(1, st.k + dt / st.dur);
      // (heel to toe: the heel peels up off the toes, the foot swings through and its toes come up, the heel lands
      // and the foot rolls flat; a short step, a shuffle, rolls less)
      const swing = clamp((st.k - ROLL.off) / (ROLL.land - ROLL.off), 0, 1), e = smooth(swing);
      const roll = clamp(st.len / 0.3, 0.15, 1);
      const base = { x: st.fx + (st.tx - st.fx) * e, z: st.fz + (st.tz - st.fz) * e };
      f.yaw = st.fyaw + wrap(st.tyaw - st.fyaw) * e;
      if (st.k < ROLL.off) f.pitch = FOOT.push * roll * smooth(st.k / ROLL.off);
      else if (st.k < ROLL.land) f.pitch = roll * (FOOT.push + (-FOOT.strike - FOOT.push) * e);
      else f.pitch = -FOOT.strike * roll * (1 - smooth((st.k - ROLL.land) / (1 - ROLL.land)));
      rolled(f.pitch, _roll);
      const high = GAIT.lift * clamp(st.len / 0.22, 0.35, 1);
      f.x = base.x + Math.sin(f.yaw) * _roll.along;
      f.z = base.z + Math.cos(f.yaw) * _roll.along;
      f.lift = high * Math.sin(Math.PI * swing) + _roll.up;
      // (the hips rise over the standing foot as the other passes it, and shift over it)
      this.bob = 0.014 * Math.sin(Math.PI * st.k) * clamp(st.len / 0.3, 0.2, 1);
      this.sway = (i === 0 ? -1 : 1) * 0.026 * Math.sin(Math.PI * st.k) * clamp(st.len / 0.25, 0.3, 1);
      if (st.k >= 1) { f.step = null; f.lift = 0; f.pitch = 0; f.down = 0; this.last = i; }
    }
    if (this.stepping) return;
    // (a foot left too far from where it should stand steps there: the one further off, or the one that didn't step
    // last when both are about as far)
    const errs = this.feet.map((f, i) => this.error(f, i === 0 ? 1 : -1, GAIT.lead));
    let pick = errs[0] > errs[1] ? 0 : 1;
    if (errs[1 - pick] > errs[pick] * 0.7 && pick === this.last) pick = 1 - pick;
    const other = this.feet[1 - pick], err = errs[pick];
    const turning = Math.abs(wrap(this.feet[pick].yaw - this.yaw)) > STEP_AT.turn;
    const due = moving ? err > STEP_AT.moving || turning : (err > STEP_AT.still && this.still > 0.15) || turning;
    if (!due || other.down < 0.04) return;
    const s = pick === 0 ? 1 : -1, f = this.feet[pick];
    const dur = (moving ? GAIT.step : GAIT.step * 0.85) * (err > 0.25 ? 0.8 : 1);
    const yawAt = wrap(this.yaw + turn * dur);
    const [tx, tz] = this.ideal(s, this.x + this.vx * dur, this.z + this.vz * dur, yawAt, this.vx, this.vz, GAIT.lead * 0.5);
    const len = Math.hypot(tx - f.x, tz - f.z);
    f.step = { fx: f.x, fz: f.z, fyaw: f.yaw, tx, tz, tyaw: yawAt, k: 0, dur, len };
  }
}

/** A frame's time and its doing, as the tasks read and write them. */
interface Me { dt: number; d: Doing }
type Act = Generator<void, void, void>;

/** How a thing is held: from a hand's turn and where the thing then is (his root's frame), its grip in the hand's frame. */
export function gripOf(fingers: Vec3, palm: Vec3, thingAt: Vec3, thingTurn: Quat): Thing['grip'] {
  const qh = handTurn(fingers, palm, new Quat()), inv = qh.clone().invert();
  return { pos: thingAt.clone().applyQuaternion(inv), turn: inv.multiply(thingTurn) };
}

/**
 * Odo's day: his walker, the task under way, and this frame's doing. `update` steps it; merchant.ts poses him from
 * `doing` and the walker, and moves the things in his hands.
 */
export class OdoLife {
  readonly walker: Walker;
  readonly doing: Doing;
  /** the task under way (or 'serve'), for the lab */
  now: OdoTask | 'serve' | 'tidy' = 'write';
  /** where the pen's nib is in his writing hand's frame, as merchant.ts holds it (a tripod grip): the hand is placed
   *  so the nib is on the page */
  penNib = new Vec3(0, -0.12, -0.03);
  /** where a pinched coin is in his right hand's frame (merchant.ts's coin grip) */
  coinPinch = new Vec3(0, -0.13, -0.02);
  /** set by the lab: the next task he takes up */
  asked: OdoTask | null = null;
  /** whether a customer is being served, and whether he's glancing at one now */
  serving = false;
  /** Signed accent from the spoken line. Only the waiting loop may use his hands for it. */
  emphasis = 0;
  private gesture = 0;
  glancing = 0;
  private act: Act | null = null;
  private readonly me: Me;
  /** his day's randomness: a beat's own (`begin`), so every game of a party draws the same for it whatever its frames */
  private rng: () => number;
  private beats = 0;
  private begun: OdoWhole['begins'] = 'task';
  private here = 0;
  /** told as he begins a beat of his day (`whole` is him then) */
  onBeat: (() => void) | null = null;
  /** he has come to a place in his beat every game comes to (`PlaceLife.pass`) */
  onPass: (() => void) | null = null;
  /** Finish shelving a jar or putting down a small prop before leaving for the greeting. */
  private returning = false;
  private stocked = false;
  /** how many times he's weighed: a coin, then a gem, in turn (the lab sets it to see each) */
  weighed = 0;
  private lastTask: OdoTask | null = null;
  private nextGlance = 4;
  private glanceAt = new Vec3();
  private customersBefore = 0;
  private farSince = 0;
  /** when he goes to a customer who called him (his clock), or -1 */
  private callAt = -1;
  private clock = 0;
  /** true while `arrive()` fast-forwards his day without `pose()` moving his hands or attached things */
  private fastForwarding = false;

  constructor(readonly shop: OdoShop, private seed = 5) {
    this.walker = new Walker(shop.desk);
    const arm = (): ArmGoal => ({ w: 0, at: new Vec3(), turn: new Quat(), curl: 0.15, drum: 0, spread: 0.15, round: 0 });
    this.doing = { L: arm(), R: arm(), onCounter: false, bend: 0, crouch: 0, twist: 0, look: V(0, 1.4, 2), nod: 0, coin: false, gem: false, quill: false, pinch: null, dusting: null };
    this.me = { dt: 0, d: this.doing };
    this.rng = mulberry(seed);
  }

  // --- where things are, his root's frame ---

  /** a point of the shop's frame in his root's */
  toMe(p: Vec3, out = new Vec3()): Vec3 {
    const w = this.walker, c = Math.cos(w.yaw), s = Math.sin(w.yaw), x = p.x - w.x, z = p.z - w.z;
    return out.set(x * c - z * s, p.y, x * s + z * c);
  }
  /** a point of his root's frame in the shop's */
  toShop(p: Vec3, out = new Vec3()): Vec3 {
    const w = this.walker, c = Math.cos(w.yaw), s = Math.sin(w.yaw);
    return out.set(p.x * c + p.z * s + w.x, p.y, -p.x * s + p.z * c + w.z);
  }
  /** his facing as a turn, and a turn of the shop's frame in his root's */
  private yawTurn(out = new Quat()): Quat { return out.setFromAxisAngle(UP, this.walker.yaw); }
  turnToMe(q: Quat, out = new Quat()): Quat { return this.yawTurn(out).invert().multiply(q); }
  turnToShop(q: Quat, out = new Quat()): Quat { return this.yawTurn(out).multiply(q); }

  /** an arm set to hold `thing` at `pos` turned `turn` (his root's frame) */
  private hold(arm: ArmGoal, thing: Thing, pos: Vec3, turn: Quat, w = 1): void {
    arm.turn.copy(turn).multiply(_q.copy(thing.grip.turn).invert());
    arm.at.copy(thing.grip.pos).applyQuaternion(arm.turn).negate().add(pos);
    arm.w = w;
    arm.curl = thing.curl;
  }
  /** an arm reaching for `thing` where it lies, by `w` */
  private reachFor(arm: ArmGoal, thing: Thing, w: number): void {
    this.hold(arm, thing, this.toMe(thing.at.pos, _p), this.turnToMe(thing.at.turn, _q2), w);
    arm.curl = 0.15 + (thing.curl - 0.15) * clamp((w - 0.85) / 0.15, 0, 1);
  }
  private aim(arm: ArmGoal, at: Vec3, fingers: Vec3, palm: Vec3, w = 1, curl = 0.2): void {
    arm.at.copy(at); handTurn(fingers, palm, arm.turn); arm.w = w; arm.curl = curl;
  }
  private take(thing: Thing, hand: 'L' | 'R'): void { thing.held = hand; }
  private put(thing: Thing, pos: Vec3, turn: Quat): void {
    thing.held = null;
    thing.at.pos.copy(pos); thing.at.turn.copy(turn);
  }
  /** the things he handles */
  get things(): Thing[] { return [...this.shop.stock.jars, this.shop.dust.duster, this.shop.blade.dagger]; }

  // --- a frame ---

  update(dt: number, scene: OdoScene): void {
    this.clock += dt;
    if (!this.arrivals) this.arrive();
    // Keep the counter call and his feet on time. Only the work in his hands slows (not with others in his shop: a
    // remark is heard by the one it's said to alone).
    const busy = !scene.together && !this.serving && !this.returning && this.walker.arrived;
    this.step(scene.listener && busy ? dt * 0.1 : dt, scene);
    if (scene.listener) this.toMe(this.glanceAt.copy(scene.listener).setY(1.55), this.doing.look);
  }

  /** Set up his day before the shop can be drawn, even if the first update is a distant, skipped pose; `lived`: told
   *  each moment of it gone by. */
  arrive(lived: (dt: number) => void = () => {}): void {
    this.arrivals++;
    this.act?.return();
    this.act = null;
    for (const t of this.things) {
      t.held = null;
      t.at.pos.copy(t.home.pos); t.at.turn.copy(t.home.turn);
    }
    this.stocked = this.serving = this.returning = false;
    this.broken = null;
    this.customersBefore = this.glancing = this.farSince = 0;
    this.nextGlance = 4;
    this.callAt = -1;
    this.walker.place(this.shop.desk);
    // Start on a recognisable beat of one task. A fixed time into the day favoured the longest task (dusting)
    // and could land on a handover. Vary the first visit too, even in a freshly loaded village.
    if (!this.asked && !this.lastTask) {
      this.asked = TASKS[Math.floor(Math.random() * TASKS.length)];
      this.seed = Math.floor(Math.random() * 0x7fffffff);
    }
    const quiet: OdoScene = { customers: [], trading: false }, frame = 1 / 30;
    this.fastForwarding = true;
    try {
      for (let i = 0; i < 15 / frame; i++) {
        lived(frame);
        this.step(frame, quiet);
        const d = this.doing;
        if (d.dusting || d.coin || d.gem || (d.quill && d.L.w === 1)
          || this.shop.stock.jars.some((jar) => jar.held) || this.shop.blade.dagger.held) break;
      }
      const more = 0.35 + mulberry(this.seed)() * 0.6;
      for (let t = 0; t < more; t += frame) { lived(frame); this.step(frame, quiet); }
    } finally {
      this.fastForwarding = false;
    }
    this.settled = true;
  }
  // --- the same day on every game of a party (net/placeLife.ts) ---

  /** A beat of his day begun: its randomness its own. */
  private begin(what: OdoWhole['begins']): void {
    this.begun = what;
    this.onBeat?.();
    this.beats++;
    this.rng = mulberry(seedOfBeat(this.seed, this.beats));
  }

  /** Him as he stands as a beat begins. */
  whole(): OdoWhole {
    const w = this.walker, at = (v: number) => Math.round(v * 1000) / 1000;
    return {
      seed: this.seed, n: this.beats, begins: this.begun, at: [at(w.x), at(w.z), at(w.yaw), at(w.vx), at(w.vz)],
      asked: this.asked, last: this.lastTask, stocked: this.stocked, weighed: this.weighed,
      things: this.things.flatMap((t, i): OdoWhole['things'] =>
        (t.held || t.at.pos.distanceTo(t.home.pos) > 1e-4 ? [[i, t.held, t.at.pos.toArray().map(at), t.at.turn.toArray().map(at)]] : [])),
      glance: [at(this.nextGlance), at(this.glancing)], before: this.customersBefore,
      call: this.callAt < 0 ? -1 : at(this.callAt - this.clock), far: at(this.farSince), here: at(this.here),
    };
  }

  /** Him put as another game had him as a beat began, and the beat begun. */
  goOnFrom(from: OdoWhole): void {
    const w = this.walker, [x, z, yaw, vx, vz] = from.at;
    this.act?.return();
    this.act = null;
    this.broken = null;
    this.returning = false;
    this.seed = from.seed;
    this.beats = from.n;
    w.place({ x, z, yaw });
    w.vx = vx; w.vz = vz;
    this.asked = from.asked; this.lastTask = from.last; this.stocked = from.stocked; this.weighed = from.weighed;
    for (const t of this.things) { t.held = null; t.at.pos.copy(t.home.pos); t.at.turn.copy(t.home.turn); }
    for (const [i, held, pos, turn] of from.things) {
      const t = this.things[i];
      if (!t) continue;
      t.held = held;
      t.at.pos.fromArray(pos); t.at.turn.fromArray(turn);
    }
    [this.nextGlance, this.glancing] = from.glance;
    this.customersBefore = from.before;
    this.callAt = from.call < 0 ? -1 : this.clock + from.call;
    this.farSince = from.far;
    this.serving = from.begins !== 'task';
    if (from.begins === 'serve') { this.now = 'serve'; this.act = this.serve(); }
    else if (from.begins === 'wait') { this.now = 'serve'; this.act = this.attend(from.here); }
    this.settled = true;
  }

  /** Back at his desk from an errand out of his shop (game/swordPickup.ts), all he held in its place: his day goes on
   *  from there with the next of its beats, the same on every game of a party. */
  backAtDesk(): void {
    const { x, z, yaw } = this.shop.desk;
    this.goOnFrom({ ...this.whole(), at: [x, z, yaw, 0, 0], begins: 'task', call: -1, things: [] });
  }

  /** `dt` s of his day with nothing drawn: his hands never move, so what he puts down goes where he sent it. */
  live(dt: number, scene: OdoScene): void {
    this.clock += dt;
    this.fastForwarding = true;
    try { this.step(dt, scene); } finally { this.fastForwarding = false; }
  }

  /** set by `arrive`: the things snap into their places this frame (merchant.ts) */
  settled = true;
  /** how many times the shop was come into (the lab skips the frame he's stood in his place) */
  arrivals = 0;

  /** where he was going as he was talked to away from his desk: he stays there, and goes on from there after */
  private broken: Spot | null = null;

  /** Talked to away from his desk he stops where he is, turned to who talks to him, what he holds kept in his hand; let
   *  go, he goes back to the place he left his work at. Whether that's what he does this frame. */
  private stays(dt: number, scene: OdoScene): boolean {
    const w = this.walker, d = this.doing, { desk } = this.shop, who = scene.talker ?? scene.customers[0];
    if (scene.trading && !this.broken && Math.hypot(w.x - desk.x, w.z - desk.z) >= AT_COUNTER_WITHIN) {
      this.broken = { ...w.goal };
      // (stopped as far on as he stops in, never pulled back)
      const on = w.speed / (2 * GAIT.accel * 0.7);
      w.goal = { x: w.x + w.vx * on, z: w.z + w.vz * on, yaw: w.yaw };
    }
    if (!this.broken) return false;
    if (scene.trading) {
      if (who) w.goal.yaw = Math.atan2(who.x - w.x, who.z - w.z);
    } else {
      w.goal = { ...this.broken };
      if (w.arrived) {
        this.broken = null;
        return false;
      }
    }
    const held = this.things.find((thing) => thing.held);
    if (held?.held === 'L') this.carryJar(held, _q2.identity());
    else if (held) this.hold(d.R, held, DUSTER_CARRY.at, held === this.shop.dust.duster ? DUSTER_CARRY.turn : BLADE_CARRY);
    if (scene.trading && who) this.toMe(_p.copy(who).setY(1.55), d.look);
    else this.ahead();
    w.update(dt);
    return true;
  }

  private step(dt: number, scene: OdoScene): void {
    const me = this.me, d = this.doing, w = this.walker;
    me.dt = dt;
    resetDoing(d);
    this.scene = scene;
    if (this.stays(dt, scene)) return;
    // --- whether a customer wants him at his desk ---
    const front = this.shop.counter.front;
    const off = (c: Vec3) => Math.hypot(c.x - front.x, c.z - front.z);
    const heed = scene.heed ?? {
      in: scene.customers.length, near: scene.customers.some((c) => off(c) < SERVE.near),
      far: scene.customers.every((c) => off(c) > SERVE.far),
    };
    const atCounter = scene.trading || heed.near;
    const cameIn = heed.in > this.customersBefore;
    this.customersBefore = heed.in;
    // (called, he finishes the moment of his task a little longer, his eyes on them, before he comes: from play, "he
    // goes to the table too quick. A bit longer, not by much")
    if (!this.serving && this.callAt < 0 && (atCounter || cameIn)) {
      this.callAt = this.clock + SERVE.finish;
      this.glancing = SERVE.finish;
    }
    if (!this.serving && this.callAt >= 0 && !this.returning && this.clock >= this.callAt) {
      this.callAt = -1;
      this.serving = true;
      this.act?.return();
      this.act = this.serve();
      this.now = 'serve';
    }
    // (back to work once every customer has stood well off the counter for a while: by distance and by time)
    const far = !scene.trading && heed.far;
    this.farSince = far ? this.farSince + dt : 0;
    this.scene = scene;
    if (!this.act) this.act = this.next();
    if (this.act.next().done) {
      resetDoing(d);
      this.act = this.next();
      this.act.next();
    }
    w.update(dt);
    // --- a glance at a customer now and then, from whatever he's doing ---
    const nearest = this.nearest(scene);
    if (nearest && !this.serving && this.callAt < 0) {
      this.nextGlance -= dt;
      if (this.nextGlance <= 0 && this.glancing <= 0) { this.glancing = 1.6 + this.rng() * 0.8; this.nextGlance = 7 + this.rng() * 7; }
    }
    // (never while he's bent to the crate: he looked back over his shoulder with his hand going round a jar)
    if (this.glancing > 0 && nearest && d.crouch === 0) {
      this.glancing -= dt;
      this.toMe(this.glanceAt.copy(nearest).setY(1.55), d.look);
    } else if (d.crouch === 0) this.glancing = Math.max(0, this.glancing - dt);
  }
  private scene: OdoScene = { customers: [], trading: false };

  private nearest(scene: OdoScene): Vec3 | null {
    if (scene.watched) return scene.watched;
    let best: Vec3 | null = null, bd = Infinity;
    for (const c of scene.customers) {
      const dd = Math.hypot(c.x - this.walker.x, c.z - this.walker.z);
      if (dd < bd) { bd = dd; best = c; }
    }
    return best;
  }

  /** the next task: anything left out of place put back first, then one he hasn't just done */
  private next(): Act {
    this.serving = false;
    this.begin('task');
    if (this.things.some((t) => this.outOfPlace(t))) {
      this.now = 'tidy';
      return this.tidy();
    }
    let task = this.asked;
    this.asked = null;
    if (!task) {
      const open = TASKS.filter((t) => t !== this.lastTask && !(t === 'stock' && this.stocked));
      task = open[Math.floor(this.rng() * open.length)];
    }
    this.lastTask = task;
    this.now = task;
    return this[task]();
  }

  /** the lab: `task` taken up now, whatever he's doing (customers aside) */
  force(task: OdoTask): void {
    this.act?.return();
    this.asked = task;
    this.serving = false;
    this.callAt = -1;
    this.returning = false;
    this.now = 'tidy';
    this.act = this.setDown();
  }

  // --- the motions tasks are made of ---

  /** `secs` long, `each` given how far through (0 to 1) every frame */
  private *over(secs: number, each: (k: number) => void): Act {
    let t = 0;
    for (;;) {
      const k = Math.min(1, t / secs);
      each(k);
      if (k >= 1) return;
      yield;
      t += this.me.dt;
    }
  }
  /** For the scales and ledger, shorten the middle hold when called. Retrace the same reach back to
   *  the counter, keeping the pinch until the coin is down and lifting the pen before relaxing the grip. */
  private *atDesk(secs: number, reach: number, each: (k: number, finish: number) => void): Act {
    let t = 0;
    for (;;) {
      if (this.callAt >= 0 && !this.returning) {
        this.returning = true;
        t = Math.max(t, secs - Math.min(t, reach));
      }
      each(Math.min(1, t / secs), this.returning ? smooth(clamp((secs - t) / reach, 0, 1)) : 1);
      if (t >= secs) break;
      yield;
      t += this.me.dt * (this.returning ? 1.4 : 1);
    }
    if (this.returning) {
      // Wait here for the greeting, rather than beginning a new task in the last fraction of a second.
      this.returning = false;
      while (this.callAt >= 0) yield;
    }
  }
  /** walked to `spot`, `carry` posing what he carries on the way: along the middle of the way behind the counter
   *  (`OdoShop.aisle`) when it's more than a step along it, stepping back to it first and in from it at the end.
   *  Walked straight along by the counter, his swinging arm went through its edge, from play. */
  private *walk(spot: Spot, carry?: () => void): Act {
    const { corner } = this.shop.stock, w = this.walker, atCrate = (at: { x: number }): boolean => at.x < corner.x;
    // (sidestepped, facing the crate: the gap between it and the counter's end is narrower than he is as he walks, and
    // turned to his way there his thigh and his thumb went into the crate and his other hand into the counter, from the
    // studio)
    const round = atCrate(w) !== atCrate(spot), beside = { ...corner, faced: true };
    const out = { ...beside, x: corner.x + OUT_OF_GAP, z: this.shop.aisle };
    if (round && atCrate(spot)) yield* this.along(out, carry);
    if (round) yield* this.walkTo(beside, true, carry);
    if (round && !atCrate(spot)) yield* this.walkTo(out, true, carry);
    if (!atCrate(spot)) yield* this.along(spot, carry);
    yield* this.walkTo({ ...spot, faced: round && atCrate(spot) }, false, carry);
    this.onPass?.();
  }
  /** the way to `spot` between his counter and his shelves, down their middle */
  private *along(spot: { x: number }, carry?: () => void): Act {
    const w = this.walker, { aisle } = this.shop;
    if (Math.abs(spot.x - w.x) <= 0.6) return;
    const way = spot.x > w.x ? Math.PI / 2 : -Math.PI / 2;
    if (Math.abs(w.z - aisle) > 0.05) yield* this.walkTo({ x: w.x, z: aisle, yaw: way }, true, carry);
    yield* this.walkTo({ x: spot.x, z: aisle, yaw: way }, true, carry);
  }
  /** walked to `goal`: on as soon as he's near it (`passing`), and turned as he's to go on (`faced`), or till he stands
   *  on it settled */
  private *walkTo(goal: Spot, passing: boolean, carry?: () => void): Act {
    this.onPass?.();
    this.walker.goal = { ...goal };
    for (;;) {
      this.ahead();
      carry?.();
      const near = Math.hypot(goal.x - this.walker.x, goal.z - this.walker.z) < 0.12;
      const turned = !goal.faced || Math.abs(wrap(goal.yaw - this.walker.yaw)) < 0.3;
      if (passing ? near && turned : this.walker.arrived) return;
      yield;
    }
  }
  /** looking ahead as he walks */
  private ahead(): void { this.doing.look.set(0, 1.3, 2.2); }

  /** Where he stands to take `jar` from the crate: square to the crate's front, `STOCKING.from` off the jar, the jar a
   *  little to his left (his left hand takes it). From the crate's corner his right leg stood in it and his right hand
   *  hung through its lid, from play. */
  private takeSpot(jar: Thing): Spot {
    return { x: jar.home.pos.x + STOCKING.left, z: jar.home.pos.z + STOCKING.from, yaw: Math.PI };
  }

  /** `jar` set down at `at` (the shop's frame) turned `turn` (his frame), let go, and his hand drawn back toward him off
   *  it and down to his side. (Let go and dropped to his side in a line, his hand went back through the jar.) */
  private *letGo(jar: Thing, at: Vec3, turn: Quat, bent = 0): Act {
    const d = this.doing;
    // (left where his hand has it, not where it was sent: his hand comes 3 cm behind where it's sent after a long move,
    // and a jar left at the spot it was sent to stood short of it, his fingers going on into it; during `arrive()`
    // fast-forward or before `pose()` attaches it to a hand, fall back to `at` so stale world positions aren't read)
    const heldInHand = !this.fastForwarding && !!jar.obj.parent?.name.startsWith('odo hand');
    const here = heldInHand ? this.handGuess(jar) : at.clone();
    const released = this.letGoFrom(jar, this.toMe(here), turn);
    this.put(jar, here, this.turnToShop(turn));
    // (straightened from however he's bent and lowered as he lets go)
    const bend = d.bend, crouch = d.crouch;
    yield* this.over(0.7, (k) => {
      const e = smooth(k);
      // (out from the jar's side, as his palm faces in to it, and then back toward him: drawn straight back, his fingers
      // round its front dragged through it, from the lab)
      const out = smooth(Math.min(1, k * 2)), back = smooth(clamp(k * 2 - 0.5, 0, 1));
      d.L.at.copy(released.at).add(_p.set(LET_GO.out * out, 0.02 * e, -LET_GO.back * back));
      d.L.turn.copy(released.turn);
      d.L.w = 1 - smooth(clamp((k - 0.3) / 0.7, 0, 1));
      d.L.curl = 0.15;
      // (his fingers opened off its round as his hand comes away: opened at once, his fingertips went into it)
      d.L.round = 1 - out;
      // (straightening from a bend, his right hand still hanging before him till he's up)
      d.bend = bend * (1 - e); d.crouch = crouch * (1 - e);
      if (bent) this.aim(d.R, _p2.copy(HANG_BENT), V(0, -1, 0.15), V(1, 0, 0.1), 0.9 * (1 - e), 0.3);
      this.toMe(at, d.look).y += 0.08;
    });
  }

  /** Where his left hand is (its wrist and turn, his frame) as it holds `jar` at `pos` turned `turn`, as he holds it now
   *  (before he lets it go). */
  private letGoFrom(jar: Thing, pos: Vec3, turn: Quat): { at: Vec3; turn: Quat } {
    const arm = { ...this.doing.L, at: new Vec3(), turn: new Quat() };
    this.hold(arm, jar, pos, turn);
    return { at: arm.at, turn: arm.turn };
  }

  /** a jar carried before him in his left hand, upright */
  private carryJar(jar: Thing, turn: Quat): void {
    this.hold(this.doing.L, jar, _p.copy(JAR_CARRY), turn);
    this.doing.twist = 0;
  }

  // --- the tasks ---

  /** Jars from the crate onto the shelf: each taken from the crate stood up to it, carried to stand before its place,
   *  set on it and set straight; a step back to look at the shelf. His hand goes round a jar's belly from the side
   *  (world/houses/merchant.ts `JAR_HOLD`). (Reached for from one spot between the crate and the shelf, his hand
   *  stopped short of the jar on the crate, and the jar slid into his palm as he took it; and set on the shelf across
   *  his body with his left hand, his forearm went into his belly, from the lab and from play: "his grip as he
   *  approaches looks terrible and wrong".) */
  private *stock(): Act {
    const { stand, jars, slots } = this.shop.stock, d = this.doing;
    for (let n = 0; n < 2; n++) {
      // (the far place first: his hand round a jar's belly is on its side toward the near place, and set second
      // beside the first, his hand went into the first, from the lab)
      const jar = jars[n], slot = slots[slots.length - 1 - n];
      yield* this.walk(this.takeSpot(jar));
      // (facing it, he bends to it and reaches down, his fingers opening round the jar)
      // (his hand settled on it before it's taken: taken the moment the reach ended, his hand still on its way, the
      // jar was held 3 cm nearer his palm than meant and lay in it, from the lab)
      yield* this.over(1.0 + STOCKING.settle, (k) => {
        const e = smooth(Math.min(1, k * (1 + STOCKING.settle)));
        d.twist = STOCKING.twist * e; d.bend = STOCKING.bend * e; d.crouch = STOCKING.crouch * e;
        // (his right arm hanging from his shoulder as he bends: left at his side, it went into his belly, from the lab)
        this.aim(d.R, _p2.copy(HANG_BENT), V(0, -1, 0.15), V(1, 0, 0.1), e * 0.9, 0.3);
        // (round, a jar is taken by its side toward his middle whichever way it stands: reached for by its own turn on
        // the crate, his hand came at it from whichever side that turn gave, round its back and into it, from the lab)
        // (over the lid's edge and down to it: straight there from his side, his fingertips passed through the lid)
        const over = STOCKING.over * Math.sin(Math.PI * e);
        this.hold(d.L, jar, this.toMe(jar.at.pos, _p).addScaledVector(Y, over), _q.identity(), e);
        // (his hand open as it comes, and closing round its belly once it's there: his hand comes a centimetre or two
        // behind where it's sent, and closed as it was sent there, his fingertips went into the jar, from the lab)
        d.L.round = smooth(clamp((k * (1 + STOCKING.settle) - 1) / STOCKING.settle, 0, 1));
        this.toMe(jar.at.pos, d.look).y += 0.1;
      });
      this.take(jar, 'L');
      // Finish this jar before greeting. Reversing halfway to the shelf sent him back to the crate
      // to crouch and put it down, then all the way back past the same shelf again.
      this.returning = true;
      // (carried upright in his frame, as it was reached for: round, it turns about its axis into his hand unseen.
      // Reached for by its own turn on the crate and carried so, his hand came at it round its back, from the lab)
      const turn = new Quat();
      // (lifted straight up out of the crate, and in to carry)
      const from = this.toMe(jar.at.pos).add(V(0, 0.002, 0));
      yield* this.over(0.8, (k) => {
        // (up clear of the jars beside it before he turns away with it: lifted 10 cm and swung in, the heel of his
        // palm swept across the next jar's top, from the lab)
        const e = smooth(k), up = smooth(Math.min(1, k * 2.5)) * STOCKING.lift;
        d.twist = STOCKING.twist * (1 - e); d.bend = STOCKING.bend * (1 - e); d.crouch = STOCKING.crouch * (1 - e);
        this.aim(d.R, _p4.copy(HANG_BENT), V(0, -1, 0.15), V(1, 0, 0.1), (1 - e) * 0.9, 0.3);
        const lifted = _p.copy(from).add(_p2.set(0, up, 0));
        this.hold(d.L, jar, lifted.lerp(_p3.copy(JAR_CARRY), smooth(clamp((k - 0.4) / 0.6, 0, 1))), turn);
        d.look.copy(_p).add(_p2.set(0, 0.05, 0));
      });
      // (to stand before its place, the place at his left hand, and set on it)
      yield* this.walk({ x: slot.x + STOCKING.aside, z: slot.z + STOCKING.back, yaw: Math.PI }, () => this.carryJar(jar, turn));
      const to = this.toMe(slot);
      yield* this.over(1.0, (k) => {
        const e = smooth(k), up = Math.sin(Math.PI * k) * 0.06;
        d.bend = 0.12 * e;
        this.hold(d.L, jar, _p.lerpVectors(JAR_CARRY, to, e).add(_p2.set(0, up + 0.004 * (1 - e), 0)), turn);
        d.look.copy(_p).add(_p2.set(0, 0.05, 0));
      });
      // (set straight where it stands, still in his hand: turned a little about its axis and back)
      yield* this.over(0.7, (k) => {
        const settle = _q2.setFromAxisAngle(Y, JAR_SETTLE * Math.sin(Math.PI * k)).premultiply(turn);
        this.hold(d.L, jar, _p.copy(to), settle);
        this.toMe(slot, d.look).y += 0.08;
      });
      // (let go, his hand drawn back toward him off it and down to his side, from where it held it: taken from its
      // grip after it was let go, his hand jumped round into it. Nudged straight from its front after it was let go,
      // his wrist came up against his chest and his fingers into the jar, from the lab)
      yield* this.letGo(jar, slot, turn);
      this.returning = false;
    }
    this.stocked = true;
    // (a step back, a look along the shelf)
    const back: Spot = { x: stand.x - Math.sin(stand.yaw) * 0.25, z: stand.z - Math.cos(stand.yaw) * 0.25, yaw: stand.yaw };
    yield* this.walk(back);
    yield* this.over(1.6, (k) => {
      this.toMe(slots[0], d.look).add(_p.set(0.25 * Math.sin(k * Math.PI * 2), 0.1, 0));
      d.L.w = 0.35 * Math.sin(Math.PI * k);
      this.aim(d.L, _p.set(0.12, 0.98, 0.12), V(0, -0.4, 1), V(-1, 0, 0), d.L.w, 0.4);
      d.L.at.y += 0.03;
    });
  }

  /** Lift straight out of the pot before drawing back. Run the very same curve backwards to put it away. */
  private dusterLift(k: number): void {
    const { duster } = this.shop.dust, d = this.doing;
    const lift = smooth(along(k, 0, 0.46)), back = smooth(along(k, 0.36, 1));
    const from = this.toMe(duster.home.pos, _p);
    d.look.copy(from).y += 0.16;
    from.y += 0.16 * lift;
    const turn = this.turnToMe(duster.home.turn, _q2);
    this.hold(d.R, duster, from.lerp(DUSTER_CARRY.at, back), turn.slerp(DUSTER_CARRY.turn, back));
    d.bend = 0.14 * (1 - back);
  }

  private *returnDuster(): Act {
    const { duster, take } = this.shop.dust, d = this.doing;
    const carry = () => this.hold(d.R, duster, DUSTER_CARRY.at, DUSTER_CARRY.turn);
    // A customer may catch him halfway through a high stroke. Lower it before turning to the counter.
    const from = this.toMe(this.handGuess(duster)), turn = this.turnToMe(this.handTurnGuess(duster));
    if (from.distanceTo(DUSTER_CARRY.at) > 0.06) {
      yield* this.over(0.55, (k) => {
        const e = smooth(k);
        this.hold(d.R, duster, _p.lerpVectors(from, DUSTER_CARRY.at, e), _q2.copy(turn).slerp(DUSTER_CARRY.turn, e));
        d.look.copy(d.R.at).y += 0.24;
      });
    }
    yield* this.walk(take, carry);
    yield* this.over(0.95, (k) => this.dusterLift(1 - Math.min(1, k / 0.82)));
    this.put(duster, duster.home.pos, duster.home.turn);
    yield* this.over(0.54, (k) => {
      this.reachFor(d.R, duster, 1 - smooth(along(k, 0.15, 1)));
      d.R.curl *= 1 - smooth(along(k, 0, 0.32));
      d.bend = 0.14 * (1 - smooth(k));
      this.toMe(duster.at.pos, d.look).y += 0.15;
    });
  }

  /** Work down the shelves in one continuous reach per bay. Keep the stick short of the boards,
   *  brushing with the feathers. Tip it forward more on the lower rows and follow it down at the knees. */
  private *dust(): Act {
    const { duster, take, spots, front, rows } = this.shop.dust, d = this.doing;
    yield* this.walk(take);
    yield* this.over(1.05, (k) => {
      this.reachFor(d.R, duster, smooth(along(k, 0, 0.8)));
      d.R.curl = duster.curl * smooth(along(k, 0.72, 1));
      this.toMe(duster.at.pos, d.look).y += 0.15;
      d.bend = 0.14 * smooth(k);
    });
    this.take(duster, 'R');
    yield* this.over(0.8, (k) => this.dusterLift(k));
    for (const spot of spots) {
      yield* this.walk(spot, () => this.hold(d.R, duster, DUSTER_CARRY.at, DUSTER_CARRY.turn));
      const ahead = this.toMe(_p.set(this.walker.x, 0, front), _p).z;
      const height = (r: number) => Math.min(rows[r] - DUSTING.under, DUSTING.highest);
      yield* this.over(1.65 * rows.length + 0.9, (k) => {
        const into = span(k, 0, 1, 0.115);
        const pass = along(k, 0.075, 0.925) * rows.length;
        const r = Math.min(rows.length - 1, Math.floor(pass)), next = Math.min(rows.length - 1, r + 1);
        const drop = smooth(along(pass - r, 0.72, 1));
        const row = r + drop * (next - r), swing = Math.sin(pass * Math.PI * 4);
        const tilt = 0.18 + row * 0.22;
        const axis = _p5.set(0.14 * swing, Math.cos(tilt), Math.sin(tilt)).normalize();
        const y = height(r) + (height(next) - height(r)) * drop;
        const top = _p3.set(-0.22 + 0.145 * swing, y, ahead - DUSTING.short);
        const tip = _p6.copy(top).addScaledVector(axis, 0.15);
        const foot = _p4.copy(top).addScaledVector(axis, -DUSTING.stick);
        const turn = _q2.setFromUnitVectors(Y, axis);
        this.hold(d.R, duster, _p.lerpVectors(DUSTER_CARRY.at, foot, into), _q3.copy(DUSTER_CARRY.turn).slerp(turn, into));
        d.bend = (0.04 + 0.065 * row) * into;
        d.twist = 0.065 * swing * into;
        d.crouch = 0.14 * Math.max(0, row - 1) * into;
        d.look.copy(tip);
        d.dusting = into > 0.96 && drop === 0 ? this.toShop(tip, _p7) : null;
      });
    }
    yield* this.returnDuster();
  }

  /** The dagger picked up from the counter and looked over as a merchant looks over a blade: his fist round its hilt,
   *  palm down, the blade lying across before his chest; turned to the light by rolling his forearm, his other hand's
   *  fingertips under its flat feeling along it toward the point; a nod; put back. (Held blade up between his two
   *  hands it read as praying, the blade past his face: from play, "not how you hold a dagger".) */
  private *inspect(): Act {
    const { dagger, stand } = this.shop.blade, d = this.doing;
    yield* this.walk(stand);
    yield* this.over(1.0, (k) => {
      const e = smooth(k);
      this.reachFor(d.R, dagger, e);
      d.bend = 0.2 * e;
      this.toMe(dagger.at.pos, d.look);
    });
    this.take(dagger, 'R');
    // (palm down, fingers ahead and a little in: the blade out of his thumb's side across to his left, its flat up)
    const fingers = V(0.15, -0.1, 1).normalize();
    const flat = handTurn(fingers, V(0, -1, 0.05), new Quat());
    const before = V(-0.08, 1.2, 0.36), roll = new Quat();
    const lifted = this.toMe(dagger.home.pos).add(V(0, 0.04, -0.03));
    /** the blade's way and a point along it from his fist (his root's frame) */
    const along = (out: Vec3, from: number) =>
      out.set(1, 0, 0).applyQuaternion(d.R.turn).multiplyScalar(from).add(d.R.at);
    yield* this.over(0.9, (k) => {
      const e = smooth(k);
      d.R.at.lerpVectors(lifted, before, e).addScaledVector(Y, 0.05 * Math.sin(Math.PI * k));
      d.R.turn.copy(flat); d.R.w = 1; d.R.curl = 1.3;
      d.bend = 0.2 * (1 - e) + 0.08 * e;
      along(d.look, 0.18);
    });
    // (turned to and fro to the light, the flat tipped up toward his eye and back; his left hand comes under it)
    yield* this.over(5.2, (k) => {
      const tip = 0.55 * (0.5 - 0.5 * Math.cos(k * Math.PI * 2 * 1.5));
      d.R.turn.copy(flat).premultiply(roll.setFromAxisAngle(fingers, -tip));
      d.R.at.copy(before).addScaledVector(Y, 0.04 * span(k, 0.2, 0.8, 0.2));
      d.R.w = 1; d.R.curl = 1.3;
      d.bend = 0.08;
      along(d.look, 0.16);
      // (his left hand cradling the blade's outer half from beneath, its fingers along the blade toward the guard and
      // its palm turned with the flat, sliding out toward the point: laid across the blade, the fingers were cut by it
      // as it tilted to the light, from the lab)
      const out = 0.2 + 0.06 * smooth(clamp((k - 0.3) / 0.5, 0, 1));
      const blade = _p3.set(1, 0, 0).applyQuaternion(d.R.turn);
      const palm = _p4.set(0, 1, 0).applyAxisAngle(fingers, -tip);
      const under = along(_p, out).addScaledVector(palm, -0.065);
      const leftFingers = _p2.copy(blade).negate();
      this.aim(d.L, under.addScaledVector(blade, 0.1), leftFingers, palm, span(k, 0.08, 1, 0.15), 0);
      d.nod = span(k, 0.82, 1, 0.08);
    });
    yield* this.over(1.0, (k) => {
      const e = smooth(k);
      d.R.at.lerpVectors(before, lifted, e).addScaledVector(Y, 0.05 * Math.sin(Math.PI * k));
      d.R.turn.copy(flat); d.R.w = 1; d.R.curl = 1.3;
      d.bend = 0.08 + 0.12 * e;
      this.toMe(dagger.home.pos, d.look);
    });
    this.put(dagger, dagger.home.pos, dagger.home.turn);
    yield* this.over(0.7, (k) => {
      this.reachFor(d.R, dagger, 1 - smooth(k));
      d.bend = 0.2 * (1 - smooth(k));
      this.toMe(dagger.at.pos, d.look);
    });
  }

  /** A coin pinched off the stack on the scale's pan, or (in turn) a gem from the bowl beside it, lifted to his eye and
   *  turned in his fingers to catch the light, set back with his fingertips (stood up to the counter by his desk, as
   *  from his desk the bowl was past his reach). His hand is placed by where the coin or the gem is wanted, from where
   *  it sits in his pinch (`coinPinch`). The coin lies on the pan's side toward him, between two of its chains, and
   *  comes out low toward him before it's lifted; the gem comes straight up out of the bowl. (Lifted from the pan's
   *  middle straight to his eye, his hand went through the scale's chains and beam, from play: "His hand goes
   *  through the scale several times"; and from play, "Have him pick up gems too, not only coins".) */
  private *weigh(): Act {
    const { desk, pan, gem } = this.shop, d = this.doing;
    const isGem = this.weighed++ % 2 === 1, from = isGem ? gem.at : pan;
    yield* this.walk({ x: clamp(from.x + WEIGHING.aside, -1.9, 1.9), z: desk.z + WEIGHING.closer, yaw: 0 });
    // (palm down over it, fingers to it; at his eye, the hand up on its side, fingers up and in, the coin between him
    // and the candle's light)
    const down = isGem ? handTurn(V(0.1, -0.9, 0.35), V(0, -0.35, -0.9), new Quat())
      : handTurn(V(0.32, -0.035, 1), V(0.03, -1, 0), new Quat());
    const fingersUp = V(0.25, 0.85, 0.35).normalize();
    const up = handTurn(fingersUp, V(0.75, -0.1, -0.65), new Quat());
    const eye = V(-0.05, 1.5, WEIGHING.eye), roll = new Quat();
    yield* this.atDesk(8, isGem ? 2.48 : 2.8, (k, finish) => {
      // (his hands' rest by his sides, not on the counter: stood up to the scale or the bowl, a hand at rest on the
      // counter lay under the pan or in the bowl)
      d.onCounter = false;
      // (his hand to just outside it, in to it, up with it, and back the same way: reached for in a line from the
      // counter, his hand came up through the pan from under it and through the bowl's side)
      const reach = span(k, 0, 1, 0.1);
      const lift = isGem ? span(k, 0.18, 0.82, 0.13) : span(k, 0.205, 0.795, 0.145);
      const turnIt = 0.55 * Math.sin(clamp((k - 0.36) / 0.38, 0, 1) * Math.PI * 2) * lift * finish;
      const onIt = this.toMe(from, _p);
      onIt.y += isGem ? 0.002 : 0.003;
      const out = _p4.copy(onIt), clear = _p6, held = _p3;
      if (isGem) {
        out.y += WEIGHING.up;
        const above = _p5.copy(out).add(_p2.set(-onIt.x, 0, -onIt.z).setLength(WEIGHING.back));
        above.y += WEIGHING.over;
        clear.copy(above).add(_p2.set(-onIt.x, 0, -onIt.z).setLength(WEIGHING.clear));
        if (!lift) alongPath(span(k, 0.1, 0.9, 0.08), clear, above, out, onIt, held);
      } else {
        // Bring the forearm up beside the pan. Pulling the pinch back under his shoulder
        // folded the wrist over itself as the elbow crossed the line of the reach.
        clear.copy(onIt).add(_p2.set(-0.09, 0.075, -0.145));
        out.add(_p2.set(-0.015, WEIGHING.low, -WEIGHING.out));
        if (!lift) {
          const slide = span(k, 0.085, 0.915, 0.073);
          held.lerpVectors(clear, onIt, slide);
          held.y += 0.022 * Math.sin(Math.PI * slide); // thumb over the rolled rim
        }
        // Close the fingertips after landing. On the way back, leave the coin before opening.
        d.R.curl = span(k, 0.125, 0.875, 0.06);
      }
      if (lift > 0) {
        if (lift < WEIGHING.outOf) {
          const slide = smooth(lift / WEIGHING.outOf);
          held.lerpVectors(onIt, out, slide);
          if (!isGem) held.y += 0.012 * Math.sin(Math.PI * slide);
        } else held.lerpVectors(out, eye, smooth(along(lift, WEIGHING.outOf, 1)));
      }
      // (turned up to his eye once it's out and rising: turned as it came out, his hand hung palm up under the pan)
      const turning = smooth(along(lift, WEIGHING.outOf, isGem ? 0.6 : 0.94));
      d.R.turn.copy(down).slerp(_q.copy(up).premultiply(roll.setFromAxisAngle(fingersUp, turnIt)), turning);
      d.R.at.copy(this.coinPinch).applyQuaternion(d.R.turn).negate().add(held);
      d.R.w = reach;
      d.pinch = isGem ? 'gem' : 'coin';
      const holding = isGem ? lift > 0.02 : k >= 0.19 && k <= 0.81;
      d.coin = holding && !isGem;
      d.gem = holding && isGem;
      d.bend = 0.14 * reach * (1 - lift); d.twist = -0.1 * reach * (1 - lift);
      d.look.copy(held);
    });
  }

  /** A line written in his ledger with his quill, a pause to read it back (at his desk). The pen is held as a pen is
   *  (merchant.ts's tripod grip) and his hand placed so its nib is on the page: the nib runs along the line in the
   *  small loops of a hand writing, lifted between words. */
  private *write(): Act {
    const { desk, ledger } = this.shop, d = this.doing;
    yield* this.walk(desk);
    // (his left hand rolled onto its little finger's side, its fingers toward the page and his right, the pen sloping
    // back over the web of his hand)
    const writing = handTurn(V(-0.3, -0.55, 0.78), V(-0.5, -0.85, 0.15), new Quat());
    let line = 0;
    yield* this.atDesk(9, 1.17, (k) => {
      d.onCounter = true;
      const write = span(k, 0, 1, 0.13);
      if (!this.returning) line = along(k, 0.1, 0.85);
      const words = Math.max(0, Math.sin(this.clock * 2.6)) ** 6;
      const nib = this.toMe(ledger, _p).add(_p2.set(
        -0.07 + 0.14 * line + 0.004 * Math.sin(this.clock * 21),
        0.0015 + 0.008 * words + 0.012 * (1 - write),
        0.003 * Math.sin(this.clock * 13 + 1.3),
      ));
      d.L.turn.copy(writing);
      d.L.at.copy(this.penNib).applyQuaternion(writing).negate().add(nib);
      d.L.at.y += 0.05 * Math.sin(Math.PI * Math.min(1, write)) * (1 - write);
      d.L.w = write;
      d.quill = write > 0.05;
      d.bend = 0.1 * write; d.twist = 0.12 * write;
      d.look.copy(nib);
    });
  }

  /** Whatever is out of place (put down when a customer called him) taken back where it belongs. */
  private *tidy(): Act {
    const d = this.doing;
    for (const thing of this.things) {
      if (thing.held || thing.at.pos.distanceTo(thing.home.pos) < 0.02) continue;
      if (!this.outOfPlace(thing)) continue;
      const hand: 'L' | 'R' = thing === this.shop.stock.jars[0] || thing === this.shop.stock.jars[1] || thing === this.shop.stock.jars[2] ? 'L' : 'R';
      const arm = hand === 'L' ? d.L : d.R;
      // (stood beside it, so it's on the side of the hand that takes it: stood square before it, his left hand reached
      // across his belly to it, from the lab)
      yield* this.walk(this.counterSpot(thing.at.pos.x - (hand === 'L' ? 0.2 : -0.2)));
      yield* this.over(0.8, (k) => { this.reachFor(arm, thing, smooth(k)); d.bend = 0.18 * smooth(k); this.toMe(thing.at.pos, d.look); });
      this.take(thing, hand);
      const home = this.homeSpot(thing);
      const s = hand === 'L' ? 1 : -1;
      const carry = () => this.hold(arm, thing, _p.set(0.24 * s, 0.92, 0.38), thing === this.shop.dust.duster ? _q.setFromAxisAngle(X, 0.25) : thing === this.shop.blade.dagger ? this.turnToMe(thing.home.turn, _q) : _q.identity());
      yield* this.over(0.5, () => carry());
      yield* this.walk(home, carry);
      yield* this.over(0.9, (k) => {
        const there = this.toMe(thing.home.pos, _p6), turn = this.turnToMe(thing.home.turn, _q3);
        const held = _p5.set(0.24 * s, 0.92, 0.38);
        this.hold(arm, thing, held.lerp(there.add(_p4.set(0, 0.02 * (1 - k), 0)), smooth(clamp(k / 0.65, 0, 1))), turn);
        d.bend = 0.2 * Math.sin(Math.PI * k);
        this.toMe(thing.home.pos, d.look);
        if (k >= 0.65 && thing.held) this.put(thing, thing.home.pos, thing.home.turn);
        if (!thing.held) arm.w = 1 - smooth(clamp((k - 0.65) / 0.35, 0, 1));
      });
    }
  }

  /** whether `thing` lies where it doesn't belong: not in a hand, away from its home, and not a jar (a jar is home on
   *  its crate or stocked on the shelf; one on the shelf taken for out of place had him reach back to the shelf from
   *  the counter, his forearm through his belly, from the lab) */
  private outOfPlace(thing: Thing): boolean {
    return !thing.held && !this.shop.stock.jars.includes(thing) && thing.at.pos.distanceTo(thing.home.pos) > 0.02;
  }

  /** where he stands at the counter to reach something at x on it */
  private counterSpot(x: number): Spot {
    return { x: clamp(x, -1.9, 1.9), z: this.shop.desk.z, yaw: 0 };
  }
  /** where he stands to put `thing` back */
  private homeSpot(thing: Thing): Spot {
    if (this.shop.stock.jars.includes(thing)) return this.shop.stock.stand;
    if (thing === this.shop.dust.duster) return this.shop.dust.take;
    return this.shop.blade.stand;
  }

  /** Put the prop back before walking to the customer, even if interrupted mid-stroke. */
  private *setDown(): Act {
    const d = this.doing;
    const held = this.things.find((t) => t.held);
    if (!held) return;
    if (held === this.shop.dust.duster) {
      yield* this.returnDuster();
      return;
    }
    if (held === this.shop.blade.dagger) {
      // Lower the display piece from the actual interrupted pose. Switching to a walking grip first
      // swung the wrist round for a single frame even though he was already standing at its place.
      const from = this.toMe(this.handGuess(held)), turn = this.turnToMe(this.handTurnGuess(held));
      const to = this.toMe(held.home.pos), laid = this.turnToMe(held.home.turn);
      yield* this.over(0.95, (k) => {
        const e = smooth(along(k, 0, 0.78));
        this.hold(d.R, held, _p.lerpVectors(from, to, e).addScaledVector(Y, 0.06 * Math.sin(Math.PI * e)), _q2.copy(turn).slerp(laid, e));
        d.bend = 0.08 + 0.12 * e;
        d.look.copy(d.R.at);
      });
      this.put(held, held.home.pos, held.home.turn);
      yield* this.over(0.65, (k) => {
        this.reachFor(d.R, held, 1 - smooth(k));
        d.bend = 0.2 * (1 - smooth(k));
        this.toMe(held.at.pos, d.look);
      });
      return;
    }
    // Only a forced change in the lab can pre-empt the jar's trip to its shelf.
    const turn = new Quat();
    yield* this.walk(this.takeSpot(held), () => this.carryJar(held, turn));
    yield* this.over(0.9, (k) => {
      const there = this.toMe(held.home.pos, _p6), e = smooth(along(k, 0, 0.7));
      this.hold(d.L, held, _p5.lerpVectors(JAR_CARRY, there, e), turn);
      d.bend = STOCKING.bend * Math.sin(Math.PI * k * 0.6);
      d.crouch = STOCKING.crouch * Math.sin(Math.PI * k * 0.6);
      this.aim(d.R, _p4.copy(HANG_BENT), V(0, -1, 0.15), V(1, 0, 0.1), 0.9 * e, 0.3);
      this.toMe(held.home.pos, d.look);
    });
    yield* this.letGo(held, held.home.pos, turn, STOCKING.bend);
  }

  /** Serving: what he holds set down on the counter, to his desk, a nod and a wave to the customer, and then attentive
   *  at his desk while anyone stands at the counter or a trade is open. */
  private *serve(): Act {
    const d = this.doing;
    this.begin('serve');
    yield* this.setDown();
    yield* this.walk(this.shop.desk);
    // (a nod and a raised hand for whoever came in)
    yield* this.over(1.6, (k) => {
      d.onCounter = true;
      const c = this.nearest(this.scene);
      if (c) this.toMe(_p.copy(c).setY(1.55), d.look); else d.look.set(0, 1.5, 3);
      d.nod = span(k, 0, 0.5, 0.2);
      // (his right hand raised from the elbow, the elbow kept by his side, palm out to them, and waved twice from the
      // wrist: swung from the shoulder, the whole arm went to and fro as a signal)
      const raised = span(k, 0.06, 0.97, 0.28);
      const wag = 0.2 * raised * Math.sin(clamp((k - 0.22) / 0.6, 0, 1) * Math.PI * 4);
      const fingers = _p2.set(-0.12, 1, 0.32).applyAxisAngle(Z, wag);
      this.aim(d.R, _p.set(-0.255 + 0.04 * wag, 1.39, 0.265), fingers, _p3.set(-0.15, 0.05, 1), raised, 0.09);
      d.R.spread = 0.32;
    });
    yield* this.attend(0);
  }

  /** At his desk, his hands on the counter, his eyes on the nearest customer; back to work once none stands at the
   *  counter for a while and no trade is open. `here`: how long he has stood there (s). */
  private *attend(here: number): Act {
    const d = this.doing;
    this.gesture = 0;
    for (;;) {
      this.here = here;
      this.begin('wait');
      // (one way of waiting after another, each a few seconds: his hands resting on the counter, leaning on it,
      // his thumbs in his belt, reading his ledger; his eyes on the customer, now and then down at the counter.
      // Drumming his fingers read as impatience: from play, "it does not look good")
      const pose = this.rng(), last = 3.5 + this.rng() * 3;
      const way: Waiting = this.holdWaiting ?? (pose < 0.35 ? 'rest' : pose < 0.6 ? 'lean' : pose < 0.85 ? 'belt' : 'read');
      this.waiting = way;
      for (let t = 0; t < last; t += this.me.dt) {
        here += this.me.dt;
        this.waitAs(way, t / last);
        // Let the greeting and all prop work finish first. A small open palm punctuates a phrase,
        // with the other hand taking his weight. Ease out before the next change of stance.
        this.gesture = damp(this.gesture, this.emphasis, 7, this.me.dt);
        const lift = Math.abs(this.gesture) * span(t, 0, last, 0.48);
        if (lift > 0.01 && way !== 'read') {
          // Offer the goods palm up, or turn the palm out apologetically when sold out.
          const sorry = this.gesture < 0;
          const fingers = sorry ? V(0.28, 0.88, 0.4) : V(0.22, 0.24, 1);
          const palm = sorry ? V(0.14, -0.4, 1) : V(0.46, 1, -0.25);
          const at = _p.set(-0.235 - 0.055 * lift, 1.26, sorry ? 0.28 : 0.34);
          if (way === 'rest') {
            this.aim(d.R, at, fingers, palm, lift, 0.24);
          } else {
            d.R.at.lerp(at, lift);
            d.R.turn.slerp(handTurn(fingers, palm, _q2), lift);
          }
          d.R.spread = 0.15 + 0.18 * lift;
        }
        if (here > 4 && this.farSince > SERVE.after && !this.scene.trading) return;
        yield;
      }
    }
  }

  /** a frame of waiting at his desk, `way`, `k` of the way through it */
  private waitAs(way: Waiting, k: number): void {
    const d = this.doing, c = this.nearest(this.scene), counter = this.shop.counter;
    d.onCounter = way === 'rest' || way === 'lean';
    if (c) this.toMe(_p.copy(c).setY(1.55), d.look); else d.look.set(0, 1.4, 2);
    // (a look down at the counter now and then, and at the ledger while a trade is open)
    const down = span(k, 0.55, 0.72, 0.05) * (this.scene.trading ? 1 : 0.6);
    d.look.lerp(this.toMe(this.shop.ledger, _p2), down);
    const into = span(k, 0, 1, 0.17);
    if (way === 'lean') {
      // (both hands on the counter, wider and further on, his weight forward on them)
      const front = this.toMe(_p3.set(this.walker.x, counter.top + 0.035, counter.near + 0.2)).z;
      for (const [arm, s] of [[d.L, 1], [d.R, -1]] as const) {
        this.aim(arm, _p4.set(s > 0 ? 0.3 : -0.195, counter.top + 0.04, s > 0 ? front : front - 0.08), V(-0.4 * s, -0.05, 1), V(0, -1, 0.05), into, 0.2);
      }
      d.bend = 0.2 * into;
    } else if (way === 'belt') {
      // (his thumbs hooked in his belt, his hands hanging from it, standing easy)
      for (const [arm, s] of [[d.L, 1], [d.R, -1]] as const) {
        const ease = span(k, s > 0 ? 0.04 : 0, s > 0 ? 1 : 0.96, 0.15);
        this.aim(arm, _p4.set(s * 0.215, 1.01, 0.155), V(-0.25 * s, -1, 0.02), V(-0.55 * s, 0, -1), ease, 0.32);
      }
      d.bend = -0.02 * into;
    } else if (way === 'read') {
      // (reading over his ledger, his arms at his sides and his head bowed over it, his eyes down the page line by
      // line. Both hands reached forward onto its pages to square it up, from play: "That just looks too awkward")
      const page = this.toMe(this.shop.ledger, _p3);
      const lines = Math.floor(k * 6), along = (k * 6) % 1;
      page.x += 0.05 - 0.1 * smooth(clamp(along / 0.85, 0, 1));
      page.z += 0.06 - lines * 0.025;
      d.bend = 0.16 * into;
      d.nod = 0.35 * into;
      d.look.lerp(page, into);
    }
  }
  /** how he's waiting now (the lab reads it) */
  waiting: Waiting = 'rest';
  /** the lab: the way of waiting held at his desk (null: each picked in turn) */
  holdWaiting: Waiting | null = null;

  /** where a held thing is now and its turn, as its hand last put it (the shop's frame): the pose layer keeps these */
  handGuess(thing: Thing): Vec3 { return thing.obj.parent ? thing.obj.getWorldPosition(new Vec3()).applyMatrix4(_m.copy(this.shopWorld).invert()) : thing.at.pos.clone(); }
  handTurnGuess(thing: Thing): Quat {
    const q = thing.obj.getWorldQuaternion(new Quat());
    return _q5.setFromRotationMatrix(this.shopWorld).invert().multiply(q);
  }
  /** the shop group's world matrix (merchant.ts keeps it) */
  shopWorld = new Mat4();
}

/** Stocking (m, rad): his chest turned, bent and his hips lowered to take a jar from the crate, the jar lifted out
 *  before he turns away; where he stands to take it (square to the crate's front, `from` it and it `left` of
 *  him) and to set it on the shelf (its place `aside` to his left and `back` before him); how long his hand rests
 *  on it before he takes it (s), and how far `over` the straight way there it goes */
const STOCKING = { twist: 0.05, bend: 0.2, crouch: 0.34, lift: 0.22, aside: 0.14, back: 0.42, from: 0.45, left: 0.1, settle: 0.3, over: 0.08 };
/** how far past the crate's corner he's out of the gap, and turns to go on along the counter (m) */
const OUT_OF_GAP = 0.3;
/** his right hand hanging as he bends to the crate (his frame: its wrist), under his shoulder as it comes forward */
const HANG_BENT = new Vec3(-0.24, 0.86, 0.21);
/** a jar carried in his left hand (his frame: its foot) */
const JAR_CARRY = new Vec3(0.24, 0.92, 0.38);

/** how far a jar set on the shelf is turned about its axis to set it straight (rad), and how far his hand is drawn
 *  out from its side (to his left: his left hand's palm faces in to it) and back toward him off it as he lets go (m) */
const JAR_SETTLE = 0.12;
const LET_GO = { back: 0.1, out: 0.05 };

// Stick length and clearance from the boards (m). His hand closes 10 cm above the foot.
const DUSTING = { short: 0.055, under: 0.11, highest: 1.91, stick: 0.3 };
/** the duster carried: its foot before his right hip (his frame), its stick leaning forward from upright (rad) */
/** the dagger as he's talked to: palm down, its blade across before him */
const BLADE_CARRY = handTurn(V(0.15, -0.1, 1), V(0, -1, 0.05), new Quat());
const DUSTER_CARRY = { at: new Vec3(-0.25, 0.98, 0.25), turn: new Quat().setFromAxisAngle(X, 0.1) };

/** Where he stands to weigh (m): `aside` to his left of what he takes (so it's before his right hand), `closer` to the
 *  counter than his desk; how far a coin comes out of the pan toward him and how `low` over it (his fingertips, under
 *  his pinch, over the pan's rim) before it's lifted, and how far `over` that and `back` toward him his hand comes to
 *  it from (his fingertips reach on past his pinch, over the pan, never under it) and from `clear` before that, a gem `up` out of the bowl, and the share of the lift that brings it out (`outOf`) */
const WEIGHING = { aside: 0.2, closer: 0.06, out: 0.125, low: 0.06, over: 0.1, back: 0.08, clear: 0.06, eye: 0.32, up: 0.12, outOf: 0.3 };

/** the point `t` (0 to 1) of the way along the path through `points` in turn, each leg an even share, into `out` */
function alongPath(t: number, ...rest: [...Vec3[], Vec3]): Vec3 {
  const out = rest[rest.length - 1], points = rest.slice(0, -1);
  const legs = points.length - 1, at = clamp(t, 0, 1) * legs, leg = Math.min(legs - 1, Math.floor(at));
  return out.lerpVectors(points[leg], points[leg + 1], at - leg);
}

/** the doing's defaults each frame: arms at rest, standing straight, looking ahead */
function resetDoing(d: Doing): void {
  for (const a of [d.L, d.R]) { a.w = 0; a.curl = 0.15; a.drum = 0; a.spread = 0.15; a.round = 0; }
  d.onCounter = false; d.bend = 0; d.crouch = 0; d.twist = 0; d.nod = 0; d.coin = false; d.gem = false; d.quill = false; d.pinch = null; d.dusting = null;
  d.look.set(0, 1.35, 2.2);
}

const _p = new Vec3(), _p2 = new Vec3(), _p3 = new Vec3(), _p4 = new Vec3();
const _p5 = new Vec3(), _p6 = new Vec3(), _p7 = new Vec3();
const _q = new Quat(), _q2 = new Quat(), _q3 = new Quat();
const _q5 = new Quat(), _m = new Mat4();
