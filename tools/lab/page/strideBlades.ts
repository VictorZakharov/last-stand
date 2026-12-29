// What he holds against his own legs as he runs, stops and strikes on the move (tools/lab `stride`): how deep any of it
// goes into a thigh, a shin or a foot each frame (`weaponBody.ts` reads every corner of it), and what is wrong with
// that. His hands are placed by the blow and his legs by the leg IK, so either can put a blade through a leg.
import { cleaveBeat } from '../../../src/combat/cleaveMotion.ts';
import type { Lab } from './lab';
import type { CleaveMove } from '../../../src/combat/cleaveMotion.ts';
import type { Node } from './sceneApi.ts';
import type { Judged } from './strideShieldJudge';
import { intoLegs } from './weaponBody.ts';

/** a weapon into a leg (m): the legs are read as capsules, a little fuller than the trousers in places */
const INTO_MOST = 0.03;
/** the canary is caught when a weapon moved to the middle of his left thigh reads at least this deep (m) */
const CANARY_CAUGHT = 0.03;

/** How deep a weapon is in a leg (m; less than 0, that far off it), in which part of it, and how far along the weapon
 *  from his hand (m; less than 0, its pommel's side: a hilt is in a leg where the blade is clear of it). */
export interface InLeg { depth: number; part: string; along: number }

/** What each hand holds against his legs, none where it holds nothing. */
export interface BladesOver { L?: InLeg; R?: InLeg }

const HANDS = [['L', 'left'], ['R', 'right']] as const;
const cm = (metres: number): string => (metres * 100).toFixed(1);

/** How what he holds (`held`) lies against his legs this frame. */
export function bladesOver(lab: Lab, held: { L?: Node; R?: Node }): BladesOver {
  return { L: held.L && intoLegs(lab, held.L), R: held.R && intoLegs(lab, held.R) };
}

/** The blow he makes now and how far through it he is (0 its wind-up's start, 1 as it lands, 2 settled), if any. */
export function blowNow(lab: Lab): string {
  const { casting } = lab.player as unknown as { casting?: Casting };
  if (!casting?.motion) return '';
  const { motion, t, fireAt, dur, run = 0 } = casting;
  const from = motion.cut === 'overhead' ? 'over' : motion.side > 0 ? 'right' : 'left';
  return `${from} ${cleaveBeat(motion, t, fireAt, dur, run, 0).beat.toFixed(2)}`;
}
interface Casting { motion?: CleaveMove; t: number; fireAt: number; dur: number; run?: number }

/** A frame of `stride --frames`: how deep what each hand holds is in his legs (cm; under 0, off them), and the blow. */
export function bladesListed({ blades, blow }: { blades: BladesOver; blow: string }): string {
  const depth = (into?: InLeg): string =>
    (into ? `${cm(into.depth).padStart(6)} ${into.part} at ${cm(into.along)}` : '     -');
  return `${depth(blades.L)}, ${depth(blades.R)}, ${blow || 'no blow'}`;
}

/** What `frames` have of his weapons against his legs, in a run named `what`: a line a hand that holds one. */
export function judgeBlades(what: string, frames: readonly { blades?: BladesOver }[]): Judged {
  const judged: Judged = { lines: [], faults: [] };
  for (const [side, hand] of HANDS) {
    const depths = frames.map(({ blades }) => blades?.[side]?.depth ?? -Infinity);
    const deepest = Math.max(...depths);
    if (deepest === -Infinity) continue;
    const at = depths.indexOf(deepest);
    const { part, along } = frames[at].blades![side]!;
    const through = depths.filter((depth) => depth > INTO_MOST).length;
    const where = `${cm(Math.abs(along))} cm ${along < 0 ? 'behind' : 'ahead of'} his hand`;
    const nearest = deepest > 0 ? `${cm(deepest)} cm into his ${part}, ${where}` : `${cm(-deepest)} cm off his ${part}`;
    const often = `over ${INTO_MOST * 100} cm in ${through} of ${depths.length} frames`;
    judged.lines.push(`  what his ${hand} hand holds: ${nearest} at the nearest (at ${at}), ${often}`);
    if (!through) continue;
    const went = `went ${cm(deepest)} cm into his ${part}, ${where}, at ${at} (${often})`;
    judged.faults.push(`${what}: what his ${hand} hand holds ${went}`);
  }
  return judged;
}

/** The canary: what a hand holds moved to the middle of his left thigh for one measure, and back. What it read, or none
 *  if he holds nothing. */
export function bladesCanary(lab: Lab, held: { L?: Node; R?: Node }): string | undefined {
  const piece = held.R ?? held.L;
  if (!piece?.parent) return undefined;
  const { thighL, kneeL } = lab.joints;
  const was = piece.position.clone();
  const middle = thighL.getWorldPosition(was.clone()).lerp(kneeL.getWorldPosition(was.clone()), 0.5);
  piece.position.copy(piece.parent.worldToLocal(middle));
  const read = intoLegs(lab, piece)?.depth ?? 0;
  piece.position.copy(was);
  piece.updateWorldMatrix(true, true);
  return `${read >= CANARY_CAUGHT ? 'caught' : 'missed'}, his weapon in his left thigh: ${cm(read)} cm into it`;
}
