// The Ghost's moves thought out off the page's thread (./ghostHand.ts asks, src/chess/ghost.ts thinks): the page sends
// the position and the level, and gets the move back, so a frame never waits on the Revenant's two seconds of looking.
import { fromFen } from '../../../chess/rules.ts';
import { ghostMove, type GhostLevel } from '../../../chess/ghost.ts';

self.onmessage = (e: MessageEvent<{ id: string; n: number; fen: string; level: GhostLevel }>) => {
  const { id, n, fen, level } = e.data;
  self.postMessage({ id, n, move: ghostMove(fromFen(fen), level) });
};
