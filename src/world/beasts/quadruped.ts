// A four-legged animal of the village on its bones: a skin (`pelt.ts`) over a spine, two pairs of legs and a tail, held
// as it stands, walks, feeds, sits, lies or stretches (`Hold`), each foot put where it's set down and the leg above bent
// to reach it, so none slides under a walk. What's one kind's alone (its joints, its holds, its size) is its file's.
import { Bone, Geometry, Material, Node, Quat, Skeleton } from '../../engine/api/index.ts';
import type { Pose } from '../animals';
import { Bodies } from './bodies';
import { Footfalls, type Foot } from './footfalls';
import type { Lively } from './lively';
import { clamp01, ramp, v, type Rig } from './pelt';

/** A way it holds itself, in the plane it walks in: its hips' height and place, each part's own lean (rad, nose down),
 *  where a front and a hind paw's ball rests and how its last bone leans back from upright, how far its haunches spread,
 *  its tail's rise at its root and how it curls (a yaw and a rise a bone), and its lids (0 open, 1 shut). */
export interface Hold {
  y: number; z: number; pelvis: number; loin: number; ribs: number; neck: number; head: number;
  front: number; wrist: number; hind: number; hock: number; spread: number; lids: number;
  yaw: number[]; rise: number[];
}

/** A skin as it's seen near by, and from across the green. */
export interface Skin {
  near: Geometry; far: Geometry;
  /** how fine its two bodies further off are (m; `distant` in bodies.ts has its own for the rest) */
  cells?: readonly [off: number, speck: number];
}

/** What sets one kind apart: its joints, its size over the frame it's sculpted in and its head's over the head's there,
 *  how much taller it is than a cat (`unit`), a stride's length, how many it takes a second at its own walk, the share of
 *  one a foot is down and how high it lifts (m), how far its back bends and swings as it goes (1 a dog's), how far its lids turn to shut (rad), its holds, where its left fore paw goes to be licked, how its tail swings
 *  (at its tip, at its root when it's glad, how far the tip lags, and how much of that is left as it sits), and how
 *  far its jaw hangs (rad). */
export interface Kind {
  rig: Rig; size: number; head: number; unit: number; stride: number; pace: number; planted: number; lift: number; supple: number; lids: number;
  holds: Record<'feed' | 'lie' | 'sit' | 'stand' | 'stretch' | 'walk', Hold> & {
    /** half way down to lie, and half way up: on its knees, its haunches still up (a sheep, a cow) */
    kneel?: Hold;
  };
  /** what it does of itself over all that, each part in its own time (beasts/lively.ts) */
  lives?: (now: Pose, t: number, held: { lie: number; feed: number; walk: number }) => Lively;
  washes?: readonly [y: number, z: number];
  waves: { tip: number; root: number; lags: number; laid: number };
  jaw?: (now: Pose, t: number, held: { sit: number; lie: number; feed: number; trot: number }) => number;
  /** how far ahead of where they stand its fore and its hind feet's steps are centred: under its shoulders and its hips */
  leads?: readonly [fore: number, hind: number];
  /** its trot: from what speed it begins (m/s), a stride's length, how many a second, the share of one a foot is
   *  down, and how much lower it carries itself (m, a cat's) */
  trot?: { from: number; stride: number; pace: number; planted: number; sinks: number };
  /** how far its ears fall about as it goes (rad) */
  flop?: number;
  /** how deep its head nods as each fore foot takes its weight (rad; a cat's is nearly still), how far its trunk goes
   *  forward and back over its feet and its barrel swings to its sides at each stride (m), how high the knee of a foreleg
   *  is folded as it's carried on (rad), and how often its tail's flicked (a goat's); `level`, its back tips by its own length and no cat's (1 or none),
   *  and how much of a paw's give there is in a hoof as a planted leg goes back under it (`heels`: 1 all of it),
   *  and how far its hooves are turned in with the shins folded under it as it kneels and lies (`tucks`: flat as they
   *  stood, they stood up under it) */
  gait?: { nods: number; surge: number; barrel: number; folds: number; flicks: number; level?: number; heels?: number; tucks?: number };
}

/** (a slow walk: left hind, left fore, right hind, right fore) */
const STEPS = { hipL: 0, shoulderL: 0.75, hipR: 0.5, shoulderR: 0.25 };
/** (a trot: each fore foot with the hind one across from it) */
const TROTS = { hipL: 0, shoulderL: 0.5, hipR: 0.5, shoulderR: 0 };
const X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1);

/** how far out a paw is set down: nearer its middle than it stands made */
const under = (paw: number, top: number): number => paw * 0.8 + top * 0.2;

/** `holds` mixed by their shares. */
function mixed(holds: readonly (readonly [Hold, number])[]): Hold {
  const bones = holds[0][0].yaw.length, out: Hold = { ...holds[0][0], yaw: new Array(bones).fill(0), rise: new Array(bones).fill(0) };
  for (const key of ['y', 'z', 'pelvis', 'loin', 'ribs', 'neck', 'head', 'front', 'wrist', 'hind', 'hock', 'spread', 'lids'] as const) {
    out[key] = holds.reduce((sum, [hold, share]) => sum + hold[key] * share, 0);
  }
  for (const key of ['yaw', 'rise'] as const) for (let k = 0; k < bones; k++) out[key][k] = holds.reduce((sum, [hold, share]) => sum + hold[key][k] * share, 0);
  return out;
}

/** How far a leg `most` long goes to reach something `far` off: never quite straight, and slower the nearer it is to that
 *  (its knee snapped as it came straight and as it bent again). */
function reached(far: number, most: number): number {
  const soft = most * 0.965, over = most * 0.03;
  return far < soft ? far : soft + over * (1 - Math.exp((soft - far) / over));
}

/** A foot as a walk's clock alone has it, `u` round it: for one held still in a stride. */
function swungBy(u: number, stride: number, planted: number, walk: number): Foot {
  const at = u % 1, reach = stride * planted / 2, swing = at < planted ? 0 : (at - planted) / (1 - planted), gone = Math.min(1, at / planted);
  return { name: '', x: 0, z: (at < planted ? reach * (1 - 2 * gone) : -reach + 2 * reach * swing * swing * (3 - 2 * swing)) * walk, gone, swing, full: walk, high: Math.sin(swing * Math.PI) * walk };
}

/** One animal on four legs. */
export class Quadruped {
  readonly root = new Node();
  readonly pieces: { stride: number };
  private readonly bones: Bone[];
  private readonly bodies: Bodies;
  private readonly q = new Quat();
  /** how far through its tail's swing it is (rad), and when it was last posed: a swing's pace changes with no jump */
  private swung = 0;
  private was = 0;
  readonly steps: Footfalls;
  /** from its hips to its ribs (m of its sculpt), by which its back tips as the one rises over the other */
  private readonly long: number;

  constructor(private readonly kind: Kind, skin: Skin, material: Material | readonly Material[]) {
    const { joints, at: AT, bone: BONE } = kind.rig;
    this.pieces = { stride: kind.stride * kind.size };
    this.long = Math.max(0.3, (AT.get('ribs')![2] - AT.get('pelvis')![2]) * (kind.gait?.level ?? 0));
    const { stand } = kind.holds, feet = (['L', 'R'] as const).flatMap((n) => ([['paw', 'shoulder', stand.front], ['foot', 'hip', stand.hind]] as const).map(([foot, top, z]) => (
      { name: foot + n, at: STEPS[`${top}${n}`], trots: TROTS[`${top}${n}`], lead: kind.leads?.[top === 'hip' ? 1 : 0] ?? 0, x: under(AT.get(foot + n)![0], AT.get(top + n)![0]), z })));
    const { trot } = kind, fast = trot && { ...trot, stride: trot.stride * kind.size, speed: trot.stride * kind.size * trot.pace };
    this.steps = new Footfalls(feet, { trot: fast, pace: kind.pace, speed: this.pieces.stride * kind.pace, stride: this.pieces.stride, planted: kind.planted, out: 0.24 * kind.unit * kind.size });
    this.bones = joints.map(([name]) => { const bone = new Bone(); bone.name = name; return bone; });
    joints.forEach(([, parent, at], k) => {
      const from = parent ? AT.get(parent)! : [0, 0, 0];
      this.bones[k].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      (parent ? this.bones[BONE.get(parent)!] : this.root).add(this.bones[k]);
    });
    this.root.updateMatrixWorld(true);
    this.bodies = new Bodies(skin, material, this.root, new Skeleton(this.bones));
    this.root.scale.setScalar(kind.size);
  }

  seenFrom(metres: number): void { this.bodies.seenFrom(metres); }

  private bone(name: string): Bone { return this.bones[this.kind.rig.bone.get(name)!]; }
  private has(name: string): boolean { return this.kind.rig.bone.has(name); }

  pose(now: Pose): void {
    const dt = Math.min(0.1, Math.max(0, now.t - this.was));
    // (its pace wanders a little as it goes, each by its own: no two go in step, and none like a clock)
    this.steps.tempo = 1 + 0.055 * Math.sin(now.t * 0.83) + 0.035 * Math.sin(now.t * 2.17 + 1.3);
    if (now.going) this.steps.step(dt, this.root, now.going);
    const lie = now.lie, wash = (now.wash ?? 0) * (1 - lie), stretch = (now.stretch ?? 0) * (1 - lie), sit = Math.max(now.sit, wash) * (1 - lie) * (1 - stretch);
    const pivot = Math.min(1, Math.abs(now.going?.turn ?? 0) / 2.5) * Math.max(0, 1 - (now.going?.speed ?? 0) / 0.55);
    const up = Math.max(0, 1 - lie - sit - stretch), walk = Math.max(now.walk, pivot * 0.8) * up, t = now.t;
    const { holds, unit } = this.kind, feed = now.feed * up;
    const h = mixed([[holds.stand, (up - walk) * (1 - now.feed)], [holds.walk, walk * (1 - now.feed)], [holds.feed, feed], [holds.sit, sit], [holds.lie, holds.kneel ? Math.max(0, lie * 2 - 1) : lie], [holds.stretch, stretch], ...(holds.kneel ? [[holds.kneel, Math.min(lie, 1 - lie)] as const] : [])]);
    const lively = this.kind.lives?.(now, t, { lie, feed, walk });
    const breath = Math.sin(t * 2.2), lick = Math.sin(t * 13), beat = (now.going ? this.steps.round : now.round) * Math.PI * 2;
    // (what a sound animal's trunk does over its legs: the hip or the shoulder over a planted foot is held up and the other
    // sinks, each goes forward with its own foot, its back bending between. At a walk its hips are lowest as a hind foot
    // comes down and its withers as a fore one does; at a trot both at once, as its legs give under it. The other way
    // about, its hips sinking on the leg that bore it, it went as if lame: Victor, of the dog, "still half disabled")
    const { supple, gait } = this.kind, trot = now.going ? this.steps.trot : 0, fore = beat - (1 + trot) * Math.PI / 2, loose = walk * supple;
    const heaves = (at: number): number => ((trot - 1) * Math.cos(at * 2 - 0.3) * 0.0055 + trot * (Math.cos(at * 2 + 0.35) * 0.0105 - (this.kind.trot?.sinks ?? 0))) * unit * walk;
    const hips = { yaw: -Math.cos(beat) * 0.1 * loose, roll: Math.sin(beat) * 0.06 * loose, y: heaves(beat) };
    const withers = { yaw: -Math.cos(fore) * 0.075 * loose, roll: Math.sin(fore) * 0.045 * loose, y: heaves(fore) };
    const tips = (hips.y - withers.y) / this.long, sway = Math.sin(beat) * loose;
    const bend = Math.max(-1, Math.min(1, (now.going?.turn ?? 0) * 0.42)) * up;
    h.pelvis += tips;
    h.loin += tips;
    h.ribs += tips;
    // (over its planted feet it goes on at no one speed: held up as a fore foot takes it, off it after)
    const surge = gait ? Math.sin(beat * 2 + 0.6) * gait.surge * walk * (1 - trot) : 0, barrel = gait ? Math.sin(beat - 0.5) * gait.barrel * walk : 0;
    this.bone('pelvis').position.set(sway * 0.005 * unit + barrel, h.y + hips.y, h.z + surge);
    this.bone('pelvis').rotation.set(h.pelvis, hips.yaw - bend * 0.16, hips.roll);
    this.bone('loin').rotation.set(h.loin - h.pelvis - 0.012 * breath, (withers.yaw - hips.yaw) / 2 + bend * 0.17, (withers.roll - hips.roll) / 2);
    // (leant on the leg it rubs by: its flank against it from its cheek to its hip, its tail straight up)
    const rubs = (now.rubs ?? 0) * up, leans = Math.abs(rubs);
    this.bone('ribs').rotation.set(h.ribs - h.loin + 0.012 * breath, (withers.yaw - hips.yaw) / 2 + bend * 0.17 - rubs * 0.1, (withers.roll - hips.roll) / 2 + rubs * 0.2);
    this.bone('pelvis').rotation.z += rubs * 0.13;
    this.bone('ribs').scale.set(1 + 0.012 * breath, 1, 1);
    // (its head keeps to where it looks as its body goes about under it, and nods as each fore foot takes its weight;
    // feeding it goes down to its paws)
    const look = now.look * (1 - wash) * (1 - stretch * 0.7) * (1 - feed);
    const nod = wash * (0.42 + 0.13 * lick);
    const nods = Math.cos(fore * 2 - 1) * (gait ? gait.nods * walk * (1 - 0.5 * trot) : (0.06 - 0.025 * trot) * loose);
    const crane = h.neck - h.ribs + nods + wash * 0.2, bowed = this.has('nape') ? 0.42 : 0;
    this.bone('neck').rotation.set(crane * (1 - bowed), look * 0.45 - withers.yaw * 0.6 + wash * 0.22 + bend * 0.3 * (1 - leans) - rubs * 0.07, -withers.roll * 0.5 + rubs * 0.12);
    if (bowed) this.bone('nape').rotation.set(crane * bowed, look * 0.2 + bend * 0.14, 0);
    this.bone('head').rotation.set(h.head - h.neck - nods * 0.55 + nod, look * 0.55 - withers.yaw * 0.4 + bend * 0.14 * (1 - leans), look * -0.08 - withers.roll * 0.4 + wash * 0.18 * Math.sin(t * 2.1) + rubs * (0.24 + 0.12 * Math.sin(t * 3.1)));
    this.bone('head').scale.setScalar(this.kind.head);
    // (a slow blink now and then)
    const blink = Math.max(0, 1 - Math.abs(((t * 0.21) % 1) - 0.5) * 34), shut = Math.min(1, Math.max(h.lids, blink, leans * 0.7, wash * 0.65, feed * 0.3));
    this.bone('lids').rotation.x = shut * this.kind.lids;
    const agape = Math.max(0.84 * (now.fetch ?? 0), this.kind.jaw?.(now, t, { sit, lie, feed, trot: trot * walk }) ?? 0);
    if (this.has('jaw')) this.bone('jaw').rotation.set(agape, 0, 0);
    // (its tongue drawn in as its mouth shuts)
    if (this.has('tongue')) this.bone('tongue').scale.set(1, 1, (0.45 + 0.55 * ramp(0.05, 0.28, agape)) * (1 - 0.88 * (now.fetch ?? 0)));
    const flick = Math.max(0, Math.sin(t * 0.83 + 1)) ** 40;
    const flops = Math.sin(beat * 2 - 1.4) * (this.kind.flop ?? 0) * walk * (0.4 + 0.6 * trot);
    this.bone('earL').rotation.set(flops - 0.1 * stretch, 0.5 * flick - look * 0.15, 0);
    this.bone('earR').rotation.set(flops - 0.1 * stretch, -0.3 * Math.max(0, Math.sin(t * 0.61)) ** 40 - look * 0.15, 0);
    if (lively) this.stirs(lively);
    if (now.bite) {
      const chew = now.bite * (0.5 + 0.5 * Math.cos(t * 13));
      // Both meet the palm. The low cat needs to crane further.
      const low = this.kind.unit === 1;
      this.bone('neck').rotation.x -= (low ? 0.4 : 0.115) * now.bite;
      this.bone('head').rotation.x -= (low ? 0.22 : 0.045) * now.bite - 0.06 * chew;
      if (this.has('jaw')) this.bone('jaw').rotation.x = 0.05 + 0.18 * chew;
    }
    if (now.stroke) {
      // Lift the muzzle to meet the palm, soften the eyes and relax the ears out of the fingers' path.
      const { touch, along } = now.stroke;
      this.bone('neck').rotation.x -= touch * (0.12 - 0.07 * along);
      this.bone('head').rotation.x -= touch * (0.19 - 0.13 * along);
      this.bone('head').rotation.z += touch * (0.06 + 0.1 * along);
      // A full palm spans both folds. Lay the ears out to the sides
      // further than for the player's fingertip scratch.
      const fold = now.stroke.flatPalm ? 0.44 : 0;
      this.bone('earL').rotation.z -= (0.57 + fold) * touch;
      this.bone('earR').rotation.z += (0.52 + fold) * touch;
      this.bone('lids').rotation.x = Math.max(shut, touch * (0.22 + 0.74 * along)) * this.kind.lids;
    }
    this.legs(now, h, walk, wash, lick, up, pivot);
    this.swung += dt * now.wag * 0.75;
    this.was = t;
    this.tail(h, t, now.wag, sit + lie, walk, beat, bend, leans, lively);
  }

  /** What it does of itself laid over its pose. */
  private stirs({ neck, head, yaw, roll, jaw, grind, shiver, earL, earR }: Lively): void {
    const turn = (name: string, x: number, y: number, z: number): void => { const { rotation } = this.bone(name); rotation.set(rotation.x + x, rotation.y + y, rotation.z + z); };
    turn('ribs', 0, 0, shiver * 0.5);
    turn('neck', neck * 0.6, yaw * 0.45, roll * 0.3 - shiver * 0.4);
    turn('nape', neck * 0.4, yaw * 0.3, roll * 0.2);
    turn('head', head, yaw * 0.25, roll * 0.5 + shiver);
    turn('jaw', jaw, grind, 0);
    turn('earL', earL[2], -earL[1], earL[0]);
    turn('earR', earR[2], earR[1], -earR[0]);
  }

  /** Each paw's ball put where it's to be: its last bone leant, then the two above it bent to reach that. */
  private legs(now: Pose, h: Hold, walk: number, wash: number, lick: number, up: number, pivot: number): void {
    const cos = Math.cos, sin = Math.sin, spine = this.along(h), { rig: { at: AT }, stride: STRIDE, planted: PLANTED, lift: LIFT, washes: licks } = this.kind;
    const ribs = AT.get('ribs')!, pelvis = AT.get('pelvis')!;
    for (const [n, s] of [['L', 1], ['R', -1]] as const) for (const front of [true, false]) {
      const names = front ? ['shoulder', 'elbow', 'wrist', 'paw'] : ['hip', 'stifle', 'hock', 'foot'], [a, b, c, d] = names.map((name) => AT.get(name + n)!);
      const bones = names.map((name) => this.bone(name + n)), from = front ? spine.ribs : spine.pelvis;
      const { stand } = this.kind.holds, home = front ? stand.front : stand.hind, width = under(d[0], a[0]);
      const foot = now.going ? this.steps.feet.find(({ name }) => name === names[3] + n)! : swungBy(now.round + STEPS[`${front ? 'shoulder' : 'hip'}${n}`], STRIDE, PLANTED, now.walk);
      const { swing, gone } = foot, along = foot.z * up, full = foot.full * up;
      // (going down to sit or lie, or getting up, it steps its feet to where they'll be, one side and then the other)
      const down = 1 - up, moves = down > 1e-3 ? ((front ? h.front : h.hind) - home * up) / down - home : 0, turn = n === 'L' ? ramp(0, 0.7, down) : ramp(0.3, 1, down);
      const lift = foot.high * LIFT * (1 + pivot * 0.65 + 0.3 * (now.going ? this.steps.trot : 0)) * up + Math.sin(turn * Math.PI) * Math.min(0.02 * this.kind.unit, Math.abs(moves) * 0.16);
      const give = this.kind.gait?.heels ?? 1, heels = front ? give : (1 + give) / 2;
      // (its heel comes up behind it before the paw leaves, and the paw hangs as it's carried forward)
      const heel = (!swing ? (ramp(0.55, 1, gone) * 0.55 - ramp(0.45, 0, gone) * 0.22) * heels : 0.55 * heels + Math.sin(swing * Math.PI) ** 2 * 0.5 - 0.77 * heels * swing * swing * (3 - 2 * swing)) * full;
      // (a foreleg's knee folded under it, its shin trailing, and straightened before it's set down)
      const folds = front && swing ? Math.sin(Math.min(1, swing * 1.25) * Math.PI) ** 2 * (this.kind.gait?.folds ?? 0) * full : 0;
      const washes = front && n === 'L' ? wash : 0, rest = home + moves * turn;
      let ballY = d[1] + lift + folds * 0.05 * this.kind.unit, ballZ = rest + along - folds * 0.03 * this.kind.unit;
      let lean = heel + folds - (front ? h.wrist : h.hock);
      if (front && now.eager) {
        ballY += now.eager * 0.085;
        ballZ -= now.eager * 0.046;
        lean -= now.eager * 0.44;
      }
      if (washes && licks) {
        ballY += (licks[0] + 0.012 * lick - ballY) * washes;
        // (out before its chest on its way up and down: straight to its mouth, its foreleg folded up through its fur)
        ballZ += (licks[1] - ballZ) * washes + Math.sin(washes * Math.PI) * 0.055 * this.kind.unit;
        lean += (-1.9 - lean) * washes;
      }
      // (its shoulder blade slides with the stride)
      const blade = front ? along * 0.42 : 0, [py, pz, pitch] = from, rest0 = front ? ribs : pelvis, dy = a[1] - rest0[1], dz = a[2] - rest0[2];
      const top = [py + dy * cos(pitch) - dz * sin(pitch), pz + dy * sin(pitch) + dz * cos(pitch) + blade], ballX = d[0] + s * h.spread + (width - d[0] + foot.x) * up;
      bones[0].position.set(a[0] - rest0[0] + (front ? 0 : s * h.spread), dy + blade * sin(pitch), dz + blade * cos(pitch));
      // (stood or going: from where its trunk, turned and swayed, really has the leg's top, and out to the side as far as its paw is)
      let aside = 0;
      if (up > 0.01 && now.going) {
        this.root.updateMatrixWorld(true);
        const is = this.root.worldToLocal(bones[0].getWorldPosition(v(0, 0, 0)));
        top[0] = is.y;
        top[1] = is.z;
        aside = ballX - is.x;
      }
      // (the last bone from its ball back up, turned `lean` about it)
      const uy = c[1] - d[1], uz = c[2] - d[2], joint = [ballY + uy * cos(lean) - uz * sin(lean), ballZ + uy * sin(lean) + uz * cos(lean)];
      const one = Math.hypot(b[1] - a[1], b[2] - a[2]), two = Math.hypot(c[1] - b[1], c[2] - b[2]);
      const ty = -Math.hypot(joint[0] - top[0], aside), tz = joint[1] - top[1], far = Math.max(Math.abs(one - two) + 1e-4, reached(Math.hypot(ty, tz), one + two));
      const way = Math.atan2(tz, ty), bend = Math.acos(Math.max(-1, Math.min(1, (one * one + far * far - two * two) / (2 * one * far)))) * (front ? 1 : -1);
      // (angles in the y-z plane from +y toward +z, as a turn about x goes)
      const first = way + bend, knee = [top[0] + cos(first) * one, top[1] + sin(first) * one];
      const second = Math.atan2(top[1] + sin(way) * far - knee[1], top[0] + cos(way) * far - knee[0]);
      const t1 = first - Math.atan2(b[2] - a[2], b[1] - a[1]), t2 = second - Math.atan2(c[2] - b[2], c[1] - b[1]);
      bones[0].rotation.set(t1 - pitch, 0, washes * -0.16);
      bones[1].rotation.x = t2 - t1;
      bones[2].rotation.x = lean - t2;
      // (the paw flat on the ground, but hanging as it's carried and folded in to be licked)
      const hangs = Math.sin(swing * Math.PI) ** 2 * 0.45 * full;
      const tucked = (this.kind.gait?.tucks ?? 0) * Math.min(1, Math.abs(front ? h.wrist : h.hock) / 1.35) ** 2;
      bones[3].rotation.x = -lean * (1 - washes) * (1 - tucked) + hangs + (front ? now.lie * -0.1 : 0);
      if (washes > 0.01) this.swivel(bones[0], bones[3], washes * 1.2);
      if (up > 0.01 && (now.going || walk > 0.01)) this.onto(bones[0], bones[3], ballX, ballY, ballZ);
    }
  }

  /** The leg from `top` turned `by` about the line from it to its paw: the paw stays where it is, the elbow goes out to
   *  the side (bent straight up in front of it, the leg went through its chest). */
  private swivel(top: Bone, paw: Bone, by: number): void {
    this.root.updateMatrixWorld(true);
    const line = top.parent!.worldToLocal(paw.getWorldPosition(v(0, 0, 0))).sub(top.position).normalize();
    top.quaternion.premultiply(new Quat().setFromAxisAngle(line, by));
  }

  /** The leg from `top` swung so that its paw's ball is at (x, y, z) of the cat's frame: its trunk sways and turns over
   *  its paws, which stay where they're set down. */
  private onto(top: Bone, paw: Bone, x: number, y: number, z: number): void {
    this.root.updateMatrixWorld(true);
    const from = this.root.worldToLocal(top.getWorldPosition(v(0, 0, 0))), is = this.root.worldToLocal(paw.getWorldPosition(v(0, 0, 0)));
    const turn = new Quat().setFromUnitVectors(is.sub(from).normalize(), v(x, y, z).sub(from).normalize());
    const trunk = this.root.getWorldQuaternion(new Quat()).invert().multiply(top.parent!.getWorldQuaternion(new Quat()));
    top.quaternion.premultiply(trunk.clone().invert().multiply(turn).multiply(trunk));
  }

  /** Where its hips and its ribs are and how they lean, as its spine's bent. */
  private along(h: Hold): { pelvis: [number, number, number]; ribs: [number, number, number] } {
    const AT = this.kind.rig.at, y = this.bone('pelvis').position.y, next = (at: [number, number], one: string, two: string, pitch: number): [number, number] => {
      const a = AT.get(one)!, b = AT.get(two)!, dy = b[1] - a[1], dz = b[2] - a[2];
      return [at[0] + dy * Math.cos(pitch) - dz * Math.sin(pitch), at[1] + dy * Math.sin(pitch) + dz * Math.cos(pitch)];
    };
    const loin = next([y, h.z], 'pelvis', 'loin', h.pelvis), ribs = next(loin, 'loin', 'ribs', h.loin);
    return { pelvis: [y, h.z, h.pelvis], ribs: [...ribs, h.ribs] };
  }

  /** Its tail, bone by bone in the world's own directions: swung softly as it stands, laid still round it as it sits,
   *  only its tip stirring. */
  private tail(h: Hold, t: number, wag: number, laid: number, walk: number, beat: number, bend: number, upright: number, lively?: Lively): void {
    const { waves } = this.kind, TAIL = h.yaw.length, above = new Quat().setFromAxisAngle(X, h.pelvis), world = new Quat(), pitch = new Quat(), aside = new Quat();
    // (flicked from side to side a few times, and let be)
    const often = this.kind.gait?.flicks ?? 0, flicks = often ? Math.max(0, Math.sin(t * often) - 0.55) / 0.45 * Math.sin(t * 23) * 0.55 * (1 - laid * 0.5) : 0;
    for (let k = 0; k < TAIL; k++) {
      const along = k / (TAIL - 1), keen = clamp01((wag - 3) / 8);
      const wave = Math.sin(this.swung - along * waves.lags) * (waves.tip * along + waves.root * keen) * (1 - laid * (1 - waves.laid)) * (1 - walk * 0.4)
        + Math.sin(beat - along * 1.6) * 0.16 * walk + Math.sin(t * 1.3) * Math.max(0, along - 0.72) * 1.7 * laid * (1 - waves.laid);
      world.setFromAxisAngle(Y, h.yaw[k] + wave + flicks * (0.4 + along) - bend * 0.55 * along).multiply(pitch.setFromAxisAngle(X, h.rise[k] + (Math.min(1.75, 0.9 + k * 0.4) - h.rise[k]) * upright + (lively?.lifts ?? 0) * (1 - along * 0.6)));
      // (a tail that hangs is swung to the side, where turned about it would only spin)
      if (lively) world.premultiply(aside.setFromAxisAngle(Z, lively.swing(k)));
      this.bone(`tail${k}`).quaternion.copy(this.q.copy(above).invert()).multiply(world);
      above.copy(world);
    }
  }
}
