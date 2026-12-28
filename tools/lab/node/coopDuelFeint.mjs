// `lab coop --scenarios duel-feint --class warrior`: a held Sword strike called back in a duel, on both games
// (page/coopDuelFeint.ts; from the owner: "if I hold, then release , but hold again before strike lands, the strike
// should not land"). The rival's game must show the strike raised, let go, raised again and let go, its copy's blade
// never leaping; a tap must never show there as a raised strike; and of the two strikes held the rival takes one blow,
// the last's, none for the one called back. `--canary` counts the feint as a blow that must land.

/** what it's played with: one in one hand, one in both (from the owner: "any other combination messes it up") */
export const FEINT_WEAPONS = ['Sword', 'Greataxe'];

/** the frames it's played for, past the last strike's landing and the link's delay */
const PLAYED = 400;
/** the frame the held press begins at: a strike shown raised before it is a tap's */
const HELD_FROM = 180;
/** the most his blade may go in a frame on the rival's game (m): a cut's fastest is near 0.6 */
const LEAP = 0.9;
/** the least share of a raise the rival's game shows it for */
const KEPT = 0.8;
/** a move under this is his breath: the frame was not drawn anew (m) */
const STILL = 0.02;

/** How far the blade went each frame, a move over frames nothing was drawn anew on shared among them (a link's far
 * game is
 *  drawn every other frame). */
function paceOf(frames) {
  let still = 0;
  return frames.map(({ moved }) => {
    if (moved < STILL) {
      still++;
      return 0;
    }
    const pace = moved / Math.min(2, still + 1);
    still = 0;
    return pace;
  });
}

/** The runs of one value of `key` in `frames`, the empty left out. */
function runsOf(frames, key) {
  const runs = [];
  frames.forEach((frame, index) => {
    if (frame[key] && frame[key] !== frames[index - 1]?.[key]) runs.push({ value: frame[key], at: index });
  });
  return runs;
}

/** What he did over the frames round a leap, a word a frame: the strike raised, or the one let go, and how far his
 * blade went. */
function roundOf(frames, at) {
  return frames.slice(Math.max(0, at - 46), at + 10)
    .map(({ ready, going, fired, moved }) =>
      `${ready ? `^${ready}` : going || '-'}${fired ? '!' : ''} ${Math.round(moved * 100)}`)
    .join(', ');
}

/** The frames of each held strike `frames` shows raised, from the held press on. */
function raisesOf(frames) {
  const lengths = [];
  frames.forEach(({ ready }, index) => {
    if (!ready || index < HELD_FROM) return;
    if (!frames[index - 1].ready) lengths.push(0);
    lengths[lengths.length - 1]++;
  });
  return lengths;
}

/** Plays it on `pair`, its duel's first round being fought. Returns the problems, its lines added to `lines`. */
export async function checkDuelFeint(pair, callPage, lines, { canary }) {
  const problems = [];
  const roles = ['host', 'guest'];
  await Promise.all(pair.pages.map((page, index) => callPage(page, 'coopDuelFeintBegin', { role: roles[index] })));
  await pair.run(PLAYED);
  const [own, seen] = await Promise.all(pair.pages.map((page) => callPage(page, 'coopDuelFeintSeen')));
  const blows = seen.flatMap((frame, index) => (index && frame.taken > seen[index - 1].taken + 0.01
    ? [{ at: index, dealt: frame.taken - seen[index - 1].taken }] : []));
  for (const [role, frames] of [['his own', own], ['the rival\'s', seen]]) {
    const raised = runsOf(frames, 'ready');
    const leap = paceOf(frames).reduce((most, moved, index) => (moved > most.moved ? { moved, at: index } : most),
      { moved: 0, at: 0 });
    lines.push(`on ${role} game: strikes raised `
      + `${raised.map(({ value, at }) => `${value} at ${at}`).join(', ') || 'none'}; `
      + `the blade's longest move in a frame ${leap.moved.toFixed(2)} m, at ${leap.at} (round it, cm: ${
        frames.slice(Math.max(0, leap.at - 6), leap.at + 7).map(({ moved }) => Math.round(moved * 100)).join(' ')})`);
    if (leap.moved > LEAP * 0.8) lines.push(`  round it: ${roundOf(frames, leap.at)}`);
    // (the times it was raised, not the strikes named: a hold is the right's for a few frames until it's the low one's)
    if (raisesOf(frames).length !== 2) {
      problems.push(`duel feint: ${role} game didn't show the strike raised twice`);
    }
    if (role !== 'his own' && raised.some(({ at }) => at < HELD_FROM)) {
      problems.push('duel feint: a tap showed on the rival\'s game as a strike held ready');
    }
    if (leap.moved > LEAP)
      problems.push(`duel feint: on ${role} game the blade leapt ${leap.moved.toFixed(2)} m in a frame`);
  }
  // (run on by the copy's own clock, a raise dropped to rest after 24 frames of 35, and the strike came out of nowhere)
  const [mine, theirs] = [raisesOf(own), raisesOf(seen)];
  lines.push(`raised for ${mine.join(' and ')} frames, on the rival's game ${theirs.join(' and ')}`);
  if (mine.some((long, index) => (theirs[index] ?? 0) < long * KEPT)) {
    problems.push('duel feint: the rival\'s game dropped a raised strike before he let it go');
  }
  lines.push(`the rival took ${blows.map(({ at, dealt }) => `${dealt.toFixed(1)} at ${at}`).join(', ') || 'nothing'}`);
  const wanted = canary ? 2 : 1;
  const late = blows.filter(({ at }) => at >= HELD_FROM);
  const wrong = late.length !== wanted;
  if (blows.length === late.length)
    problems.push('duel feint: the tap before it never landed, so nothing says a blow shows');
  if (canary) {
    lines.push(`canary: a blow asked of the feint ${wrong ? 'caught' : 'went unseen'}`);
    if (!wrong) problems.push('canary missed: a blow asked of the feint went unseen');
  } else if (wrong) problems.push(`duel feint: the rival took ${late.length} blows from the two strikes held, not `
    + `${wanted}`);
  return problems;
}
