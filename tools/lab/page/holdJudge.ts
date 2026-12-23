// A held button's play judged (`holdPlay.ts` plays it): where its fill should have stood at each frame drawn, from
// when it was pressed and let go, and when it should have acted. The fill is how much of the hold is behind the
// button: it runs on while it's held and back, at the same pace, once it's let go; full, the button acts, once. Kept
// free of the page, so it's tested alone (`test/holdJudge.test.mjs`).

/** One frame as drawn: when (ms after the play began), the share of the button its fill crosses, and the button's own
 *  size (css px). */
export interface HoldFrame {
  at: number;
  fill: number;
  width: number;
  height: number;
}

/** A press or a lift: when it was made (by its event's own time), and when the page heard of it (a page held through a
 *  long frame hears late, a finger's lift a whole frame late). */
export interface HoldTurn {
  at: number;
  heard: number;
}

/** What a play gave: when it was to press and lift (ms), its frames, its presses and lifts, when it acted. */
export interface HoldPlayed {
  asked: number[];
  frames: HoldFrame[];
  presses: HoldTurn[];
  lifts: HoldTurn[];
  acted: number[];
}

/** What the judge is told of the play: its name, the hold's length and a frame's. */
export interface HoldTold {
  name: string;
  holdMs: number;
  frameMs: number;
}

/** the farthest the fill may stand from the hold, as a share of the button: its steps (a 60th), the edge as read off
 *  the pixels, and the few ms between a frame's start and its painting */
const FILL_OFF = 0.05;
/** how much the button's size may change (css px): its box's rounding */
const SIZE_OFF = 1;
/** how long past the hold's end the button may take to act, past a frame's length (ms) */
const ACTS_WITHIN_MS = 80;
/** a hold this near its end when it's let go counts as whole (ms, `NEARLY_MS` in src/ui/holdButton.ts, and a timer's
 *  own lateness) */
const NEARLY_MS = 45;

/** how late a press or lift may be made (ms): the shortest a play waits between a lift and the press after it */
const MADE_WITHIN_MS = 300;

/** The words each fault is told by, which a canary looks for. */
export const HOLD_FAULTS = {
  fill: 'the fill left the hold',
  early: 'it acted before its hold was whole',
  never: 'held through, it never acted',
  size: 'the button changed its size',
  apart: 'the play was not made as asked',
};

/** The presses and lifts in order. */
function turnsOf(played: HoldPlayed): (HoldTurn & { down: boolean })[] {
  const presses = played.presses.map((turn) => ({ ...turn, down: true }));
  const lifts = played.lifts.map((turn) => ({ ...turn, down: false }));
  return [...presses, ...lifts].sort((one, other) => one.at - other.at);
}

/** How much of the hold (ms) should be behind the button at `at`, and since when it has been whole (or never), by the
 *  presses and lifts made by then and `heard` by then: no frame can draw a lift its page hasn't been told of. */
export function heldBy(
  played: HoldPlayed, holdMs: number, at: number, heard = Infinity,
): { behind: number; wholeAt: number | null } {
  let behind = 0;
  let since = 0;
  let down = false;
  const before = turnsOf(played).filter((turn) => turn.at <= at && turn.heard <= heard);
  for (const turn of [...before, { at, down: false }]) {
    const passed = turn.at - since;
    if (down && behind + passed >= holdMs) return { behind: holdMs, wholeAt: since + holdMs - behind };
    behind = down ? behind + passed : Math.max(0, behind - passed);
    since = turn.at;
    down = turn.down;
  }
  return { behind, wholeAt: null };
}

/** What of the play was never made, or too late to be the play it was (a PC too busy to keep its times): it shows
 *  nothing of the button then. Null where it was made as asked, up to when the button acted. */
export function cameApart(played: HoldPlayed): string | null {
  const made = turnsOf(played);
  const until = played.acted[0] ?? Infinity;
  for (const [index, asked] of played.asked.entries()) {
    if (asked >= until) break;
    const late = made[index] ? made[index].at - asked : Infinity;
    if (late < MADE_WITHIN_MS) continue;
    const how = made[index] ? `${late.toFixed(0)} ms late` : 'never made';
    return `${HOLD_FAULTS.apart}: its press or lift at ${asked} ms was ${how}`;
  }
  return null;
}

const percent = (share: number): string => `${(share * 100).toFixed(0)}%`;

/** The frame whose fill stood farthest from the hold, and by how much (the frames after it acted left out). */
function farthest(played: HoldPlayed, holdMs: number): { frame: HoldFrame; due: number; off: number } | null {
  let worst: { frame: HoldFrame; due: number; off: number } | null = null;
  for (const frame of played.frames) {
    if (played.acted.length && frame.at >= played.acted[0]) break;
    const due = heldBy(played, holdMs, frame.at, frame.at).behind / holdMs;
    const off = Math.abs(frame.fill - due);
    if (!worst || off > worst.off) worst = { frame, due, off };
  }
  return worst;
}

/** How much the button's width and height changed over the frames before it acted (css px). */
function sizeChange(played: HoldPlayed): number {
  const shown = played.frames.filter((frame) => !played.acted.length || frame.at < played.acted[0]);
  const spread = (sizes: number[]): number => Math.max(...sizes) - Math.min(...sizes);
  if (!shown.length) return 0;
  return Math.max(spread(shown.map((frame) => frame.width)), spread(shown.map((frame) => frame.height)));
}

/** When the button acted against when it should have. */
function actJudged(played: HoldPlayed, told: HoldTold): { said: string; problem: string | null } {
  const last = played.frames.at(-1)?.at ?? 0;
  const { wholeAt } = heldBy(played, told.holdMs, played.acted[0] ?? last);
  if (!played.acted.length) {
    const due = wholeAt !== null && last > wholeAt + told.frameMs + ACTS_WITHIN_MS;
    return { said: 'never acted', problem: due ? HOLD_FAULTS.never : null };
  }
  const { behind } = heldBy(played, told.holdMs, played.acted[0]);
  if (behind < told.holdMs - NEARLY_MS) {
    return { said: `acted at ${percent(behind / told.holdMs)} of it`, problem: HOLD_FAULTS.early };
  }
  const late = Math.max(0, played.acted[0] - (wholeAt ?? played.acted[0]));
  const said = `acted ${late.toFixed(0)} ms after its end`;
  return { said, problem: late > told.frameMs + ACTS_WITHIN_MS ? `${said}: late` : null };
}

/** A play judged: its line, and its problems. */
export function judgeHold(played: HoldPlayed, told: HoldTold): { line: string; problems: string[] } {
  const problems: string[] = [];
  const apart = cameApart(played);
  if (apart) problems.push(`${told.name}: ${apart}`);
  const worst = farthest(played, told.holdMs);
  const fill = worst
    ? `farthest from the hold ${percent(worst.off)} (${percent(worst.frame.fill)} drawn, ${percent(worst.due)} held, `
      + `${worst.frame.at.toFixed(0)} ms in)`
    : 'no frame drawn';
  if (!worst) problems.push(`${told.name}: no frame was drawn`);
  else if (worst.off > FILL_OFF) problems.push(`${told.name}: ${HOLD_FAULTS.fill}: ${fill}`);
  const act = actJudged(played, told);
  if (act.problem) problems.push(`${told.name}: ${act.problem}`);
  const resized = sizeChange(played);
  if (resized > SIZE_OFF) problems.push(`${told.name}: ${HOLD_FAULTS.size} by ${resized.toFixed(1)} px`);
  return { line: `  ${told.name}: ${played.frames.length} frames, the fill ${fill}, ${act.said}`, problems };
}
