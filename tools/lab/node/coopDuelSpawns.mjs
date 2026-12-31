// `lab coop --scenarios duel-spawns --party 3`: a duel's spawns and its Ready, in a party of three (two fighters and
// a watcher), each game a page of its own. From play: "when you load in everyone spawns in the middle for a couple
// seconds, include spectators, lets just have loading, then spawn in but across the map, never see each other when
// spawning in", and "when playing a couple duels/pvp matches, you need to ready and un ready, should automatically
// unready".
// Every frame each game drew from the host's Begin to its first round's fight is read (page/coopDuelSpawns.ts): before
// the first round is called the arena is hidden under the waiting screen; through each round's count no hero is drawn
// by the party's spawn in the middle, the watcher is drawn nowhere, and the two fighters stand across the map. A match
// of three rounds is fought to its end, and back at the rack no game counts anyone ready, the host's Begin starts
// nothing, and the second duel starts once the fighter readies again, its start read as the first's. The match's end
// between them, its countdown to the village and Back now, is coopDuelResult.mjs's.
// `--canary`: the duel begun as before (every hero on the party's spawn by the middle till the first round, the arena
// shown), a guest's Ready kept through the duel as before and the result's countdown standing still: all must be found.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { duelCountdown, freezeCountdowns } from './coopDuelResult.mjs';
import { labError } from './errors.mjs';
import { OUT } from './paths.mjs';

const MENU_FRAMES = 300;
const START_FRAMES = 2400;
const COUNT_FRAMES = 900;
const BLOWS_FRAMES = 900;
const BACK_FRAMES = 900;
/** frames the host's Begin is given to start a duel no fighter is ready for (it mustn't) */
const DEAD_BEGIN_FRAMES = 120;

const TAGS = ['Host', 'Guest', 'Third'];
/** each player's part: the host and the guest fight, the third watches */
const PARTS = ['0', '1', 'watch'];
/** where each fighter stands for the blows, 3 m apart, and the spot he faces */
const SPOTS = [[10.5, 22], [13.5, 22]];
/** a hero drawn nearer the party's spawn in the middle than this through a round's count stood in the middle (m) */
const MIDDLE_CLEAR = 8;
/** two fighters of the two sides drawn nearer than this through a round's count weren't across the map (m) */
const APART_LEAST = 20;

/** where `--pictures` puts them: each of the three screens, the watcher's too (`Pair.picture` takes two) */
const PICTURES = join(OUT, 'coop');

/** Every page's screen pictured as it draws its next frame, named `duel-spawns-<name>-<tag>.png`. Returns the files. */
async function pictureAll(pair, callPage, name) {
  mkdirSync(PICTURES, { recursive: true });
  await Promise.all(pair.pages.map((page) => callPage(page, 'coopDrawing', { on: true })));
  await pair.turn(1);
  const files = [];
  for (const [index, page] of pair.pages.entries()) {
    const file = join(PICTURES, `duel-spawns-${name}-${TAGS[index].toLowerCase()}.png`);
    await page.screenshot({ path: file });
    files.push(file);
  }
  await Promise.all(pair.pages.map((page) => callPage(page, 'coopDrawing', { on: false })));
  return files;
}

/** A spot's distance from another, both [x, z]. */
function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * What's wrong with the frames one game drew (page/coopDuelSpawns.ts `SpawnFrame`s), and the least distances seen:
 * the arena shown before the first round, a hero by the middle or the watcher drawn through a count, the two sides
 * near each other through it.
 */
export function judgeSpawnFrames(frames, middle) {
  const faults = [];
  let nearestMiddle = Infinity;
  let nearestRivals = Infinity;
  let counted = 0;
  for (const frame of frames) {
    const early = frame.round === 0;
    if (early && !frame.screened)
      faults.push(`frame ${frame.frame}: the arena shown before the first round was called`);
    if (frame.screened || (!early && frame.phase !== 'count')) continue;
    counted++;
    for (const hero of frame.heroes) {
      if (hero.part === 'watch')
        faults.push(`frame ${frame.frame}: the watcher (slot ${hero.slot}) drawn in the arena`);
      const fromMiddle = distance([hero.x, hero.z], middle);
      nearestMiddle = Math.min(nearestMiddle, fromMiddle);
      if (fromMiddle < MIDDLE_CLEAR) {
        faults.push(`frame ${frame.frame}: slot ${hero.slot} drawn ${fromMiddle.toFixed(1)} m from the middle`);
      }
    }
    const sides = ['0', '1'].map((part) => frame.heroes.filter((hero) => hero.part === part));
    for (const one of sides[0]) {
      for (const two of sides[1]) {
        const apart = distance([one.x, one.z], [two.x, two.z]);
        nearestRivals = Math.min(nearestRivals, apart);
        if (apart < APART_LEAST) faults.push(`frame ${frame.frame}: the two sides drawn ${apart.toFixed(1)} m apart`);
      }
    }
  }
  return { faults, nearestMiddle, nearestRivals, counted };
}

/** A metre's figure, or a dash where nothing was read. */
const metres = (value) => (Number.isFinite(value) ? `${value.toFixed(1)} m` : '-');

/** Takes every page's frames sampled since last asked, judges them, and says them in `lines`. Returns the faults. */
async function readStarts(pair, callPage, lines, what, middle) {
  const all = await Promise.all(pair.pages.map((page) => callPage(page, 'coopDuelSpawnFrames')));
  const faults = [];
  for (const [index, frames] of all.entries()) {
    const judged = judgeSpawnFrames(frames, middle);
    const before = frames.filter((frame) => frame.round === 0);
    const screened = before.filter((frame) => frame.screened).length;
    lines.push(`${what}, ${TAGS[index]}'s game: ${before.length} frames before the first round, ${screened} of them `
      + `under the waiting screen; ${judged.counted} of `
      + `counts drawn; nearest the middle ${metres(judged.nearestMiddle)}, the sides at least `
      + `${metres(judged.nearestRivals)} apart${judged.faults.length ? `; ${judged.faults.length} faults` : ''}`);
    faults.push(...judged.faults.slice(0, 3).map((fault) => `${what}, ${TAGS[index]}'s game: ${fault}`));
  }
  return faults;
}

/** Each player takes his part at the rack (side one, side two, the watchers), clicking a free place. */
async function takeParts(pair, callPage, problems) {
  for (const part of ['watch', '0', '1']) {
    for (const [index, page] of pair.pages.entries()) {
      if (PARTS[index] !== part || await callPage(page, 'coopDuelPart') === part) continue;
      const there = await callPage(page, 'coopDuelPlace', { part, whose: 'free', by: 'click' });
      if (!there) problems.push(`${TAGS[index]} found no free place on ${part} to click`);
      await pair.run(MENU_FRAMES);
    }
  }
}

/** The host's Begin pressed and the duel's start read on every page till its first round is fought; `shots`: its
 *  first frames on every game pictured (`<shots>-first`, as the last game enters it) and its
 *  count (`<shots>-count`). */
async function beginWatched(pair, callPage, lines, what, middle, shots = '') {
  await Promise.all(pair.pages.map((page) => callPage(page, 'coopDuelWatchSpawns', { on: true })));
  await callPage(pair.host, 'coopDuelGo');
  if (shots) {
    const inDuel = (host, guest, all) => all.every((state) => state.duel);
    await pair.until(inDuel, START_FRAMES, `${what} never began on every game`);
    lines.push(`pictured ${(await pictureAll(pair, callPage, `${shots}-first`)).join(', ')}`);
    const counting = (host, guest, all) => all.every((state) => state.duel?.round === 1);
    await pair.until(counting, START_FRAMES, `${what}'s first round was never called on every game`);
    await pair.run(30);
    lines.push(`pictured ${(await pictureAll(pair, callPage, `${shots}-count`)).join(', ')}`);
  }
  const fought = (host, guest, all) => all.every((state) => state.duel?.round === 1 && state.duel.phase === 'fight');
  await pair.until(fought, START_FRAMES + COUNT_FRAMES, `${what}'s first round was never fought on every game`);
  return readStarts(pair, callPage, lines, what, middle);
}

/** A round's blows: the host strikes, the guest is down to a little life (page/coopDuel.ts). */
function strike(pair, callPage) {
  return Promise.all([0, 1].map((index) => callPage(pair.pages[index], 'coopDuelRound', {
    role: index === 0 ? 'host' : 'guest', spot: SPOTS[index], faces: SPOTS[1 - index],
    strikes: index === 0, weak: index === 1,
  })));
}

/** Who each game counts ready and what its menu says, in a line, and what's wrong with it after a duel. */
async function readyAfter(pair, callPage, lines) {
  const ready = await Promise.all(pair.pages.map((page) => callPage(page, 'coopDuelReady')));
  const menus = await Promise.all(pair.pages.map((page) => callPage(page, 'coopDuelMenu')));
  lines.push(`back at the rack: ready by slot ${ready.map((slots, index) => `${TAGS[index]} [${slots.join(',')}]`)
    .join(', ')}; the guest's button "${menus[1].button}", the host's ${menus[0].disabled ? 'dead' : 'live'}`);
  const faults = [];
  for (const [index, slots] of ready.entries()) {
    if (slots.length) faults.push(`${TAGS[index]}'s game still counts slot ${slots.join(', ')} ready after the duel`);
  }
  if (menus[1].button !== 'Ready') faults.push(`the guest's button says "${menus[1].button}" after the duel`);
  if (!menus[0].disabled) faults.push('the host\'s Begin is live after the duel, with no one ready again');
  return faults;
}

/** Plays the duel's spawns and Ready on `pair` (its room open and full: three games). Returns the problems found. */
export async function duelSpawns(pair, callPage, lines, { canary = false, pictures = false } = {}) {
  if (pair.pages.length !== 3) throw labError('coop: duel-spawns is three games (--party 3)');
  const problems = [];
  if (canary) {
    const had = await Promise.all(
      pair.pages.map(page => callPage(page, 'coopDuelOldWays', { spawns: true, ready: true }))
    );
    if (had.includes(false)) throw labError('coop: this tree has no duel canaries');
    await freezeCountdowns(pair, callPage);
  }
  const ground = await callPage(pair.host, 'coopDuelGround');
  lines.push(`the party's spawn by the middle at ${ground.middle.join(', ')}; gates at `
    + `${ground.gates.map((gate) => gate.map((v) => v.toFixed(1)).join(', ')).join(' | ')}`);

  // --- the menu: the host's choices, each player's own place, the fighter ready -------------------------
  await callPage(pair.host, 'coopDuelSetUp', { ground: 'crypt', wins: 3, gear: true, size: 1 });
  await pair.run(MENU_FRAMES);
  await takeParts(pair, callPage, problems);
  await callPage(pair.guest, 'coopDuelGo');
  await pair.run(MENU_FRAMES);

  // --- the first duel's start, every frame read, and its rounds' counts ---------------------------------
  const spawnFaults = await beginWatched(
    pair,
    callPage,
    lines,
    'the first duel',
    ground.middle,
    pictures ? 'start' : ''
  );
  for (let round = 1; ; round++) {
    await strike(pair, callPage);
    const over = (host, guest, all) =>
      all.every(state => state.duel && (state.duel.round !== round || state.duel.phase !== 'fight'));
    const states = await pair.until(over, BLOWS_FRAMES, `round ${round}'s struck hero never fell on every game`);
    if (states[0].duel.phase === 'done' || states[0].duel.score[0] >= 3) break;
    const next = (host, guest, all) =>
      all.every(state => state.duel?.round === round + 1 && state.duel.phase === 'fight');
    await pair.until(next, BACK_FRAMES + COUNT_FRAMES, `round ${round + 1} was never fought on every game`);
  }
  spawnFaults.push(...await readStarts(pair, callPage, lines, 'the later rounds', ground.middle));
  await Promise.all(pair.pages.map((page) => callPage(page, 'coopDuelWatchSpawns', { on: false })));

  // --- the match's end: its countdown on every game, Back now, the rest back at zero ------------------------
  const picture = pictures ? (name) => pictureAll(pair, callPage, name) : undefined;
  const countdownFaults = await duelCountdown(pair, callPage, lines, { pictures, picture });
  const back = (host, guest, all) => all.every((state) => state.mode === 'menu' && !state.duel);
  await pair.until(back, BACK_FRAMES * 2, 'the games never came back to the village after the match');
  await pair.run(MENU_FRAMES);

  // --- Ready after it: no one's, the host's Begin dead, the second duel once the fighter readies again ------
  const readyFaults = await readyAfter(pair, callPage, lines);
  if (pictures) lines.push(`pictured ${(await pictureAll(pair, callPage, 'menu-after')).join(', ')}`);
  await callPage(pair.host, 'coopDuelGo');
  const after = await pair.run(DEAD_BEGIN_FRAMES);
  const begun = after.some((state) => state.duel);
  lines.push(`the host's Begin pressed with no one ready again: ${begun ? 'a duel began' : 'nothing began'}`);
  if (begun) readyFaults.push('the host\'s Begin started the second duel before the fighter readied again');

  if (canary) {
    lines.push(`canary: the old spawns ${spawnFaults.length ? 'caught' : 'went unseen'}, the kept Ready `
      + `${readyFaults.length ? 'caught' : 'went unseen'}, the countdown standing still `
      + `${countdownFaults.length ? 'caught' : 'went unseen'}`);
    if (!spawnFaults.length) problems.push('duel-spawns: the canary\'s spawns in the middle went unseen');
    if (!readyFaults.length) problems.push('duel-spawns: the canary\'s Ready kept through the duel went unseen');
    if (!countdownFaults.length) problems.push('duel-spawns: the canary\'s countdown standing still went unseen');
    return problems;
  }
  problems.push(...spawnFaults, ...countdownFaults, ...readyFaults);
  if (begun) return problems;
  await callPage(pair.guest, 'coopDuelGo');
  await pair.run(MENU_FRAMES);
  problems.push(...await beginWatched(pair, callPage, lines, 'the second duel', ground.middle));
  return problems;
}
