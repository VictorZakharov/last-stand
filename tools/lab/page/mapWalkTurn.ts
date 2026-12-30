// How the view turned on a walk of `lab mapwalk` (`mapWalk.ts`), judged from what was read off each of its frames: how
// fast, with what jerks, how long off his way, and whether he ever walked sideways or backwards.
import type { ViewMode } from '../../../src/core/renderer';
import { angleBetween, turnBetween } from '../../../src/util';
import type { Walk } from './mapWalks';

/** how fast the view may turn (rad/s), and how much faster it may be turning from one frame to the next */
const TURN_MOST = 3.2;
const JERK_MOST = 0.4;
/** through his eyes, walking faster than this (m/s) more than so far off where he looks (rad): so long is a stumble
 *  (s) */
export const WALKING = 0.8;
const ASIDE = 1.05;
const ASIDE_MOST = 0.12;
/** over the shoulder and through his eyes, the longest the view may be more than so far off his way as he walks (s) */
const OFF = 0.7;
const OFF_MOST = 1.6;
/** the player's own look: when (frames in), how far (px), and how long it must be left alone (frames) */
export const LOOKS = { at: 150, by: 380, left: 110 };

/** What's read off a frame of a walk. */
export interface Read {
  yaw: number;
  speed: number;
  aside: number;
  walking: boolean;
  room: string | null;
  view: ViewMode;
  /** the mouse moved the view too */
  moved: boolean;
}

/** The longest run of frames of `reads` where `bad` holds (s). */
function longest(reads: readonly Read[], bad: (one: Read, nth: number) => boolean): number {
  let most = 0, now = 0;
  reads.forEach((one, nth) => {
    now = bad(one, nth) ? now + 1 : 0;
    most = Math.max(most, now);
  });
  return most / 60;
}

/** What the reads of a walk in a close view say of how the view turned; what's wrong with it goes to `problems`. */
export function turningFound({ id, does }: Walk, reads: readonly Read[], problems: string[]): string {
  const looks = does === 'looks';
  // (a door's own cut to the next place faces him its way at once)
  const isRead = (nth: number): boolean =>
    nth > 0 && reads[nth].room === reads[nth - 1].room && reads[nth - 1].walking;
  const turns = reads.map((one, nth) => (isRead(nth) ? turnBetween(reads[nth - 1].yaw, one.yaw) * 60 : 0));
  const own = (nth: number): boolean => looks && nth > LOOKS.at && nth < LOOKS.at + LOOKS.left + 60;
  const byHand = (nth: number): boolean => own(nth) || reads[nth].moved || !!reads[nth - 1]?.moved;
  const fastest = Math.max(...turns.map((rate, nth) => (byHand(nth) ? 0 : Math.abs(rate))));
  const jerks = turns.map((rate, nth) => (
    byHand(nth) || !isRead(nth) || !isRead(nth - 1) || !reads[nth].walking ? 0 : Math.abs(rate - turns[nth - 1])));
  const jerk = Math.max(...jerks);
  const aside = longest(reads, (one, nth) => one.view === 'first' && one.walking && one.aside > ASIDE && !own(nth));
  const off = longest(reads, (one, nth) => one.walking && one.aside > OFF && !own(nth));
  const turned = reads.reduce((sum, _, nth) => sum + Math.abs(turns[nth]) / 60, 0);
  if (fastest > TURN_MOST) problems.push(`${id}: the view turned at ${fastest.toFixed(1)} rad/s`);
  if (jerk > JERK_MOST) problems.push(`${id}: the view's turn jerked, ${jerk.toFixed(2)} rad/s in a frame, `
    + `${(jerks.indexOf(jerk) / 60).toFixed(2)} s in`);
  if (aside > ASIDE_MOST) {
    problems.push(`${id}: he walked sideways or backwards for ${aside.toFixed(2)} s`);
  }
  if (off > OFF_MOST) problems.push(`${id}: the view was off his way for ${off.toFixed(2)} s`);
  if (does === 'changesView' && reads.at(-1)?.view !== 'first') problems.push(`${id}: V changed no view`);
  if (looks) {
    const from = reads[LOOKS.at + 1]?.yaw, to = reads[LOOKS.at + LOOKS.left]?.yaw;
    const left = from === undefined || to === undefined ? NaN : angleBetween(from, to);
    if (!(left < 0.01)) problems.push(`${id}: his own look was turned ${left.toFixed(2)} rad from where he put it`);
  }
  return `turned ${turned.toFixed(1)} rad, ${fastest.toFixed(1)} rad/s at the most, off his way ${off.toFixed(2)} s, `
    + `aside ${aside.toFixed(2)} s`;
}
