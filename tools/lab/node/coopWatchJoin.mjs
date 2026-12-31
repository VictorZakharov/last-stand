// `lab coop --scenarios watch-join`: a player joining the party in the middle of its run (#956, from play: show
// "Game in progress" as he joins a party already in a game; he stands in the village and may spectate it, and a
// player already in the run sees nothing change). Played on a pair in a run, a third page joining
// (page/coopWatchJoin.ts):
//
// - As he's let in, his game shows the popup: its title, the party's wave and battleground, Spectate offered, its box
//   inside the window and each button found at its middle (on touch a finger's height), on each of the desktops',
//   tablets' and a phone's screens `src/ui/AGENTS.md` lists, his page moved from one to the next.
// - Stay in the village tapped on the phone: the Spectate button under the room's badge (Match in progress ·
//   Spectate) judged there and on a desktop, inside the window, over none of the village's top, found at its middle,
//   a finger's height on touch, its key said with a mouse; then pressed by its key, O.
// - Watching: his game begins the run with his hero out of it, watching a partner, the watching bar up; the
//   host's and the guest's count him out of it, his hero unseen, and the two still in it.
// - He leaves to the village, the button there again as the run goes on; then the two leave the run: every game back
//   in the village by itself, the button gone with the run.
//
// Its canaries: the watcher's state never says he watches, so the others count him in the run; and the button kept
// hidden on the phone after Stay. Each must be caught.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { waitFor } from './coopEnd.mjs';
import { OUT } from './paths.mjs';

/** where `--pictures` puts every screen */
const PICTURES = join(OUT, 'coop');
/** the frames a step waits for what it plays (the watch readies its run under the joining bar first) */
const STEP_FRAMES = 900;
/** the frames each game's reports have to reach the others' */
const SETTLE_FRAMES = 120;
/** what the popup's title says (ui/screens/inProgress/inProgress.html) */
const TITLE = 'Game in progress';
/** each page's name in a picture's file */
const SCREENS = ['host', 'guest', 'joiner'];

/** what every problem with the others' count of the watcher says (the canary must be caught by it) */
export const WATCH_CANARY = 'counted the watcher in the run';
/** what the problem of a Spectate button missing after Stay says (its canary must be caught by it) */
export const BUTTON_CANARY = 'showed no Spectate button';

/** `page` as it shows on its own screen (`--screen` or the popup's), written into `PICTURES` as `file`. */
async function writePicture(call, page, file) {
  mkdirSync(PICTURES, { recursive: true });
  const url = await call(page, 'coopScreenPicture');
  writeFileSync(join(PICTURES, file), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}

/** Every screen pictured as the game draws it, into `watch-join-<name>-<screen>.png` (`--pictures`). */
async function picture(pair, call, lines, name) {
  for (const page of pair.pages) await call(page, 'coopDrawing', { on: true });
  await pair.run(1);
  for (const [index, page] of pair.pages.entries()) {
    await writePicture(call, page, `watch-join-${name}-${SCREENS[index]}.png`);
  }
  for (const page of pair.pages) await call(page, 'coopDrawing', { on: false });
  lines.push(`pictured every screen, ${name}, in ${PICTURES}`);
}

/** The joiner's popup judged on `screen` (its label), `wave` the party's. Returns the problems. */
function judgePopup(seen, wave, screen, lines) {
  const fits = `${seen.inside ? 'inside the window' : 'past the window\'s edge'}, `
    + `${seen.pressable ? 'its buttons pressable' : 'a button covered'}${seen.touch ? ', by touch' : ''}`;
  lines.push(`the joiner's popup at ${screen}: ${seen.shown ? `"${seen.title}": "${seen.what}"` : 'not shown'}, `
    + `${seen.watch ? 'Spectate offered' : 'no Spectate'}, ${fits}`);
  if (!seen.shown) return [`watch-join: at ${screen} the joiner saw no popup joining a party in a run`];
  const problems = [];
  const at = (what) => `watch-join: at ${screen} ${what}`;
  if (seen.title !== TITLE) problems.push(at(`the popup's title said "${seen.title}"`));
  if (!seen.what.includes(`wave ${wave}`)) problems.push(at(`the popup didn't say the party's wave ${wave}`));
  if (!seen.watch) problems.push(at('the popup offered no Spectate'));
  if (!seen.inside) problems.push(at('the popup lay past the window\'s edge'));
  if (!seen.pressable) problems.push(at('a button of the popup was covered at its middle'));
  if (!seen.fingerHigh) problems.push(at('a button of the popup was under a finger\'s height on touch'));
  return problems;
}

/** The screens the popup is judged on (`src/ui/AGENTS.md`'s), desktops by the mouse, the rest by touch, the phone
 *  held sideways last: Spectate is tapped there. */
const POPUP_SCREENS = [
  { width: 1920, height: 1080, ratio: 1, touch: false },
  { width: 1024, height: 700, ratio: 1, touch: false },
  { width: 1180, height: 820, ratio: 2, touch: true },
  { width: 820, height: 1180, ratio: 2, touch: true },
  { width: 844, height: 390, ratio: 3, touch: true },
];

/** The joiner's popup judged on every screen of `POPUP_SCREENS`, each pictured (`--pictures`). Returns the problems;
 *  leaves the joiner's page on the last, in touch mode. */
async function popupOnEveryScreen(pair, call, lines, { joiner, wave, pictures }) {
  const problems = [];
  for (const { touch, ...screen } of POPUP_SCREENS) {
    const label = `${screen.width}x${screen.height}@${screen.ratio}`;
    await call(joiner, 'coopPopupOn', { screen, touch });
    await pair.resync();
    await call(joiner, 'coopDrawing', { on: true });
    await pair.run(2);
    problems.push(...judgePopup(await call(joiner, 'coopInProgress'), wave, label, lines));
    if (pictures) await writePicture(call, joiner, `watch-join-popup-${label}.png`);
    await call(joiner, 'coopDrawing', { on: false });
  }
  if (pictures) lines.push(`pictured the joiner's popup on every screen, in ${PICTURES}`);
  return problems;
}

/** Each game's view of the watcher once he watches (`seen` by page, the joiner's last). Returns the problems. */
function judgeWatching(seen, watching, tags, lines) {
  const [hostSeen, guestSeen, joinerSeen] = seen;
  const other = each =>
    `out ${each.watcherOut || 'no: in the run'}, ${each.watcherShown ? 'shown' : 'unseen'}, ` +
    `${each.inRun} heroes in the run`;
  lines.push(
    `the joiner spectating: out ${joinerSeen.out || 'no'}, ${watching.spectating ? 'watching' : 'not watching'} ` +
      `slot ${watching.watched}, the watching bar ${watching.bar ? 'up' : 'down'}; on ${tags[0]}'s game ` +
      `${other(hostSeen)}; ` +
      `on ${tags[1]}'s ${other(guestSeen)}`
  );
  const problems = [];
  if (joinerSeen.out !== 'watching')
    problems.push(`watch-join: the joiner's hero was out "${joinerSeen.out}", not watching`);
  if (!watching.spectating || watching.watched < 0) problems.push('watch-join: the joiner watched no partner');
  if (!watching.bar) problems.push('watch-join: the joiner\'s watching bar was down');
  for (const [index, each] of [hostSeen, guestSeen].entries()) {
    if (each.watcherOut !== 'watching' || each.inRun !== 2) {
      problems.push(`watch-join: ${tags[index]}'s game ${WATCH_CANARY} (${other(each)})`);
    }
    if (each.watcherShown) {
      problems.push(`watch-join: ${tags[index]}'s game ${WATCH_CANARY}, showing his hero in the arena`);
    }
    if (each.out)
      problems.push(`watch-join: ${tags[index]} was put out of the run as the joiner watched (${each.out})`);
  }
  return problems;
}

/** The Spectate button judged as it shows on `screen` (its label). Returns the problems. */
function judgeButton(seen, screen, lines) {
  if (!seen.shown) {
    lines.push(`the Spectate button at ${screen}: not shown`);
    return [`watch-join: at ${screen} ${BUTTON_CANARY} after Stay in the village`];
  }
  const by = seen.touch ? 'by touch' : `by the mouse, its key ${seen.keyShown ? 'shown' : 'hidden'}`;
  lines.push(
    `the Spectate button at ${screen}: "${seen.text}", ${seen.inside ? 'inside the window' : 'past its edge'}, ` +
      `${seen.pressable ? 'pressable' : 'covered'}, over ${seen.over.join(', ') || 'nothing'}, ${by}`
  );
  const problems = [];
  const at = (what) => `watch-join: at ${screen} the Spectate button ${what}`;
  if (!seen.inside) problems.push(at('lay past the window\'s edge'));
  if (!seen.pressable) problems.push(at('was covered at its middle'));
  if (seen.over.length) problems.push(at(`lay over ${seen.over.join(', ')}`));
  if (!seen.fingerHigh) problems.push(at('was under a finger\'s height on touch'));
  if (!seen.touch && !seen.keyShown) problems.push(at('said no key with a mouse'));
  return problems;
}

/** The screens the Spectate button is judged and pictured on: the phone the popup ended on, then a desktop. */
const BUTTON_SCREENS = [
  { width: 844, height: 390, ratio: 3, touch: true },
  { width: 1920, height: 1080, ratio: 1, touch: false },
];

/** The Spectate button judged on each of `BUTTON_SCREENS` after Stay in the village, pictured (`--pictures`); with
 *  `canary`, kept hidden on the first. Returns the problems; leaves the joiner's page on the desktop. */
async function buttonOnScreens(pair, call, lines, { joiner, pictures, canary }) {
  const problems = [];
  for (const [index, { touch, ...screen }] of BUTTON_SCREENS.entries()) {
    const label = `${screen.width}x${screen.height}@${screen.ratio}`;
    await call(joiner, 'coopButtonOn', { screen, touch });
    await pair.resync();
    const hidden = canary && index === 0;
    if (hidden) await call(joiner, 'coopHideSpectateButton', { on: true });
    await call(joiner, 'coopDrawing', { on: true });
    await pair.run(2);
    problems.push(...judgeButton(await call(joiner, 'coopSpectateButton'), label, lines));
    if (pictures) await writePicture(call, joiner, `watch-join-button-${label}.png`);
    await call(joiner, 'coopDrawing', { on: false });
    if (hidden) await call(joiner, 'coopHideSpectateButton', { on: false });
  }
  return problems;
}

/** The watcher back to the village, the button there again as the run goes on; then the two leaving the run: every
 *  game in the village by itself, the button gone with the run. */
async function everyoneBack(pair, call, lines, { tags, joiner }) {
  const [host, guest] = pair.pages;
  await call(joiner, 'coopLeaveWatching');
  const left = await waitFor(pair, (states) => states[2].mode === 'menu', STEP_FRAMES);
  await pair.run(SETTLE_FRAMES);
  const again = await call(joiner, 'coopSpectateButton');
  lines.push(
    `the joiner back in the village as the run goes on: the Spectate button ${again.shown ? 'there again' : 'gone'}`
  );
  const problems = again.shown
    ? []
    : ["watch-join: the Spectate button wasn't there again after leaving the watch"];
  await call(host, 'coopLeaveRun');
  const fallen = await waitFor(pair, (states) => states[0].summary, STEP_FRAMES);
  if (fallen.met) await call(host, 'coopSummaryDone');
  await call(guest, 'coopLeaveRun');
  const back = await waitFor(pair, (states) => states.every((state) => state.mode === 'menu'), STEP_FRAMES);
  const states = await pair.run(SETTLE_FRAMES);
  for (const [index, state] of states.entries()) {
    if (state.summary) await call(pair.pages[index], 'coopSummaryDone');
  }
  await pair.run(pair.turnFrames);
  const popup = await call(joiner, 'coopInProgress');
  const after = await call(joiner, 'coopSpectateButton');
  lines.push(
    `the joiner left watching: ${left.met ? 'back in the village' : 'still in the run'}; ` +
      `then the run left by ${tags.join(' and ')}: ` +
      `${back.met ? 'every game back in the village' : 'not every game back'}, ` +
      `the Spectate button ${after.shown ? 'still up' : 'gone'}`
  );
  if (after.shown) problems.push("watch-join: the Spectate button stayed up after the party's run was over");
  if (!left.met) problems.push('watch-join: the joiner leaving the run he watched never got back to the village');
  if (!back.met) problems.push('watch-join: not every game went back to the village after the watched run');
  if (popup.shown) problems.push('watch-join: the popup showed again back in the village');
  const { shown } = await call(joiner, 'coopWatchSeen', { slot: -1 });
  if (!shown) problems.push('watch-join: the joiner\'s own hero stayed hidden back in the village');
  return problems;
}

/**
 * A player joining a pair in the middle of its run (`late`: its name tag, how its page opens and what it joins
 * with), offered the run to watch and watching it. Returns the problems (`canary`: his state never says he watches).
 */
export async function joinsToWatch(pair, call, lines, { tags, late, canary = false, pictures = false }) {
  const [host] = pair.pages;
  await call(host, 'coopHoldRun');
  const running = await waitFor(pair, (states) => states.every((state) => state.mode === 'run'), STEP_FRAMES);
  if (!running.met) return ['watch-join: the run a player joins in the middle of never started on every game'];
  const { wave } = await call(host, 'coopWatchSeen', { slot: -1 });
  const joiner = await late.open();
  const code = await call(host, 'coopCode');
  await call(joiner, 'coopOpen', { ...late.opening, code });
  await pair.add(joiner);
  const everyone = pair.pages.length - 1;
  const inTheRoom = (states) => states[2].status === 'joined' && states.every((state) => state.partners === everyone);
  const joined = await waitFor(pair, inTheRoom, STEP_FRAMES);
  if (!joined.met) return [`watch-join: ${late.tag} was never in the room on every game`];
  await pair.run(SETTLE_FRAMES);
  const problems = await popupOnEveryScreen(pair, call, lines, { joiner, wave, pictures });
  if (problems.length) return problems;
  // (Stay in the village tapped on the phone, the Spectate button then judged where it stands, and pressed by its key)
  await call(joiner, 'coopStay', { touch: true });
  await pair.run(SETTLE_FRAMES);
  problems.push(...await buttonOnScreens(pair, call, lines, { joiner, pictures, canary }));
  if (canary) await call(joiner, 'coopWatchUnsaid', { on: true });
  await call(joiner, 'coopSpectateKey');
  const watches = await waitFor(pair, states => states[2].mode === 'run', STEP_FRAMES);
  if (!watches.met)
    return [...problems, "watch-join: the Spectate button's key pressed, and the joiner never entered the run"];
  const gone = await call(joiner, 'coopSpectateButton');
  if (gone.shown) problems.push('watch-join: the Spectate button stayed up while the joiner watched');
  await pair.run(SETTLE_FRAMES);
  const slot = (await pair.run(1))[2].slot;
  const seen = await Promise.all(pair.pages.map((page) => call(page, 'coopWatchSeen', { slot })));
  const watching = await call(joiner, 'coopWatching');
  problems.push(...judgeWatching(seen, watching, tags, lines));
  if (pictures) await picture(pair, call, lines, 'spectating');
  if (canary) await call(joiner, 'coopWatchUnsaid', { on: false });
  problems.push(...await everyoneBack(pair, call, lines, { tags, joiner }));
  if (!canary) return problems;
  return plantsCaught(problems, lines, [
    { name: WATCH_CANARY, what: 'the watcher\'s state never saying he watches' },
    { name: BUTTON_CANARY, what: 'the Spectate button hidden after Stay in the village' },
  ]);
}

/** Each of `planted` looked for in `problems`: a line for each, the problems it explains taken out, and a problem for
 *  each that went unseen. */
function plantsCaught(problems, lines, planted) {
  let rest = problems;
  for (const { name, what } of planted) {
    const caught = rest.some((problem) => problem.includes(name));
    lines.push(`canary: ${what} ${caught ? 'caught' : 'missed'}`);
    rest = caught ? rest.filter((problem) => !problem.includes(name)) : [...rest, `canary missed: ${what} went unseen`];
  }
  return rest;
}
