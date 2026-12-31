// How a hero's legs turn, frame by frame, through the moves where the pose has a leg for itself for a while and the
// leg IK takes it back after (tools/lab `legturns`, its moves in legMoves.ts): each thigh, knee and ankle's own turn
// from one frame to the next, and any that snapped (legTurnRead.ts). The solver blended the two by copying the pose
// over the solved leg and then turning it towards itself, so a leg was the pose's whole until its weight came to
// one and jumped to the planted leg in that frame, 54 degrees at a villager's knee (#1787). `--canary` plants that:
// from one frame of each move on, a knee turned further by `PLANTED`, which must be read as a snap. A move's legs are
// read for crossing too: planted where the pose left them as Steel Tempest's spin ended, half a turn before his body
// came to rest, they stood crossed for half a second and no joint had snapped. (Standing: a villager walking round a
// corner steps over his other foot, for 27 frames.) The canary swaps the feet.
import { Quat, Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Report } from './lab';
import { setTunes } from './tunes';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { legMovesOf, type LegMove } from './legMoves';
import { OTHERS } from './legMovesOthers';
import { LEG_JOINTS as JOINTS, LegShares, legBodyOf, legOf, turnOf, type LegBody, type LegJoint } from './legShares';
import {
  longestCrossed, snapsOf, turnsBetween, whoseSnap, type Crossed, type Snap, type Turn, type Whose,
} from './legTurnRead';

/** the canary: this joint turned this much further (degrees) from this frame of the move on */
const PLANTED = { joint: 'kneeL' as LegJoint, degrees: 20, from: 45 };
const X_AXIS = new Vec3(1, 0, 0);

/** the longest a standing body's legs may be crossed through a move (frames): a step over the other foot is over
 *  sooner */
const CROSSED_MOST = 8;

/** the lab's clock */
const FRAMES_A_SECOND = 60;

/** how many of a move's snaps are named */
const NAMED = 6;

/** Movement settings for checking the hero’s leg rotation. */
export interface LegTurnsOptions {
  fixture: Fixture;
  /** the moves read, by name (all of the hero's when none is given) */
  moves?: string[];
  /** list each frame's turns */
  trace: boolean;
  /** the frames `trace` lists, first to last */
  span?: [number, number];
  canary: boolean;
}

/** A move's legs as read, one a frame: each joint's turn as shown, as the pose had it and as the solver left it, and
 *  how much of each leg is the solver's. */
interface Read {
  shown: Record<LegJoint, Turn[]>;
  posed: Record<LegJoint, Turn[]>;
  solved: Record<LegJoint, Turn[]>;
  shares: [number, number][];
  /** whether each foot is on the floor */
  down: [boolean, boolean][];
  /** how far the left foot is to the left of the right one across the hips (cm; less than none: crossed) */
  apart: number[];
  /** where the body stands, and how fast it came there (m/s) */
  at: Vec3[];
  paces: number[];
  /** what each foot is doing, as words for a trace */
  feet: string[];
}

/** The moves `names` asks for: the hero's, or another body's by its name; all of the hero's when none is given. */
export function movesAsked(names?: string[]): LegMove[] {
  const hero = G.player.cls.id;
  const his = legMovesOf(hero);
  if (!names) return his;
  const moves = [...his, ...OTHERS];
  return names.map((name) => {
    const move = moves.find((each) => each.name === name);
    if (move) return move;
    const known = moves.map((each) => each.name).join(', ');
    throw new Error(`lab: legturns: the ${hero} has no move ${name}: ${known}`);
  });
}

/** Runs `move` to its end, `observe` told of each frame that is part of it and whose the legs are; what of it never
 *  happened, if anything. */
export async function follow(lab: Lab, move: LegMove, fixture: Fixture,
  observe: (frame: number, shares: LegShares) => void): Promise<string | null> {
  const begun = await move.begin(lab, fixture);
  const shares = new LegShares(begun.body ?? legBodyOf(lab.joints));
  let frame = 0;
  for (let f = 0; f < begun.frames && !begun.over(); f++) {
    await lab.step(1, () => begun.input(f), () => {
      if (begun.partOf()) observe(frame++, shares);
    });
  }
  shares.stop();
  return begun.missed();
}

/** The leg joints' own turns this frame, kept onto `read`'s. */
function readLegs(read: Read, shares: LegShares, planted: boolean): void {
  const { body } = shares;
  for (const name of JOINTS) {
    const plant = (turn: Turn) => (planted && name === PLANTED.joint ? turnedOn(turn) : turn);
    read.shown[name].push(plant(turnOf(body, name)));
    read.solved[name].push(plant(shares.solved[name]));
    read.posed[name].push(shares.posed[name]);
  }
  read.shares.push([...shares.share]);
  const [left, right] = body.legs.feet;
  read.down.push([left.state === 'plant', right.state === 'plant']);
  read.apart.push(planted ? -feetApart(body) : feetApart(body));
  const at = body.root.getWorldPosition(new Vec3());
  const before = read.at.at(-1) ?? at;
  read.paces.push(Math.hypot(at.x - before.x, at.z - before.z) * FRAMES_A_SECOND);
  read.at.push(at);
  read.feet.push(feetNow(body));
}

/** How far the left ankle is to the left of the right one across the hips (cm). */
function feetApart({ joints }: LegBody): number {
  const [left, right] = [joints.thighL, joints.thighR].map((hip) => hip.getWorldPosition(new Vec3()));
  const across = left.sub(right).setY(0).normalize();
  const between = joints.ankleL.getWorldPosition(new Vec3()).sub(joints.ankleR.getWorldPosition(new Vec3()));
  return between.dot(across) * 100;
}

/** The feet this frame, for a trace: each one's state (down, or how far through its step), its ankle's height over the
 *  body's own ground and out from its hip over it, and how far its sole is tipped; then the hips' height. */
function feetNow({ root, joints, legs }: LegBody): string {
  const at = root.getWorldPosition(new Vec3());
  const floor = groundHeight(at.x, at.z);
  const each = (['L', 'R'] as const).map((side, i) => {
    const foot = legs.feet[i];
    const ankle = joints[`ankle${side}`].getWorldPosition(new Vec3());
    const hip = joints[`thigh${side}`].getWorldPosition(new Vec3());
    const out = Math.hypot(ankle.x - hip.x, ankle.z - hip.z);
    const doing = foot.state === 'plant' ? 'down ' : `${foot.state === 'timed' ? '~' : '^'}${foot.t.toFixed(2)}`;
    return `${side} ${doing} ${cm(ankle.y - floor)} up ${cm(out)} out, tipped ${foot.pitch.toFixed(2)}`;
  });
  return `${each.join('  ')}  hips ${cm(joints.hips.getWorldPosition(new Vec3()).y - floor)}`;
}

const cm = (metres: number) => (metres * 100).toFixed(1).padStart(5);

/** The canary's turn: `turn` and `PLANTED.degrees` more. */
function turnedOn(turn: Turn): Turn {
  const more = new Quat().setFromAxisAngle(X_AXIS, (PLANTED.degrees * Math.PI) / 180);
  const { x, y, z, w } = new Quat(turn.x, turn.y, turn.z, turn.w).multiply(more);
  return { x, y, z, w };
}

const freshTurns = (): Record<LegJoint, Turn[]> =>
  Object.fromEntries(JOINTS.map((joint) => [joint, [] as Turn[]])) as Record<LegJoint, Turn[]>;

/** A snap, with whose it is, how much of the leg is the solver's at it and how far the pose itself turned the joint. */
interface OwnedSnap extends Snap {
  whose: Whose;
  share: number;
  posed: number;
}

/** The snaps of every joint read, the largest first. */
function snapsRead(read: Read): OwnedSnap[] {
  const all = JOINTS.flatMap((joint) => {
    const posedTurns = turnsBetween(read.posed[joint]), solvedTurns = turnsBetween(read.solved[joint]);
    return snapsOf(joint, read.shown[joint]).map((snap) => {
      const { frame, turned } = snap;
      const [before, share] = [frame - 1, frame].map((at) => read.shares[at][legOf(joint)]);
      const [wasDown, isDown] = [frame - 1, frame].map((at) => read.down[at][legOf(joint)]);
      const posed = posedTurns[frame], solved = solvedTurns[frame];
      const whose = whoseSnap({ shown: turned, posed, solved, before, now: share, stepped: wasDown !== isDown });
      return { ...snap, whose, share, posed };
    });
  });
  return all.sort((a, b) => b.turned - a.turned);
}

/** A snap as words. */
function sayOf(snap: OwnedSnap): string {
  const { joint, turned, frame, round, share, posed } = snap;
  const shares = `${share.toFixed(2)} the solver's, posed ${posed.toFixed(1)}°`;
  return `${joint} ${turned.toFixed(1)}° in frame ${frame} (${round.toFixed(1)}° round it; ${shares})`;
}

/** Snaps as words, the largest few by name. */
function sayAll(snaps: readonly OwnedSnap[]): string {
  const more = snaps.length > NAMED ? `, and ${snaps.length - NAMED} more` : '';
  return snaps.slice(0, NAMED).map(sayOf).join('; ') + more;
}

/** How long the legs were crossed, as words. */
function sayCrossed({ from, frames, most }: Crossed): string {
  if (!frames) return 'never stood with legs crossed';
  return `stood with legs crossed for ${frames} frames from frame ${from}, ${most.toFixed(1)} cm at the most`;
}

/** The fastest any of the joints turned in a frame, as words. */
function fastestOf(read: Read): string {
  let fastest = { joint: '', frame: 0, turned: 0 };
  for (const joint of JOINTS) {
    turnsBetween(read.shown[joint]).forEach((turned, frame) => {
      if (turned > fastest.turned) fastest = { joint, frame, turned };
    });
  }
  return `fastest ${fastest.joint} ${fastest.turned.toFixed(1)}° in frame ${fastest.frame}`;
}

/** Each frame's turns, a line a frame: how much of each leg is the solver's, then each joint's turn as shown and, after
 *  a slash, as the pose had it, then the feet. */
function tracedLines(read: Read, span: [number, number] = [0, Infinity]): string[] {
  const shown = JOINTS.map((joint) => turnsBetween(read.shown[joint]));
  const posed = JOINTS.map((joint) => turnsBetween(read.posed[joint]));
  const lines = read.shares.map((share, frame) => {
    const each = JOINTS.map((joint, i) => {
      const turns = [shown[i][frame], posed[i][frame]].map((turned) => turned.toFixed(1).padStart(4));
      return `${joint} ${turns.join('/')}`;
    });
    const [left, right] = share.map((of) => of.toFixed(2));
    const apart = `apart ${read.apart[frame].toFixed(1).padStart(5)}, at ${read.paces[frame].toFixed(1)} m/s`;
    return `    ${String(frame).padStart(3)} L ${left} R ${right}  ${each.join('  ')}  ${read.feet[frame]}  ${apart}`;
  });
  return lines.filter((_, frame) => frame >= span[0] && frame <= span[1]);
}

/** One move read. */
async function readMove(lab: Lab, move: LegMove, options: LegTurnsOptions): Promise<Report> {
  const read: Read = {
    shown: freshTurns(), posed: freshTurns(), solved: freshTurns(), shares: [], down: [], apart: [],
    at: [], paces: [], feet: [],
  };
  const missed = await follow(lab, move, options.fixture, (frame, shares) => {
    readLegs(read, shares, options.canary && frame >= PLANTED.from);
  });
  const snaps = snapsRead(read);
  const handed = snaps.filter((snap) => snap.whose === 'the hand-over\'s');
  const crossed = longestCrossed(read.apart, read.paces);
  const problems = missed ? [`legturns: ${move.name}: ${missed}`] : [];
  if (options.canary) {
    const caught = snaps.some((snap) => snap.joint === PLANTED.joint && snap.frame === PLANTED.from);
    if (!caught) problems.push(`legturns: ${move.name}: the canary's planted snap was missed`);
    if (crossed.frames <= CROSSED_MOST) problems.push(`legturns: ${move.name}: the canary's swapped feet were missed`);
  } else {
    if (handed.length > 0) problems.push(`legturns: ${move.name}: ${sayAll(handed)}`);
    if (crossed.frames > CROSSED_MOST) problems.push(`legturns: ${move.name}: ${sayCrossed(crossed)}`);
  }
  const counted = `${handed.length} snaps in the hand-over`;
  const others = ['the pose\'s', 'the solver\'s', 'the floor\'s'].map((whose) => {
    const its = snaps.filter((snap) => snap.whose === whose);
    return its.length ? `\n    ${whose} own: ${sayAll(its)}` : '';
  });
  const summed = `${read.shares.length} frames, ${counted}, ${fastestOf(read)}, ${sayCrossed(crossed)}`;
  const line = `  ${move.name}: ${summed}${others.join('')}`;
  const traced = options.trace ? tracedLines(read, options.span) : [];
  return { text: [line, ...traced].join('\n'), problems };
}

/** The hero's moves read in turn: a snap in any is a problem, and with the canary, a planted one missed. */
export async function legTurns(lab: Lab, options: LegTurnsOptions): Promise<Report> {
  // (the hero's solver, the engine's or the script's, is chosen as he's built, before a set-up applies its tunes)
  setTunes(options.fixture.tune ?? {});
  const text = [`the ${G.player.cls.id}'s legs, each joint's turn from one frame to the next:`];
  const problems: string[] = [];
  for (const move of movesAsked(options.moves)) {
    const report = await readMove(lab, move, options);
    text.push(report.text);
    problems.push(...report.problems);
  }
  return { text: text.join('\n'), problems, moments: [] };
}
