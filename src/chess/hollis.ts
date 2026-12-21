// Local commentary only. Remember the last board to tell which piece just came off it.
import type { ChessGame, Colour, Position } from './rules.ts';

export type ChessLine = 'white' | 'black' | 'check' | 'checked' | 'mate' | 'lost' | 'draw' | 'brilliant' | 'castle'
  | 'queen' | 'promote' | 'take' | 'trade' | 'resign' | 'accept' | 'decline';

export class ChessCommentary {
  private board?: Position['board'];
  private ply = -1;
  private finished = false;
  private lastAside = -4;
  private used = new Set<ChessLine>();

  hear(game: ChessGame, hero: Colour, declined = false): ChessLine | null {
    const { moves, pos, ending, last, sans } = game;
    if (this.finished) return null;
    if (ending) {
      this.finished = true;
      if (ending.why === 'resigned') return 'resign';
      if (ending.why === 'agreed') return 'accept';
      if (!ending.winner) return 'draw';
      return ending.winner === hero ? 'lost' : 'mate';
    }
    if (this.ply === moves.length) return declined ? 'decline' : null;
    const victim = last && this.ply + 1 === moves.length ? this.board?.[last.to] : null;
    this.board = pos.board;
    this.ply = moves.length;
    // An offer can arrive during the move animation. Its answer takes priority over the aside.
    if (declined) return 'decline';
    if (!last) return hero === 'w' ? 'white' : 'black';
    const ours = game.turn !== hero, move = sans[this.ply - 1];
    const check = move.endsWith('+');
    // One remark per event. Let the board stay quiet between the less important asides.
    let line: ChessLine | undefined;
    if (ours && victim?.k === 'q') line = 'queen';
    else if (last.promo) line = 'promote';
    else if (ours && check && move.includes('x')) line = 'brilliant';
    else if (check) line = ours ? 'checked' : 'check';
    else if (ours && move.startsWith('O-O')) line = 'castle';
    else if (move.includes('x')) {
      if (moves[this.ply - 2]?.to === last.to && sans[this.ply - 2].includes('x')) line = 'trade';
      else if (!ours) line = 'take';
      else if (victim && victim.k !== 'p') line = 'brilliant';
    }
    if (!line || this.used.has(line) || (!check && !last.promo && line !== 'queen' && this.ply - this.lastAside < 4)) return null;
    this.used.add(line);
    this.lastAside = this.ply;
    return line;
  }
}
