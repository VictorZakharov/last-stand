// `lab invite`'s part on the chat between the player and the agent (#923, src/dev/agentChat.ts), after what the owner
// draws and before the kick (inviteCheck.mjs):
//   let in, the chat shows in the solo game (no co-op session), its prompt the agent's, the game's note saying so;
//   a line said by the keyboard (Enter, typed, Enter) reaches the agent's link (`hear`) as it was typed;
//   a line said by touch (a finger's tap turning touch mode on, the chat button, typed, Send) reaches it too;
//   a message of two lines (a line break typed, as Shift+Enter types one, then Enter) reaches it as two lines, and
//     is drawn on two (from play: "we need multiline support for this");
//   a long answer with a path in it is drawn wrapped, every line holding its words and inside the chat: a word
//     wider than its line squeezes the line's words across it (from play: "we need to fix this weird font");
//   the agent's answer (`say`, `more`) shows under its name with "more in the session"; one over the chat's limit is
//     refused, saying the limit;
//   the game frozen, the chat's lines drawn as before after a full screen and back (none left stretched from the
//     full screen's ratio, from play: "we need to fix this weird font", after going full screen and back);
//   kicked, the chat is hidden and its lines gone (`chatEnded`, after inviteCheck.mjs's `kicked`).
// The canary types the keyboard's line with the box never opened, and has the answer said as the game's own word in
// place of the agent's: the check must say the first never reached the session and the second isn't the agent's.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { callPage } from './inviteCheck.mjs';
import { FULL, screenShot, screenTo } from './inviteDraw.mjs';

/** the lines the player says, and the agent's answer */
const KEYED = 'can you see the roof I drew on?';
const TAPPED = 'and this one, from the phone';
const ANSWER = 'Yes: the thatch is thinned there.';
const MORE = 'more in the session';
/** how long a line said is given to reach the agent's link (ms) */
const HEARD_MS = 3000;
/** the game's chat's limit (`CHAT.most` in src/data/balance.ts), and an answer past it */
const CHAT_MOST = 200;
const TOO_LONG = 'x'.repeat(CHAT_MOST + 1);
/** a message of two lines, and a long answer as an agent writes one, a path in it */
const TWO_LINES = 'first line\nand a second';
const LONG_ANSWER = 'Found it: tools/lab/page/trialSpots.ts and src/world/trials/wallGhost.ts both draw the rock '
  + 'foot, and the blink comes from the ghost.';
/** drawn frames let pass after the screen is put back, for the texts painted again at its ratio */
const SETTLED_FRAMES = 6;
/** a line typed longer than the box is wide (the owner's, cut off at the box's edge) */
const LONG_TYPED = 'but I moved the cam back and forth and the strip at the foot of the rock blinked each time, '
  + 'on both sides of the arch';
/** how much taller than a one-line line a two-line one is drawn, at least */
const TWO_TALL = 1.6;
/** css px a drawn line may stand past what holds it */
const EDGE_SLACK = 1;
/** a line said into the chat faded through a full screen and back */
const FADED_LINE = 'Back from full screen: this line and those before it are laid to the chat\'s width.';
/** frames stepped at a time while the chat goes quiet, the most of them, and those let pass for its fade (0.8 s) */
const QUIET_STEP = 60;
const QUIET_MOST = 3600;
const FADE_FRAMES = 60;

const page = (game, fn, args) => callPage(game.page, 'inviteChat', fn, args);

/** The lines the agent's link hears within `HEARD_MS`, the game's frames run meanwhile. */
async function heard(game, link) {
  return game.whileStepping(link.hear(HEARD_MS));
}

/** A line said by the keyboard: Enter opening the box (by the game's next frame), the line typed, its form sent as
 *  Enter in it sends it. With `opened` false (the canary) the box is never opened first. */
async function sayByKeys(game, text, opened) {
  if (opened) await page(game, 'chatOpenByKey');
  await page(game, 'chatType', { text });
  await page(game, 'chatSubmit');
  await game.step(2);
}

/** A line said by touch: touch mode on by a tap, the chat button tapped, the line typed (pictured, under `dir`), Send
 *  tapped; then a mouse's click back. Returns the chat's state as touch mode showed it. */
async function sayByTouch(game, text, dir) {
  await page(game, 'chatPointer', { touch: true });
  await game.step(2);
  const touch = await page(game, 'chatState');
  await page(game, 'chatTap', { what: 'button' });
  await game.step(2);
  await page(game, 'chatType', { text });
  await game.picture(dir, '3c-chat-touch');
  await page(game, 'chatTap', { what: 'send' });
  await game.step(2);
  await page(game, 'chatPointer', { touch: false });
  await game.step(2);
  return touch;
}

/** The chat open in the solo game, a line each way by the keyboard and by touch, an answer too long refused. */
export async function chattedWithTheAgent(game, found, link, dir) {
  const open = await page(game, 'chatState');
  const note = open.lines.find((line) => line.kind.includes('note'))?.text ?? 'none';
  found.say(`the chat with the agent: ${open.shown ? 'shown' : 'NOT shown'} in a solo game (co-op ${open.session}), `
    + `its prompt "${open.prompt}", the game's note "${note}"`);
  found.expect(open.shown && open.session === 'off', 'the chat isn\'t shown in the solo game with an agent joined');
  found.expect(open.prompt === 'Say to the agent…', `the chat's prompt is "${open.prompt}"`);

  // (said with the game frozen, as the owner may well freeze it to show a thing: the chat is stepped all the same)
  const wasFrozen = Boolean((await game.whileStepping(link.step('look'))).time?.frozen);
  await game.whileStepping(link.step('set', { values: { freeze: true } }));
  await sayByKeys(game, KEYED, !found.canary);
  const keyed = await heard(game, link);
  await game.whileStepping(link.step('set', { values: { freeze: wasFrozen } }));
  const afterKeys = await page(game, 'chatState');
  const keyedTexts = JSON.stringify(keyed.map((line) => line.text));
  found.say(`a line said by the keyboard, the game frozen: the agent heard ${keyedTexts} `
    + `(the box ${afterKeys.open ? 'open' : 'shut'}, its field ${afterKeys.focused ? '' : 'not '}focused, `
    + `the menu ${afterKeys.menuOpen ? 'up' : 'down'}, ${afterKeys.kept} lines kept)`);
  found.expect(keyed.length === 1 && keyed[0].text === KEYED, 'the line said by the keyboard never reached the agent',
    'unheard');

  await longTypedWhole(game, found, link, dir);
  await saidOnTwoLines(game, found, link);

  const touch = await sayByTouch(game, TAPPED, dir);
  const tapped = await heard(game, link);
  found.say(`by touch: the chat button ${touch.button ? 'shown' : 'NOT shown'} (touch mode ${touch.touch}), the agent `
    + `heard ${JSON.stringify(tapped.map((line) => line.text))}`);
  found.expect(touch.touch && touch.button, 'touch mode showed no chat button');
  found.expect(tapped.length === 1 && tapped[0].text === TAPPED, 'the line said by touch never reached the agent');

  if (found.canary) await page(game, 'chatCanaryNote', { text: ANSWER });
  else await game.whileStepping(link.step('say', { text: ANSWER, more: true }));
  const answered = await page(game, 'chatState');
  const last = answered.lines.at(-1) ?? { kind: '', name: '', text: '', tag: '' };
  found.say(`the agent's answer shows as "${last.name} ${last.text} ${last.tag}" (${last.kind})`);
  const asAgent = last.kind.includes('aside') && last.name === 'Agent:' && last.text === ANSWER;
  found.expect(asAgent, `the agent's answer shows as "${last.name} ${last.text}"`, 'unnamed');
  found.expect(found.canary || last.tag === `(${MORE})`, `the answer's word after it is "${last.tag}"`);
  const mine = answered.lines.filter((line) => line.kind === 'chat-line').map((line) => line.text);
  found.expect(mine.includes(KEYED) || found.canary, 'the player\'s own line isn\'t in his chat');

  const refused = await game.whileStepping(link.step('say', { text: TOO_LONG })).catch((error) => error.message);
  found.say(`an answer of ${TOO_LONG.length} characters: "${refused}"`);
  found.expect(/chat holds 200/.test(String(refused)), 'an answer over the chat\'s limit wasn\'t refused saying it');
  await longAnswerWhole(game, found, link);
  await game.picture(dir, '3c-chat');
  await chatThroughFullScreen(game, found, link, dir);
  await fadedThroughFullScreen(game, found, link);
}

/** A line typed longer than the box is wide, shown whole: the box grows to wrap it, as tall as two lines at least
 *  and no wider than its form; then sent by Enter. */
async function longTypedWhole(game, found, link, dir) {
  await page(game, 'chatOpenByKey');
  await page(game, 'chatType', { text: 'short' });
  await game.step(2);
  const short = await page(game, 'chatFieldDrawn');
  await page(game, 'chatFieldCleared');
  await page(game, 'chatType', { text: LONG_TYPED });
  await game.step(2);
  const long = await page(game, 'chatFieldDrawn');
  await game.picture(dir, '3b-chat-long-typed');
  found.say(`a line typed longer than the box: the box drawn ${long.height.toFixed(1)} px tall (one line's: `
    + `${short.height.toFixed(1)}), its right edge at ${long.right.toFixed(1)} (the form's at `
    + `${long.formRight.toFixed(1)})`);
  const grown = long.height >= short.height + (short.height - 2) * (TWO_TALL - 1);
  found.expect(grown, 'a line typed longer than the box is cut off: the box doesn\'t grow to wrap it');
  found.expect(long.right <= long.formRight + EDGE_SLACK, 'the box grew wider than its form');
  await page(game, 'chatEnter');
  await game.step(2);
  const said = await heard(game, link);
  found.expect(said.length === 1 && said[0].text === LONG_TYPED, 'the long line typed didn\'t reach the agent whole');
}

/** A message of two lines typed (its line break put in as Shift+Enter puts one) and sent by Enter: heard as two
 *  lines, drawn on two. */
async function saidOnTwoLines(game, found, link) {
  await page(game, 'chatOpenByKey');
  const [first, second] = TWO_LINES.split('\n');
  await page(game, 'chatType', { text: `${first}\n${second}` });
  await page(game, 'chatEnter');
  await game.step(2);
  const twice = await heard(game, link);
  const drawn = await page(game, 'chatDrawn');
  const mine = drawn.lines.find((line) => line.text.includes(first));
  const others = drawn.lines.filter((line) => line !== mine).map((line) => line.height);
  const one = others.length ? { height: Math.min(...others) } : null;
  found.say(
    `a message of two lines sent by Enter: the agent heard ${JSON.stringify(twice.map(line => line.text))}, ` +
      `drawn ${mine ? mine.height.toFixed(1) : 'nowhere'} px tall (a line of one: ${one?.height.toFixed(1)})`
  );
  found.expect(
    twice.length === 1 && twice[0].text === TWO_LINES,
    "a message of two lines didn't reach the agent as one"
  );
  const tall = Boolean(mine && one && mine.height >= one.height * TWO_TALL);
  found.expect(tall, 'a message of two lines isn\'t drawn on two');
}

/** A long answer, a path in it, drawn wrapped: every line as wide as its words at least, inside the chat, laid no
 *  wider than its box. Said into the chat gone quiet, its lines faded out, as the owner's squeezed line came: the
 *  log comes back from opacity 0, unseen the frame the line is laid out. */
async function longAnswerWhole(game, found, link) {
  await quietened(game, found, 'before the long answer');
  await game.whileStepping(link.step('say', { text: LONG_ANSWER }));
  await game.step(2);
  const drawn = await page(game, 'chatDrawn');
  const line = drawn.lines.find(each => each.text.includes('trialSpots'));
  found.say(
    `a long answer: drawn ${
      line
        ? `${line.width.toFixed(1)} px wide (its words at least ` +
          `${line.least.toFixed(1)}), ${line.height.toFixed(1)} tall, its right edge at ${line.right.toFixed(1)}`
        : 'nowhere'
    } ` + `(the chat's at ${drawn.logRight.toFixed(1)})`
  );
  found.expect(Boolean(line), "the long answer isn't drawn");
  if (!line) return;
  found.expect(line.least <= line.width + EDGE_SLACK, `the long answer's words are squeezed: they take `
    + `${line.least.toFixed(1)} px, drawn in ${line.width.toFixed(1)}`);
  found.expect(line.right <= drawn.logRight + EDGE_SLACK, 'the long answer stands past the chat\'s edge');
  await laidInside(game, found, 'the long answer said');
}

/** Frames stepped till the chat reads quiet, its lines faded out (from play, the agent's line came into a chat
 *  quiet since the join's note): stepped by a count, the chat's clock was the browser's own, and the line came
 *  into a chat never faded, so the check passed with the fault in. */
async function quietened(game, found, when) {
  let stepped = 0;
  while (stepped < QUIET_MOST && !(await page(game, 'chatQuiet'))) {
    await game.step(QUIET_STEP);
    stepped += QUIET_STEP;
  }
  await game.step(FADE_FRAMES);
  const quiet = await page(game, 'chatQuiet');
  found.say(`${when}: the chat ${quiet ? 'quiet, its lines faded' : 'never went quiet'} (${stepped} frames)`);
  found.expect(quiet, `${when}: the chat never went quiet in ${QUIET_MOST} frames`);
}

/** Every drawn line laid no wider than its box's inside: its words are drawn across the box, so one laid wider is
 *  drawn squeezed (from play, the agent's line squeezed in the shut chat; its widest word fitted, so the reading of
 *  the words' least width passed it). */
async function laidInside(game, found, when, unseenToo = false) {
  const { open, lines: all } = await page(game, 'chatLaid');
  const lines = all.filter((line) => unseenToo || line.seen);
  const squeezed = lines.filter((line) => line.laid > line.inside + EDGE_SLACK);
  const widest = lines.reduce((most, line) => Math.max(most, line.laid - line.inside), -Infinity);
  found.say(`${when}, the chat ${open ? 'open' : 'shut'}: ${squeezed.length} of ${lines.length} lines laid wider `
    + `than their box (at most ${widest.toFixed(1)} px over)`);
  found.expect(!squeezed.length, `${when}: chat lines laid wider than their box, drawn squeezed: `
    + JSON.stringify(squeezed));
}

/** The chat's lines read, the page put on a full screen and back, and read again, the game frozen: each line
 *  drawn in the same box, as wide as its words at least (from play, the agent's line drawn squeezed across its box). */
async function chatThroughFullScreen(game, found, link, dir) {
  const wasFrozen = Boolean((await game.whileStepping(link.step('look'))).time?.frozen);
  await game.whileStepping(link.step('set', { values: { freeze: true } }));
  const was = await callPage(game.page, 'inviteDraw', 'screenNow');
  const before = await page(game, 'chatDrawn');
  const cdp = await game.page.context().newCDPSession(game.page);
  game.page.once('close', () => cdp.detach().catch(() => {}));
  await screenTo(game, cdp, FULL);
  await screenTo(game, cdp, was);
  await game.step(SETTLED_FRAMES, true);
  const after = await page(game, 'chatDrawn');
  writeFileSync(join(dir, '3d-chat-after-full-screen.png'), Buffer.from(await screenShot(game), 'base64'));
  await game.whileStepping(link.step('set', { values: { freeze: wasFrozen } }));
  const moved = after.lines.filter((line, at) => !sameBox(line, before.lines[at]));
  const squeezed = after.lines.filter((line) => line.least > line.width + EDGE_SLACK);
  found.say(`the chat through a full screen and back: ${moved.length} of ${after.lines.length} lines drawn `
    + `elsewhere, ${squeezed.length} squeezed`);
  found.expect(after.lines.length === before.lines.length && !moved.length,
    `the chat's lines are drawn elsewhere after a full screen and back: ${JSON.stringify(moved)}`);
  found.expect(!squeezed.length, `a chat line is drawn squeezed after a full screen and back: `
    + JSON.stringify(squeezed));
  await laidInside(game, found, 'after a full screen and back');
}

/** The chat gone quiet and faded out, the page put on a full screen and back while it is, then a line said: every
 *  line laid no wider than its box (from play, the agent's line squeezed in the shut chat, after a full screen
 *  and back: a layout the faded log was skipped in, its lines laid for the other screen). */
async function fadedThroughFullScreen(game, found, link) {
  await quietened(game, found, 'before the full screen');
  const was = await callPage(game.page, 'inviteDraw', 'screenNow');
  const cdp = await game.page.context().newCDPSession(game.page);
  game.page.once('close', () => cdp.detach().catch(() => {}));
  await screenTo(game, cdp, FULL);
  await game.step(SETTLED_FRAMES, true);
  await screenTo(game, cdp, was);
  await game.step(SETTLED_FRAMES, true);
  await laidInside(game, found, 'faded through a full screen and back, still faded', true);
  await game.whileStepping(link.step('say', { text: FADED_LINE }));
  await game.step(SETTLED_FRAMES, true);
  await laidInside(game, found, 'faded through a full screen and back, a line said');
}

/** Two lines' boxes the same, within a hair. */
function sameBox(line, other) {
  if (!other) return false;
  const near = (a, b) => Math.abs(a - b) <= EDGE_SLACK;
  return near(line.width, other.width) && near(line.height, other.height) && near(line.right, other.right)
    && near(line.top, other.top);
}

/** After the kick: the chat hidden, its lines gone. */
export async function chatEnded(game, found) {
  // (the chat is shown or hidden by the game's frame: the kick's link may end before one has run)
  await game.step(2);
  const state = await page(game, 'chatState');
  found.say(`after the kick: the chat ${state.shown ? 'still shown' : 'hidden'}, ${state.kept} lines kept`);
  found.expect(!state.shown && state.kept === 0 && state.lines.length === 0, 'the chat outlived the agent');
}
