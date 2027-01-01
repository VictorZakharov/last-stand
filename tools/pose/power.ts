// Whether a cut is struck with his weight behind it, read off its steps as drawn: wound up behind him, fastest as it
// lands, checked in the body and driven on through it, his hips before his weapon. A two-hander once braked before
// each blow and was at its fastest in the empty air after it, and read as one unsure he was hitting (from the owner:
// "weak and unsure... like he's not sure he's hitting or not"), while every other check passed. Numbers alone, so it
// runs with no page (test/power.test.ts).
import { Quat, Vec3 } from '../../src/engine/api/index.ts';
import type { Tip } from '../lab/page/powerRound.ts';

/** One step of a cut: seconds since the last cut's end, its beat (1 it lands), where the weapon's head is off his
 * middle (m:
 *  to his left, up, ahead), and his hips' turn to his left (degrees). */
export interface CutStep {
  /** where its head is on its way round him, in a Power Strike from the side */
  round?: Tip;
  at: number; beat: number; head: [number, number, number]; hips: number;
  /** Turn towards his left and forward fold as drawn, in degrees. */
  chest?: [number, number];
  /** World positions of the pelvis and both toe contacts in a travelling study, in metres. */
  pelvis?: [number, number, number];
  feet?: [[number, number, number], [number, number, number]];
  /** where its head is in the world */
  world?: [number, number, number];
  /** where its grip is, from his middle too */
  grip?: readonly number[];
  /** The drawn edge's direction after the weapon has rolled in its grip. */
  edge?: [number, number, number];
}

/** What a cut's steps say of it. */
export interface Power {
  /** the furthest his weapon was drawn back off the line to the foe before the blow (degrees) */
  wound: number;
  /** the head's speed as it lands, its greatest before that and its greatest after (m/s) */
  lands: number;
  before: number;
  after: number;
  /** the least the head slowed to in the body (m/s) */
  held: number;
  /** how far on the head went after the blow (degrees round him) */
  through: number;
  /** how long before the head his hips were at their fastest (s) */
  lead: number;
}

/** what a cut struck with his weight reads, at the least or the most */
const STRONG = {
  wound: 95,
  /** its speed as it lands, of its fastest before */
  lands: 0.8,
  /** its fastest after the blow, of its speed as it lands */
  after: 0.9,
  /** its slowest in the body, of its speed as it lands: more, and it goes through as through air */
  held: 0.3,
  through: 35,
  lead: 0.015,
};
/** the blow is in the body until this beat */
const IN_BODY = 1.35;
/** the hips' drive into a blow begins here */
const DRIVES = 0.3;
const DEGREES = 180 / Math.PI;

/** Check the last 150 ms into contact. A fast hip turn early in the wind-up can pass the
 * peak-speed test even when his arms are doing all the work as the blow lands. */
export function driveFault(steps: readonly CutStep[], side: boolean, stepAcross = false): string | undefined {
  const lands = steps.findIndex(({ beat }) => beat >= 1);
  if (lands < 1) return;
  const hit = steps[lands].beat - 1 < 1 - steps[lands - 1].beat ? lands : lands - 1;
  const end = steps[hit];
  const drive = steps.slice(0, hit + 1).filter(step => end.at - step.at <= 0.15 + 1e-6);
  // A late recovery step once lifted both boots as he stood up from the chop.
  const airborne = steps.find(({ feet }) => feet && Math.min(feet[0][1], feet[1][1]) > 0.02);
  if (airborne) return `both feet lift at ${airborne.at.toFixed(2)} s`;
  if (!side) return;
  const start = drive[0];
  if (!start.chest || !end.chest || !start.grip || !end.grip) throw Error('A side cut needs chest and grip readings');
  const turn = (from: number, to: number) => (to - from + 540) % 360 - 180;
  const angle = (p: readonly number[]) => Math.atan2(p[0], p[2]) * DEGREES;
  const hands = turn(angle(start.grip), angle(end.grip));
  const sign = Math.sign(hands);
  const hips = sign * turn(start.hips, end.hips);
  const chest = sign * turn(start.chest[0], end.chest[0]);
  // For a body-driven sweep each link should carry at least half the turn of the next.
  if (hips < chest / 2 || chest < Math.abs(hands) / 2)
    return `hands outrun the body into contact (hips ${hips.toFixed(0)}°, chest ${chest.toFixed(0)}°, `
      + `grip ${Math.abs(hands).toFixed(0)}°)`;
  if (stepAcross) return crossingFault(steps[0], end);
}

/** The travelling backhand changes support from left to right. A waist twist alone passed
 * the angle checks. From the start of the return the pelvis should carry at least half
 * the lead fist's sideways travel across the stage. */
function crossingFault(start: CutStep, hit: CutStep): string | undefined {
  const hand = ({ world, head, grip }: CutStep): number => {
    if (!world || !grip) throw Error('A travelling strike needs the weapon and grip positions');
    return world[0] - head[0] + grip[0];
  };
  if (!start.pelvis || !hit.pelvis || !start.feet || !hit.feet) throw Error('A step needs the pelvis and both feet');
  const left = start.feet[0], right = hit.feet[1];
  const middle = (left[0] + right[0]) / 2;
  if (left[1] > 0.02 || right[1] > 0.02 || start.pelvis[0] <= middle || hit.pelvis[0] >= middle)
    return 'the backhand never transfers his weight from the left foot to the right';
  const across = start.pelvis[0] - hit.pelvis[0], sweep = hand(start) - hand(hit);
  if (sweep <= 0 || across < sweep / 2)
    return `the hands carry the backhand (pelvis ${Math.round(across * 100)} cm, grip ${Math.round(sweep * 100)} cm)`;
}

/** Total degrees the blade turns about the haft, including any turn it undoes on the return.
 * Carry the last edge with the swing first, so changing the direction of the haft costs no roll. */
export function rollOf(steps: readonly CutStep[]): number {
  let shaft: Vec3 | undefined, edge: Vec3 | undefined;
  let total = 0;
  for (const step of steps) {
    if (!step.grip || !step.edge) throw Error('Blade roll needs the grip and edge at every step');
    const next = new Vec3(...step.head).sub(new Vec3().fromArray(step.grip)).normalize();
    const drawn = new Vec3(...step.edge);
    if (shaft && edge) total += edge.applyQuaternion(new Quat().setFromUnitVectors(shaft, next)).angleTo(drawn);
    shaft = next;
    edge = drawn;
  }
  return total * DEGREES;
}

const away = (a: CutStep, b: CutStep): number =>
  Math.hypot(b.head[0] - a.head[0], b.head[1] - a.head[1], b.head[2] - a.head[2]);
/** the angle between the ways from his middle to the head at two steps (degrees) */
const round = (a: CutStep, b: CutStep): number => {
  const dot = a.head.reduce((sum, value, axis) => sum + value * b.head[axis], 0);
  const lengths = Math.hypot(...a.head) * Math.hypot(...b.head);
  return Math.acos(Math.max(-1, Math.min(1, dot / Math.max(1e-6, lengths)))) * DEGREES;
};

/** A cut's steps in turn, read. None if it never lands in them. */
export function powerOf(steps: readonly CutStep[]): Power | undefined {
  const blow = steps.findIndex(({ beat }) => beat >= 1);
  if (blow < 2) return undefined;
  const speeds = steps.map((step, k) => (k ? away(steps[k - 1], step) / (step.at - steps[k - 1].at) : 0));
  const turns = steps.map((step, k) => (k ? Math.abs(step.hips - steps[k - 1].hips) : 0));
  const most = (from: number, to: number): number => Math.max(0, ...speeds.slice(from, to));
  const fastest = (of: number[], from: number, to: number): number => {
    const part = of.slice(from, to);
    return from + part.indexOf(Math.max(...part));
  };
  const drives = steps.findIndex(({ beat }) => beat >= DRIVES);
  const left = steps.findIndex(({ beat }) => beat >= IN_BODY);
  const out = left < 0 ? steps.length : left;
  const past = steps.slice(blow);
  let through = 0;
  for (const [k, step] of past.entries()) if (k) through += round(past[k - 1], step);
  return {
    wound: Math.max(...steps.slice(0, blow).map((step) => round(step, steps[blow]))),
    // (the step before the blow's: the blow's own is part of the way in the body already)
    lands: Math.max(...speeds.slice(Math.max(0, blow - 2), blow + 1)),
    before: most(1, blow + 1),
    after: most(blow + 1, steps.length),
    held: Math.min(...speeds.slice(blow + 1, Math.max(blow + 2, out))),
    through,
    lead: steps[fastest(speeds, drives, blow + 1)].at - steps[fastest(turns, drives, blow + 1)].at,
  };
}

/** What is wrong with a cut that reads so. */
export function powerFaults(power: Power): string[] {
  const { wound, lands, before, after, held, through, lead } = power;
  const faults: string[] = [];
  const speed = (value: number): string => `${value.toFixed(0)} m/s`;
  if (wound < STRONG.wound) faults.push(`hardly wound up (${wound.toFixed(0)} degrees off its blow)`);
  if (lands < STRONG.lands * before) faults.push(`brakes before it lands (${speed(before)}, then ${speed(lands)})`);
  if (after > STRONG.after * lands)
    faults.push(`fastest after the blow (lands at ${speed(lands)}, then ${speed(after)})`);
  if (held > STRONG.held * lands)
    faults.push(`goes through as through air (${speed(lands)}, ${speed(held)} in the body)`);
  if (through < STRONG.through) faults.push(`stops in the foe (${through.toFixed(0)} degrees on)`);
  if (lead < STRONG.lead) faults.push(`his arms swing it, not his hips (${(lead * 1000).toFixed(0)} ms ahead)`);
  return faults;
}

/** A cut's reading on a line. */
export function powerLine({ wound, lands, before, after, held, through, lead }: Power): string {
  return `wound ${wound.toFixed(0)}°, head ${before.toFixed(0)} m/s at most, lands at ${lands.toFixed(0)}, `
    + `${held.toFixed(0)} in the body, ${after.toFixed(0)} after, on ${through.toFixed(0)}°, `
    + `hips ${(lead * 1000).toFixed(0)} ms ahead`;
}

/** How a retimed cut is struck: how sharply it gathers speed into the blow (2: evenly) and loses it after. */
const STRUCK = { into: 2, after: 1.7 };
/** between which beats a cut stops at the top of its wind-up */
const TOPS = [0.05, 0.75];

/** When each of a cut's keys (`beats`) should come for its head to gather speed evenly from the top of the wind-up to
 * the
 *  blow and lose it from there, along the way it goes now: `steps` are the cut's as it meets nobody. The keys before
 * the
 *  top move with it, to `top` (the beat it should stop there), the top being the slowest place or the beat `stands`. */
export function retimed(steps: readonly CutStep[], beats: readonly number[], top?: number, stands?: number): number[] {
  const gone = [0];
  for (let k = 1; k < steps.length; k++) gone.push(gone[k - 1] + away(steps[k - 1], steps[k]));
  const wayAt = (beat: number): number => {
    const next = steps.findIndex((step) => step.beat >= beat);
    if (next < 0) return gone[gone.length - 1];
    if (!next) return 0;
    const [a, b] = [steps[next - 1], steps[next]];
    return gone[next - 1] + (gone[next] - gone[next - 1]) * (beat - a.beat) / Math.max(1e-6, b.beat - a.beat);
  };
  let slowest = Infinity;
  let was = 0;
  for (let k = 1; k < steps.length; k++) {
    const { beat } = steps[k];
    const rate = (gone[k] - gone[k - 1]) / Math.max(1e-6, beat - steps[k - 1].beat);
    if (beat < TOPS[0] || beat > TOPS[1] || rate >= slowest) continue;
    slowest = rate;
    was = beat;
  }
  if (stands !== undefined) was = stands;
  const stops = top ?? was;
  const [topWay, blowWay, lastWay] = [wayAt(was), wayAt(1), wayAt(2)];
  const from = beats[0];
  return beats.map((beat) => {
    if (beat <= was) return from + (beat - from) * (stops - from) / Math.max(1e-6, was - from);
    if (beat <= 1) return stops + (1 - stops) * ((wayAt(beat) - topWay) / (blowWay - topWay)) ** (1 / STRUCK.into);
    return 2 - (1 - (wayAt(beat) - blowWay) / (lastWay - blowWay)) ** (1 / STRUCK.after);
  });
}
