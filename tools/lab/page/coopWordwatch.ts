// One step from each party page. Read only what the player has in the kit, including the card buttons' names.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { enterRoom } from '../../../src/game/rooms';
import { goUse, villageObject } from '../../../src/game/village';
import { invitations, visitedHome } from '../../../src/game/home';
import { inviteHome } from '../../../src/net/homeVisits';
import { session } from '../../../src/net/session';
import { watchPlan } from './wordwatchPlan';
import { cells, part, sitDown } from './uiStates/wordwatch';

export function coopWordwatch(_lab: Lab, action: { sit?: boolean; go?: boolean; clue?: string; pick?: number; leave?: boolean; role?: number }) {
  if (action.sit) sitDown();
  if (action.role !== undefined) part('roles').querySelectorAll('button')[action.role].click();
  if (action.clue) {
    const field = part('word') as HTMLInputElement;
    field.value = action.clue;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (action.go) part('go').click();
  if (action.pick !== undefined) cells()[action.pick].click();
  if (action.leave) { part('leave').click(); part('end').click(); }
  return {
    here: G.arena.room === 'tavern',
    cards: cells().map(c => c.ariaLabel || ''),
    score: part('score').textContent,
    turn: part('turn').textContent,
    notified: !part('flash').classList.contains('hidden') && part('giver').textContent?.includes('Your turn'),
    active: cells().filter(c => !c.disabled).length,
  };
}

export function coopHomeWordwatch(lab: Lab, action: Parameters<typeof coopWordwatch>[1] & {
  invite?: boolean; enter?: boolean; visitor?: boolean; stand?: boolean;
}) {
  if (action.invite) {
    G.profile.furniture = { at: Date.now(), layout: watchPlan() };
    for (const id of session.peers.keys()) inviteHome(id, true);
  }
  if (action.enter) {
    const owner = action.visitor ? [...invitations.keys()][0] : '';
    if (action.visitor && !owner) throw Error('Missing home invitation');
    enterRoom('records', owner);
  }
  if (action.stand) {
    const item = villageObject('homeWordwatch')!;
    const at = visitedHome()?.layout.wordwatch ?? G.profile.furniture?.layout.wordwatch;
    if (item.away?.() || !at || item.at[0] !== at.x || item.at[1] !== at.z) throw Error('Missing home table');
    G.player.walkTo = null;
    G.player.place(new Vec3(item.stand[0], 0, item.stand[1]), 0);
  }
  if (action.sit) goUse(villageObject('homeWordwatch')!);
  const result = coopWordwatch(lab, { ...action, sit: false });
  return {
    ...result,
    here: G.arena.room === 'records' || G.arena.room === 'home',
    score: part('tally').textContent ? part('tally').textContent + ' · ' + part('danger').textContent
      : part('place').textContent,
  };
}
