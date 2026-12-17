// One step from each party page. Read only what the player has in the kit, including the card buttons' names.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { enterRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { invitations, visitedHome } from '../../../src/game/home';
import { inviteHome } from '../../../src/net/homeVisits';
import { session } from '../../../src/net/session';
import { watchSounds } from '../../../src/core/sounds/wordwatch';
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

let chimes = 0;
const playChime = watchSounds.yourTurn;
export function coopHomeWordwatch(lab: Lab, action: Parameters<typeof coopWordwatch>[1] & {
  invite?: boolean; enter?: boolean; visitor?: boolean; stand?: boolean; endCheck?: boolean; review?: boolean;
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
  if (action.sit) {
    // The lab normally holds off ordinary sitting.
    G.player.sits = true;
    chimes = 0;
    watchSounds.yourTurn = () => { chimes++; return playChime(); };
    const chair = G.arena.seats.find(s => s.wordwatch === (visitedHome() ? 3 : 2));
    if (!chair?.entry) throw Error('No placed Wordwatch chair');
    G.player.place(new Vec3(chair.entry.x, chair.floor ?? 0, chair.entry.z), 0);
    if (!G.player.sitting.playAt(G.player, chair)) throw Error('Could not sit at the home table');
  }
  if (action.clue) {
    for (let i = 0; i < 5; ++i) part('number').click();
    if (part('number').textContent !== '× 6') throw Error('Missing six-word clue');
  }
  if (action.review) part('review').click();
  const result = coopWordwatch(lab, { ...action, sit: false });
  if (action.leave || action.endCheck) {
    watchSounds.yourTurn = playChime;
    G.player.sits = false;
  }
  return {
    ...result,
    chimes,
    outcome: part('cover').classList.contains('hidden') || part('finale').classList.contains('hidden')
      ? '' : part('outcome').textContent,
    sat: G.player.sitting.sat,
    guided: G.player.sitting.guided,
    chair: G.player.sitting.sat && G.player.sitting.guided ? G.player.sitting.seat?.wordwatch : -1,
    here: G.arena.room === 'records' || G.arena.room === 'home',
    score: part('tally').textContent ? part('tally').textContent + ' · ' + part('danger').textContent
      : part('place').textContent,
  };
}
