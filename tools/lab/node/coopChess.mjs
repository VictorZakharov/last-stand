// A local party at the tavern, then duels in the shop and at home. The canary keeps the guest in the library.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from './paths.mjs';

/** Play through the chess invitations and moves on both party pages. */
export async function chessTogether(pair, callPage, lines, canary, film, pictures, dragging) {
  if (!canary && !dragging && film && pair.pages.length === 2) return filmedGame(pair, callPage, lines, film);
  const failures = [];
  const drag =
    dragging &&
    (async (actor, observer, board) => {
      const ok = await dragPawn(pair, callPage, lines, pictures, actor, observer, board, canary);
      if (ok === canary)
        failures.push(board + (canary ? ' missed the withheld drag' : ' missing live grip or cancellation'));
    });
  if (!canary || dragging) {
    const errors = await playFour(pair, callPage, lines, pictures && !dragging, drag);
    if (errors.length || pair.pages.length > 2) return errors.concat(failures);
    await pair.run(90);
    await Promise.all(pair.pages.map(page => callPage(page, 'coopLeaveHouse', {})));
    await pair.run(45);
    if (pictures) return filmedGame(pair, callPage, lines, false);
  }
  for (const venue of ['merchant', 'home']) {
    const errors = await playAt(pair, callPage, lines, canary && !dragging, venue, drag);
    if (dragging) return errors.concat(failures);
    if (errors.length || canary) return errors;
  }
  return [];
}

/** the most frames a player may take to walk to his chair, put by what he carries and sit */
const SITS_WITHIN = 1200;
/** and to be up again with it all in hand, once the board is left */
const UP_WITHIN = 240;

// One clock, real pointer picks, only the partner's camera recorded. Swing over
// both neighbouring files before dropping, so a replay of the ply cannot pass.
async function dragPawn(pair, call, lines, pictures, actor, observer, board, canary) {
  const folder = join(OUT, 'coop', 'drag-' + board);
  if (pictures) mkdirSync(folder, { recursive: true });
  const pages = [actor, observer];
  const drawing = on => Promise.all(pages.map(p => call(p, 'coopDrawing', { on })));
  await drawing(true);
  try {
    await Promise.all(pages.map(p => call(p, 'coopChess', { action: 'top' })));
    await pair.run(72);
    let captured = 0, left = 0, right = 0, worst = 0, early = false, returned = false, cancelled = false;
    const point = (event, x = 0, rank = 0) => call(actor, 'coopChess', { action: 'read', drag: { event, x, rank } });
    // Read the first landing before a Wisp may commit its reply at 1.45 s.
    for (let frame = 0; frame < (board === 'four' ? 141 : 154); frame++) {
      if (!canary) {
        if (frame === 6 || frame === 60) await point('pointerdown');
        if (frame === 11) await point('pointermove', 1.6, 2.3);
        if (frame === 34) await point('pointercancel');
        if (frame >= 66 && frame <= 112) {
          const t = (frame - 66) / 46;
          await point('pointermove', 2.3 * Math.sin(2 * Math.PI * t), 2 * t + 2.5 * Math.sin(Math.PI * t));
        }
      }
      if (frame === 118) {
        if (canary) await point('pointerdown');
        await point('pointerup', 0, 2);
      }
      await pair.run(3);
      const view = await call(observer, 'coopChess', { action: 'observe' });
      if (frame < 118 && view.ply !== 0) early = true;
      if (frame === 58) returned = view.lift < .001 && !view.ply;
      if (frame < 34 && view.lift > .06 && view.offset > .03) cancelled = true;
      if (frame >= 70 && frame < 118 && view.lift > .06) {
        if (view.offset < -.03) left++;
        if (view.offset > .03) right++;
        worst = Math.max(worst, view.gap);
      }
      if (pictures) await observer.screenshot({ path: join(folder, String(captured++).padStart(4, '0') + '.jpg'),
        type: 'jpeg', quality: 94 });
    }
    lines.push(board + ' observer · lifted left/right ' + left + '/' + right + ', grip ' + Math.round(1000 * worst)
      + ' mm, cancelled lift ' + cancelled + ', returned ' + returned + ', premature ply ' + early
      + (pictures ? ', ' + captured + ' frames at 20 fps in ' + folder : ''));
    return cancelled && returned && !early && left >= 4 && right >= 4 && worst < .035;
  } finally { await drawing(false); }
}

async function playFour(pair, callPage, lines, pictures, drag) {
  const [host, ...friends] = pair.pages;
  const humans = pair.pages.length, teams = humans !== 3;
  const difficulty = humans === 2 ? 'Hard' : 'Expert';
  const act = (page, action) => callPage(page, 'coopChess', { action });
  const read = () => Promise.all(pair.pages.map(page => act(page, 'read')));
  // Step all clients on the same clock, drawing only the host for the film.
  const folder = join(OUT, 'coop', 'chess-' + humans);
  let recording = false, captured = 0;
  const advance = async frames => {
    if (!recording) return pair.run(frames);
    for (let i = 0; i < frames; i += 3) {
      await pair.run(3);
      const path = join(folder, String(captured++).padStart(4, '0') + '.jpg');
      await host.screenshot({ path, type: 'jpeg', quality: 95 });
    }
  };
  // The fourth link starts after the duplicate-name check and the third's rejoin.
  await pair.resync();
  await Promise.all(pair.pages.map(page => callPage(page, 'coopEnterHouse', { id: 'tavern' })));
  // Players enter separately. Wait until every page sees the whole party.
  const waitFor = async (ready, limit) => {
    for (let n = 0; n < limit; n += 15) {
      await advance(15);
      if ((await read()).every(ready)) return true;
    }
    return false;
  };
  if (!await waitFor(s => s.partners === friends.length, 180)) return ['Party did not converge in the tavern'];
  await Promise.all(pair.pages.map(page => act(page, 'short')));
  await act(host, teams ? 'teams' : 'free');
  // Short weapons hang on their belts at the tavern's stools, each hero's on every screen. A partner's copy of a sit
  // runs behind, so it is given a second. A ranger has none that hangs there.
  const hangOnBelts = async () => {
    const hangs = s => s.hung.flat();
    await waitFor(s => hangs(s).every(Boolean), 60);
    const screens = await read();
    if (screens.some(s => s.unhung)) return { problem: 'The canary, a weapon out of its hook, went unread' };
    const shown = screens.map(hangs);
    const same = shown.every((each, i) => each.length === screens[i].short && each.every(Boolean));
    if (!same) return { problem: 'Short weapons not in their hooks on every screen ' + JSON.stringify(shown) };
    return { line: shown[0].length + ' short weapons hang in their hooks on all ' + humans + ' screens.' };
  };
  if (pictures) {
    mkdirSync(folder, { recursive: true });
    await callPage(host, 'coopDrawing', { on: true });
    recording = true;
  }
  await advance(pictures ? 84 : 25);
  await act(host, 'inviteAll');
  if (!await waitFor((s, i) => s.open && s.four === (i ? 'invite' : 'lobby'), 90)) {
    return ['Missing invitations ' + JSON.stringify((await read()).map(({ position, ...s }) => s))];
  }
  if (pictures) await advance(36);
  await Promise.all(friends.map(page => act(page, 'accept')));
  if (!(await waitFor((s, i) => (i ? s.four === 'waiting' : s.joined === humans), 90)))
    return ['Missing accepted invitation'];
  if (pictures) await advance(51);
  if (humans < 4) await act(host, difficulty.toLowerCase());
  else if ((await act(host, 'read')).slider) return ['Difficulty shown at an all-human table'];
  if (pictures) await advance(90);
  await act(host, 'ready');
  if (pictures) {
    await advance(12);
    await act(host, 'room');
  }
  await waitFor(s => s.seated, SITS_WITHIN);
  const seats = await read();
  if (new Set(seats.map(s => s.army)).size !== humans || seats.some(s => !s.seated || s.four !== 'play')) {
    return ['Missing or duplicate seats ' + JSON.stringify(seats)];
  }
  if (
    seats.some(
      s =>
        s.teams !== teams ||
        s.joined !== humans ||
        s.slider ||
        s.wisps.length !== 4 - humans ||
        s.wisps.some(name => name !== 'Wisp · ' + difficulty)
    )
  )
    return ['Wrong mode, Wisp count or difficulty on a client'];
  const onBelts = await hangOnBelts();
  if (onBelts.problem) return [onBelts.problem];
  lines.push(onBelts.line);
  if (pictures) {
    await advance(63);
    await act(host, 'top');
    await advance(69);
  }
  for (let i = 0; i < (drag ? 1 : 4); i++) {
    // Never inject a Wisp move. The host must choose it and replicate it to every guest.
    const player = seats.findIndex(s => s.army === i);
    if (player >= 0) {
      if (pictures && i) await advance(66);
      if (drag && !i) await drag(pair.pages[player], pair.pages.find(p => p !== pair.pages[player]), 'four');
      else await act(pair.pages[player], 'pawn');
    }
    if (!await waitFor((s, _, all) => s.ply === i + 1 && s.position === all[0].position, player >= 0 ? 90 : 180)) {
      return ['Positions differ at ply ' + (i + 1)];
    }
  }
  if (pictures) {
    await advance(102);
    recording = false;
    await callPage(host, 'coopDrawing', { on: false });
    lines.push(captured + ' host frames at ' + (1000 / (pair.frameMs * 3)).toFixed(2) + ' fps in ' + folder);
  }
  await act(friends.at(-1), 'leave');
  await pair.run(45);
  if ((await read()).some(s => !s.picker || s.four)) return ['Guest exit lost the seated picker'];
  await act(host, 'leave');
  await pair.run(90);
  if ((await read()).some((s, i) => i ? !s.picker : s.open || s.guided)) return ['Host exit disturbed guest seats'];
  await Promise.all(friends.map(page => act(page, 'leave')));
  const lineup = [humans + ' players', ...seats[0].wisps].join(', ');
  lines.push(
    (teams ? 'Teams' : 'Free-for-all') +
      ' · ' +
      lineup +
      (drag
        ? ' · synchronized pawn drop.'
        : ' · four synchronized plies, seated pickers after guest left, independent exits.')
  );
  return [];
}

// Two clients on the ordinary co-op link. Both screens are captured before either clock advances.
async function filmedGame(pair, callPage, lines, film) {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { OUT } = await import('./paths.mjs');
  const directory = join(OUT, 'coop', 'chess');
  mkdirSync(directory, { recursive: true });
  const act = (page, action, from, to) => callPage(page, 'coopChess', { action, from, to });
  const both = action => Promise.all(pair.pages.map(page => act(page, action)));
  let index = 0;
  const mark = text => lines.push(index + ' ' + text);
  const screens = await Promise.all(pair.pages.map(page => page.context().newCDPSession(page)));
  async function capture() {
    await Promise.all(screens.map(async (cdp, i) => {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
      const label = (i ? 'guest-' : 'host-') + String(index).padStart(4, '0') + '.jpg';
      writeFileSync(join(directory, (film ? '' : 'still-') + label), Buffer.from(data, 'base64'));
    }));
  }
  const draw = on => Promise.all(pair.pages.map(page => callPage(page, 'coopDrawing', { on })));
  async function play(count) {
    if (!film) {
      await pair.run(count * 4 - 1);
      await draw(true);
      await pair.run(1);
      index += count;
      await capture();
      await draw(false);
      return;
    }
    for (let i = 0; i < count; i++) {
      await pair.run(4);
      await capture();
      index++;
    }
  }
  for (const page of pair.pages) {
    await page.evaluate(() => window.__lab.reduceMotion(false));
    await callPage(page, 'coopEnterHouse', { id: 'merchant' });
  }
  await pair.run(70);
  await act(pair.host, 'setup', 'host');
  await act(pair.guest, 'setup', 'guest');
  await pair.run(90);
  if (film) await draw(true);
  await play(17);
  mark('picker');
  await act(pair.host, 'open');
  await play(28);
  mark('invite');
  await act(pair.host, 'choose');
  await play(26);
  const popup = await act(pair.guest, 'read');
  if (popup.phase !== 'asked' || !popup.open) return ['Guest did not see invitation'];
  mark('accept');
  await act(pair.guest, 'accept');
  await play(24);
  await act(pair.host, 'ready');
  await play(12);
  mark('ready');
  await act(pair.guest, 'ready');
  await play(65);
  let seats = await both('read');
  for (let i = 0; i < SITS_WITHIN / 6 && seats.some(s => !s.sat); i++) {
    await play(6);
    seats = await both('read');
  }
  if (
    !seats.every(s => s.sat && s.partner && s.playingPartner && s.phase === 'playing') ||
    seats[0].side === seats[1].side
  ) {
    return ['Expected two opposing seated players ' + JSON.stringify(seats)];
  }
  mark('seated, White is ' + (seats[0].side === 'w' ? 'host' : 'guest'));
  await both('room');
  await play(34);
  await both('seat');
  await play(23);
  const notation = [];
  for (const [from, to, san] of [
    ['e2', 'e4', 'e4'], ['e7', 'e5', 'e5'], ['f1', 'c4', 'Bc4'], ['b8', 'c6', 'Nc6'],
    ['d1', 'h5', 'Qh5'], ['g8', 'f6', 'Nf6'], ['h5', 'f7', 'Qxf7#'],
  ]) {
    const side = notation.length % 2 ? 'b' : 'w';
    const player = pair.pages[seats.findIndex(s => s.side === side)];
    mark(side + ' ' + san);
    await act(player, 'hold', from, to);
    await play(10);
    if ((await both('read')).some(s => s.moves !== notation.length)) return ['Move before release on ' + san];
    await act(player, 'drop', from, to);
    notation.push(san);
    // From a seat, the pawns on c7 and f7 obscure the knights' landing squares.
    await play(36);
    if (san === 'Bc4') await both('top');
    await play(san === 'Bc4' ? 20 : 9);
    const boards = await both('read');
    if (boards.some(s => s.history !== notation.join(' ')))
      return ['Mismatch after ' + san + ' ' + JSON.stringify(boards)];
  }
  await play(31);
  mark('end');
  const results = await both('read');
  return results.every(s => s.phase === 'over' && s.ending?.why === 'checkmate' && s.ending.winner === 'w')
    ? [] : ['Checkmate missing ' + JSON.stringify(results)];
}

async function playAt(pair, callPage, lines, canary, venue, drag) {
  const [host, guest] = pair.pages;
  const act = (page, action) => callPage(page, 'coopChess', { action });
  const both = (action) => Promise.all(pair.pages.map(page => act(page, action)));
  await callPage(host, 'coopEnterHouse', { id: venue });
  await callPage(guest, 'coopEnterHouse', { id: canary ? 'library' : venue });
  await pair.run(65);
  if (venue === 'home') {
    if ((await both('read')).some(s => s.partners)) return ['Chess crossed between separate Homesteads'];
    await callPage(guest, 'coopLeaveHouse', {});
    await act(host, 'guests');
    await pair.run(50);
    await act(guest, 'visit');
    await pair.run(25);
    await callPage(guest, 'coopEnterHouse', { id: venue });
    await pair.run(60);
  }
  const standing = await both('read');
  // (in his own Homestead the host's board is open, asking his guest in, and he isn't drawn himself while he stands
  // before it: `showHero` in `ui/screens/chess/chess.ts`)
  if (!canary && !standing.every(s => s.gear.length === 2 && s.gear.every((meshes, i) => meshes || !s.drawn[i]))) {
    const read = standing.map(({ gear, drawn }) => ({ gear, drawn }));
    return ['What they carry not drawn on both screens before they sit in ' + venue + ' ' + JSON.stringify(read)];
  }
  await act(host, 'invite');
  await pair.run(35);
  const popup = await act(guest, 'read');
  const invited = popup.phase === 'asked' && popup.open && popup.venue === venue;
  if (canary) return invited ? ['An invitation crossed between buildings'] : [];
  if (!invited) return ['No invitation in ' + venue + ' ' + JSON.stringify(popup)];
  await act(guest, 'accept');
  await pair.run(35);
  await both('ready');
  await pair.run(420);
  let seats = await both('read');
  // (sat once what he carries is on his back, 4 to 6 s)
  for (let waited = 0; waited < SITS_WITHIN && seats.some(s => s.guided && !s.sat); waited += 60) {
    await pair.run(60);
    seats = await both('read');
  }
  if (!seats.every(s => s.sat && s.partner && s.phase === 'playing') || seats[0].side === seats[1].side) {
    return ['Did not sit on opposite sides ' + JSON.stringify(seats)];
  }
  // (in a high-backed chair nothing he carries is drawn, on his partner's screen as on his own)
  if (seats.some(s => s.gear.some(Boolean))) {
    return ['What they carry drawn in the chairs in ' + venue + ' ' + JSON.stringify(seats.map(s => s.gear))];
  }
  if (!seats.every(s => s.planted.every(Boolean))) return ['The canary, a piece shown in the chair, went unread'];
  const white = seats[0].side === 'w' ? host : guest;
  await act(white, 'cheer');
  await pair.run(60);
  const reactions = await both('read');
  if (!reactions.every(s => s.sat && s.cheering[s.side === 'w' ? 0 : 1])) {
    return ['Seated cheer missing ' + JSON.stringify(reactions)];
  }
  const black = white === host ? guest : host;
  const gestures = venue === 'home' ? ['nod', 'shake'] : ['think'];
  for (const gesture of gestures) {
    await act(black, gesture);
    await pair.run(65);
    const seen = await both('read');
    if (!seen.every(s => s.sat && s.reactions[s.side === 'b' ? 0 : 1] === gesture)) {
      return ['Seated ' + gesture + ' missing ' + JSON.stringify(seen)];
    }
  }
  const { pressTogether } = await import('./coopChoiceKit.mjs');
  const escape = () => pressTogether(pair, callPage, [pair.pages.indexOf(black)], 'escape');
  if (drag) {
    await drag(white, black, 'duel');
    await escape();
    await pair.run(6);
  } else {
    await escape();
    await pair.run(6);
    await act(white, 'move');
    await pair.run(155);
  }
  const moved = await both('read');
  if (!moved.every(s => s.moves === 1 && !s.moving)) return ['Unfinished e4 ' + JSON.stringify(moved)];
  const behind = await act(black, 'read');
  if (!behind.menu || !behind.covered || behind.paused || !behind.sat) return ['Network move interrupted Pause'];
  await escape();
  await pair.run(6);
  const back = await act(black, 'read');
  if (back.menu || back.covered || !back.sat || back.moves !== 1) return ['Resume lost the updated board'];
  if (!drag) lines.push('Black received e4 behind Pause and resumed in the same seat.');
  await act(guest, 'resign');
  await pair.run(45);
  if (!(await both('read')).every(s => s.phase === 'over' && s.sat && s.open))
    return ['Lost seat or result after resignation'];
  lines.push(
    'Chess in ' +
      venue +
      ': invitation accepted, opposite seats, cheer and ' +
      gestures.join(' and ') +
      ' seen on both clients, e4 landed on both boards, resignation received.'
  );
  await both('leave');
  await pair.run(120);
  if (!(await both('read')).every(s => s.picker)) return ['Lost seat after returning to setup'];
  await both('leave');
  await pair.run(120);
  let up = await both('read');
  for (let waited = 0; waited < UP_WITHIN && !up.every(s => s.gear.every(Boolean)); waited += 30) {
    await pair.run(30);
    up = await both('read');
  }
  if (!up.every(s => s.gear.every(Boolean))) {
    return ['What they carry not back in their hands in ' + venue + ' ' + JSON.stringify(up.map(s => s.gear))];
  }
  lines.push('What they carry: in hand before, none of it drawn in the chairs, back in hand after, on both clients.');
  if (venue === 'merchant') {
    await Promise.all(pair.pages.map(page => callPage(page, 'coopLeaveHouse', {})));
    await pair.run(45);
  }
  return [];
}
