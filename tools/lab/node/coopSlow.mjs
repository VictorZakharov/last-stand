// `lab coop`'s `slow` scenario judged (page/coop.ts plays it): the guest's device draws a frame a second, its game
// stepped between its frames by its own tick (`stepBetweenFrames` in src/main.ts, src/core/steadySteps.ts). Its game
// must keep the real clock, as at any frame rate, and its reports come as often, so the host's screen plays its hero
// out as smoothly as any partner's: never held at his newest report waiting for the next. On main a frame was a step
// of at most 1/20 s, so the game went a twentieth as fast and sent a report a second, and the host's play-out of him
// was held 76% of frames.

/** the most of the host's frames its play-out of the guest may be held at his newest report */
export const HELD_MOST = 0.02;
/** the least of the page's time the guest's game must step (its clock kept, not slowed) */
export const KEPT_LEAST = 0.95;
/** what the clock's problem says */
export const KEPT_SAID = 'game stepped';
/** the name every problem the canary must cause begins with */
export const SLOW_CANARY = 'the host\'s screen held';

/** The share of `samples`' frames whose play-out was held at the newest report (null: none read). */
function heldShare(samples) {
  const frames = samples.map((sample) => sample.playout).filter(Boolean);
  if (!frames.length) return null;
  return frames.filter((frame) => frame.held).length / frames.length;
}

/** How much of the page's time over `samples` (a frame each, `frameMs` long) the game's clock stepped. */
function clockKept(samples, frameMs) {
  if (samples.length < 2) return 0;
  const pageSeconds = (samples.length - 1) * frameMs / 1000;
  return (samples[samples.length - 1].time - samples[0].time) / pageSeconds;
}

/** The scenario judged: `host` and `guest` are the two games' samples, frame for frame, `frameMs` a frame's length. */
export function describeSlow(host, guest, frameMs) {
  const kept = clockKept(guest, frameMs);
  const held = heldShare(host);
  const problems = [];
  if (kept < KEPT_LEAST) {
    problems.push(`the guest's game stepped ${(kept * 100).toFixed(0)}% of the page's time (at least `
      + `${KEPT_LEAST * 100}%)`);
  }
  if (held === null) problems.push('the host never played the guest out');
  else if (held > HELD_MOST) {
    problems.push(`${SLOW_CANARY} the guest at his newest report ${(held * 100).toFixed(1)}% of frames `
      + `(at most ${HELD_MOST * 100}%)`);
  }
  const heldLine =
    held === null ? 'never played out' : `held at his newest report ${(held * 100).toFixed(1)}% of frames`;
  const line =
    `the guest drawing a frame a second: his game stepped ${(kept * 100).toFixed(0)}% of the page's time, ` +
    `the host's screen ${heldLine}`;
  return { line, problems };
}

/**
 * The canary's verdict, its line pushed onto `lines`: with no ticks between the guest's frames (its game stepped by its
 * frames alone, each catching up its second and sending that second's reports at once), the host's screen must find
 * him held. Returns the problems left.
 */
export function slowCanaryLines(problems, lines) {
  const caught = problems.some((problem) => problem.includes(SLOW_CANARY));
  lines.push(`canary: no ticks between the guest's frames ${caught ? 'caught' : 'missed'}`);
  if (!caught) return ['canary missed: the guest stepped by his frames alone never read as held on the host\'s screen'];
  // (its frames alone leave the recording's last second unstepped: the clock's reading is the canary's too)
  return problems.filter((problem) => !problem.includes(SLOW_CANARY) && !problem.includes(KEPT_SAID));
}
