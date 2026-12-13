// Use the board's actual cards and the partner's invitation popup.
import { G } from '../../../src/state';
import { chessMatch, chessPartners, moveMatch } from '../../../src/net/chessMatch';
import { squareAt } from '../../../src/chess/rules';
import { chessTable, piecesMoving } from '../../../src/world/chessTable';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import type { Lab } from './lab';

type Action = 'invite' | 'accept' | 'ready' | 'move' | 'resign' | 'read';
export function coopChess(_lab: Lab, { action }: { action: Action }) {
  const press = (selector: string) => document.querySelector<HTMLButtonElement>('#chess ' + selector)?.click();
  if (action === 'invite') {
    const board = villageObject('merchantChess')!;
    useOf('chess').use(board);
    if (chessPartners().length) press('.ch-card:nth-of-type(2)');
  }
  if (action === 'accept' || action === 'ready') press('.ch-b2');
  if (action === 'move') moveMatch(squareAt('e2'), squareAt('e4'));
  if (action === 'resign') { press('.ch-b2'); press('.ch-b2'); }
  const m = chessMatch();
  return {
    phase: m?.phase, side: m?.me, venue: m?.venue, moves: m?.game.moves.length, moving: piecesMoving(),
    sat: G.player.sitting.sat && m?.me && G.player.sitting.seat === chessTable()?.seats[m.me],
    open: !!document.querySelector('#chess:not(.hidden)'),
  };
}
