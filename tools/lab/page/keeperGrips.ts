// What `lab tavern`, `lab keeperday` and the pose studio read of the keeper's hands round what he holds, off his joints as
// drawn: how deep a finger goes into the handle, how far a finger or his thumb stands off it, and how far his forearm's
// skin has parted from his hand's at the wrist. His wrists and his fists' places were read before, and a review of the
// pictures still found his little finger loose, the broom through the web of his thumb and a step at his wrist (#1750).
import { Mesh, Vec3, type Node, type SkinnedMesh } from './sceneApi.ts';
import { PLAIN, wristOf } from '../../../src/entities/models/build';
import { fistAxisLocal, type Digit, type Hand } from '../../../src/entities/models/hands';
import type { HandGoal, Keeper, KeeperPose } from '../../../src/entities/models/keeper';
import { ONE_SKIN, SOLVED_LATE } from './keeperArmSwitches';

/** the most of each let (mm): a finger sunk in what it holds, a finger or a thumb off it, the skins apart at his wrist */
export const GRIP_MOST = { sunk: 3, loose: 6, thumb: 6, parted: 1.5 } as const;
/** and for how long it may be past that, on end (frames): a hand closing on a thing or letting go of it */
const PAST_FOR = 10;
/** how near his fist's own axis must be to the handle's for his hand to be round it (m): further, it's on its way */
const ROUND_IT = 0.012;
/** a digit's thickness at each segment, of its root's, and how far the palm's skin stands before the knuckles (m) */
const TAPER = [1, 0.95, 0.86];
const PALM = 0.0115;
const MM = 1000;

type Reading = keyof typeof GRIP_MOST;
const SAYS: Record<Reading, string> = {
  sunk: 'deep in what it holds', loose: 'off what it holds', thumb: 'off what it holds', parted: 'apart at the wrist',
};

/** A thing in a hand: the line down its middle (`from`, and `way` along it, the world's) and its radius there (m). */
export interface Handle { from: Vec3; way: Vec3; r: number }

/** The handle a hand is closed round now, or null: nothing held, his hand not there yet, or only his rag in it (a bunched
 *  cloth has no line to go through, and gives). */
function handleOf(hand: Hand, goal: HandGoal | null, rag: Node): Handle | null {
  // (nor an open hand still on its way: there's nothing in it yet)
  if (!goal || goal.open || !(goal.held || goal.grip || goal.on)) return null;
  const thing = goal.held ?? goal.on?.thing;
  if (thing === rag || (!thing && rag.parent === hand.vis.parent)) return null;
  const way = new Vec3(0, 1, 0);
  const from = new Vec3();
  if (thing) {
    way.transformDirection(thing.matrixWorld);
    thing.getWorldPosition(from);
  } else {
    if (goal.dir) way.copy(goal.dir).normalize();
    from.copy(goal.at);
  }
  const r = goal.r ?? 0.02;
  const fist = hand.vis.localToWorld(fistAxisLocal(hand, r, new Vec3()));
  return offLine(fist, fist, { from, way, r }) < ROUND_IT ? { from, way, r } : null;
}

/** How far the nearest point of the segment from `a` to `b` passes from a handle's middle (m). */
function offLine(a: Vec3, b: Vec3, { from, way }: Handle): number {
  const across = (point: Vec3) => {
    const offset = point.clone().sub(from);
    return offset.addScaledVector(way, -offset.dot(way));
  };
  const start = across(a);
  const along = across(b).sub(start);
  const long = along.lengthSq();
  const share = long < 1e-12 ? 0 : Math.min(1, Math.max(0, -start.dot(along) / long));
  return start.addScaledVector(along, share).length();
}

/** How far the nearest points of two segments are apart (m), by points along each. */
function between(a: Vec3, b: Vec3, c: Vec3, d: Vec3): number {
  let least = Infinity;
  for (let i = 0; i <= 6; i++) {
    const on = a.clone().lerp(b, i / 6);
    const span = d.clone().sub(c);
    const share = Math.min(1, Math.max(0, on.clone().sub(c).dot(span) / span.lengthSq()));
    least = Math.min(least, on.distanceTo(c.clone().addScaledVector(span, share)));
  }
  return least;
}

/** A digit's joints and its tip as drawn (the world's), each segment's thickness (m). */
function segmentsOf(digit: Digit, scale: number): { points: Vec3[]; thick: number[] } {
  const points = digit.j.map((joint) => joint.getWorldPosition(new Vec3()));
  const last = digit.j.length - 1;
  points.push(digit.j[last].localToWorld(new Vec3(0, -digit.len[last], 0)));
  return { points, thick: TAPER.map((share) => digit.r * share * scale) };
}

/** How `handle` runs through a hand: its slant across the palm, and how far it stands out of the palm's plane, which a fist
 *  is never closed for (degrees). */
function liesIn(hand: Hand, handle: Handle): string {
  const way = handle.way.clone().transformDirection(hand.vis.matrixWorld.clone().invert());
  if (way.x < 0) way.negate();
  const degrees = (rad: number) => (rad * 180 / Math.PI).toFixed(0);
  return `slanted ${degrees(Math.atan2(-way.y, way.x))}°, ${degrees(Math.asin(way.z))}° out of the palm's plane`;
}

/** How far out an arm is held, of all it reaches: near its end it falls short of what it's sent to. */
function stretched({ joints }: Keeper, side: number): string {
  const [shoulder, elbow, hand] = (side
    ? [joints.shoulderR, joints.elbowR, joints.handR] : [joints.shoulderL, joints.elbowL, joints.handL])
    .map((joint) => joint.getWorldPosition(new Vec3()));
  const whole = shoulder.distanceTo(elbow) + elbow.distanceTo(hand);
  return `his arm ${(shoulder.distanceTo(hand) / whole * 100).toFixed(0)}% stretched`;
}

/** How near a hand is to where it's sent, whether it carries what's there, how far its little finger is curled, and where he
 *  stands: a fault of one of his rounds alone is found again by them. */
function standsSo(keeper: Keeper, hand: Hand, goal: HandGoal, r: number): string {
  const { position } = keeper.root;
  const short = hand.vis.localToWorld(fistAxisLocal(hand, r, new Vec3())).sub(goal.at);
  const curled = hand.f[3].j.reduce((sum, joint) => sum + 2 * Math.acos(Math.min(1, Math.abs(joint.quaternion.w))), 0);
  return `${(short.length() * 100).toFixed(1)} cm from where it's sent, ${(short.y * 100).toFixed(1)} over it, `
    + `${goal.carried ? 'carrying it, ' : ''}${goal.onWay ? `${(goal.onWay * 100).toFixed(0)} cm on its way, ` : ''}`
    + `its little finger curled ${(curled * 180 / Math.PI).toFixed(0)}°, he at ${position.x.toFixed(2)}, ${position.z.toFixed(2)}`;
}

/** What one hand does wrong round `handle` (mm): its deepest finger, its loosest, and its thumb's gap to the handle or to
 *  a finger, and which digit is the `deepest`. A finger curled past a thin handle onto the palm is closed, not loose. */
export function readHand(hand: Hand, handle: Handle): Omit<Record<Reading, number>, 'parted'> & { deepest: string } {
  const scale = hand.vis.scale.x;
  const fingers = hand.f.map((finger) => segmentsOf(finger, scale));
  const thumb = segmentsOf(hand.thumb, scale);
  const gapTo = (digit: { points: Vec3[]; thick: number[] }, n: number) =>
    offLine(digit.points[n], digit.points[n + 1], handle) - handle.r - digit.thick[n];
  let sunk = 0;
  let deepest = '';
  const sinks = (name: string, gaps: readonly number[]) => gaps.forEach((gap, n) => {
    if (-gap <= sunk) return;
    sunk = -gap;
    deepest = `its ${name}'s ${['first', 'middle', 'last'][n]} segment`;
  });
  let loose = 0;
  for (const [i, finger] of fingers.entries()) {
    const gaps = [0, 1, 2].map((n) => gapTo(finger, n));
    sinks(['index finger', 'middle finger', 'ring finger', 'little finger'][i], gaps);
    const tip = hand.vis.worldToLocal(finger.points[3].clone());
    const offPalm = (-tip.z - PALM) * scale - finger.thick[2];
    loose = Math.max(loose, Math.min(gaps[1], gaps[2], offPalm));
  }
  // (its root's segment lies in the hand's own flesh)
  sinks('thumb', [Infinity, gapTo(thumb, 1), gapTo(thumb, 2)]);
  const toFingers = fingers.flatMap((finger) => [0, 1, 2].map((n) =>
    between(thumb.points[2], thumb.points[3], finger.points[n], finger.points[n + 1]) - thumb.thick[2] - finger.thick[n]));
  const off = Math.max(0, Math.min(gapTo(thumb, 2), ...toFingers));
  return { sunk: sunk * MM, deepest, loose: Math.max(0, loose) * MM, thumb: off * MM };
}

/** How far his forearm's skin is from his hand's own section where they meet (mm), each as it's drawn. */
export class Rim {
  private readonly at: number[] = [];

  constructor(private readonly skin: SkinnedMesh, private readonly hand: Hand) {
    const place = skin.geometry.attributes.position;
    let lowest = Infinity;
    const heights = Array.from({ length: place.count }, (_, i) => place.getY(i));
    // (the ring at the wrist itself: the lowest whose radius is the section's, the heel's below it drawn in)
    const [half, deep] = wristOf(PLAIN, hand.vis.scale.x);
    const onSection = (i: number) => Math.abs(Math.hypot(place.getX(i) / half, place.getZ(i) / deep) - 1) < 0.02;
    heights.forEach((y, i) => { if (onSection(i)) lowest = Math.min(lowest, y); });
    heights.forEach((y, i) => { if (onSection(i) && y - lowest < 1e-4) this.at.push(i); });
    if (this.at.length < 8) throw new Error('keeperGrips: no ring of his forearm lies on his hand\'s section');
  }

  apart(): number {
    const { skin, hand, at } = this;
    const [half, deep] = wristOf(PLAIN, hand.vis.scale.x);
    skin.skeleton!.bones.forEach((bone) => bone.updateWorldMatrix(true, false));
    hand.vis.updateWorldMatrix(true, false);
    let most = 0;
    for (const i of at) {
      const point = skin.applyBoneTransform(i, new Vec3().fromBufferAttribute(skin.geometry.attributes.position, i));
      const local = hand.vis.worldToLocal(skin.localToWorld(point)).multiplyScalar(hand.vis.scale.x);
      const round = Math.atan2(local.x / half, local.z / deep);
      const own = new Vec3(Math.sin(round) * half, 0, Math.cos(round) * deep);
      most = Math.max(most, Math.hypot(local.x - own.x, local.z - own.z));
    }
    return most * MM;
  }
}

/** One reading of a hand through one step of his: the worst of it, and how long it went on past what's let. */
interface Worst {
  value: number;
  longest: number;
  run: number;
  how: string;
  /** when the run going on began (the game's time, s), and how the longest one went */
  since: number;
  went: string;
}

/** Both hands round all he holds, kept by hand and step. */
export class GripsSound {
  readonly steps: Record<Reading, Map<string, Worst>> = {
    sunk: new Map(), loose: new Map(), thumb: new Map(), parted: new Map(),
  };
  /** the frames a hand was round something, so a day that never read one says so */
  round = 0;
  private rims: Rim[] | null = null;
  private time = 0;

  /** One frame of his hands, `time` the game's (s; given, never read off the game's state: that module keeps a channel
   *  open, and `lab:test`'s file on his grips never ended). */
  read(keeper: Keeper, body: KeeperPose, doing: string, time: number): void {
    this.time = time;
    this.rims ??= ONE_SKIN ? rimsOf(keeper) : [];
    for (const side of [0, 1]) {
      const name = side ? 'right' : 'left';
      const hand = keeper.handBones[side];
      const rim = this.rims[side];
      if (rim) this.keep('parted', `${name} forearm, ${doing}`, rim.apart());
      const handle = handleOf(hand, side ? body.right : body.left, keeper.rag);
      if (!handle) continue;
      this.round++;
      const { sunk, deepest, loose, thumb } = readHand(hand, handle);
      const goal = (side ? body.right : body.left)!;
      const how = () => `the handle ${liesIn(hand, handle)}, ${stretched(keeper, side)}, ${standsSo(keeper, hand, goal, handle.r)}`;
      this.keep('sunk', `${name} hand, ${doing}`, sunk, () => `${deepest}, ${how()}`);
      this.keep('loose', `${name} hand's fingers, ${doing}`, loose, how);
      this.keep('thumb', `${name} thumb, ${doing}`, thumb, how);
    }
  }

  private keep(reading: Reading, key: string, value: number, how?: () => string): void {
    const worst = this.steps[reading].get(key) ?? { value: 0, longest: 0, run: 0, how: '', since: 0, went: '' };
    worst.run = value > GRIP_MOST[reading] ? worst.run + 1 : 0;
    if (worst.run === 1) worst.since = this.time;
    if (worst.run > worst.longest) {
      worst.longest = worst.run;
      worst.went = `${(this.time - worst.since).toFixed(2)} s of the game's time, ${value.toFixed(1)} mm at its end${how ? `; ${how()}` : ''}`;
    }
    if (value > worst.value) Object.assign(worst, { value, how: how ? `; ${how()}` : '' });
    this.steps[reading].set(key, worst);
  }

  /** Each reading's worst step, and the closings solved mid-play. */
  said(): string {
    const worst = (Object.keys(GRIP_MOST) as Reading[]).map((reading) => {
      const [first] = this.worstOf(reading);
      return first ? `${first[1].value.toFixed(1)} mm ${SAYS[reading]} at most (${first[0]})` : `never ${SAYS[reading]}`;
    });
    return `his grips, ${this.round} hand-frames round a handle: ${worst.join('; ')}; ${SOLVED_LATE.size} solved as he held them`;
  }

  /** The steps past what's let, the furthest first: a line each. */
  table(most = Infinity): string[] {
    const lines = (Object.keys(GRIP_MOST) as Reading[]).flatMap((reading) =>
      this.worstOf(reading).filter(([, step]) => step.value > GRIP_MOST[reading]).map((step) => lineOf(reading, step)));
    return lines.slice(0, most);
  }

  problems(): string[] {
    const long = (Object.keys(GRIP_MOST) as Reading[]).flatMap((reading) =>
      this.worstOf(reading).filter(([, step]) => step.longest > PAST_FOR).map((step) => `his grip: ${lineOf(reading, step)}; as long as ${step[1].went}`));
    const late = [...SOLVED_LATE].map((key) => `his grip: solved as he held it, not as he was built: ${key}`);
    return [...long, ...late];
  }

  private worstOf(reading: Reading): [string, Worst][] {
    return [...this.steps[reading]].sort((a, b) => b[1].value - a[1].value);
  }
}

const lineOf = (reading: Reading, [key, { value, longest, how }]: [string, Worst]): string =>
  `${key}: ${value.toFixed(1)} mm ${SAYS[reading]}, ${GRIP_MOST[reading]} let (${longest} frames on end${how})`;

/** His two forearms' rings at the wrist, the left first. */
function rimsOf(keeper: Keeper): Rim[] {
  const skins: SkinnedMesh[] = [];
  keeper.root.traverse((node: Node) => {
    if (node instanceof Mesh && node.name === 'keeper forearm') skins.push(node as SkinnedMesh);
  });
  if (skins.length !== 2) throw new Error(`keeperGrips: ${skins.length} bare forearms on him, not 2`);
  return skins.map((skin, side) => new Rim(skin, keeper.handBones[side]));
}
