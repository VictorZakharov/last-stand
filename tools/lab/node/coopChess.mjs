// A local party at the shop and at home. The canary keeps the guest in the library.
export async function chessTogether(pair, callPage, lines, canary) {
  for (const venue of ['merchant', 'home']) {
    const errors = await playAt(pair, callPage, lines, canary, venue);
    if (errors.length || canary) return errors;
  }
  return [];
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
