// What two players put on a game of chess at the tavern, and who keeps it: each side's stake is gear of its inventory
// and curios of its hero's, and the winner keeps both stakes; a draw, or a game that never ended (a player gone, a run
// starting), moves nothing. Plain lists alone, so it's tested under Node (`stakes.test.ts`, `npm run chess:test`); the
// match's protocol is net/chessMatch.ts, and what's checked of a partner's items as they come, loot/trade.ts.
import type { Colour } from './rules.ts';
import type { Item } from '../types';

/** the most of each a side may stake (the window shows them all without scrolling) */
export const STAKE_MOST = { items: 8, curios: 4 };

/** One side's stake: items of its inventory (whole, as its partner is shown them) and curios (ids, a copy an entry). */
export interface Stake { items: Item[]; curios: string[] }

export const NO_STAKE: Stake = { items: [], curios: [] };

/** Whether a stake holds nothing. */
export const emptyStake = (s: Stake): boolean => !s.items.length && !s.curios.length;

/** What a game's end means for one player's stores: the stake he gives up and the one he gets (each empty for a
 *  draw: nothing moves). `winner` null is a draw. */
export function settle(winner: Colour | null, me: Colour, mine: Stake, theirs: Stake): { lose: Stake; win: Stake } {
  if (!winner) return { lose: NO_STAKE, win: NO_STAKE };
  return winner === me ? { lose: NO_STAKE, win: { items: theirs.items, curios: theirs.curios } }
    : { lose: { items: mine.items, curios: mine.curios }, win: NO_STAKE };
}

/** The curios `want` taken from `owned`, a copy each (null: `owned` doesn't hold that many of one of them). */
export function withoutCopies(owned: readonly string[], want: readonly string[]): string[] | null {
  const left = [...owned];
  for (const id of want) {
    const i = left.lastIndexOf(id);
    if (i < 0) return null;
    left.splice(i, 1);
  }
  return left;
}

/** Whether `owned` holds every curio of `want`, as many copies as it names. */
export const holdsCopies = (owned: readonly string[], want: readonly string[]): boolean => !!withoutCopies(owned, want);

/** The hero's stores as a stake touches them: his inventory and his curios. */
export interface StakeStores { inventory: Item[]; decor?: string[] }

/** Why our stake `s` can't be given from `p` as it stands (null: it can): each item still in the inventory, each curio
 *  still owned as many times as staked, and no more of either than a stake holds. */
export function stakeProblem(p: StakeStores, s: { items: readonly string[]; curios: readonly string[] }): string | null {
  if (s.items.length > STAKE_MOST.items || s.curios.length > STAKE_MOST.curios) return 'Too much staked';
  if (new Set(s.items).size !== s.items.length) return 'An item is staked twice';
  if (!s.items.every((id) => p.inventory.some((it) => it.id === id))) return 'A staked item is no longer in your inventory';
  if (!holdsCopies(p.decor ?? [], s.curios)) return 'A staked curio is no longer yours';
  return null;
}

/** The game's end on our stores `p`: what we lost out of them, what we won into them (each item a fresh id from
 *  `freshId`: another game's ids can clash with ours, as a trade's). Returns the items added. A curio lost that's no
 *  longer owned is passed over (the stake was checked as the game started, and nothing gives one up but this). */
export function applySettlement(p: StakeStores, lose: Stake, win: Stake, freshId: () => string): Item[] {
  const out = new Set(lose.items.map((it) => it.id));
  p.inventory = p.inventory.filter((it) => !out.has(it.id));
  let decor = [...(p.decor ?? [])];
  for (const id of lose.curios) decor = withoutCopies(decor, [id]) ?? decor;
  decor.push(...win.curios);
  if (decor.length || p.decor) p.decor = decor;
  const added = win.items.map((it) => ({ ...it, id: freshId() }));
  p.inventory.unshift(...added);
  return added;
}

/** Curio ids as they came over the link (null: not a list of known ones, or more than a stake holds). */
export function cleanCurios(raw: unknown, known: (id: string) => boolean): string[] | null {
  if (!Array.isArray(raw) || raw.length > STAKE_MOST.curios) return null;
  return raw.every((id) => typeof id === 'string' && known(id)) ? raw as string[] : null;
}
