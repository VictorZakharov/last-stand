// A local party at the tavern, then duels in the shop and at home. The canary keeps the guest in the library.
export async function chessTogether(pair, callPage, lines, canary) {
  if (!canary) {
    const errors = await playFour(pair, callPage, lines);
    if (errors.length || pair.pages.length > 2) return errors;
    await pair.run(90);
    await Promise.all(pair.pages.map(page => callPage(page, 'coopLeaveHouse', {})));
    await pair.run(45);
  }
  for (const venue of ['merchant', 'home']) {
    const errors = await playAt(pair, callPage, lines, canary, venue);
    if (errors.length || canary) return errors;
  }
  return [];
}

async function playFour(pair, callPage, lines) {
  const [host, ...friends] = pair.pages;
  const humans = pair.pages.length, teams = humans !== 3;
  const difficulty = humans === 2 ? 'Hard' : 'Expert';
  const act = (page, action) => callPage(page, 'coopChess', { action });
  const read = () => Promise.all(pair.pages.map(page => act(page, 'read')));
  // The fourth link starts after the duplicate-name check and the third's rejoin.
  await pair.resync();
  await Promise.all(pair.pages.map(page => callPage(page, 'coopEnterHouse', { id: 'tavern' })));
  // Players enter separately. Wait until every page sees the whole party.
  const waitFor = async (ready, limit) => {
    for (let n = 0; n < limit; n += 15) {
      await pair.run(15);
      if ((await read()).every(ready)) return true;
    }
    return false;
  };
  if (!await waitFor(s => s.partners === friends.length, 180)) return ['Party did not converge in the tavern'];
  await act(host, teams ? 'teams' : 'free');
  await pair.run(25);
  await act(host, 'inviteAll');
  if (!await waitFor((s, i) => s.open && s.four === (i ? 'invite' : 'lobby'), 90)) {
    return ['Missing invitations ' + JSON.stringify((await read()).map(({ position, ...s }) => s))];
  }
  await Promise.all(friends.map(page => act(page, 'accept')));
  if (!await waitFor((s, i) => i ? s.four === 'waiting' : s.joined === humans, 90)) return ['Missing accepted invitation'];
  if (humans < 4) await act(host, difficulty.toLowerCase());
  else if ((await act(host, 'read')).slider) return ['Difficulty shown at an all-human table'];
  await act(host, 'ready');
  await waitFor(s => s.seated, 400);
  const seats = await read();
  if (new Set(seats.map(s => s.army)).size !== humans || seats.some(s => !s.seated || s.four !== 'play')) {
    return ['Missing or duplicate seats ' + JSON.stringify(seats)];
  }
  if (seats.some(s => s.teams !== teams || s.joined !== humans || s.slider || s.wisps.length !== 4 - humans ||
      s.wisps.some(name => name !== 'Wisp · ' + difficulty))) return ['Wrong mode, Wisp count or difficulty on a client'];
  for (let i = 0; i < 4; i++) {
    // Never inject a Wisp move. The host must choose it and replicate it to every guest.
    const player = seats.findIndex(s => s.army === i);
    if (player >= 0) await act(pair.pages[player], 'pawn');
    if (!await waitFor((s, _, all) => s.ply === i + 1 && s.position === all[0].position, player >= 0 ? 90 : 180)) {
      return ['Positions differ at ply ' + (i + 1)];
    }
  }
  await act(friends.at(-1), 'leave');
  await pair.run(45);
  if ((await read()).some(s => !s.picker || s.four)) return ['Guest exit lost the seated picker'];
  await act(host, 'leave');
  await pair.run(90);
  if ((await read()).some((s, i) => i ? !s.picker : s.open || s.guided)) return ['Host exit disturbed guest seats'];
  await Promise.all(friends.map(page => act(page, 'leave')));
  const lineup = [humans + ' players', ...seats[0].wisps].join(', ');
  lines.push((teams ? 'Teams' : 'Free-for-all') + ' · ' + lineup +
    ' · four synchronized plies, seated pickers after guest left, independent exits.');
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
  await act(seats[0].side === 'w' ? host : guest, 'move');
  await pair.run(155);
  const moved = await both('read');
  if (!moved.every(s => s.moves === 1 && !s.moving)) return ['Unfinished e4 ' + JSON.stringify(moved)];
  await act(guest, 'resign');
  await pair.run(45);
  if (!(await both('read')).every(s => s.phase === 'over' && s.sat && s.open)) return ['Lost seat or result after resignation'];
  lines.push('Chess in ' + venue + ': invitation accepted, opposite seats, e4 landed on both boards, resignation received.');
  await both('leave');
  await pair.run(120);
  if (!(await both('read')).every(s => s.picker)) return ['Lost seat after returning to setup'];
  await both('leave');
  await pair.run(120);
  if (venue === 'merchant') {
    await Promise.all(pair.pages.map(page => callPage(page, 'coopLeaveHouse', {})));
    await pair.run(45);
  }
  return [];
}
