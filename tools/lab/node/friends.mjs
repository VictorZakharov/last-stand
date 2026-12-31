// `lab friends`: co-op's friends end to end (#676, part 2), three games against a saves service and a co-op relay of
// the lab's own (server/saves, server/relay, started on localhost for the page's origin), every step the pages' own
// clicks and typing. The command's page is Brannoch, two partners' pages Ysolde and Pell; each makes a cloud save
// account with its own passkey (a virtual authenticator in its browser), then:
//   Ysolde types Brannoch's friend code and sends a request: Brannoch's tab shows it (its badge too) and Ysolde isn't
//     his friend until he accepts it from its row; then both list each other. Pell asks Brannoch, accepted.
//   Brannoch opens a private room, friends allowed: Ysolde's list shows him online in it with Join, which takes her in.
//   In the room, its right column lists Brannoch's friends: Ysolde in this room, Pell online with Invite; one click
//     invites Pell (Invited after, the list the same height): Pell's game shows the toast, whose Join takes him in.
//   Ysolde appears offline and comes back: Brannoch, in the village, is told by a toast, whose Invite opens a room
//     for friends and invites her, the invite in her Friends tab's box of its own; she flickers again, unsaid.
//   All leave; Brannoch opens a private room kept from friends: Ysolde's list shows him in a room with no Join.
// `--canary` starts the saves service with the faults it must catch: a request counted as a friendship before it's
// accepted, and a room kept from friends shown to them; and each page lays a room's cards out as they were before
// Victor's review of #700 (a narrow card's class name run on over the stats' labels), which the text check of each
// picture must find; and the friends' rows' button slots sized by what they hold and the note's and the badge's room
// let go, which the columns' check and the shift's must find; and Brannoch's game forgets who it told of as come
// online, so Ysolde's flicker is told again, which must be found; and his room shows no friends in its column, which
// must be found. Pictures of each step in `out/friends/<screen>/`, each
// checked for text over other text and for the lists' columns.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { labError } from './errors.mjs';
import { OUT } from './paths.mjs';
import { startSavesService } from './savesService.mjs';

/** how long a step is given to come about (ms of the browser's own time: the services' answers come in it) */
const STEP_MS = 30000;
/** how often a waited-for step is read again (ms), and the game frames run between reads */
const READ_MS = 400;
const FRAMES_A_READ = 2;
/** the relay holds a dropped peer this long here (ms) */
const GRACE_MS = 400;
/** how long a picture waits for the dialog's fade in to end (ms of the browser's clock) */
const FADE_MS = 500;
/** the third player's name tag: as long as a tag may be (`TAG_MAX`, 16), so every row's columns are checked against a
 *  long name too (from Victor on the rows' alignment) */
const PELL = 'Pellinore Ashval';
const NAMES = ['Brannoch', 'Ysolde', PELL];
const ROOM = { kind: 'private', name: 'Crypt run', password: '', max: 4 };
/** the virtual passkey each page's browser has (as `lab cloud`'s devices: cloudDevice.mjs) */
const AUTHENTICATOR = {
  protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true,
  automaticPresenceSimulation: true,
};

/** One of the games: its page, its player's name, and its calls into page/friends.ts and page/rooms.ts. */
class Game {
  constructor(page, name) {
    this.page = page;
    this.name = name;
  }

  async call(fn, args = {}) {
    const module = fn.startsWith('rooms') ? 'rooms' : fn.startsWith('inspect') ? 'friendsInspect' : 'friends';
    try {
      return await this.page.evaluate(async ([module, fn, args]) => {
        const page = await import(`/tools/lab/page/${module}.ts`);
        return page[fn](window.__lab, args);
      }, [module, fn, args]);
    } catch (error) {
      throw labError(`friends: ${this.name}: ${fn}: ${error.message}`);
    }
  }

  state() {
    return this.call('friendsState');
  }
}

/** The run's findings: lines, problems, and the canary's faults seen. */
class Findings {
  constructor(canary) {
    this.canary = canary;
    this.lines = [];
    this.problems = [];
    this.faultsSeen = new Set();
    /** the pictures whose text was checked */
    this.checked = new Set();
  }

  say(line) {
    this.lines.push(line);
  }

  /** `problem` noted unless `fine`; with a canary, a problem of one of its faults is the fault seen. */
  expect(fine, problem, fault = null) {
    if (fine) return;
    if (this.canary && fault) this.faultsSeen.add(fault);
    else this.problems.push(`friends: ${problem}`);
  }
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Every game read, frames run and the friends asked for between reads, until `done(...states)`; throws saying `what`
 *  if it never comes. Returns the last states. */
async function until(games, done, what) {
  const start = Date.now();
  for (;;) {
    const states = await Promise.all(games.map((game) => game.state()));
    if (done(...states)) return states;
    if (Date.now() - start > STEP_MS) {
      const said = states.map(
        (s, i) =>
          `${games[i].name}: ${s.session}${s.open ? ', dialog open' : ''}, invites ${
            s.invites.join(', ') || 'none'
          }, rows ${
            s.rows.map(r => `${r.section}/${r.name}[${r.acts.join(',')}]`).join(' ') || 'none'
          }${s.note ? `, "${s.note}"` : ''}`
      );
      throw labError(`friends: ${what} (${said.join('; ')})`);
    }
    await pause(READ_MS);
    await Promise.all(games.map(async (game) => {
      await game.call('roomsStep', { frames: FRAMES_A_READ });
      await game.call('friendsRefresh');
    }));
  }
}

/** the frames the engine takes to lay out a dialog rendered afresh, before what it draws is read */
const LAYOUT_FRAMES = 3;

/** Where `game`'s Friends tab's parts stand once the engine has laid out its last render: read at once, the tabs a
 *  render had just made were where the frame before had them. */
async function laidOut(game) {
  await game.call('roomsStep', { frames: LAYOUT_FRAMES });
  return game.call('friendsLayout');
}

/** Nothing on the Friends tab moved as a request came and went (Victor: "avoiding layout shift is one of key
 *  concepts behind good UX"): the asked one's tabs as its badge came, the asker's own code's line as its note did. */
async function nothingShifted(asked, asker, askedBefore, askerBefore, found) {
  const [askedAfter, askerAfter] = [await laidOut(asked), await laidOut(asker)];
  const tabsMoved = askedBefore.tabs.some((left, i) => Math.abs(left - askedAfter.tabs[i]) > 0.5);
  const lineMoved = Math.abs(askerBefore.meTop - askerAfter.meTop) > 0.5;
  found.say(
    `as the request came: ${asked.name}'s tabs ${tabsMoved ? 'moved' : 'stayed'}, ` +
      `${asker.name}'s own code ` +
      `${lineMoved ? `moved ${(askerAfter.meTop - askerBefore.meTop).toFixed(1)} px` : 'stayed'}`
  );
  found.expect(!tabsMoved, `${asked.name}'s tabs moved as the Friends tab's count came`, 'layoutShift');
  found.expect(!lineMoved, `${asker.name}'s own code's line moved as the request's note came`, 'layoutShift');
}

/** A row of `state` by its section and name. */
const rowOf = (state, section, name) => state.rows.find((r) => r.section === section && r.name === name);

/** A picture of a game's screen, as the player sees it, kept under `dir`, and its text checked: none drawn over other
 *  text in a room's cards, the friends' rows or the invite's banner (`textOverlap` the canary's fault). */
async function picture(game, dir, name, found) {
  await game.call('roomsStep', { frames: 3 });
  await pause(FADE_MS);
  const over = await game.call('friendsTextOver', { where: `${game.name}'s ${name}` });
  if (over.length) found.say(`text over text: ${over.join('; ')}`);
  for (const problem of over) found.expect(false, problem, 'textOverlap');
  const loose = await game.call('friendsColumns', { where: `${game.name}'s ${name}` });
  if (loose.length) found.say(`columns apart: ${loose.join('; ')}`);
  for (const problem of loose) found.expect(false, problem, 'columns');
  found.checked.add(name);
  const cdp = await game.page.context().newCDPSession(game.page);
  try {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(dir, `${name}.png`), Buffer.from(data, 'base64'));
  } finally {
    await cdp.detach();
  }
}

/** `page` given the virtual passkey and put on `screen`, through the DevTools protocol (the session kept open: what
 *  it sets lasts as long as it does). */
async function prepare(page, screen) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: AUTHENTICATOR });
  if (screen) {
    await cdp.send('Emulation.setDeviceMetricsOverride',
      { width: screen.width, height: screen.height, deviceScaleFactor: screen.ratio, mobile: false });
  }
  page.once('close', () => cdp.detach().catch(() => {}));
}

/** Each game pointed at the services, its name tag kept, signed up: their friend codes by name. */
async function signUpAll(games, relayUrl, savesUrl) {
  const codes = {};
  for (const game of games) {
    await game.call('friendsUse', { server: relayUrl.replace(/^http/, 'ws'), saves: savesUrl, tag: game.name });
    codes[game.name] = await game.call('friendsSignUp');
    if (!/^[0-9A-Z]{8}$/.test(codes[game.name]))
      throw labError(`friends: ${game.name} has no friend code after signing up`);
  }
  return codes;
}

/** keys the game takes in the village (walk, the bag, the map, use), typed into the field first: none may reach it */
const HOTKEYS = 'WASDIME';

/** The friends asked for again, as every 8 s with the tab open, so the dialog is written afresh, and a frame run. */
async function rendered(game) {
  await game.call('friendsRefresh');
  await game.call('roomsStep', { frames: 2 });
}

/** `game`'s friend code field read after `what`: it must hold `want` (`focused`: and keep the focus). A field emptied
 *  is the canary's fault. */
async function fieldHolds(game, found, what, want, focused) {
  const typing = await game.call('friendsTyping');
  found.say(`${what}: the field holds "${typing.value}"${typing.focused ? ', focused' : ''}`);
  found.expect(
    typing.value === want,
    `${what}, the friend code field holds "${typing.value}", not "${want}"`,
    'typedLost'
  );
  if (focused) found.expect(typing.focused, `${what}, the friend code field lost the focus`, 'typedLost');
  return typing;
}

/**
 * `game` types `code` into the Friends tab's field with the browser's own keyboard, a player's way (from play: what was
 * typed there "deletes itself"): the village's keys first, which the game mustn't hear, then half the code, the dialog
 * written afresh, a click away and back, the dialog written afresh again, the rest typed, and Enter. The field must
 * keep its text and focus through it all, and empty once the request is sent.
 */
async function typeCode(game, code, found, dir) {
  const shown = `${code.slice(0, 4)}-${code.slice(4)}`;
  await game.call('friendsClickCode', { select: true });
  await game.page.keyboard.type(HOTKEYS);
  const hotkeys = await fieldHolds(game, found, 'the village\'s keys typed', HOTKEYS, true);
  await game.call('roomsStep', { frames: 3 });
  const after = await game.call('friendsTyping');
  const heard = [...hotkeys.keysHeard, ...after.opened];
  found.say(`the game heard of them: ${heard.join(', ') || 'nothing'}`);
  found.expect(!heard.length, `keys typed in the friend code field reached the game: ${heard.join(', ')}`);
  await game.call('friendsClickCode', { select: true });
  await game.page.keyboard.type(shown.slice(0, 5));
  await rendered(game);
  await fieldHolds(game, found, 'half typed and the dialog written afresh', shown.slice(0, 5), true);
  await game.call('friendsClickAside');
  await rendered(game);
  await fieldHolds(game, found, 'clicked away and written afresh', shown.slice(0, 5), false);
  if (found.canary) {
    // (the fault seen: taken out, and the field's text put back so the run goes on)
    await game.call('friendsUnplantTypedLost');
    await game.call('friendsClickCode', { select: true });
    await game.page.keyboard.type(shown.slice(0, 5));
  } else {
    await game.call('friendsClickCode');
  }
  await game.page.keyboard.type(shown.slice(5));
  await rendered(game);
  const typed = await fieldHolds(game, found, 'the rest typed and written afresh', shown, true);
  if (typed.value !== shown) {
    // (sent as it stands, the request would only be refused: the run stops here, saying what the field lost)
    throw labError(`friends: ${game.name}'s typed code was lost (${found.problems.join('; ')})`);
  }
  await picture(game, dir, '1b-code-typed', found);
  await game.page.keyboard.press('Enter');
  const [sent] = await until([game], (state) => state.note.startsWith('Request sent'),
    `${game.name}'s Enter never sent the request`);
  await fieldHolds(game, found, 'sent by Enter', '', false);
  found.say(`sent by Enter: "${sent.note}"`);
  await picture(game, dir, '1c-request-sent', found);
}

/**
 * `game` asks by `code` on touch, as a phone's keyboard types (from play: a friend's code couldn't be typed on a
 * phone): the field tapped by a finger, its first half begun as the keyboard's word in the making, the friends told
 * afresh as the Friends tab's refresh tells them every 8 s, the word committed and the rest typed, and Send request
 * tapped. Through the refresh the field must stay the one typed in, focused, its word still being made: a field
 * written afresh in its place had closed the phone's keyboard and lost its word.
 */
async function tapCode(game, code, found, dir) {
  const shown = `${code.slice(0, 4)}-${code.slice(4)}`;
  const word = shown.slice(0, 4);
  const tapped = await game.call('friendsTapCode', { word });
  found.say(`a finger's tap on the friend code field: ${tapped.focused ? 'focused it' : 'left it unfocused'}`);
  found.expect(tapped.focused, 'a finger\'s tap on the friend code field doesn\'t focus it: a phone types nowhere');
  if (found.canary) await game.call('friendsPlantRewritten', true);
  await rendered(game);
  if (found.canary) await game.call('friendsPlantRewritten', false);
  const kept = await game.call('friendsPhoneTyping');
  found.say(`the friends told afresh with "${word}" half made by a phone's keyboard: `
    + `${kept.same ? 'the same field' : 'a field written afresh'}, ${kept.focused ? 'focused' : 'unfocused'}, `
    + `its word ${kept.composing ? 'still being made' : 'ended'}, the focus lost ${kept.focusLost} times, `
    + `"${kept.value}" with the caret at ${kept.caret}`);
  const caretKept = kept.value === word && kept.caret === word.length;
  found.expect(caretKept, `the friends told afresh moved what a phone typed: "${kept.value}", its caret at `
    + `${kept.caret}, not "${word}" with the caret at its end`, 'phoneTypingLost');
  const phoneLost = !kept.same || !kept.focused || !kept.composing || kept.focusLost > 0;
  found.expect(!phoneLost, 'the friends told afresh took the field a phone typed in away: its keyboard closes and '
    + 'its word is lost', 'phoneTypingLost');
  await game.call('friendsPhoneCommit', { word, rest: shown.slice(4) });
  await rendered(game);
  const typed = await fieldHolds(game, found, 'the word committed, the rest typed and written afresh', shown, true);
  if (typed.value !== shown && found.canary) {
    // (the fault seen: the code put back whole, so the run goes on)
    await game.call('friendsPutCode', { text: shown });
    await fieldHolds(game, found, 'the canary\'s fault seen, the code put back', shown, true);
  } else if (typed.value !== shown) {
    // (sent as it stands, the request would only be refused: the run stops here, saying what the field lost)
    throw labError(`friends: ${game.name}'s code typed by a phone was lost (${found.problems.join('; ')})`);
  }
  const after = await game.call('friendsPhoneTyping');
  found.say(`the code typed by a phone and the friends told afresh: its caret at ${after.caret}`);
  found.expect(after.caret === shown.length, `the friends told afresh moved the caret of a code typed by a phone to `
    + `${after.caret}, not its end`, 'phoneTypingLost');
  await picture(game, dir, '1d-code-tapped', found);
  await game.call('friendsTapSend');
  await until(
    [game],
    state => state.note.startsWith('Request sent'),
    `${game.name}'s tapped Send request sent nothing`
  );
  await fieldHolds(game, found, 'sent by a tap', '', false);
}

/** Ysolde asks Brannoch by his code; he sees it and accepts it; Pell asks too and is accepted. */
async function befriend(games, codes, found, dir) {
  const [brannoch, ysolde, pell] = games;
  for (const game of games) await game.call('friendsOpenTab');
  await picture(brannoch, dir, '1-friends', found);
  const [askedBefore, askingBefore] = [await laidOut(brannoch), await laidOut(ysolde)];
  await typeCode(ysolde, codes.Brannoch, found, dir);
  const [asked, asking] = await until([brannoch, ysolde], (b) => rowOf(b, 'Requests', 'Ysolde'),
    'Brannoch never saw Ysolde\'s request');
  found.say(`Ysolde asked by code: Brannoch's tab shows her request (badge ${asked.badge}); her note "${asking.note}"`);
  found.expect(asked.badge === 1, `Brannoch's Friends tab's badge says ${asked.badge} with a request waiting`);
  found.expect(Boolean(rowOf(asking, 'Sent', 'Brannoch')), 'Ysolde\'s tab doesn\'t list her request as sent');
  const early = asking.service.some((f) => f.name === 'Brannoch');
  found.expect(!early, 'Ysolde lists Brannoch as a friend before he accepted', 'oneWay');
  await nothingShifted(brannoch, ysolde, askedBefore, askingBefore, found);
  await picture(brannoch, dir, '2-request', found);
  await brannoch.call('friendsAct', { name: 'Ysolde', act: 'accept' });
  await until([brannoch, ysolde], (b, y) => rowOf(b, 'Online', 'Ysolde') && rowOf(y, 'Online', 'Brannoch'),
    'Brannoch and Ysolde never listed each other online');
  found.say('accepted: both list each other, online');
  const [listed] = await until([brannoch], (b) => rowOf(b, 'Online', 'Ysolde'), 'Brannoch\'s list lost Ysolde');
  const acts = rowOf(listed, 'Online', 'Ysolde').acts;
  found.say(`Brannoch's row of Ysolde, online in no room: ${acts.join(', ')}`);
  found.expect(acts.includes('invite'), 'an online friend\'s row has no Invite (from Kenneth: "option to invite")');
  await tapCode(pell, codes.Brannoch, found, dir);
  await until([brannoch], (b) => rowOf(b, 'Requests', PELL), 'Brannoch never saw Pell\'s request');
  await brannoch.call('friendsAct', { name: PELL, act: 'accept' });
  await until([brannoch, pell], (b, p) => rowOf(b, 'Online', PELL) && rowOf(p, 'Online', 'Brannoch'),
    'Brannoch and Pell never listed each other');
  found.say('Pell asked and was accepted');
  // (Pell and Ysolde become friends in the room, from the inspect window: `befriendInRoom`)
}

/** the game frames that see a toast's word out after a press (3.5 s) and its fade, at the lab's 60 a second */
const SAID_FRAMES = 300;

/** Ysolde appears offline and comes back: Brannoch's game hears she went (`went`), then she came (`came`). */
async function flicker(brannoch, ysolde) {
  const isOnline = (b) => b.service.find((f) => f.name === 'Ysolde')?.online;
  await ysolde.call('friendsAppearOffline', { on: true });
  await until([brannoch], (b) => isOnline(b) === false, 'Brannoch never heard Ysolde went offline');
  await ysolde.call('friendsAppearOffline', { on: false });
  return until([brannoch], (b) => isOnline(b) === true, 'Brannoch never heard Ysolde came back online');
}

/**
 * A friend come online (from Kenneth: "should have notification in game if a friend is online, and option to
 * invite"): Ysolde appears offline and comes back, and Brannoch, out in the village, is told by a toast, whose Invite
 * (Y) opens a room for friends and invites her. Her Friends tab shows the invite in its box of its own at the top,
 * apart from Brannoch's row under Online ("Invites should be more obvious, more separate from online and offline").
 * Then she flickers again, and Brannoch must not be told again; the canary forgets who was told of, which must be
 * caught.
 */
async function onlineNotice(games, found, dir) {
  const [brannoch, ysolde] = games;
  await brannoch.call('friendsClose');
  await ysolde.call('friendsAppearOffline', { on: true });
  await until([brannoch], (b) => b.service.find((f) => f.name === 'Ysolde')?.online === false,
    'Brannoch never heard Ysolde went offline');
  const gone = await brannoch.state();
  found.expect(gone.toastKind === '', `Brannoch was told something as Ysolde went offline: "${gone.toast}"`);
  await ysolde.call('friendsAppearOffline', { on: false });
  const [told] = await until([brannoch], (b) => b.toastKind === 'online', 'Brannoch was never told Ysolde came online');
  found.say(`Ysolde back online: Brannoch's toast "${told.toast}"`);
  found.expect(/Ysolde is online/.test(told.toast), `the toast doesn't say Ysolde is online: "${told.toast}"`);
  await picture(brannoch, dir, '2b-online-toast', found);
  await brannoch.call('friendsToastInvite');
  const invitedRow = (y) => rowOf(y, 'Invited to a party', 'Brannoch');
  const [hosting, invited] = await until([brannoch, ysolde], (b, y) => b.session === 'hosting' && invitedRow(y),
    'Brannoch\'s Invite on the toast never opened a room and invited Ysolde');
  const row = invitedRow(invited);
  const online = rowOf(invited, 'Online', 'Brannoch');
  found.say(`Invite on the toast: Brannoch hosting ${hosting.roomCode}; Ysolde's tab shows his invite `
    + `${row.boxed ? 'in its box' : 'among the lists'} [${row.acts.join(',')}], his row under Online `
    + `${online?.boxed ? 'in the box' : 'apart'}`);
  found.expect(row.boxed, 'the invite isn\'t in a box of its own at the top of the Friends tab');
  found.expect(row.acts.join(',') === 'join-invite,dismiss', `the invite's buttons are ${row.acts.join(',')}`);
  // Join in an Online row's Join column and Later beside it in Invite's, never apart at the row's far end
  found.expect(row.slots.join(',') === 'first,mid', `the invite's Join and Later stand in ${row.slots.join(' and ')}`);
  found.expect(!online?.boxed, 'a friend under Online stands in the invites\' box');
  await picture(ysolde, dir, '2c-invites-box', found);
  await ysolde.call('friendsAct', { name: 'Brannoch', act: 'dismiss' });
  await brannoch.call('friendsLeaveRoom');
  await until([brannoch, ysolde], (b, y) => b.session === 'off' && !y.invites.length,
    'Brannoch\'s room was never left and the invite let go');
  await brannoch.call('roomsStep', { frames: SAID_FRAMES });
  if (found.canary) await brannoch.call('friendsForgetOnline');
  await flicker(brannoch, ysolde);
  await brannoch.call('roomsStep', { frames: 3 });
  const again = await brannoch.state();
  found.say(
    `Ysolde flickered: Brannoch ${again.toastKind === 'online' ? `told again, "${again.toast}"` : 'told nothing'}`
  );
  found.expect(again.toastKind !== 'online', 'a friend who flickers is told of again', 'onlineRepeat');
  await ysolde.call('friendsOpenTab');
}

/** Brannoch opens a private room for friends; Ysolde sees it in her list and joins from it. */
async function joinFromList(games, found, dir) {
  const [brannoch, ysolde] = games;
  await brannoch.call('friendsRoomTick', { on: true });
  await brannoch.call('roomsCreate', { tag: 'Brannoch', ...ROOM });
  const [hosting] = await until(
    [brannoch],
    b => b.session === 'hosting' && b.roomCode,
    "Brannoch's room never opened"
  );
  const code = hosting.roomCode;
  const [seen] = await until([ysolde], (y) => rowOf(y, 'Online', 'Brannoch')?.acts.includes('join'),
    'Ysolde\'s list never showed Brannoch\'s room with Join');
  const row = rowOf(seen, 'Online', 'Brannoch');
  found.say(`Brannoch hosting ${code}: Ysolde's list says "${row.line}"`);
  found.expect(/In a room/.test(row.line), `Ysolde's list says "${row.line}" of Brannoch in a room`);
  await picture(ysolde, dir, '3-friend-in-room', found);
  await ysolde.call('friendsAct', { name: 'Brannoch', act: 'join' });
  await until([brannoch, ysolde], (b, y) => y.session === 'joined' && y.roomCode === code && b.partners === 1,
    'Ysolde never joined Brannoch\'s room from her list');
  found.say('Ysolde joined from her list');
  return code;
}

/** The rows of a room's friends in a line: section/name[labels], a greyed one marked. */
const roomRowsLine = (state) => state.rows
  .map((r) => `${r.section}/${r.name}[${r.labels.join(',')}]${r.away ? ' (greyed)' : ''}`).join(' ');

/**
 * Brannoch's room lists his friends in its right column, under the colour and the portrait (from Victor's review of
 * #1117: "I would put a list of friends on the right instead, with one click invite for each. No moving between
 * screens"): Pell online with Invite, Ysolde in this room with none. Its canary takes the list out (`noRoomFriends`).
 * Returns the list's drawn height.
 */
async function roomFriends(brannoch, found, dir) {
  await brannoch.call('friendsOpenTab');
  if (found.canary) await brannoch.call('friendsPlantNoRoomFriends', { on: true });
  await rendered(brannoch);
  const list = await brannoch.call('friendsRoomList');
  found.say(`Brannoch's room: its friends ${list.shown ? `drawn in the column, ${list.height} px tall` : 'not drawn'}`);
  found.expect(list.shown, 'the room shows no friends to invite in its column: no way to invite a friend from the room',
    'noRoomFriends');
  if (found.canary) {
    await brannoch.call('friendsPlantNoRoomFriends', { on: false });
    await rendered(brannoch);
  }
  const [listed] = await until([brannoch], (b) => rowOf(b, 'Online', PELL)?.acts.includes('invite'),
    'the room\'s friends never offered Pell an Invite');
  found.say(`the room's friends: ${roomRowsLine(listed)}`);
  const ysolde = rowOf(listed, 'In this room', 'Ysolde');
  found.expect(ysolde !== undefined && !ysolde.acts.length,
    'Ysolde, in the room, isn\'t shown in it, or is offered an Invite');
  await picture(brannoch, dir, '4a-room-friends', found);
  return (await brannoch.call('friendsRoomList')).height;
}

/** Pell's page, then Brannoch's, said to be of an older version: Invite says which of the two it is and sends
 *  nothing (from Kenneth: "either the player you are trying to invite is on an older version, or you are"). */
async function olderVersions(brannoch, pell, found, dir) {
  const cases = [
    [pell, /Pellinore Ashval is on an older version/, '4c-friend-older'],
    [brannoch, /You're on an older version/, '4d-self-older'],
  ];
  for (const [older, says, name] of cases) {
    await older.call('friendsSaysOlder', { on: true });
    await brannoch.call('friendsRefresh');
    await rendered(brannoch);
    await brannoch.call('friendsAct', { name: PELL, act: 'invite' });
    await rendered(brannoch);
    await pause(GRACE_MS);
    await rendered(brannoch);
    const why = await brannoch.call('friendsRoomWhy');
    found.say(`${older.name} on an older version, Invite pressed: "${why}"`);
    found.expect(says.test(why), `the invite with ${older.name} older says "${why}"`);
    await pell.call('friendsRefresh');
    const [state] = await until([pell], () => true, 'Pell\'s game said nothing');
    found.expect(!state.invites.length, `Pell was sent an invite with ${older.name} on an older version`);
    await picture(brannoch, dir, name, found);
    await older.call('friendsSaysOlder', { on: false });
    await brannoch.call('friendsRefresh');
  }
}

/** From the room, Brannoch invites Pell from the list beside the party with one click: Invite turns to Invited, held,
 *  the list the same height; Pell's toast shows it, and its Join takes him in. */
async function inviteToRoom(games, code, found, dir) {
  const [brannoch, , pell] = games;
  const before = await roomFriends(brannoch, found, dir);
  // (Pell with Play together open as the invite comes: it waits there, and shows as a toast once that closes)
  await pell.call('friendsOpenTab');
  await olderVersions(brannoch, pell, found, dir);
  await brannoch.call('friendsAct', { name: PELL, act: 'invite' });
  const [sent] = await until([brannoch], (b) => rowOf(b, 'Online', PELL)?.labels.includes('Invited'),
    'Brannoch\'s Invite never turned to Invited');
  const pellRow = rowOf(sent, 'Online', PELL);
  found.say(`Brannoch's Invite pressed: ${roomRowsLine(sent)}`);
  found.expect(pellRow.enabled.every((on) => !on), 'Pell\'s Invited can still be pressed');
  const after = await brannoch.call('friendsRoomList');
  found.expect(after.height === before, `the room's friends moved as Pell was invited: ${before} px tall, then `
    + `${after.height}`);
  await picture(brannoch, dir, '4b-room-invited', found);
  const [held] = await until([pell], (p) => p.invites.includes('Brannoch'),
    'the service never held Brannoch\'s invite for Pell');
  found.expect(held.toast === '', `a toast over Play together: "${held.toast}"`);
  const again = (b) => rowOf(b, 'Online', PELL)?.enabled.some((on) => on);
  const [free] = await until([brannoch], again, 'Pell\'s Invite never came back to be pressed again');
  found.say(`a while later: ${roomRowsLine(free)}`);
  await pell.call('friendsClose');
  const [invited] = await until([pell], (p) => p.toast !== '', 'Pell\'s game held the invite and never showed it');
  found.say(`Pell's toast: "${invited.toast}"`);
  found.expect(/Brannoch/.test(invited.toast), `Pell's invite doesn't name Brannoch: "${invited.toast}"`);
  await picture(pell, dir, '5-invite', found);
  await pell.call('friendsToastJoin');
  await until([brannoch, pell], (b, p) => p.session === 'joined' && p.roomCode === code && b.partners === 2,
    'Pell never joined from the invite');
  found.say('Pell joined from the invite: three in the room');
  const [joined] = await until([brannoch], (b) => rowOf(b, 'In this room', PELL) !== undefined,
    'Pell, in the room, never showed in it in Brannoch\'s friends');
  found.say(`the room's friends after: ${roomRowsLine(joined)}`);
  await picture(brannoch, dir, '6-party', found);
}

/**
 * In the room, Pell walks up to Ysolde, inspects her by E (her gear as her look says it) and asks to be friends from
 * the window; her game shows the ask, and its Accept makes them friends both ways (from play: "possible to add as a
 * friend while in a party, currently no way (need to leave the room)"). The canary has her answer Not now first, which
 * must leave them no friends, then Pell asks again and she accepts, so the lists after it hold the same rows.
 * Returns whether they became friends (main has no window to ask from).
 */
async function befriendInRoom(games, found, dir) {
  const [, ysolde, pell] = games;
  for (const game of games) await game.call('friendsClose');
  const seen = await pell.call('inspectPartner', { name: 'Ysolde' });
  const matched = seen.shown.length === seen.worn.length && seen.shown.every((name, slot) => name === seen.worn[slot]);
  const worn = seen.worn.filter(Boolean).length;
  found.say(`Pell's E by Ysolde: the window ${seen.open ? `up for "${seen.title}"` : 'never opened'}, `
    + `${worn} items she wears ${matched ? 'each in its slot' : 'not as she wears them'}; `
    + `its buttons ${seen.friend}${seen.friendOn ? '' : ' (off)'} and Trade${seen.tradeOn ? '' : ' (off)'}`);
  found.expect(seen.open && seen.title === 'Ysolde', 'Pell\'s E beside Ysolde opened no inspect window of her');
  found.expect(matched, 'the inspect window doesn\'t show what Ysolde wears, slot by slot');
  found.expect(seen.friendOn && seen.friend === 'Add friend', `the window's friend button says "${seen.friend}", off`);
  found.expect(seen.tradeOn, 'the window\'s Trade is off in the lobby');
  // (on main the window is none: what's left can't be asked)
  if (!seen.open) return false;
  await picture(pell, dir, '6b-inspect', found);
  if (found.canary) await refusedFirst(ysolde, pell, found);
  await pell.call('inspectAddFriend');
  const [asked] = await until([ysolde], (y) => y.befriendAsk !== '', 'Ysolde\'s game never showed Pell\'s ask');
  found.say(`Ysolde's ask: "${asked.befriendAsk}"`);
  await picture(ysolde, dir, '6c-befriend-ask', found);
  await ysolde.call('inspectAnswer', { yes: true });
  const bothWays = (y, p) => y.service.some((f) => f.name === PELL) && p.service.some((f) => f.name === 'Ysolde');
  await until([ysolde, pell], bothWays, 'Pell and Ysolde never became friends from the inspect window');
  found.say('accepted: Pell and Ysolde friends both ways, asked in the room');
  await pell.call('inspectClose');
  return true;
}

/** The canary's Not now: Pell asks, Ysolde refuses, and they must not be friends (`askRefused` caught). Pell's
 *  window is opened on her again for the ask that follows. */
async function refusedFirst(ysolde, pell, found) {
  await pell.call('inspectAddFriend');
  await until([ysolde], (y) => y.befriendAsk !== '', 'Ysolde\'s game never showed Pell\'s first ask');
  await ysolde.call('inspectAnswer', { yes: false });
  await until([ysolde], (y) => y.befriendAsk === '', 'Ysolde\'s ask never went with her Not now');
  const [y, p] = [await ysolde.state(), await pell.state()];
  const friends = y.service.some((f) => f.name === PELL) || p.service.some((f) => f.name === 'Ysolde');
  found.say(`Ysolde's Not now: ${friends ? 'friends all the same' : 'no friends'}`);
  if (!friends) found.faultsSeen.add('askRefused');
  await pell.call('inspectClose');
  await pell.call('inspectPartner', { name: 'Ysolde' });
}

/** Everyone out; Brannoch opens a room kept from friends: Ysolde sees him in a room, with no Join. */
async function hiddenRoom(games, code, found, dir, befriended) {
  const [brannoch, ysolde, pell] = games;
  for (const game of [pell, ysolde, brannoch]) await game.call('roomsLeave');
  await until(games, (...states) => states.every((s) => s.session === 'off'), 'the room was never left');
  await brannoch.call('friendsRoomTick', { on: false });
  await brannoch.call('roomsCreate', { tag: 'Brannoch', ...ROOM, name: 'Just us' });
  await until([brannoch], (b) => b.session === 'hosting' && b.roomCode, 'the hidden room never opened');
  await ysolde.call('friendsOpenTab');
  const [seen] = await until([ysolde], (y) => {
    const friend = y.service.find((f) => f.name === 'Brannoch');
    return friend?.busy || (friend?.room && friend.room !== code);
  }, 'Ysolde never heard Brannoch was in another room');
  const row = rowOf(seen, 'Online', 'Brannoch');
  found.say(
    `a room kept from friends: Ysolde's list says "${row?.line}"${row?.acts.includes('join') ? ' with Join' : ''}`
  );
  // (her list now holds rows with other buttons, Brannoch's Remove alone and Pell's Invite and Remove: the picture
  // whose columns most need checking)
  const pellOut = (y) => rowOf(y, 'Online', PELL)?.acts.includes('invite');
  // (friends only where they became friends in the room: main's two never did)
  if (befriended) await until([ysolde], pellOut, 'Ysolde never saw Pell out of the room');
  await picture(ysolde, dir, '7-friends-mixed', found);
  found.expect(!row?.acts.includes('join') && !seen.service.find((f) => f.name === 'Brannoch').room,
    'a room kept from friends is shown to them with its code', 'hiddenRooms');
  await brannoch.call('roomsLeave');
}

/**
 * Runs `lab friends` on `side`: its page and two partners' against services of the lab's own. Returns the report.
 */
export async function runFriends(side, { canary = false } = {}) {
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  const origin = new URL(side.url).origin;
  const faults = canary ? { oneWay: true, hiddenRooms: true } : {};
  const relayServer = await startRelay({ port: 0, origins: origin, grace: GRACE_MS, log: () => {} });
  const relayUrl = `http://127.0.0.1:${relayServer.address().port}`;
  const saves = await startSavesService(origin, faults);
  const screen = await side.page.evaluate(() => ({ width: innerWidth, height: innerHeight, ratio: devicePixelRatio }));
  const dir = join(OUT, 'friends', `${screen.width}x${screen.height}`);
  mkdirSync(dir, { recursive: true });
  const found = new Findings(canary);
  try {
    await prepare(side.page, null);
    const partners = [await side.openPartner(side.heroClass), await side.openPartner(side.heroClass)];
    for (const partner of partners) await prepare(partner, screen);
    const games = [new Game(side.page, NAMES[0]), new Game(partners[0], NAMES[1]), new Game(partners[1], NAMES[2])];
    const codes = await signUpAll(games, relayUrl, saves.url);
    if (canary) {
      for (const game of games) {
        await game.call('friendsPlantOverlap');
        await game.call('friendsPlantShifts');
      }
      await games[1].call('friendsPlantTypedLost');
    }
    found.say(`signed up: ${games.map((g) => g.name).join(', ')}, each with a friend code`);
    await befriend(games, codes, found, dir);
    await onlineNotice(games, found, dir);
    const code = await joinFromList(games, found, dir);
    await inviteToRoom(games, code, found, dir);
    const befriended = await befriendInRoom(games, found, dir);
    await hiddenRoom(games, code, found, dir, befriended);
    if (canary) {
      const faults = ['oneWay', 'hiddenRooms', 'textOverlap', 'columns', 'layoutShift', 'askRefused', 'typedLost',
        'onlineRepeat', 'noRoomFriends', 'phoneTypingLost'];
      for (const fault of faults) {
        const seen = found.faultsSeen.has(fault);
        found.say(`canary: ${fault} ${seen ? 'caught' : 'went unseen'}`);
        if (!seen) found.problems.push(`friends: the canary's ${fault} went unseen`);
      }
    }
    found.say(`pictures: ${dir}`);
    return { text: found.lines.join('\n'), problems: found.problems };
  } finally {
    await side.closePartner();
    await new Promise((resolve) => relayServer.close(resolve));
    await saves.close();
  }
}
