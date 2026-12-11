// `lab coop --scenarios colossus --class warrior`: the guest's Colossus Form on both screens (page/coopColossus.ts,
// docs/agents/colossus-form.md). In the run's countdown the guest casts it; each game must show him grown to its size
// (the host's copy replaying the cast, his own game by its share through his eyes), a step of his on a husk beside him
// must strike it once on the host (his own game judges it and reports it; the host's copy of him steps too and deals
// nothing: `dealsDamage(by)`), and each game must show the shell crumble and him back at his own size. `--canary`: the
// host's copy deals its step itself, which must read as two strikes.

/** frames the key is held; the most for the form to grow on both games; for the husk to rise on both */
const PRESS_FRAMES = 2;
const GROWN_MOST = 180;
const RISEN_MOST = 300;
/** frames after a step for its report to reach the host (past the link's slowest delay, 0.4 s) */
const REPORTED_FRAMES = 60;
/** the frames past its seconds for its end on both games: its crumble and the link's lateness */
const ENDED_PAST = 120;
const roles = ['the host', 'the guest'];

/** What each page shows of the guest's form now. */
const seenOn = (pair, call) =>
  Promise.all(pair.pages.map((page, index) => call(page, 'coopColossusSeen', { guestIsMe: index === 1 })));

/** The size each page should show him at once grown (`form`: the form's numbers, as the guest's game read them):
 *  his own game's through his eyes by its share alone. */
const sizeWanted = (seen, form) => (seen.eyes ? 1 + (form.scale - 1) * form.eyes : form.scale);

/** Steps the pair until `done` holds of every page's view, at most `most` frames; returns the views then, and each
 *  page's views met on the way through `each`. */
async function stepUntil(pair, call, most, done, each = () => {}) {
  let seen = await seenOn(pair, call);
  for (let frames = 0; frames < most && !seen.every(done); frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    seen = await seenOn(pair, call);
    seen.forEach(each);
  }
  return seen;
}

/** Steps the pair until every page has the husk risen (`coopColossusHuskHere`), at most `RISEN_MOST` frames. */
async function untilHuskOnBoth(pair, call, id) {
  for (let frames = 0; frames < RISEN_MOST; frames += pair.turnFrames) {
    const here = await Promise.all(pair.pages.map((page, index) =>
      call(page, 'coopColossusHuskHere', { id, guestIsMe: index === 1 })));
    if (here.every(Boolean)) return true;
    await pair.run(pair.turnFrames);
  }
  return false;
}

/** The form grown on both games, each at the size it should show. */
async function grownOnBoth(pair, call, form, lines, problems) {
  const [, guest] = pair.pages;
  await call(guest, 'coopHold', { frame: { keys: [form.key] } });
  await pair.run(PRESS_FRAMES);
  await call(guest, 'coopHold', { frame: null });
  const seen = await stepUntil(pair, call, GROWN_MOST, (view) => view.on && view.grown >= 1);
  for (const [index, view] of seen.entries()) {
    if (!view.on) {
      problems.push(`colossus: ${roles[index]}'s game never showed the guest in the form`);
      continue;
    }
    const wanted = sizeWanted(view, form);
    lines.push(`${roles[index]}'s game: the guest grown ${view.size.toFixed(2)}x (wanted ${wanted.toFixed(2)})`);
    if (Math.abs(view.size - wanted) > 1e-3) {
      problems.push(`colossus: ${roles[index]}'s game showed the guest ${view.size.toFixed(3)}x, not ${wanted}`);
    }
  }
}

/** A step of his on a husk beside him: struck once on the host, as his own game reports it. */
async function stepStrikesOnce(pair, call, lines, problems, canary) {
  const [host, guest] = pair.pages;
  const { id } = await call(host, 'coopColossusHusk');
  if (!await untilHuskOnBoth(pair, call, id)) {
    problems.push('colossus: the husk never rose on both games');
    return;
  }
  await call(guest, 'coopColossusStep', { guestIsMe: true, canary: false });
  await call(host, 'coopColossusStep', { guestIsMe: false, canary });
  await pair.run(REPORTED_FRAMES);
  const [onHost, onGuest] = await Promise.all(pair.pages.map((page) => call(page, 'coopColossusHits')));
  lines.push(`a step on the husk: struck ${onHost} time(s) on the host's game, ${onGuest} on the guest's`);
  if (canary) {
    const caught = onHost >= 2;
    lines.push(`canary: the host's copy dealing its step itself ${caught ? 'caught' : 'went unseen'}`);
    if (!caught) problems.push('canary missed: the host\'s copy dealing its own step went unseen');
    return;
  }
  if (onHost !== 1) problems.push(`colossus: the guest's step struck the husk ${onHost} times on the host, not once`);
}

/** Its end on both games: the shell seen crumbling, then him at his own size. */
async function endedOnBoth(pair, call, form, lines, problems) {
  const crumbled = [false, false];
  let index = 0;
  const note = (view) => {
    if (view.ending) crumbled[index] = true;
    index = (index + 1) % crumbled.length;
  };
  const most = Math.round(form.lasts * 60) + ENDED_PAST;
  const seen = await stepUntil(pair, call, most, (view) => !view.on, note);
  for (const [at, view] of seen.entries()) {
    const role = roles[at];
    lines.push(`${role}'s game: the shell ${crumbled[at] ? 'crumbled' : 'never seen crumbling'}, `
      + `the form ${view.on ? 'still on' : 'over'}`);
    if (!crumbled[at]) problems.push(`colossus: ${role}'s game never showed the shell crumbling`);
    if (view.on) problems.push(`colossus: ${role}'s game still showed the form past its end`);
  }
  return seen;
}

/**
 * Plays it on `pair` (its run started, in its countdown, both heroes warriors). Returns the problems, its lines added
 * to `lines`.
 */
export async function colossusOnBothScreens(pair, call, lines, { canary }) {
  const [host, guest] = pair.pages;
  const problems = [];
  await call(host, 'coopColossusReady', { guestIsMe: false });
  const form = await call(guest, 'coopColossusReady', { guestIsMe: true });
  const before = await seenOn(pair, call);
  if (!before.every((view) => view.here)) {
    problems.push('colossus: a game had no guest to watch');
    return problems;
  }
  await grownOnBoth(pair, call, form, lines, problems);
  await stepStrikesOnce(pair, call, lines, problems, canary);
  const after = await endedOnBoth(pair, call, form, lines, problems);
  for (const [index, view] of after.entries()) {
    if (view.size !== before[index].size) {
      problems.push(`colossus: ${roles[index]}'s game left him ${view.size} where he was ${before[index].size}`);
    }
  }
  return problems;
}
