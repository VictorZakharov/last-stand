// A local party at Odo's table. The canary keeps the guest in the library.
export async function chessTogether(pair, callPage, lines, canary) {
  const [host, guest] = pair.pages;
  const act = (page, action) => callPage(page, 'coopChess', { action });
  const both = (action) => Promise.all(pair.pages.map(page => act(page, action)));
  await callPage(host, 'coopEnterHouse', { id: 'merchant' });
  await callPage(guest, 'coopEnterHouse', { id: canary ? 'library' : 'merchant' });
  await pair.run(65);
  await act(host, 'invite');
  await pair.run(35);
  const popup = await act(guest, 'read');
  const invited = popup.phase === 'asked' && popup.open && popup.venue === 'merchant';
  if (canary) return invited ? ['An invitation crossed between buildings'] : [];
  if (!invited) return ['No shop invitation ' + JSON.stringify(popup)];
  await act(guest, 'accept');
  await pair.run(35);
  await both('ready');
  await pair.run(420);
  const seats = await both('read');
  if (!seats.every(s => s.sat && s.phase === 'playing') || seats[0].side === seats[1].side) {
    return ['Did not sit on opposite sides ' + JSON.stringify(seats)];
  }
  await act(seats[0].side === 'w' ? host : guest, 'move');
  await pair.run(155);
  const moved = await both('read');
  if (!moved.every(s => s.moves === 1 && !s.moving)) return ['Unfinished e4 ' + JSON.stringify(moved)];
  await act(guest, 'resign');
  await pair.run(45);
  if (!(await both('read')).every(s => s.phase === 'over')) return ['Resignation did not reach both players'];
  lines.push('Chess at Odo’s: invitation accepted, opposite seats, e4 landed on both boards, resignation received.');
  return [];
}
