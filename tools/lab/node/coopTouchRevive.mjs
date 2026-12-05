// `lab coop --scenarios down-touch` judged (page/coopTouchRevive.ts): the host on a touch screen raises the guest by
// holding the revive button the engine draws, never E. Beside `down`'s judge (the guest down and raised on both
// screens), the button itself on the host's game: it showed as he came in reach, his finger was on it, and the game
// counted it held. Its canary lets the button go before every frame: the guest is then never raised.

/** the problem the canary must raise (`describeDown`'s, coopJudge.mjs) */
const NEVER_RAISED = 'never raised on both screens';

/** The frames of `samples` in which `has(sample)` holds. */
const framesWhere = (samples, has) => samples.filter(has).length;

/** The first frame of `samples` in which `has(sample)` holds (none: -1). */
const firstWhere = (samples, has) => samples.findIndex(has);

/**
 * The drawn revive button on the raiser's game (`raiser`: its samples): when it first showed, how many frames the
 * lab's finger was on it and how many the game counted it held. Returns its line and problems.
 */
export function describeTouchRevive(raiser, frameMs) {
  const touch = raiser.map((sample) => sample.touchRevive ?? null);
  const shownAt = firstWhere(touch, (seen) => seen?.shown);
  const fingered = framesWhere(touch, (seen) => seen?.finger);
  const held = framesWhere(touch, (seen) => seen?.held);
  const at = shownAt < 0 ? 'never' : `at ${((shownAt * frameMs) / 1000).toFixed(2)} s`;
  const line = `the host's drawn revive button showed ${at}; his finger on it ${fingered} frames, `
    + `the game counted it held ${held}`;
  const problems = [];
  if (!touch.some((seen) => seen)) problems.push('the host\'s game recorded no touch revive at all');
  else if (shownAt < 0) problems.push('the host\'s game never drew the revive button in reach of the guest');
  else if (!fingered) problems.push('the host\'s finger never went down on the drawn revive button');
  return { line, problems };
}

/** The canary's verdict, its line pushed onto `lines`: the button let go before every frame must leave the guest
 *  down. Its own problem taken off what's said; the rest stand. */
export function touchReviveCanaryLines(problems, lines) {
  const ours = (problem) => problem.includes(NEVER_RAISED);
  const caught = problems.some(ours);
  lines.push(`canary: the held revive button let go before every frame ${caught ? 'caught' : 'missed'}`);
  const rest = problems.filter((problem) => !ours(problem));
  return caught ? rest : [...rest, 'canary missed: the revive button never heard still raised the guest'];
}
