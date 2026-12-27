// `lab coop --scenarios keeper-chess` on each page (node/coopKeeperChess.mjs): the tavern's keeper called to a game of
// chess in the middle of a wipe, and his cloth as this game shows it.
import { offDuty } from '../../../src/chess/villagers';
import { PLACES } from '../../../src/data/tavern';
import { closeMatch, resignMatch } from '../../../src/net/chessMatch';
import { G } from '../../../src/state';
import { KEEPER_RAG } from '../../../src/world/tavernKeeper';
import { finishVisit, requestGame } from '../../../src/ui/screens/chess/visit';
import { clothOf, type Cloth } from './keeperClothAtChess';
import { builtRoom } from './roomFrame';

/** What a page is asked: his wipe begun (the host's), the call to the board, his game over, the canary's fault, or
 *  nothing but a look. */
export type KeeperChessStep = 'wipe' | 'call' | 'home' | 'plant' | 'look';

/** how far along the bar from the cask his cloth is seen whole from above (m) */
const CLEAR_OF_CASK = 0.55;

/** His cloth on this game, whether it's spread clear of the cask, and whether he's away at the board. */
export interface KeeperChessSeen extends Cloth {
  clear: boolean;
  away: boolean;
}

/** One step taken on this page, and what it shows then. */
export function keeperChessStep(step: KeeperChessStep): KeeperChessSeen {
  const tv = G.arena.rooms.tavern!.tavern!()!;
  if (step === 'wipe') tv.setTask('wipeBar');
  if (step === 'call') requestGame('bertram');
  // (as Leave does: his game left unfinished, the next hero to ask him was told one is under way)
  if (step === 'home') {
    resignMatch();
    closeMatch();
    finishVisit();
  }
  if (step === 'plant') KEEPER_RAG.leftBehind = true;
  const room = builtRoom('tavern').group, cloth = clothOf(tv, room);
  const { z } = room.getObjectByName('keeper rag flat')!.position;
  const clear = cloth.spread && Math.abs(z - PLACES.cask.z) > CLEAR_OF_CASK;
  return { ...cloth, clear, away: offDuty('bertram') };
}
