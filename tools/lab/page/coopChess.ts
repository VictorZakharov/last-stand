// Use the board's actual cards and the partner's invitation popup.
import { G } from '../../../src/state';
import { invitations } from '../../../src/game/home';
import { enterRoom } from '../../../src/game/rooms';
import { chessMatch, chessPartners, moveMatch } from '../../../src/net/chessMatch';
import { squareAt } from '../../../src/chess/rules';
import { chessTable, piecesMoving } from '../../../src/world/chessTable';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import type { Lab } from './lab';

type Action = 'invite' | 'accept' | 'ready' | 'move' | 'resign' | 'leave' | 'read' | 'guests' | 'visit';
export function coopChess(_lab: Lab, { action }: { action: Action }) {
  const press = (selector: string) => document.querySelector<HTMLButtonElement>('#chess ' + selector)?.click();
  if (action === 'guests') {
    useOf('chess').use(villageObject('homeChess')!);
    press('.ch-card:last-child');
    document.querySelector<HTMLButtonElement>('#home-rows button')?.click();
    document.querySelector<HTMLButtonElement>('#homestead .home-close')?.click();
  }
  if (action === 'visit') {
    const owner = [...invitations.keys()][0];
    if (!owner) throw new Error('No Homestead invitation');
    enterRoom('records', owner);
  }
  if (action === 'invite') {
    const board = villageObject(G.arena.room + 'Chess')!;
    useOf('chess').use(board);
    if (chessPartners().length) press('.ch-card:last-child');
  }
  if (action === 'accept' || action === 'ready') press('.ch-b2');
  if (action === 'move') moveMatch(squareAt('e2'), squareAt('e4'));
  if (action === 'resign') { press('.ch-b2'); press('.ch-b2'); }
  if (action === 'leave') press('.ch-close');
  const m = chessMatch();
  return {
    phase: m?.phase, side: m?.me, venue: m?.venue, moves: m?.game.moves.length, moving: piecesMoving(),
    sat: G.player.sitting.sat && m?.me && G.player.sitting.seat === chessTable()?.seats[m.me],
    at: [G.player.pos.x, G.player.pos.z], walking: G.player.sitting.walking, guided: G.player.sitting.guided,
    partners: chessPartners().length,
    partner: chessPartners().some(p => p.id === m?.with && !p.player.away && p.player.obj.visible),
    open: !!document.querySelector('#chess:not(.hidden)'),
  };
}
