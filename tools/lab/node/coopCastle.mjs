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

// Put both players at the same X/Z under and on the gallery. Each page has to
// draw the other player on the opposite storey after state playout catches up.
async function bridge(pair, lines, problems) {
  for (const swap of [false, true]) {
    await Promise.all(pair.pages.map((page, k) => page.evaluate(async upper => {
      const { G } = await import('/src/state.ts');
      const { standAt } = await import('/src/world/ground.ts');
      const { UPPER } = await import('/src/data/castleKeep.ts');
      const floor = upper ? UPPER.top : 0;
      standAt(floor);
      G.player.place(G.player.pos.clone().set(0, floor, 4), 0);
      G.player.walkTo = null;
    }, (k === 0) !== swap)));
    await pair.run(HEARD);
    const heights = await Promise.all(pair.pages.map(page => page.evaluate(async () => {
      const { G } = await import('/src/state.ts');
      return [G.player, ...G.players.filter(p => !p.local)].map(p => p.obj.position.y);
    })));
    lines.push('Bridge heights local/remote ' + heights.map(row => row.map(y => y.toFixed(2)).join('/')).join(', '));
    for (const [k, row] of heights.entries()) {
      const expected = (k === 0) !== swap ? 4.5 : 0;
      if (Math.abs(row[0] - expected) > 0.05 || !row.slice(1).some(y => Math.abs(y - (4.5 - expected)) < 0.05)) {
        problems.push('Wrong floor across the link for player ' + k);
      }
    }
  }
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
    if (step === 'keep') await bridge(pair, lines, problems);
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
