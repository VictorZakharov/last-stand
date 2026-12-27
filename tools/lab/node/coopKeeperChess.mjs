// `lab coop --scenarios keeper-chess`: the tavern's keeper called to a game of chess in the middle of a wipe, his cloth
// spread on the bar, by the host's hero and then by the guest's. The one who calls him is his player and the other sees
// a partner's visitor (src/world/chessVisit.ts), and the host's game alone runs his work: on both, from the frame he is
// away till he is back, his cloth must be at his belt and none left spread on the bar. `--canary`: both games leave it
// where it was as he was called (KEEPER_RAG.leftBehind), which must be found on both.

/** the frames between looks; the most his wipe is given to come and both games to have him away; how long he is watched
 *  on his way to the board and at it; the most his walk home is given */
const STEP = 6, WIPES_IN = 2400, AWAY_IN = 120, WALKS_FOR = 900, HOME_IN = 1800;
/** the looks a game may still show him as he was, just as he's called and just as he's back: what it hears is late */
const SETTLES = 2;
/** where the one who doesn't play stands: at the bar, by the keeper's stand (m along it) */
const BESIDE = -0.9;

/** the pair's games, as they're named */
const GAMES = ['the host', 'the guest'];

/** Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`. */
export async function keeperCalledToChess(pair, callPage, lines, { canary, pictures = false }) {
  const [host, guest] = pair.pages;
  const problems = [];
  for (const page of pair.pages) await callPage(page, 'coopEnterHouse', { id: 'tavern' });
  await pair.run(STEP * 10);
  if (canary) for (const page of pair.pages) await callPage(page, 'coopKeeperChess', { step: 'plant' });
  const rounds = [
    { name: 'called by the host', caller: host, other: guest },
    { name: 'called by the guest', caller: guest, other: host },
  ];
  for (const round of rounds) {
    const found = await oneVisit(pair, callPage, lines, { ...round, canary, pictures });
    if (canary) problems.push(...missedBy(found, round.name, lines));
    else problems.push(...found.map((what) => `keeper-chess: ${round.name}: ${what}`));
  }
  return problems;
}

/** What the canary's round must have found, on both games, and didn't. */
function missedBy(found, name, lines) {
  const caughtOn = (who) => found.some((what) => what.startsWith(`on ${who}'s game his cloth`));
  const missed = GAMES.filter((who) => !caughtOn(who));
  const said = missed.length ? `unseen on ${missed.join(' and ')}'s game` : 'caught on both';
  lines.push(`canary: ${name}: the cloth left behind ${said}`);
  return missed.map((who) => `keeper-chess: canary: ${name}: the cloth left on the bar went unseen on ${who}'s game`);
}

/** One visit: his wipe begun, the call, his walk to the board, his seat at it and his walk home. */
async function oneVisit(pair, callPage, lines, { name, caller, other, canary, pictures }) {
  const [host] = pair.pages;
  const step = (page, what) => callPage(page, 'coopKeeperChess', { step: what });
  const look = () => Promise.all(pair.pages.map((page) => step(page, 'look')));
  const picture = async (at) => {
    if (!pictures) return;
    const of = `keeper-chess-${canary ? 'canary-' : ''}${name.replaceAll(' ', '-')}-${at}`;
    lines.push(`pictured ${(await pair.picture(of)).join(', ')}`);
  };
  const until = async (done, frames) => {
    for (let run = 0; run <= frames; run += STEP) {
      if (done(await look())) return true;
      await pair.run(STEP);
    }
    return false;
  };
  await callPage(other, 'coopTavernStand', { side: BESIDE });
  await step(host, 'wipe');
  if (!await until((seen) => seen.every((one) => one.clear), WIPES_IN)) {
    return ['his cloth was never spread clear of the cask on both games'];
  }
  await picture('wiping');
  await step(caller, 'call');
  if (!await until((seen) => seen.every((one) => one.away), AWAY_IN)) return ['he never set off on both games'];
  await pair.run(STEP * SETTLES);
  const wrong = [0, 0];
  let looks = 0;
  const watch = async (done, frames) => until((seen) => {
    if (done(seen)) return true;
    looks++;
    seen.forEach((one, index) => { if (one.spread || !one.atBelt) wrong[index]++; });
    return false;
  }, frames);
  await watch(() => false, WALKS_FOR);
  await picture('at-the-board');
  await step(caller, 'home');
  // (till the first game has him back: the other hears it late)
  const home = await watch((seen) => seen.some((one) => !one.away), HOME_IN);
  if (!home) return ['he never came home'];
  const found = GAMES.flatMap((who, index) => (wrong[index]
    ? [`on ${who}'s game his cloth lay on the bar or was not at his belt in ${wrong[index]} of ${looks} looks`]
    : []));
  lines.push(`${name}: ${looks} looks while he was away, his cloth wrong in ${wrong[0]} on the host's game `
    + `and ${wrong[1]} on the guest's`);
  await step(host, 'wipe');
  if (!await until((seen) => seen.every((one) => one.spread && !one.away), WIPES_IN)) {
    found.push('he never wiped the bar again on both games once home');
  }
  return found;
}
