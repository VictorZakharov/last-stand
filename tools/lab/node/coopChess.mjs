// A local party at the shop and at home. The canary keeps the guest in the library.
export async function chessTogether(pair, callPage, lines, canary, film, pictures) {
  if (!canary && (film || pictures)) return filmedGame(pair, callPage, lines, film);
  for (const venue of ['merchant', 'home']) {
    const errors = await playAt(pair, callPage, lines, canary, venue);
    if (errors.length || canary) return errors;
  }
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
  for (let i = 0; i < 14 && seats.some(s => !s.sat); i++) {
    await play(6);
    seats = await both('read');
  }
  if (!seats.every(s => s.sat && s.partner && s.playingPartner && s.phase === 'playing') || seats[0].side === seats[1].side) {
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
    if (boards.some(s => s.history !== notation.join(' '))) return ['Mismatch after ' + san + ' ' + JSON.stringify(boards)];
  }
  await play(31);
  mark('end');
  const results = await both('read');
  return results.every(s => s.phase === 'over' && s.ending?.why === 'checkmate' && s.ending.winner === 'w')
    ? [] : ['Checkmate missing ' + JSON.stringify(results)];
}

async function playAt(pair, callPage, lines, canary, venue) {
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
  if (seats.some(s => s.guided && !s.sat)) {
    await pair.run(200);
    seats = await both('read');
  }
  if (!seats.every(s => s.sat && s.partner && s.phase === 'playing') || seats[0].side === seats[1].side) {
    return ['Did not sit on opposite sides ' + JSON.stringify(seats)];
  }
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
  await act(white, 'move');
  await pair.run(155);
  const moved = await both('read');
  if (!moved.every(s => s.moves === 1 && !s.moving)) return ['Unfinished e4 ' + JSON.stringify(moved)];
  await act(guest, 'resign');
  await pair.run(45);
  if (!(await both('read')).every(s => s.phase === 'over')) return ['Resignation did not reach both players'];
  lines.push('Chess in ' + venue + ': invitation accepted, opposite seats, cheer and ' + gestures.join(' and ') + ' seen on both clients, e4 landed on both boards, resignation received.');
  await both('leave');
  await pair.run(120);
  if (venue === 'merchant') {
    await Promise.all(pair.pages.map(page => callPage(page, 'coopLeaveHouse', {})));
    await pair.run(45);
  }
  return [];
}
