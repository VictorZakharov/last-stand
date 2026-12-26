// lab coop --scenarios castle --cold. The room opens on each machine in its own time.
// Check the folk as soon as the room changes, before waiting for partners over the link.
const ROOM_FRAMES = 3600;
const HEARD = 90;

async function missingFolk(page, room) {
  return page.evaluate(async (where) => {
    const { FOLK_THERE } = await import('/src/data/castle.ts');
    const { HOUSES } = await import('/src/data/houses.ts');
    const house = HOUSES[where];
    const speakers = (house.objects?.(house.half) ?? []).filter(o => o.use === 'talk');
    if (!speakers.length) throw new Error('No castle speakers in ' + where);
    return speakers.filter(o => !FOLK_THERE.has(o.id)).map(o => o.id);
  }, room);
}

export async function castleTogether(pair, callPage, lines, { canary, pictures }) {
  const problems = [];
  await Promise.all(pair.pages.map(page => page.evaluate(async () => {
    const { holdHour } = await import('/src/game/clock.ts');
    holdHour(11);
  })));
  const all = (what, args) => Promise.all(pair.pages.map(page => callPage(page, what, args)));
  for (const [step, room, entering] of [
    ['ward', 'castle', true], ['keep', 'castleKeep', true], ['back', 'castle', false], ['village', null, false],
  ]) {
    if (entering) await all('coopEnterHouse', { id: room });
    else await all('coopLeaveHouse');
    const arrived = new Set();
    for (let i = 0; i < ROOM_FRAMES && arrived.size < pair.pages.length; i += pair.turnFrames) {
      await pair.run(pair.turnFrames);
      const states = await all('coopHousePartyState');
      for (const [k, state] of states.entries()) {
        if (state.room !== room || arrived.has(k)) continue;
        arrived.add(k);
        if (!room) continue;
        const missing = await missingFolk(pair.pages[k], room);
        if (missing.length) problems.push(step + ' player ' + k + ': missing on arrival ' + missing.join(', '));
      }
    }
    if (arrived.size !== pair.pages.length) return [...problems, step + ': only ' + arrived.size + ' arrived'];
    await pair.run(HEARD);
    if (pictures) lines.push((await pair.picture('castle-' + step)).join(', '));
    if (canary && step === 'keep') {
      await pair.guest.evaluate(async () => {
        const { G } = await import('/src/state.ts');
        G.players.find(p => !p.local).obj.visible = false;
      });
    }
    const seen = await all('coopHousePartyState');
    lines.push(step + ': partners visible ' + seen.map(s => s.partnersVisible).join(', '));
    for (const [k, s] of seen.entries()) {
      const lost = s.partnersVisible !== pair.pages.length - 1 || s.partnersAway > 0;
      if (s.room !== room || (canary && step === 'keep' && k === 1 ? !lost : lost)) {
        problems.push(step + ' player ' + k + ': unexpected party state ' + JSON.stringify(s));
      }
    }
  }
  return problems;
}
