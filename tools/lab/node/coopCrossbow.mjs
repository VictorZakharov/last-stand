// `lab coop --scenarios crossbow --class ranger`: the crossbow's own skills on both screens (page/coopCrossbow.ts,
// docs/agents/ranger-bow.md). In the run's countdown the guest takes up a crossbow and casts Powderhead, then holds
// Full Auto, at a husk before him: each game must show the powder charge and the bolt box, and the host's husk must be
// struck as often as the guest's game struck it. `--canary`: the husk's strikes forgotten on the host, which must be
// caught.

const PRESS_FRAMES = 2;
const HELD_FRAMES = 110;
/** the frames after a cast for its bolt, its fuse and the link's slowest report */
const AFTER_FRAMES = 150;
const RISEN_MOST = 300;
const roles = ['the host', 'the guest'];

/** `impl` cast by the guest for `frames`, and what each game showed and dealt by it. */
async function castOn(pair, call, impl, frames) {
  const [, guest] = pair.pages;
  await Promise.all(pair.pages.map((page) => call(page, 'coopCrossbowSeen')));
  await call(guest, 'coopCrossbowPress', { impl });
  await pair.run(frames);
  await call(guest, 'coopCrossbowLetGo', { aiming: true });
  await pair.run(AFTER_FRAMES);
  await call(guest, 'coopCrossbowLetGo', { aiming: false });
  return Promise.all(pair.pages.map((page) => call(page, 'coopCrossbowSeen')));
}

/** Steps the pair until both games have the husk risen. */
async function untilHusk(pair, call, id) {
  for (let frames = 0; frames < RISEN_MOST; frames += pair.turnFrames) {
    const here = await Promise.all(pair.pages.map((page, index) =>
      call(page, 'coopCrossbowHuskHere', { id, guestIsMe: index === 1 })));
    if (here.every(Boolean)) return true;
    await pair.run(pair.turnFrames);
  }
  return false;
}

/** Plays it on `pair` (its run in its countdown, both heroes rangers). Returns the problems, its lines in `lines`. */
export async function crossbowOnBothScreens(pair, call, lines, { canary }) {
  const [host] = pair.pages;
  await Promise.all(pair.pages.map((page, index) => call(page, 'coopCrossbowReady', { guestIsMe: index === 1 })));
  await pair.run(AFTER_FRAMES);
  const { id } = await call(host, 'coopCrossbowHusk');
  if (!await untilHusk(pair, call, id)) return ['crossbow: the husk never rose on both games'];
  const problems = [];
  for (const [impl, frames, shown] of [['powderhead', PRESS_FRAMES, 'charge'], ['rattlebox', HELD_FRAMES, 'box']]) {
    const seen = await castOn(pair, call, impl, frames);
    if (canary) seen[0].hits = 0;
    for (const [index, now] of seen.entries()) {
      lines.push(`${impl}, ${roles[index]}'s game: its ${shown} shown ${now[shown]} frames, the husk struck ${
        now.hits}`);
      if (!now[shown]) problems.push(`crossbow: ${roles[index]}'s game never showed ${impl}'s ${shown}`);
    }
    const [onHost, onGuest] = seen.map((now) => now.hits);
    if (!onGuest) problems.push(`crossbow: ${impl} never struck the husk (measured nothing)`);
    if (onHost !== onGuest) problems.push(`crossbow: ${impl} struck ${onGuest} on the guest's game, ${
      onHost} on the host's`);
  }
  if (!canary) return problems;
  lines.push(`canary: the host's strikes forgotten ${problems.length ? 'caught' : 'went unseen'}`);
  return problems.length ? [] : ['canary missed: the host\'s strikes forgotten went unseen'];
}
