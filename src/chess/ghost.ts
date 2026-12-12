// The Ghost at the tavern's table: a player of chess with no body (Kenneth: "allow to play against a ghost ... gear
// rarity depends on difficulty you pick for the ghots"). Plain data and search like rules.ts, free of the engine and
// the DOM: `ghostMove` answers its move in a position, as well as its level lets it see. Each level looks a number of
// moves ahead (`deep`, each answer's captures followed to their end), within a time (`ms`), and misjudges each move a
// little (`blur`, centipawns): the lowest sees one move and blunders, the highest four or more and doesn't. Run off the
// page's own thread (ghost.worker.ts), so the frame never waits on it.
import { inCheck, play, pseudoMoves, type Colour, type Kind, type Move, type Position } from './rules.ts';

/** The Ghost's levels, weakest first, each with its name, what it's like, how deep and long it looks, how much it
 *  misjudges, and the gear its defeat gives (Kenneth: "gear rarity depends on difficulty you pick"; a rarity up from
 *  Magic to Legendary, "should be pretty good gear as well"). */
export const GHOST_LEVELS = {
  wisp: { name: 'Wisp', said: 'Easy · wins a Rare item', deep: 1, ms: 300, blur: 160, prize: 'rare' },
  shade: { name: 'Shade', said: 'Fair · wins an Epic item', deep: 2, ms: 600, blur: 45, prize: 'epic' },
  wraith: { name: 'Wraith', said: 'Hard · wins a Legendary item', deep: 3, ms: 1500, blur: 12, prize: 'legendary' },
  revenant: { name: 'Revenant', said: 'Cruel · wins an Ascendant item', deep: 5, ms: 2600, blur: 0, prize: 'ascendant' },
} as const;
export type GhostLevel = keyof typeof GHOST_LEVELS;
export const GHOST_LEVEL_IDS = Object.keys(GHOST_LEVELS) as GhostLevel[];

/** each kind's worth (centipawns) */
const WORTH: Record<Kind, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
/** where each kind likes to stand, from white's side (a1 first; black's read mirrored), centipawns */
const PLACE: Record<Kind, number[]> = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, -20, -20, 10, 10, 5, 5, -5, -10, 0, 0, -10, -5, 5, 0, 0, 0, 20, 20, 0, 0, 0,
    5, 5, 10, 25, 25, 10, 5, 5, 10, 10, 20, 30, 30, 20, 10, 10, 50, 50, 50, 50, 50, 50, 50, 50, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 5, 5, 0, -20, -40, -30, 5, 10, 15, 15, 10, 5, -30, -30, 0,
    15, 20, 20, 15, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 10, 15, 15, 10, 0, -30, -40, -20, 0, 0, 0, 0, -20,
    -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 5, 0, 0, 0, 0, 5, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 0, 10,
    10, 10, 10, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 0, 0, 0, 0, 0, 0, -10, -20,
    -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 5, 5, 0, 0, 0, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0,
    0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 5, 10, 10, 10, 10, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 5, 0, 0, 0, 0, -10, -10, 5, 5, 5, 5, 5, 0, -10, 0, 0, 5, 5, 5, 5, 0,
    -5, -5, 0, 5, 5, 5, 5, 0, -5, -10, 0, 5, 5, 5, 5, 0, -10, -10, 0, 0, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10,
    -10, -20],
  k: [20, 30, 10, 0, 0, 10, 30, 20, 20, 20, 0, 0, 0, 0, 20, 20, -10, -20, -20, -20, -20, -20, -20, -10, -20, -30, -30,
    -40, -40, -30, -30, -20, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40,
    -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30],
};
/** a mate's score (less the plies to it, so the nearer is taken) */
const MATE = 100000;

/** How the position stands for the side to move (centipawns). */
export function judge(pos: Position): number {
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = pos.board[sq];
    if (!p) continue;
    const v = WORTH[p.k] + PLACE[p.k][p.c === 'w' ? sq : sq ^ 56];
    score += p.c === 'w' ? v : -v;
  }
  return pos.turn === 'w' ? score : -score;
}

/** Every move of the side to move that doesn't leave its king in check, with the position after it, captures and
 *  promotions first, the most taken by the least first (`only`: captures and promotions alone). */
function moves(pos: Position, only = false): { m: Move; next: Position; gain: number }[] {
  const out: { m: Move; next: Position; gain: number }[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = pos.board[sq];
    if (!p || p.c !== pos.turn) continue;
    for (const m of pseudoMoves(pos, sq)) {
      const took = pos.board[m.to] ?? (p.k === 'p' && m.to === pos.ep ? { k: 'p' as Kind } : null);
      const gain = (took ? WORTH[took.k] * 10 - WORTH[p.k] / 10 : 0) + (m.promo ? WORTH[m.promo] * 10 : 0);
      if (only && !gain) continue;
      const next = play(pos, m);
      if (inCheck(next, pos.turn)) continue;
      out.push({ m, next, gain });
    }
  }
  return out.sort((a, b) => b.gain - a.gain);
}

/** A search's own clock, run out by `until` (ms, Date.now's) */
class OutOfTime extends Error {}
interface Search { until: number; nodes: number }

/** The captures followed to where none is worth making, the side to move free to stand (`stand` pat) instead. */
function quiet(pos: Position, alpha: number, beta: number, s: Search, depth: number): number {
  if ((++s.nodes & 1023) === 0 && Date.now() > s.until) throw new OutOfTime();
  const stand = judge(pos);
  if (stand >= beta || depth <= 0) return stand;
  if (stand > alpha) alpha = stand;
  for (const { next } of moves(pos, true)) {
    const v = -quiet(next, -beta, -alpha, s, depth - 1);
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

/** The position's worth for the side to move, looked `depth` moves ahead (`ply` from the root). */
function search(pos: Position, depth: number, alpha: number, beta: number, ply: number, s: Search): number {
  if (depth <= 0) return quiet(pos, alpha, beta, s, 6);
  if ((++s.nodes & 1023) === 0 && Date.now() > s.until) throw new OutOfTime();
  const list = moves(pos);
  if (!list.length) return inCheck(pos, pos.turn) ? -MATE + ply : 0;
  let best = -Infinity;
  for (const { next } of list) {
    const v = -search(next, depth - 1, -beta, -alpha, ply + 1, s);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

/** The Ghost's move in `pos` at `level` (null: none to make), `rand` its dice (0 to 1). Each depth searched in turn,
 *  the deepest finished kept; each move's worth blurred by up to the level's `blur` before the best is taken. */
export function ghostMove(pos: Position, level: GhostLevel, rand: () => number = Math.random): Move | null {
  const look = GHOST_LEVELS[level];
  const root = moves(pos);
  if (!root.length) return null;
  if (root.length === 1) return root[0].m;
  const s: Search = { until: Date.now() + look.ms, nodes: 0 };
  // (the dice drawn once a move, so a deeper look keeps the same misjudgement)
  const blur = root.map(() => (rand() * 2 - 1) * look.blur);
  let worths: number[] | null = null;
  for (let depth = 1; depth <= look.deep; depth++) {
    const now: number[] = [];
    try {
      // (the last depth's best looked at first, so a cut-off search still weighed it)
      const order = worths ? root.map((_, i) => i).sort((a, b) => worths![b] - worths![a]) : root.map((_, i) => i);
      // (each move's worth found exactly as far as the blur could make it the one taken: one worse than the best by
      // twice the blur or more is cut short, its worth then only a bound no blur lifts past the best)
      let alpha = -Infinity;
      const room = 2 * look.blur + 1;
      for (const i of order) {
        const v = -search(root[i].next, depth - 1, -Infinity, -(alpha - room), 1, s);
        now[i] = v;
        if (v > alpha) alpha = v;
      }
    } catch (e) {
      if (e instanceof OutOfTime) break;
      throw e;
    }
    worths = now;
  }
  worths ??= root.map(() => 0);
  let best = 0;
  for (let i = 1; i < root.length; i++) if (worths[i] + blur[i] > worths[best] + blur[best]) best = i;
  return root[best].m;
}

/** Whether the Ghost takes a draw offered in `pos` as `side`: only where it stands a pawn and a half or more worse. */
export function ghostTakesDraw(pos: Position, side: Colour): boolean {
  const v = pos.turn === side ? judge(pos) : -judge(pos);
  return v <= -150;
}
