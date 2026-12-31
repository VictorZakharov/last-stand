// `lab coop --scenarios limp --class ranger`: a husk the guest shoots in its left leg limps on that side on both games
// and walks it off on both, and one shot in the shoulder is slowed on both (page/coopLimp.ts, src/combat/stopping.ts).
// The host's game moves it, told by the guest's report (`HOBBLED` in net/sync.ts). `--canary`: nothing is shot, which
// must fail.

/** the most frames for the husk to rise on both games */
const RISEN_MOST = 300;
/** the frames for a report to go and the host's to come back, and for the longest limp to be over on both */
const TOLD_FRAMES = 60;
const OVER_FRAMES = 300;
const roles = ['the host', 'the guest'];

const seenOn = (pair, call, id) => Promise.all(pair.pages.map((page) => call(page, 'coopLimpSeen', { id })));

/** Runs `frames` on both, reading the husk each turn: whether each game ever showed what `shown` asks. */
async function everShown(pair, call, id, frames, shown) {
  const ever = [false, false];
  for (let ran = 0; ran < frames; ran += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    (await seenOn(pair, call, id)).forEach((husk, index) => { ever[index] ||= Boolean(husk && shown(husk)); });
  }
  return ever;
}

/** Plays it on `pair` (its run started, in its countdown). Returns the problems, its lines added to `lines`. */
export async function limpOnBothScreens(pair, call, lines, { canary }) {
  const [host, guest] = pair.pages;
  const problems = [];
  const { id } = await call(host, 'coopStumbleHusk');
  let risen = await seenOn(pair, call, id);
  for (let frames = 0; frames < RISEN_MOST && !risen.every(Boolean); frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    risen = await seenOn(pair, call, id);
  }
  if (!risen.every(Boolean)) return ['limp: the husk never rose on both games'];
  const shots = [
    { part: 'leg', said: 'limps on its left', shown: (husk) => husk.limp === 1 },
    { part: 'arm', said: 'is slowed by its shoulder', shown: (husk) => husk.winded },
  ];
  for (const { part, said, shown } of shots) {
    if (!canary) await call(guest, 'coopLimpShoot', { id, part });
    const ever = await everShown(pair, call, id, TOLD_FRAMES, shown);
    ever.forEach((seen, index) => {
      lines.push(`${roles[index]}'s game: the husk ${said}: ${seen ? 'yes' : 'no'}`);
      if (!seen) problems.push(`limp: ${roles[index]}'s game never showed that the husk ${said}`);
    });
    await pair.run(OVER_FRAMES);
    (await seenOn(pair, call, id)).forEach((husk, index) => {
      if (!husk || husk.limp || husk.winded) problems.push(`limp: on ${roles[index]}'s game it never got over it`);
    });
  }
  if (!canary) return problems;
  lines.push(`canary: a husk nobody shot ${problems.length ? 'caught' : 'went unseen'}`);
  return problems.length ? [] : ['canary missed: a husk nobody shot read as limping'];
}
