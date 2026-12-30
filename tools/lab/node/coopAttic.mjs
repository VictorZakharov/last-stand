// `lab coop --scenarios attic`: the hall's ladder climbed by one of a party (#1396). The guest, whose Odo has brought
// his horn down, goes up it with the host watching: the host's copy of him must be on the ladder with him, no further
// from where his own game has him than the link explains, gone from the hall once he's in the attic, and seen again
// coming down. Each game's gate has its own hero's horn alone. Then he starts up again and the host starts the run:
// he must come into it on his feet. `--canary`: the host's copy is read as one left standing on the floor.

/** frames between two looks at the climb, and the most a climb may take */
const EVERY = 10;
/** looks a frame apart as he's first seen coming down through the hatch: a jump there lasts a frame or three */
const HATCH_LOOKS = 12;
const CLIMB_FRAMES = 1500;
/** frames for a move across the link to be heard and shown */
const HEARD_FRAMES = 90;
/** how far off his own game's place the host's copy may be on the ladder (m): he climbs a metre a second, shown as
 *  late as the link's delay and its play-out */
const OFF = 0.6;
/** how high a copy must be seen over the hall's floor (m), for the climb to have been shown at all */
const SEEN_HIGH = 3;
/** frames up the ladder as the host starts the run, and the most a run may take to start */
const HALF_WAY = 200;
const START_FRAMES = 3600;

/** How far apart two places are (m). */
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`.
 */
export async function atticLadderShared(pair, callPage, lines, { canary = false, pictures = false }) {
  const problems = [];
  const [host, guest] = pair.pages;
  const look = async () => ({
    host: await callPage(host, 'coopAtticSeen'), guest: await callPage(guest, 'coopAtticSeen'),
  });
  const picture = async (name) => {
    if (pictures) lines.push(`pictured ${(await pair.picture(`attic-${name}`)).join(', ')}`);
  };
  await callPage(host, 'coopAtticStand', { done: false, climbs: false });
  await callPage(guest, 'coopAtticStand', { done: true, climbs: true });
  await pair.run(HEARD_FRAMES);
  const before = await look();
  const floor = before.host.partner?.at[1] ?? 0;
  if (before.host.horn) problems.push('attic: the host\'s gate has a horn its own hero never brought');
  if (!before.guest.horn) problems.push('attic: the guest\'s gate has no horn, though its hero brought it');

  /** One climb watched from the hall: the furthest the copy was off him, and the highest it was seen. */
  const watch = async (up) => {
    const seen = { off: 0, high: 0, looks: 0 };
    let pictured = false, step = EVERY;
    await callPage(guest, 'coopAtticClimb', { up });
    for (let frame = 0; frame < CLIMB_FRAMES; frame += step) {
      await pair.run(step);
      const now = await look();
      step = !up && now.guest.room === null && seen.looks < HATCH_LOOKS ? 1 : EVERY;
      if (now.guest.up === null && seen.looks) break;
      const copy = now.host.partner;
      // (in the hall on both, on the ladder on both: at its ends and at the hatch one game is a moment behind)
      if (now.guest.up === null || now.guest.room !== null || !copy?.shown || !copy.climbs) continue;
      const at = canary ? [copy.at[0], floor, copy.at[2]] : copy.at;
      seen.looks++;
      seen.off = Math.max(seen.off, apart(at, now.guest.own.at));
      seen.high = Math.max(seen.high, at[1] - floor);
      if (!pictured && copy.at[1] - floor > 2) {
        pictured = true;
        await picture(up ? 'up' : 'down');
      }
    }
    const way = up ? 'up' : 'down';
    lines.push(`the guest ${way} the ladder, on the host's screen: ${seen.looks} looks, `
      + `${seen.off.toFixed(2)} m off him at most, ${seen.high.toFixed(1)} m over the floor at most`);
    if (seen.high < SEEN_HIGH) {
      problems.push(`attic: ${way}: the host saw him no higher than ${seen.high.toFixed(1)} m`);
    }
    if (seen.off > OFF) problems.push(`attic: ${way}: the host's copy was ${seen.off.toFixed(2)} m off him`);
  };

  await watch(true);
  await pair.run(HEARD_FRAMES);
  const above = await look();
  if (above.guest.room !== 'attic') {
    problems.push(`attic: the guest ended in ${above.guest.room ?? 'the village'}, not the attic`);
  }
  if (above.host.partner?.shown) problems.push('attic: the host still sees him in the hall once he is in the attic');
  await watch(false);
  await pair.run(HEARD_FRAMES);
  const down = await look();
  if (down.guest.room !== null) problems.push('attic: the guest never came back down');
  if (!down.host.partner?.shown || down.host.partner.climbs) {
    problems.push('attic: the host doesn\'t see him on the floor again');
  }

  await callPage(guest, 'coopAtticStand', { done: true, climbs: true });
  await callPage(guest, 'coopAtticClimb', { up: true });
  await pair.run(HALF_WAY);
  const half = await look();
  if (half.guest.up === null || half.guest.up < 0.5) {
    problems.push('attic: the guest was not on the ladder as the run started');
  }
  await callPage(host, 'coopStart');
  const inRun = (_host, _guest, states) => states.every((state) => state.mode === 'run');
  await pair.until(inRun, START_FRAMES, 'the run never started on both games');
  await pair.run(HEARD_FRAMES);
  const run = await look();
  const free = run.guest.up === null && !run.guest.held && Math.abs(run.guest.lift) < 0.01 && !run.guest.own.climbs;
  lines.push(`the run started with him ${(half.guest.up ?? 0).toFixed(1)} m up: `
    + `${free ? 'on his feet in it' : 'still held'}`);
  if (!free) problems.push(`attic: in the run he is still on the ladder (${JSON.stringify(run.guest)})`);
  if (run.host.partner?.climbs) problems.push('attic: in the run the host still shows him climbing');
  await picture('run');
  return problems;
}
