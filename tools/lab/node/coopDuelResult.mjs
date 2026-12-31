// `lab coop --scenarios duel-spawns --party 3`'s end of the match (page/coopDuelResult.ts reads each game): from play,
// "When duel over, should be count down for when its going back to village (not just going back to village
// shortly)". Every game shows the result with its countdown, each counting from the host's word that the match is
// over: read on all three a few times a second, each game's line must say the seconds it counts, and the three must
// agree. The guest's card is fitted on a desktop's, phones' and tablets' screens, and the guest taps Back now: he
// alone goes back at once, the other two counting on to zero and going back as it's reached, not before.
// `--canary` leaves every countdown's line as it was first written (`coopDuelFreezeCountdown`): it must be caught.
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { labError } from './errors.mjs';
import { OUT } from './paths.mjs';

/** frames between two readings of the three games */
const STEP = 12;
/** readings while all three count, before the guest's card is fitted and he goes back */
const READINGS_TOGETHER = 15;
/** frames the countdown's end is given on every game after Back now (its 10 s and more) */
const COUNT_FRAMES = 900;
/** frames the guest is given to be back in the village after Back now */
const BACK_NOW_FRAMES = 90;
/** the most two games' countdowns may differ by (s): each counts from the host's word, a link's delay apart */
const AGREE = 0.5;
/** the least a game's countdown starts from (s: the result stands 10) */
const COUNTS_FROM = 8;
/** the most a game's countdown may have left as it's last read before it goes back (s): a reading's step and a frame */
const LEFT_AT_MOST = STEP / 60 + 0.05;

/** the screens the card is fitted on (css px): `src/ui/AGENTS.md`'s desktops, phone and tablets, the phones and
 *  tablets in touch mode */
const FIT_SCREENS = [
  { width: 1024, height: 700, ratio: 1, touch: false },
  { width: 1920, height: 1080, ratio: 1, touch: false },
  { width: 844, height: 390, ratio: 3, touch: true },
  { width: 751, height: 298, ratio: 3.75, touch: true },
  { width: 1180, height: 820, ratio: 2, touch: true },
  { width: 820, height: 1180, ratio: 2, touch: true },
];
/** the screen the guest's card is pictured on, as well as each game's own */
const PICTURED_SCREEN = '844x390';

const TAGS = ['Host', 'Guest', 'Third'];
const GUEST = 1;

/** The seconds a countdown's line says (NaN: none). */
function secondsSaid(says) {
  const match = /Back to the village in (\d+)…/.exec(says);
  return match ? Number(match[1]) : NaN;
}

/** What's wrong with one game's reading of the result: the card not drawn, the line not the seconds it counts. */
function judgeReading(reading, tag) {
  if (reading.phase !== 'done') return [];
  const faults = [];
  if (!reading.shown) faults.push(`${tag}'s game: the result's card isn't drawn`);
  const said = secondsSaid(reading.says);
  // (the line is written as the HUD's frame reads the clock, the clock stepped in the same frame: a frame either way)
  if (!(said >= reading.timer - 0.05 && said < reading.timer + 1.05)) {
    faults.push(`${tag}'s game: "${reading.says}" with ${reading.timer.toFixed(2)} s to go`);
  }
  return faults;
}

/** Every game's reading now, its faults added to `faults` and their disagreement to `spread`. */
async function readAll(pair, callPage, games, track) {
  const readings = await Promise.all(games.map((index) => callPage(pair.pages[index], 'coopDuelResultNow')));
  readings.forEach((reading, at) => {
    const index = games[at];
    const seen = track.games[index];
    if (reading.phase === 'done') {
      seen.first ??= reading.timer;
      seen.last = reading.timer;
      seen.title = reading.title;
      track.faults.push(...judgeReading(reading, TAGS[index]));
    } else if (reading.mode === 'menu' && seen.last !== undefined) {
      seen.back = true;
    }
  });
  const counting = readings.filter(reading => reading.phase === 'done').map(reading => reading.timer);
  if (counting.length === games.length)
    track.spread = Math.max(track.spread, Math.max(...counting) - Math.min(...counting));
  return readings;
}

/** The guest's card fitted on every screen of `FIT_SCREENS`, pictured on `PICTURED_SCREEN`. Returns its problems. */
async function fitGuest(pair, callPage, lines, pictures) {
  const page = pair.pages[GUEST];
  const problems = [];
  for (const screen of FIT_SCREENS) {
    const fit = await callPage(page, 'coopDuelResultFit', { screen, touch: screen.touch });
    lines.push(`  ${fit.line}${fit.problems.length ? `: ${fit.problems.join('; ')}` : ''}`);
    problems.push(...fit.problems);
    if (pictures && `${screen.width}x${screen.height}` === PICTURED_SCREEN) {
      lines.push(`  pictured ${await pictureOne(page, callPage, 'result-touch-guest')}`);
    }
  }
  await callPage(page, 'coopDuelResultScreenBack');
  await pair.resync();
  return problems;
}

/** One page's screen pictured as it draws its next frame, `out/coop/duel-spawns-<name>.png`. Returns the file. */
async function pictureOne(page, callPage, name) {
  const folder = join(OUT, 'coop');
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `duel-spawns-${name}.png`);
  await callPage(page, 'coopDrawing', { on: true });
  await callPage(page, 'coopFrames', { arriving: [], frames: 1 });
  await page.screenshot({ path: file });
  await callPage(page, 'coopDrawing', { on: false });
  return file;
}

/**
 * The match's end on `pair`'s three games, from the last round's fall to every game back in the village (`picture`:
 * pictures every screen as the card first stands, `pictureAll` of coopDuelSpawns.mjs). Returns the faults found.
 */
export async function duelCountdown(pair, callPage, lines, { pictures = false, picture } = {}) {
  const all = [0, 1, 2];
  // (each page's link clock set against the host's again: the rack's clicks and the rounds' blows stepped pages
  // alone, and the host's word came due on them as many frames late, the games' countdowns 0.8 s apart)
  await pair.resync();
  const done = (host, guest, states) => states.every((state) => state.duel?.phase === 'done');
  await pair.until(done, COUNT_FRAMES, 'the match never ended on every game');
  const track = { games: all.map(() => ({})), faults: [], spread: 0 };

  // --- all three counting together, the card pictured ------------------------------------------------------
  for (let reading = 0; reading < READINGS_TOGETHER; reading++) {
    await readAll(pair, callPage, all, track);
    if (reading === 1 && picture) lines.push(`pictured ${(await picture('result')).join(', ')}`);
    await pair.run(STEP);
  }
  lines.push(`the result's countdown on every game: from ${all.map((index) =>
    `${TAGS[index]} ${track.games[index].first?.toFixed(2)} s ("${track.games[index].title}")`).join(', ')}, `
    + `the three at most ${track.spread.toFixed(2)} s apart`);
  const faults = [...new Set(track.faults)].slice(0, 6);
  for (const [index, seen] of track.games.entries()) {
    if (!(seen.first >= COUNTS_FROM)) faults.push(`${TAGS[index]}'s countdown started at ${seen.first} s`);
  }
  if (track.spread > AGREE) faults.push(`the games' countdowns were ${track.spread.toFixed(2)} s apart`);

  // --- the guest's card on every screen, then his Back now -------------------------------------------------
  lines.push('the guest\'s result card on each screen:');
  faults.push(...await fitGuest(pair, callPage, lines, pictures));
  if (!await callPage(pair.pages[GUEST], 'coopDuelBackNow')) faults.push('the guest\'s Back now wasn\'t drawn to tap');
  const guestBack = (host, guest) => guest.mode === 'menu' && !guest.duel;
  const states = await pair.until(guestBack, BACK_NOW_FRAMES, 'the guest\'s Back now never took him to the village');
  const stayed = [0, 2].filter((index) => states[index].duel?.phase === 'done');
  lines.push(`the guest tapped Back now: back in the village, the host's and the third's still counting `
    + `(${stayed.map((index) => TAGS[index]).join(', ') || 'neither'})`);
  if (stayed.length !== 2) faults.push('the guest\'s Back now took another game back with him');

  // --- the other two counting to zero, back as it's reached ------------------------------------------------
  const counting = [0, 2];
  const late = { games: track.games, faults: [], spread: 0 };
  for (let frames = 0; frames < COUNT_FRAMES; frames += STEP) {
    const readings = await readAll(pair, callPage, counting, late);
    if (readings.every((reading) => reading.mode === 'menu' && reading.phase === null)) break;
    await pair.run(STEP);
  }
  faults.push(...[...new Set(late.faults)].slice(0, 6));
  for (const index of counting) {
    const seen = track.games[index];
    lines.push(`${TAGS[index]}'s game: ${seen.back ? 'back in the village' : 'never back'}, its countdown last read `
      + `at ${seen.last?.toFixed(2)} s`);
    if (!seen.back) faults.push(`${TAGS[index]}'s game never went back to the village`);
    else if (!(seen.last <= LEFT_AT_MOST)) faults.push(`${TAGS[index]}'s game went back with ${seen.last} s to go`);
  }
  if (late.spread > AGREE) faults.push(`the host's and the third's countdowns were ${late.spread.toFixed(2)} s apart`);
  return faults;
}

/** The canary on every page: each countdown's line left as it was first written. */
export async function freezeCountdowns(pair, callPage) {
  const had = await Promise.all(pair.pages.map((page) => callPage(page, 'coopDuelFreezeCountdown', { on: true })));
  if (had.includes(false)) throw labError('coop: this tree has no countdown canary');
}
