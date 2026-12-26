// Each weapon's own way through the cuts it shares with others. An axe or a mace goes straight up over his shoulder for the
// chain's first cut, where a sword is fetched round from low. Of the two-handers, the greatsword sweeps level, the greataxe hews down from his
// right and tears back up, the maul swings up from low like a pendulum and falls back. The cut's plane is tilted about the
// way he faces, so the blow still meets the foe ahead where the shared keys put it.
import { Vec3 } from '../../engine/api/index.ts';
import { CUT, kindOf } from '../../combat/chainLinks';
import type { Held } from '../../combat/swordHew';
import type { Joints } from './rig';
import { chainHeld } from './swordChain';
import { heldBetween } from './swordReadyPose';
import { tunable } from '../../core/tuning';
import { clamp, smooth } from '../../util.ts';

/** `slant`: how far a side cut's plane is tilted, up on his right (rad), and `chop` an overhead's. `sinks`: how much further
 *  his body goes down into a blow (m) */
interface Own { slant: number; chop: number; sinks: number }
const OWN: Record<string, Own> = {
  Greatsword: { slant: 0, chop: 0, sinks: 0 },
  Greataxe: { slant: 0.38, chop: 0.12, sinks: 0.02 },
  Maul: { slant: -0.3, chop: 0, sinks: 0.03 },
};
/** the share of a cut's tilt his trunk takes */
const TRUNK = 0.35;
const AHEAD = new Vec3(0, 0, 1);

/** How much of its own way a cut goes at `beat`: wound up and settled as they all are, whole through the blow. */
const through = (beat: number): number => smooth(Math.min(1, Math.max(0, (beat - 0.5) / 0.3))) * (1 - smooth(Math.min(1, Math.max(0, (beat - 1.45) / 0.5))));

/** where an axe or a mace is heaved up from, its head already up before his shoulder, and the beats it goes up over. (Fetched
 *  round from low as the sword is, its head hung by his leg and then went over in a sixth of a second, like a whip.) */
const SHOULDERED: Held = {
  at: new Vec3(-0.3, -0.1, 0.3), blade: new Vec3(-0.25, 0.86, 0.44).normalize(),
  elbow: new Vec3(-0.6, -0.78, -0.15).normalize(), palm: new Vec3(0.78, 0.1, 0.6).normalize(),
};
const GOES_UP = { from: -0.6, to: 0.5 } as const;

/** A one-handed `weapon` in the chain's first cut at `beat`, as `held` has it from the sword. */
export function heaved(held: Held, weapon: string, link: number, beat: number): Held {
  if (link !== CUT.open || beat >= GOES_UP.to || (weapon !== 'Axe' && weapon !== 'Mace')) return held;
  const up = Math.max(0, (beat - GOES_UP.from) / (GOES_UP.to - GOES_UP.from));
  return heldBetween(SHOULDERED, chainHeld(link, GOES_UP.to), smooth(up));
}

/** A greataxe between its first cut and the one torn back up: its head swings on down past his left leg and hangs back there,
 *  wound for the way up (cm, and ways in hundredths, as greatChain.ts's keys). Fetched up over his left shoulder as the sword is,
 *  it went up and down again in a sixth of a second, as if it weighed nothing. */
const HANGS_LOW = tunable('greataxeLow', { at: [27, -26, 18], blade: [80, -28, -42], elbow: [-45, -80, 20], palm: [10, -90, 40] });
/** the beats it comes there over at the first cut's end, and leaves over as the next begins */
const LOWERED = [1.42, 1.95] as const, TORN_UP = [0.5, 0.84] as const;

/** How much lower than keyed his hands go through each two-hander's blows across (cm: its first cut, its return), over which
 *  beats: his wrists tip the haft only so far, and where its plane asked for more the head left its plane by up to 17 cm, a knee
 *  in its trail. */
const HANDS = tunable('greatHands', { Greataxe: [4, 4], Maul: [4, 1.5], Greatsword: [5, 5], beats: [0.6, 0.85, 1.15, 1.45] });

/** `held` with his hands where `weapon`'s haft can lie in its plane. */
export function handsFor(held: Held, weapon: string, link: number, beat: number): Held {
  const kind = kindOf(link), low = (HANDS as Record<string, number[]>)[weapon]?.[kind === CUT.open ? 0 : kind === CUT.back ? 1 : 2];
  if (!low) return held;
  const [from, whole, till, gone] = HANDS.beats;
  const share = smooth(clamp((beat - from) / (whole - from), 0, 1)) * (1 - smooth(clamp((beat - till) / (gone - till), 0, 1)));
  return share > 0 ? { ...held, at: held.at.clone().add(new Vec3(0, -0.01 * low * share, 0)) } : held;
}

/** `held` as a greataxe goes from its first cut to its second, low. */
export function hungLow(held: Held, weapon: string, link: number, beat: number): Held {
  const kind = kindOf(link);
  if (weapon !== 'Greataxe' || (kind !== CUT.open && kind !== CUT.back)) return held;
  const share = kind === CUT.open ? smooth(clamp((beat - LOWERED[0]) / (LOWERED[1] - LOWERED[0]), 0, 1))
    : 1 - smooth(clamp((beat - TORN_UP[0]) / (TORN_UP[1] - TORN_UP[0]), 0, 1));
  if (share <= 0) return held;
  const way = ([x, y, z]: readonly number[]): Vec3 => new Vec3(x, y, z).normalize();
  const low = { at: new Vec3(...HANGS_LOW.at as [number, number, number]).multiplyScalar(0.01), blade: way(HANGS_LOW.blade),
    elbow: way(HANGS_LOW.elbow), palm: way(HANGS_LOW.palm) };
  return heldBetween(held, low, share);
}

/** The tilt of `weapon`'s cut `link` at `beat` (rad, up on his right). */
function tiltOf(weapon: string, link: number, beat: number): number {
  const own = OWN[weapon], kind = kindOf(link);
  if (!own || kind === CUT.poke || kind === CUT.under) return 0;
  return (kind === CUT.drive ? own.chop : own.slant) * through(beat);
}

/** `held` as `weapon` goes through it, `share` of its own way (all of it but before his own eyes). */
export function ownWay(held: Held, weapon: string, link: number, beat: number, share = 1): Held {
  // (his left is +X: up on his right is a turn about the way he faces by as much the other way)
  const tilt = -tiltOf(weapon, link, beat) * share;
  if (!tilt) return held;
  const turned = (way: Vec3): Vec3 => way.clone().applyAxisAngle(AHEAD, tilt);
  return { at: turned(held.at), blade: turned(held.blade), palm: turned(held.palm), elbow: turned(held.elbow) };
}

/** His body behind it: his trunk tilted with the cut, and sunk further into the blow. */
export function ownBody(j: Joints, weapon: string, link: number, beat: number, planted: number): void {
  const own = OWN[weapon];
  if (!own) return;
  const tilt = -tiltOf(weapon, link, beat) * TRUNK;
  j.spine.rotation.z += tilt * 0.4;
  j.chest.rotation.z += tilt * 0.6;
  j.neck.rotation.z -= tilt * 0.5;
  if (kindOf(link) !== CUT.poke) j.body.position.y -= own.sinks * through(beat) * planted;
}
