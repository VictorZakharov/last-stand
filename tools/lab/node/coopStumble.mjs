// `lab coop --scenarios stumble --class warrior`: a husk the guest's Maul sends off its balance goes as far, the way of
// the blow, on both games (page/coopStumble.ts, src/entities/stumble.ts), and is stunned on both as it goes. The host
// walks it, told by the guest's report (`onGuestHits` in net/sync.ts). `--canary`: nothing is thrown, which must fail.

/** the most frames for the husk to rise on both games */
const RISEN_MOST = 300;
/** the frames for the report to go, the husk to go its way, and the host's reports of it to come back */
const WALKED_FRAMES = 150;
/** it may stop this share short of its way or go past it (its feet have to gather speed, and other foes shove) */
const OFF_MOST = 0.3;
/** the two games may differ by this much on how far it went (m) */
const APART_MOST = 0.15;
const roles = ['the host', 'the guest'];

const seenOn = (pair, call, id) => Promise.all(pair.pages.map((page) => call(page, 'coopStumbleSeen', { id })));

/** Plays it on `pair` (its run started, in its countdown). Returns the problems, its lines added to `lines`. */
export async function stumbleOnBothScreens(pair, call, lines, { canary }) {
  const [host, guest] = pair.pages;
  const problems = [];
  const { id } = await call(host, 'coopStumbleHusk');
  let before = await seenOn(pair, call, id);
  for (let frames = 0; frames < RISEN_MOST && !before.every(Boolean); frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    before = await seenOn(pair, call, id);
  }
  if (!before.every(Boolean)) return ['stumble: the husk never rose on both games'];
  const thrown = canary ? { metres: 0, seconds: 0 } : await call(guest, 'coopStumbleThrow', { id });
  const dazed = [false, false];
  // (the farthest it got: once it has its wits back it comes for them again)
  const went = [0, 0];
  for (let frames = 0; frames < WALKED_FRAMES; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    const now = await seenOn(pair, call, id);
    now.forEach((husk, index) => {
      if (!husk) return;
      dazed[index] ||= husk.dazed;
      went[index] = Math.max(went[index], husk.x - before[index].x);
    });
  }
  went.forEach((far, index) => {
    lines.push(`${roles[index]}'s game: the husk went ${far.toFixed(2)} m of ${thrown.metres.toFixed(2)}, `
      + (dazed[index] ? 'stunned' : 'never stunned'));
    if (far < 0.5 || Math.abs(far - thrown.metres) > thrown.metres * OFF_MOST) {
      problems.push(`stumble: on ${roles[index]}'s game the husk went ${far.toFixed(2)} m, `
        + `not ${thrown.metres.toFixed(2)}`);
    }
    if (!dazed[index]) problems.push(`stumble: ${roles[index]}'s game never showed the husk stunned`);
  });
  const apart = Math.abs(went[0] - went[1]);
  lines.push(`the two games ${(apart * 100).toFixed(0)} cm apart on how far`);
  if (apart > APART_MOST) problems.push(`stumble: the two games show the husk ${apart.toFixed(2)} m apart`);
  if (!canary) return problems;
  lines.push(`canary: a husk nobody threw ${problems.length ? 'caught' : 'went unseen'}`);
  return problems.length ? [] : ['canary missed: a husk nobody threw read as thrown'];
}
