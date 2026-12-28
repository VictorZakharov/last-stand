// lab coop --scenarios castle --cold. The room opens on each machine in its own time.
// Check the folk as soon as the room changes, before waiting for partners over the link.
import { castleOnMaps } from './coopCastleMap.mjs';

const ROOM_FRAMES = 3600;
const HEARD = 90;
/** a spot of the ward's court, the roof's by the hatch over it (`ON_ROOF`): one place's two floors, 15 m apart */
const IN_COURT = [0, -8];
/** the steps: into each floor of the keep from the one it's reached by, and out again the way they came */
const STEPS = [
  ['ward', 'castle', true], ['keep', 'castleKeep', true],
  ['second floor', 'castleHigh', true], ['back in the hall', 'castleKeep', false],
  ['cellars', 'castleCellars', true], ['back up', 'castleKeep', false],
  ['back', 'castle', false], ['village', null, false],
];

async function missingFolk(page, room) {
  return page.evaluate(async (where) => {
    const { FOLK_THERE } = await import('/src/data/castle.ts');
    const { HOUSES } = await import('/src/data/houses.ts');
    const house = HOUSES[where];
    const speakers = (house.objects?.(house.half) ?? []).filter(o => o.use === 'talk');
    // (nobody's met on the second floor or in the cellars but the watch, who don't talk)
    if (!speakers.length && ['castle', 'castleKeep'].includes(where)) throw new Error('No castle speakers in ' + where);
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

// One on the keep's roof and one in the court: each page draws the other as high as he stands on his own.
async function roof(pair, lines, problems, canary) {
  for (const swap of [false, true]) {
    await Promise.all(pair.pages.map((page, k) => page.evaluate(async ({ upper, court }) => {
      const { G } = await import('/src/state.ts');
      const { ON_ROOF } = await import('/src/data/castleRoof.ts');
      const { groundHeight, setAloft } = await import('/src/world/ground.ts');
      const at = upper ? [ON_ROOF.x, ON_ROOF.z] : court;
      setAloft(upper);
      G.player.place(G.player.pos.clone().set(at[0], groundHeight(at[0], at[1]), at[1]), 0);
      G.player.walkTo = null;
    }, { upper: (k === 0) !== swap, court: IN_COURT })));
    await pair.run(HEARD);
    const heights = await Promise.all(pair.pages.map(page => page.evaluate(async () => {
      const { G } = await import('/src/state.ts');
      return [G.player, ...G.players.filter(p => !p.local)].map(p => p.obj.position.y);
    })));
    // (the canary: the partner's height read as if he stood on this one's floor)
    if (canary) heights[1][1] = heights[1][0];
    lines.push('Roof and court heights local/remote '
      + heights.map(row => row.map(y => y.toFixed(2)).join('/')).join(', '));
    const [first, second] = heights;
    if (Math.abs(first[0] - second[0]) < 10) problems.push('Roof: both stood on one floor');
    if (Math.abs(first[1] - second[0]) > 0.05 || Math.abs(second[1] - first[0]) > 0.05) {
      problems.push('Roof: a partner drawn at the wrong height');
    }
  }
}

/** Check the two players on different floors of Highwarden. */
export async function castleTogether(pair, callPage, lines, { canary, pictures }) {
  const problems = [];
  await Promise.all(pair.pages.map(page => page.evaluate(async () => {
    const { holdHour } = await import('/src/game/clock.ts');
    holdHour(11);
  })));
  const all = (what, args) => Promise.all(pair.pages.map(page => callPage(page, what, args)));
  for (const [step, room, entering] of STEPS) {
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
    if (step === 'keep') {
      await bridge(pair, lines, problems);
      const found = await castleOnMaps(pair, callPage, lines, { canary });
      if (!canary) problems.push(...found);
      else if (found.length !== 1) {
        problems.push('canary: a partner looked for on the wrong floor of the map: ' + found.join('; '));
      }
    }
    if (step === 'back') {
      const found = [];
      await roof(pair, lines, found, canary);
      if (!canary) problems.push(...found);
      else if (!found.length) problems.push('canary: a partner drawn on the wrong floor of the roof went unseen');
    }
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
