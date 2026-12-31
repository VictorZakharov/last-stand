// Two real players with deliberately different records. Visits use the same roster,
// door, number keys and rooms as play, on the paired clocks of trainingCoop.mjs.
import { G } from '../../../src/state';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { DECOR, DECOR_IDS } from '../../../src/data/decor';
import { keepArrangement } from '../../../src/loot/decor';
import { invitations, visiting, visitedHome } from '../../../src/game/home';
import { enterRoom, leaveRoom, recordsShown, roomHere } from '../../../src/game/rooms';
import { useOf } from '../../../src/game/villageUses';
import { inviteHome } from '../../../src/net/homeVisits';
import { leaveRoom as leaveParty, session } from '../../../src/net/session';
import { openCoop } from '../../../src/ui/coop';
import { homesteadOpen } from '../../../src/ui/screens/homestead/homestead';
import { showVillageCard } from '../../../src/ui/villageCard';
import { carriedParts } from './tableFlight';
import type { Lab, Report } from './lab';

/** One player action in a visit between two homes. */
export type VisitStep = 'visit-start' | 'visit-roster' | 'visit-guests' | 'visit-invite' | 'visit-door'
  | 'visit-own' | 'visit-back' | 'visit-again' | 'visit-other' | 'visit-together' | 'visit-plan'
  | 'visit-restore' | 'visit-revoke' | 'visit-ended' | 'visit-all' | 'visit-menu' | 'visit-third'
  | 'visit-return' | 'visit-fourth' | 'visit-party' | 'visit-left';

/** Perform one step of the visit on the current player’s page. */
export async function visitStep(lab: Lab, step: VisitStep, host: boolean): Promise<Report> {
  const problems: string[] = [];
  const check = (ok: boolean, problem: string) => { if (!ok) problems.push(step + ': ' + problem); };
  const partner = G.players.find(p => !p.local);
  const together = !!partner && !partner.away && partner.obj.visible;
  const key = (code: string) => lab.press(code);
  const click = (selector: string) => {
    const button = document.querySelector<HTMLButtonElement>(selector);
    check(!!button && !button.disabled, selector + ' missing or disabled');
    button?.click();
  };
  const door = () => {
    check(homesteadOpen() && !roomHere(), 'single E did not offer a choice');
    check(document.querySelectorAll('#home-rows .home-row').length === 2, 'expected own and invited homes');
  };
  const curio = DECOR_IDS.find(id => !DECOR[id].special)!;
  switch (step) {
    case 'visit-start':
      G.profile.records.bestScore = host ? 725 : 124;
      if (host) G.profile.decor = [curio];
      enterRoom('records');
      break;
    case 'visit-all':
      for (const id of session.peers.keys()) inviteHome(id, true);
      leaveRoom();
      break;
    case 'visit-menu':
      check(invitations.size === 3, 'not all invitations arrived');
      await key('KeyE');
      break;
    case 'visit-third':
      check(homesteadOpen() && document.querySelectorAll('#home-rows button').length === 4, 'missing options');
      await key('Digit3');
      break;
    case 'visit-return': {
      const third = [...session.peers.values()].sort((a, b) => a.slot - b.slot)[1];
      check(visiting === third.id && roomHere() === 'records', '3 did not select the second invite');
      leaveRoom();
      break;
    }
    case 'visit-fourth':
      await key(G.player.slot === 3 ? 'Digit1' : 'Digit4');
      break;
    case 'visit-party':
      check(
        roomHere() === 'records' && G.players.filter(p => p.obj.visible && !p.away).length === 4,
        `expected four heroes at the last house, got ${roomHere()} with ${
          G.players.filter(p => !p.away).length
        } present`
      );
      if (G.player.slot === 3) leaveParty();
      break;
    case 'visit-left':
      if (session.peers.size) {
        check(invitations.size === 2 && !visiting && !roomHere(), 'owner left but guests stayed');
      }
      break;
    case 'visit-roster':
      check(!together && roomHere() === 'records', 'private homes leaked');
      if (host) openCoop(true);
      else leaveRoom();
      break;
    case 'visit-guests':
      if (host) click('.coop-guests');
      break;
    case 'visit-invite':
      if (host) {
        click('#home-rows .home-row');
        click('#homestead .home-close');
      }
      break;
    case 'visit-door':
    case 'visit-again':
      if (!host) {
        check(invitations.size === 1, 'invitation missing');
        await key('KeyE');
      }
      break;
    case 'visit-own':
      if (!host) {
        door();
        await key('Digit1');
      }
      break;
    case 'visit-back':
      check(roomHere() === 'records' && !visiting && !together, '1 did not keep homes separate');
      if (!host) leaveRoom();
      break;
    case 'visit-other':
      if (!host) {
        door();
        await key('Digit2');
      }
      break;
    case 'visit-together':
      check(roomHere() === 'records' && together, 'partner missing from shared home');
      check(recordsShown().left.rows[2][1] === '725', 'wrong records displayed');
      if (host) {
        keepArrangement(G.profile, new Map([[DECOR[curio].spot, curio]]), new Map([[DECOR[curio].spot, 90]]));
        useOf('warTable').use(HOUSE_OBJECTS.find(o => o.id === 'warTable')!);
      } else {
        check(!!visiting && G.profile.records.bestScore === 124, 'wrong profile or home');
        enterRoom('home');
      }
      break;
    case 'visit-plan':
      check(together && !!partner && (carriedParts(partner) > 0) === host && (carriedParts(G.player) === 0) === host,
        'visibility or table gear in connected rooms');
      if (host) showVillageCard(null);
      else check(visitedHome()?.turns.get(DECOR[curio].spot) === 90, 'display change missing');
      break;
    case 'visit-restore':
      check(together && !!partner && carriedParts(partner) > 0 && carriedParts(G.player) > 0, 'gear not restored');
      if (host) {
        openCoop(true);
        click('.coop-guests');
      }
      break;
    case 'visit-revoke':
      if (host) {
        click('#home-rows .home-row.invited');
        click('#homestead .home-close');
      }
      break;
    case 'visit-ended':
      check(
        !together && !invitations.size && !visiting && roomHere() === (host ? 'records' : null),
        'revocation failed'
      );
      if (!host) check(recordsShown().left.rows[2][1] === '124', 'records not restored');
  }
  return { text: step, problems };
}
