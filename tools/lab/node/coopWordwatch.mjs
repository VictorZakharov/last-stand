// The seats arrive one at a time. Both keepers play and both readers pick on a full table.
export async function wordwatch(pair, lines, pictures, home = false) {
  const problems = [];
  const act = (i, action = {}) => pair.call(pair.pages[i], home ? 'coopHomeWordwatch' : 'coopWordwatch', action);
  const read = () => Promise.all(pair.pages.map((_, i) => act(i)));
  const four = pair.pages.length === 4;
  // The third and fourth pages opened their links after the pair, resetting their wire clocks.
  await pair.resync();
  const places = [[-1.88, -1.9], [-3.2, -3.05], [-4.53, -1.7], [-2.67, -0.35]];
  const owner = home ? 1 : 0;
  if (home) {
    await act(owner, { invite: true });
    await pair.run(48);
    for (const i of pair.pages.keys()) await act(i, { enter: true, visitor: i !== owner });
  } else await Promise.all(pair.pages.map(page => pair.call(page, 'coopEnterHouse', { id: 'tavern' })));
  for (let i = 0; i < 20 && !(await read()).every(s => s.here); i++) await pair.run(30);
  for (const [i, page] of pair.pages.entries()) {
    if (home) {
      await act(i, { stand: true });
      continue;
    }
    const [x, z] = places[i];
    await pair.call(page, 'coopTavernStandAt', { x, z, facing: 0 });
  }
  await pair.run(60);
  const order = [...pair.pages.keys()];
  if (home) [order[0], order[1]] = [order[1], order[0]];
  for (const i of order) {
    await act(i, { sit: true });
    await pair.run(36);
    if (home) {
      for (let tries = 0; tries < 9 && !(await act(i)).guided; tries++) await pair.run(30);
      const s = await act(i);
      if (s.chair !== (i === owner ? 2 : 3))
        throw Error(`Seat ${i}: sat=${s.sat}, guided=${s.guided}, chair=${s.chair}, menu=${s.score}`);
    }
  }
  for (let n = 0; n < 6 && !(await read()).every(s => s.score.includes(pair.pages.length + ' / 4')); n++)
    await pair.run(24);
  lines.push('Table: ' + (await read()).map(s => s.score).join(' / '));
  if (home) lines.push('Chair entry: ' + (await read()).map(s => s.chair).join(' / '));
  for (const i of pair.pages.keys()) await act(i, { role: i });
  await pair.run(68);
  await act(owner, { go: true });
  await pair.run(210);
  for (let n = 0; n < 6 && !(await read()).every(s => s.cards.every(Boolean)); n++) await pair.run(24);
  const dealt = await read();
  for (const [i, page] of dealt.entries()) {
    const keeper = i === 0 || four && i === 2;
    const seals = page.cards.filter(c => c.includes(',')).length;
    lines.push('Seat ' + (i + 1) + ' sees ' + seals + ' seals');
    if (seals !== (keeper ? 25 : 0) || !page.cards.every(Boolean)) problems.push('Wrong deal for seat ' + (i + 1));
  }
  if (problems.length) return problems;
  if (pictures) await pair.picture('wordwatch');
  for (const n of [0, 1]) {
    const giver = four ? n * 2 : 0;
    const before = await read();
    if (!before.every((s, i) => s.notified === (i === giver))) problems.push('Wrong Keeper alert');
    const reader = four ? giver + 1 : Math.min(1 + n, pair.pages.length - 1);
    const colour = four && n ? 'Moon' : 'Sun';
    const index = (await act(giver)).cards.findIndex(c => c.endsWith(', ' + colour));
    await act(giver, { clue: n ? 'Moonward' : 'Sunward', go: true });
    await pair.run(45);
    const pages = await read();
    if (home && !pages.every(s => /×\s*6/.test(s.turn))) problems.push('Six-word clue did not reach both seats');
    if (!pages.every((s, i) => s.notified === (i === reader))) problems.push('Wrong Reader alert');
    if (pictures && n === 0) await pair.picture('wordwatch-clue');
    if (!pages.every((s, i) => (i === reader ? s.active === 25 - n : !s.active)))
      problems.push('Wrong active reader on ' + colour);
    await act(reader, { pick: index });
    await pair.run(65);
    const after = await read();
    if (home && !after.every(s => s.chimes === n + 1)) problems.push('Wrong turn chime count');
    if (!after.every(s => s.cards[index]?.endsWith(', revealed') && s.cards[index] === after[0].cards[index] &&
      s.score === after[0].score)) problems.push('Reveal differed on ' + colour);
    lines.push(after[0].score);
    if (!after.every((s, i) => i === reader ? s.active === 24 - n : !s.active))
      problems.push('Reader lost control after a correct guess');
    await act(reader, { go: true });
    await pair.run(36);
    if ((await read()).some(s => s.active)) problems.push('End turn left cards active');
    if (home && n === 1) {
      const crow = (await act(0)).cards.findIndex(c => c.endsWith(', Crow'));
      if (crow < 0) throw Error('Missing Crow');
      await act(0, { clue: 'Nightfall', go: true });
      await pair.run(45);
      await act(1, { pick: crow });
      await pair.run(115);
      if (!(await read()).every(s => s.outcome === 'Watch lost')) problems.push('Missing Crow loss popup');
      if (pictures) await pair.picture('wordwatch-result');
      for (const i of pair.pages.keys()) await act(i, { review: true });
      await pair.run(10);
      if ((await read()).some(s => s.outcome)) problems.push('Result stayed over the board');
      await act(0, { leave: true });
      await pair.run(48);
      if (!(await act(owner, { endCheck: true })).score.includes('seated'))
        problems.push('Home deal survived a seat leaving');
      return problems;
    }
  }
  if (pair.pages.length === 2) {
    // Have the guest ask. Neither the order nor a full return spends a bonus.
    const guest = async (cup, state, frames) => {
      await act(1, { cup });
      for (let i = 0; i < frames; i += 36) {
        await pair.run(36);
        const [host, other] = await read();
        if (host.drink !== 'Drinks') throw Error('Guest controls on host');
        if (other.drink === state) return;
      }
      throw Error('Guest ' + cup + ' expected ' + state + ', got ' + (await act(1)).drink);
    };
    await guest('order', 'Served', 2700);
    const ledgers = () => Promise.all(pair.pages.map(p => pair.call(p, 'coopTavernLedger', {})));
    const first = await ledgers();
    await guest('grab', 'Holding', 144);
    await pair.run(55);
    await guest('down', 'Served', 180);
    const returned = await ledgers();
    const cider = first[0].find(m => m.brew === 'cider' && m.place.at === 'table');
    if (!cider || ![...first, ...returned].every(list => {
      const m = list[cider.id];
      return m && m.full === 1 && !m.dirty && m.place.at === 'table' &&
        m.place.x === cider.place.x && m.place.z === cider.place.z;
    })) throw Error('Cider changed hands or seats across games');
    await guest('grab', 'Holding', 144);
    await pair.run(54);
    await guest('sip', 'Empty', 432);
    const drinks = await Promise.all(pair.pages.map(p => pair.call(p, 'coopTavernBeer', { id: cider.id })));
    if (drinks[0].drunk !== 'none' || drinks[1].drunk !== 'cider') problems.push('Wrong seated hero fortified');
    const empties = await ledgers();
    if (!empties.every(list => list[cider.id].place.at === 'table' && list[cider.id].dirty))
      problems.push('The empty mug did not return to both tables');
    lines.push('Guest put down the cider, picked it back up and drank. Both games saw the empty.');
  }
  await act(1, { leave: true });
  await pair.run(48);
  if (!(await act(0)).score.includes('seated')) problems.push('Deal survived a seat leaving');
  return problems;
}
