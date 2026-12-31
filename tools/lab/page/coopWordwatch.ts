// One step from each party page. Read only what the player has in the kit, including the card buttons' names.
import { HOME_WORDWATCH } from '../../../src/data/houses/home';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { enterRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { invitations, visitedHome } from '../../../src/game/home';
import { inviteHome } from '../../../src/net/homeVisits';
import { session } from '../../../src/net/session';
import { watchSounds } from '../../../src/core/sounds/wordwatch';
import { keepFurniture, furnitureOf } from '../../../src/loot/decor';
/** where a new home has its card table */
const homeTable = { x: HOME_WORDWATCH.x, z: HOME_WORDWATCH.z, turn: 0 };
import { cells, part, sitDown } from './uiStates/wordwatch';

/** Play one step at the party’s Wordwatch table. */
export function coopWordwatch(
  _lab: Lab,
  action: {
    cup?: 'order' | 'grab' | 'sip' | 'down';
    sit?: boolean;
    go?: boolean;
    clue?: string;
    pick?: number;
    leave?: boolean;
    role?: number;
  }
) {
  if (action.sit) sitDown();
  if (action.role !== undefined) part('roles').querySelectorAll('button')[action.role].click();
  if (action.clue) {
    const field = part('word') as HTMLInputElement;
    field.value = action.clue;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (action.cup === 'order') {
    part('drinks').click();
    part('orders').querySelectorAll('button')[1].click();
    part('look').click();
  } else if (action.cup) part(action.cup).click();
  if (action.go) part('go').click();
  if (action.pick !== undefined) cells()[action.pick].click();
  if (action.leave) {
    part('leave').click();
    part('end').click();
  }
  return {
    drink: part('drinks-label').textContent,
    here: G.arena.room === 'tavern',
    cards: cells().map(c => c.ariaLabel || ''),
    // The nameplate also contains each player's own role. Only the
    // public tally and crow count should match once the deal starts.
    score: part('tally').textContent ? part('tally').textContent + ' · ' + part('danger').textContent
      : part('place').textContent,
    turn: part('turn').textContent,
    notified: !part('flash').classList.contains('hidden') && part('giver').textContent?.includes('Your turn'),
    active: cells().filter(c => !c.disabled).length,
  };
}

let chimes = 0;
const playChime = watchSounds.yourTurn;
/** Perform one home table action on the current party page. */
export function coopHomeWordwatch(lab: Lab, action: Parameters<typeof coopWordwatch>[1] & {
  invite?: boolean; enter?: boolean; visitor?: boolean; stand?: boolean; endCheck?: boolean; review?: boolean;
}) {
  if (action.invite) {
    keepFurniture(G.profile, { ...furnitureOf(G.profile), wordwatch: homeTable });
    for (const id of session.peers.keys()) inviteHome(id, true);
  }
  if (action.enter) {
    const owner = action.visitor ? [...invitations.keys()][0] : '';
    if (action.visitor && !owner) throw Error('Missing home invitation');
    enterRoom('records', owner);
  }
  if (action.stand) {
    const item = villageObject('homeWordwatch')!;
    if (item.away?.() || item.at[0] !== homeTable.x || item.at[1] !== homeTable.z) throw Error('Missing home table');
    G.player.walkTo = null;
    G.player.place(new Vec3(item.stand[0], 0, item.stand[1]), 0);
  }
  if (action.sit) {
    // The lab normally holds off ordinary sitting.
    G.player.sits = true;
    chimes = 0;
    watchSounds.yourTurn = () => {
      chimes++;
      return playChime();
    };
    const chair = G.arena.seats.find(s => s.wordwatch === (visitedHome() ? 3 : 2));
    if (!chair?.entry) throw Error('No placed Wordwatch chair');
    G.player.place(new Vec3(chair.entry.x, 0, chair.entry.z), 0);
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
