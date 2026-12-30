// How a man carries himself as he walks, read off his joints over his straight stretches (walker.ts): how far each arm
// swings and hangs off him, his shoulders against his hips, his head's own movement, his steps. Read of one man beside
// another who walks well, it names what's stiff before a number is touched.
import { Vec3, type Node } from '../../src/engine/api/index.ts';
import type { Joints } from '../../src/entities/models/rig';

const DEGREES = 180 / Math.PI;
/** he's read while he goes at least this fast (m/s) and turns no faster than this (rad/s) */
const STEADY = { pace: 0.85, turning: 0.15 };

/** over how long a jolt of his body is read (s) */
const JOLT = 0.1;

type Reading = Record<string, number[]>;

/** The middle and the whole range of `values`. */
function spread(values: number[]): { middle: number; range: number } {
  const least = Math.min(...values);
  const most = Math.max(...values);
  return { middle: (least + most) / 2, range: most - least };
}

/** His joints read frame by frame as he walks. */
export class GaitRead {
  private readonly angles: Reading = {};
  private readonly lengths: Reading = {};
  private readonly last = new Vec3();
  private readonly paces: number[] = [];
  /** when each reading was taken (s) */
  private readonly times: number[] = [];
  /** when his feet passed each other (s), and how far apart they were across his way (m) */
  private readonly passed: { at: number; wide: number }[] = [];
  private yaw = 0;
  private time = 0;
  /** how far his left foot is ahead of his right (m), 0 while it isn't read */
  private ahead = 0;

  constructor(private readonly root: Node, private readonly joints: Joints) {}

  /** This frame of him, `dt` long, once he's posed. */
  take(dt: number): void {
    const { root, joints } = this;
    const pace = root.position.distanceTo(this.last) / dt;
    const turned = Math.atan2(Math.sin(root.rotation.y - this.yaw), Math.cos(root.rotation.y - this.yaw)) / dt;
    this.last.copy(root.position);
    this.yaw = root.rotation.y;
    this.time += dt;
    if (pace < STEADY.pace || Math.abs(turned) > STEADY.turning) {
      this.ahead = 0;
      return;
    }
    this.stepped(pace);
    this.arm('left', joints.shoulderL, joints.elbowL, joints.handL, 1);
    this.arm('right', joints.shoulderR, joints.elbowR, joints.handR, -1);
    this.trunk();
    this.knees();
  }

  /** What was read, a line a thing. */
  said(): string[] {
    const { angles, lengths } = this;
    if (!angles.pelvis) return ['he never walked straight on at his pace: nothing read'];
    const swung = (name: string): string => {
      const { middle, range } = spread(angles[name]);
      return `${range.toFixed(0)}° round ${middle.toFixed(0)}°`;
    };
    const moved = (name: string): string => `${(spread(lengths[name]).range * 100).toFixed(1)} cm`;
    return [
      ...['left', 'right'].map((side) => `${side} arm: swings ${swung(`${side} swing`)},`
        + ` held out ${swung(`${side} out`)}, elbow bent ${swung(`${side} elbow`)}`),
      `hips turn ${swung('pelvis')}, shoulders ${swung('shoulders')}, one against the other ${swung('twist')}`,
      `trunk leans ${swung('lean')} ahead and ${swung('tilt')} aside`,
      `head turns ${swung('head yaw')}, nods ${swung('head pitch')}, rises and falls ${moved('head up')}`
        + ` (lowest at ${this.lowestAt('head up').toFixed(2)} s), at most ${this.quickest(-1)} down and`
        + ` ${this.quickest(1)} up in a tenth of a second, sways ${moved('head aside')}`,
      this.saidKnees(),
      this.saidSteps(),
    ];
  }

  /** When `name` was at its least (s). */
  private lowestAt(name: string): number {
    const values = this.lengths[name];
    return this.times[values.indexOf(Math.min(...values))];
  }

  /** The furthest his head went down (`way` -1) or up (1) in a tenth of a second: a body let down onto a foot goes
   *  much as quickly as it came up, and one that falls onto it jolts. */
  private quickest(way: 1 | -1): string {
    const heights = this.lengths['head up'];
    const { times } = this;
    let most = 0;
    for (let from = 0, to = 0; to < heights.length; to++) {
      while (times[to] - times[from] > JOLT + 1e-6) from++;
      if (times[to] - times[from] > JOLT * 0.8) most = Math.max(most, way * (heights[to] - heights[from]));
    }
    return `${(most * 100).toFixed(1)} cm`;
  }

  private keep(into: Reading, name: string, value: number): void {
    (into[name] ??= []).push(value);
  }

  /** A point of his in his own frame: x to his left, z ahead. */
  private mine(node: Node): Vec3 {
    return this.root.worldToLocal(node.getWorldPosition(new Vec3()));
  }

  private arm(name: string, shoulder: Node, elbow: Node, hand: Node, side: number): void {
    const from = this.mine(shoulder);
    const bend = this.mine(elbow);
    const end = this.mine(hand);
    const upper = bend.clone().sub(from).normalize();
    const lower = end.clone().sub(bend).normalize();
    const whole = end.clone().sub(from).normalize();
    this.keep(this.angles, `${name} swing`, Math.atan2(whole.z, -whole.y) * DEGREES);
    this.keep(this.angles, `${name} out`, Math.atan2(side * whole.x, -whole.y) * DEGREES);
    this.keep(this.angles, `${name} elbow`, Math.acos(Math.min(1, upper.dot(lower))) * DEGREES);
  }

  /** The way `node`'s own left side points, turned about the upright in his frame (degrees). */
  private turnOf(node: Node): number {
    const middle = this.mine(node);
    const left = this.root.worldToLocal(node.localToWorld(new Vec3(1, 0, 0))).sub(middle);
    return Math.atan2(-left.z, left.x) * DEGREES;
  }

  private trunk(): void {
    const { hips, chest, head, neck } = this.joints;
    const pelvis = this.turnOf(hips);
    const shoulders = this.turnOf(chest);
    this.keep(this.angles, 'pelvis', pelvis);
    this.keep(this.angles, 'shoulders', shoulders);
    this.keep(this.angles, 'twist', shoulders - pelvis);
    const up = this.mine(neck).sub(this.mine(hips));
    this.keep(this.angles, 'lean', Math.atan2(up.z, up.y) * DEGREES);
    this.keep(this.angles, 'tilt', Math.atan2(up.x, up.y) * DEGREES);
    const at = this.mine(head);
    const ahead = this.root.worldToLocal(head.localToWorld(new Vec3(0, 0, 1))).sub(at);
    this.keep(this.angles, 'head yaw', Math.atan2(ahead.x, ahead.z) * DEGREES);
    this.keep(this.angles, 'head pitch', Math.asin(Math.max(-1, Math.min(1, ahead.y))) * DEGREES);
    this.keep(this.lengths, 'head up', at.y);
    this.keep(this.lengths, 'head aside', at.x);
  }

  /** Each knee's bend, by how far its foot is ahead of the other: over it, or at the two ends of a step. */
  private knees(): void {
    const { joints } = this;
    const legs = [
      { hip: joints.thighL, knee: joints.kneeL, ankle: joints.ankleL, side: 1 },
      { hip: joints.thighR, knee: joints.kneeR, ankle: joints.ankleR, side: -1 },
    ].map(({ hip, knee, ankle, side }) => ({ at: [hip, knee, ankle].map((node) => this.mine(node)), side }));
    const apart = legs[0].at[2].z - legs[1].at[2].z;
    for (const { at: [hip, knee, ankle], side } of legs) {
      const upper = knee.clone().sub(hip).normalize();
      const lower = ankle.clone().sub(knee).normalize();
      const bent = Math.acos(Math.min(1, upper.dot(lower))) * DEGREES;
      const lifted = ankle.y - Math.min(legs[0].at[2].y, legs[1].at[2].y);
      this.keep(this.lengths, 'knee ahead', apart * side);
      this.keep(this.lengths, 'knee lifted', lifted);
      this.keep(this.angles, 'knee', bent);
      this.keep(this.angles, 'thigh', Math.atan2(upper.z, -upper.y) * DEGREES);
    }
  }

  /** How straight his legs are: a man lands on a nearly straight one, stands nearly straight over it and leaves it
   *  behind him nearly straight; bent through all of it he walks in a crouch. */
  private saidKnees(): string {
    const { 'knee ahead': ahead, 'knee lifted': lifted } = this.lengths;
    const { knee, thigh } = this.angles;
    const furthest = Math.max(...ahead);
    const usual = (when: (k: number) => boolean): string => {
      const bends = knee.filter((_, k) => when(k)).sort((a, b) => a - b);
      return bends.length ? `${bends[bends.length >> 1].toFixed(0)}°` : 'never';
    };
    const over = (k: number): boolean => Math.abs(ahead[k]) < 0.06 && lifted[k] < 0.005;
    return `knees bent ${usual((k) => ahead[k] > furthest * 0.9)} with that foot ahead, ${usual(over)} over it`
      + ` and ${usual((k) => ahead[k] < -furthest * 0.9)} with it behind,`
      + ` thighs ${Math.max(...thigh).toFixed(0)}° forward to ${(-Math.min(...thigh)).toFixed(0)}° back,`
      + ` a foot lifted ${(Math.max(...lifted) * 100).toFixed(0)} cm`;
  }

  /** His pace, and a step each time his feet pass each other. */
  private stepped(pace: number): void {
    this.paces.push(pace);
    this.times.push(this.time);
    const apart = this.mine(this.joints.ankleL).sub(this.mine(this.joints.ankleR));
    if (this.ahead * apart.z < 0) this.passed.push({ at: this.time, wide: Math.abs(apart.x) });
    this.ahead = apart.z;
  }

  private saidSteps(): string {
    const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
    const apart = this.passed.slice(1).map(({ at }, k) => at - this.passed[k].at).filter((secs) => secs < 1);
    if (!apart.length) return 'no two steps in a row read';
    const pace = mean(this.paces);
    const secs = mean(apart);
    const wide = mean(this.passed.map((step) => step.wide));
    return `steps ${(pace * secs * 100).toFixed(0)} cm long, ${(wide * 100).toFixed(0)} cm apart across,`
      + ` ${(60 / secs).toFixed(0)} a minute at ${pace.toFixed(2)} m/s`;
  }
}
