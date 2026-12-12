// A player's chess rating (Kenneth: "a sort of score that a computer acesses you on when playing against each other,
// or against itself (when playing practice score not impacted) ... anywhere from 0 to a couple 1000, should save in
// between games and sync"): Elo's, as chess keeps it. Each game against a partner or the Ghost moves it by how far the
// result was from what the two ratings expected; playing both sides alone moves nothing. Plain data, free of the
// engine and the DOM, so its tests run under plain node.
import type { GhostLevel } from './ghost.ts';

/** A hero's games rated: his rating, and how many he has played, won, lost and drawn. */
export interface ChessRecord { rating: number; games: number; won: number; lost: number; drawn: number }

/** where a rating starts, the least and the most it can be */
export const RATING = { start: 800, least: 0, most: 3000 } as const;

/** how far one game moves a rating: more over a player's first games, while it finds its level */
const K = { early: 40, later: 24, earlyGames: 20 } as const;

/** Each level of the Ghost's rating, as a partner's would be: what a game against it is weighed against. */
export const GHOST_RATING: Record<GhostLevel, number> = { wisp: 500, shade: 900, wraith: 1300, revenant: 1800 };

/** A record no game has moved yet. */
export const freshRecord = (): ChessRecord => ({ rating: RATING.start, games: 0, won: 0, lost: 0, drawn: 0 });

/** The share of a point `rating` is expected to score against `against` (0 to 1). */
export function expected(rating: number, against: number): number {
  return 1 / (1 + 10 ** ((against - rating) / 400));
}

/** The result of a game: 1 won, 0.5 drawn, 0 lost. */
export type Score = 0 | 0.5 | 1;

/** `rec` after a game scored `score` against a player rated `against`: its rating moved and held in range, the game
 *  counted. A new record, `rec` left as it was. */
export function rated(rec: ChessRecord, against: number, score: Score): ChessRecord {
  const k = rec.games < K.earlyGames ? K.early : K.later;
  const moved = Math.round(rec.rating + k * (score - expected(rec.rating, against)));
  return {
    rating: Math.max(RATING.least, Math.min(RATING.most, moved)),
    games: rec.games + 1,
    won: rec.won + (score === 1 ? 1 : 0),
    lost: rec.lost + (score === 0 ? 1 : 0),
    drawn: rec.drawn + (score === 0.5 ? 1 : 0),
  };
}

/** A record as a save or a partner's game has it, made sound (null: not one): whole counts, a rating in range. */
export function cleanRecord(raw: unknown): ChessRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  if (typeof r.rating !== 'number' || !Number.isFinite(r.rating)) return null;
  return { rating: Math.max(RATING.least, Math.min(RATING.most, Math.round(r.rating))), games: n(r.games), won: n(r.won),
    lost: n(r.lost), drawn: n(r.drawn) };
}
