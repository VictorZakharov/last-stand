// `lab coop --scenarios duel-spawns`'s end of the match on a page (node/coopDuelResult.mjs plays and judges it): the
// result's countdown to the village as this game shows it and counts it, the card fitted on a desktop's, phones' and
// tablets' screens, its Back now pressed, and the canary, the countdown's line left as it was first written. From
// play: "When duel over, should be count down for when its going back to village (not just going back to village
// shortly)".
import { G } from '../../../src/state';
import { shownBox } from '../../../src/ui/kit/press';
import type { Lab } from './lab';

/** the game's duel and its HUD, where the tree has them (an older tree has no countdown, nor its canary) */
type DuelModule = typeof import('../../../src/game/duel');
const duels = Object.values(import.meta.glob<DuelModule>('../../../src/game/duel.ts', { eager: true }))[0];
type HudModule = typeof import('../../../src/ui/duelHud');
const huds = Object.values(import.meta.glob<HudModule>('../../../src/ui/duelHud.ts', { eager: true }))[0];

/** The match's end as this game has it this frame: the duel's turn and clock, the game's mode, what the card says. */
export interface ResultNow {
  /** the duel's turn (null: this game has left it) */
  phase: string | null;
  mode: string;
  /** the seconds this game counts to the village */
  timer: number;
  /** the countdown's line and the card's title */
  says: string;
  title: string;
  /** whether the card is drawn */
  shown: boolean;
}

const $ = (selector: string): HTMLElement | null => document.querySelector<HTMLElement>(selector);

/** The match's end as this game has it now. */
export function coopDuelResultNow(): ResultNow {
  const duel = duels?.duelOn() ?? null;
  const card = $('#duel-result');
  return {
    phase: duel?.phase ?? null, mode: G.mode, timer: duel?.timer ?? 0,
    says: $('#duel-result .dr-back')?.textContent ?? '', title: $('#duel-result .dr-title')?.textContent ?? '',
    shown: !!card && !card.classList.contains('hidden') && shownBox(card).height > 0,
  };
}

/** The canary: every countdown's line left as it was first written (`on`), or counting again. Returns whether this
 *  tree has it. */
export function coopDuelFreezeCountdown(_lab: Lab, set: { on: boolean }): boolean {
  if (!huds?.freezeDuelCountdown) return false;
  huds.freezeDuelCountdown(set.on);
  return true;
}

/** A screen the card is fitted on (css px), as `--screen` names one. */
export interface ResultScreen { width: number; height: number; ratio: number }

/** The card's fit on a screen: its boxes in a line, and what's wrong with them. */
export interface ResultFit { line: string; problems: string[] }

/** frames for the kit to draw the card on a screen it was just put on */
const DRAWN_FRAMES = 4;
/** Back now's least height on touch (css px): a finger's */
const FINGER = 44;
/** where a finger taps the world to put the page in touch mode: left of the card, clear of the HUD's corners */
const TAP_AT = { x: 0.12, y: 0.55 };

/** the page's own screen while it's fitted on others */
let own: ResultScreen | null = null;

/** Whether a box lies within another (the window if none), a pixel's rounding allowed. */
function within(box: DOMRect, outer?: DOMRect): boolean {
  const edges = outer ?? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  return box.left >= edges.left - 1 && box.top >= edges.top - 1
    && box.right <= edges.right + 1 && box.bottom <= edges.bottom + 1;
}

/** Whether two boxes overlap by more than a pixel's rounding. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
}

const sized = (box: DOMRect): string =>
  `${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.left)},${Math.round(box.top)}`;

/**
 * The card on `screen`, in touch mode with `touch` (a finger's tap on the world first): within the window, its
 * countdown and Back now within it and clear of each other and of its score, Back now a finger's height on touch.
 * The page stays on that screen till `coopDuelResultScreenBack`.
 */
export async function coopDuelResultFit(lab: Lab, set: { screen: ResultScreen; touch: boolean }): Promise<ResultFit> {
  own ??= { width: window.innerWidth, height: window.innerHeight, ratio: window.devicePixelRatio };
  await lab.showOn(set.screen);
  if (set.touch && !document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
  }
  await lab.step(DRAWN_FRAMES);
  const size = `${window.innerWidth}x${window.innerHeight}${set.touch ? ' (touch)' : ''}`;
  const parts = ['#duel-result', '#duel-result .dr-score', '#duel-result .dr-back', '#duel-result .dr-now'].map(
    selector => $(selector)
  );
  if (parts.some(part => !part))
    return { line: `${size}: no card`, problems: [`${size}: the result's card is missing`] };
  const [card, score, back, now] = parts.map(part => shownBox(part!));
  const problems: string[] = [];
  if (!card.height) problems.push(`${size}: the result's card isn't drawn`);
  if (!within(card)) problems.push(`${size}: the result's card runs past the window`);
  if (!back.height || !within(back, card)) problems.push(`${size}: the countdown isn't within the card`);
  if (!now.height || !within(now, card)) problems.push(`${size}: Back now isn't within the card`);
  if (overlap(back, now) || overlap(score, back) || overlap(score, now)) {
    problems.push(`${size}: the score, the countdown and Back now lie over each other`);
  }
  for (const [selector, what] of [['#duel-score', 'the duel\'s score'], ['#party', 'the party\'s frames'],
    ['#minimap-wrap', 'the minimap\'s column']]) {
    const other = $(selector);
    if (other && overlap(shownBox(other), card)) problems.push(`${size}: the card lies over ${what}`);
  }
  if (set.touch && now.height < FINGER - 1) {
    problems.push(`${size}: Back now is ${Math.round(now.height)} px tall, under a finger's ${FINGER}`);
  }
  const line = `${size}: the card ${sized(card)}, the countdown ${sized(back)}, Back now ${sized(now)}`;
  return { line, problems };
}

/** The page back on its own screen after `coopDuelResultFit`. */
export async function coopDuelResultScreenBack(lab: Lab): Promise<void> {
  if (!own) return;
  await lab.showOn(own);
  own = null;
}

/** Back now pressed as a player does, by a finger's tap at its middle. Returns whether it was drawn to press. */
export async function coopDuelBackNow(lab: Lab): Promise<boolean> {
  const button = $('#duel-result .dr-now');
  if (!button) return false;
  const box = shownBox(button);
  if (!box.height) return false;
  await lab.tap({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
  return true;
}
