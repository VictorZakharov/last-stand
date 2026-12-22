// The loading bar before a fight (`#readying`, tools/stalls): how long it was up and the longest it stood still. A bar
// that stops partway reads as a game that has hung (from play: "main issue is that progress bar froze up for a couple
// of sec in the middle, it should not happen").

/** The longest (ms) a fight's loading bar may stand still: past it, the run fails. */
export const BAR_STILL_MOST_MS = 500;

/** the least of the bar's length that counts as moving, as the game's own reading has it (`src/ui/readyingDrawn.ts`) */
const MOVED = 0.003;

/** frames further apart than this (ms) are two bars' */
const APART_MS = 1000;

/** One bar's `frames` (`{ at, bar }`, its share as its page told it): from when, how long, and its longest stand. */
function barTold(frames) {
  const told = { at: frames[0].at, ms: frames.at(-1).at - frames[0].at, still: 0, stillAt: 0 };
  let since = frames[0];
  for (const frame of frames) {
    if (frame.at - since.at > told.still) {
      told.still = frame.at - since.at;
      told.stillAt = since.bar;
    }
    if (Math.abs(frame.bar - since.bar) >= MOVED) since = frame;
  }
  return told;
}

/** `frames` split where one bar went down and another came up. */
function barsApart(frames) {
  const bars = [];
  for (const frame of frames) {
    const latest = bars.at(-1);
    if (latest && frame.at - latest.at(-1).at < APART_MS) latest.push(frame);
    else bars.push([frame]);
  }
  return bars;
}

/**
 * The fight's loading bars of a boot's `record` from Start's press on (`startedAt`): each when it came up, how long it
 * was up, its longest stand (ms) and how full it stood then. As the game says it drew them (`drawn`), or, in a build
 * that says nothing, as its page told them to fill.
 */
export function fightBarsOf(record, startedAt) {
  if (startedAt === null) return [];
  const since = (bar) => bar.at >= startedAt - APART_MS;
  const drawn = (record.barsDrawn ?? []).filter(since);
  if (drawn.length) return drawn.map((bar) => ({ ...bar, drawn: true }));
  return barsApart((record.fightBar ?? []).filter(since)).map((frames) => ({ ...barTold(frames), drawn: false }));
}

/** The bars' lines in a boot's report. */
export function fightBarLines({ fightBars, startedAt }) {
  return (fightBars ?? []).map((bar) => {
    const from = ((bar.at - startedAt) / 1000).toFixed(2);
    const how = bar.drawn ? 'as drawn' : 'as its page told it';
    return `  the fight's loading bar up ${(bar.ms / 1000).toFixed(2)} s from ${from} s, ${how}: stood still `
      + `${Math.round(bar.still)} ms at most, ${Math.round(100 * bar.stillAt)}% full`;
  });
}

/** What of `measure`'s bars fails the run: each that stood still past `BAR_STILL_MOST_MS`. */
export function fightBarProblems({ name, findings }) {
  return (findings.fightBars ?? [])
    .filter((bar) => bar.still > BAR_STILL_MOST_MS)
    .map((bar) => `${name}: the fight's loading bar stood still ${Math.round(bar.still)} ms at `
      + `${Math.round(100 * bar.stillAt)}% (${BAR_STILL_MOST_MS} at most)`);
}
