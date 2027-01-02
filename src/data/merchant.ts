// The village's merchant (loot/merchant.ts trades, ui/merchant.ts shows it): what gear is worth to him, his cut, and
// how his stock is made and when it changes. Gear for gear, no gold. He takes every rarity, common to ultimate, at
// a steep multiple of the one below (a single ascendant pays for many times an epic's price); he sells nothing above
// legendary, whose fair price a strong inventory can still pay, where an ascendant's or an ultimate's would take more
// than the inventory's 40 places hold.

/** The rarities he takes: every one, common to ultimate. He sells fewer, common to legendary (`STOCK_RARITIES`): an
 *  ascendant's or an ultimate's fair price is past what 60 pieces can pay. He once dealt in nothing above epic either way (from
 *  the owner and the maintainer: "Remove, just up to epic", "I don't think we should give legendary or ascendant at
 *  all"); a stash of legendaries then had nothing he would take (#985), and the owner chose to have him take every
 *  rarity and sell up to legendary (on #1025's review), legendary held to wave 8 and its fair price (`STOCKED_FROM`,
 *  `RARITY_VALUE`). */
export type TradedRarity = 'common' | 'magic' | 'rare' | 'epic' | 'legendary' | 'ascendant' | 'ultimate';
export const TRADED: readonly TradedRarity[] = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];

/**
 * What a piece of gear is worth by its rarity, in the cheapest common's (a common of item level 1 is 1). Taken from how
 * often each drops (`LOOT.rarityWeights` in data/waves.ts), rounded so each rung is a few of the one below: a magic 2
 * commons, a rare a little over 2 magics, an epic about 4.5 rares. A legendary is 6.25 epics, not 4.5: its road sets it
 * (a run to wave 8 drops 152.5 of lesser gear for each legendary, so it must ask 156.25, `lab merchant` holds this), an
 * ascendant about 4.5 legendaries and an ultimate about 4.5 ascendants: one ascendant of the sixth level is worth 22
 * of his epics' prices.
 * A run's gear below epic is worth 65 for every epic it drops at wave 1, 34 on a run to wave 4, 24.5 to wave 6,
 * 18.5 to wave 10 (`npm run lab -- merchant` works it out from the drop rates): an epic asking 25 (its 20 and the cut)
 * is never a faster road to epics than playing where he sells them (`STOCKED_FROM`), and it's 25 commons of its level
 * at most, 6 rares, far under the inventory's 40.
 */
export const RARITY_VALUE: Record<TradedRarity, number> =
  { common: 1, magic: 2, rare: 4.5, epic: 20, legendary: 125, ascendant: 550, ultimate: 2500 };

/** How much more a piece is worth for each item level over the first (its stats grow about a tenth a level). */
export const VALUE_PER_LEVEL = 0.1;

/** The merchant's cut: what he asks is his piece's worth times this, so trading down and back up loses a fifth. */
export const CUT = 1.25;

/** The Last Wagon takes 15% off the final asking price, never a deposit.
 *  Round once in the ledger's integer ten-thousandths, on both sides of an order. */
export const wagonTicks = (listedTicks: number): number => Math.round(listedTicks * 85 / 100);

/**
 * The best wave a hero must have reached for him to sell each rarity: before it, a run's gear below that rarity is worth
 * more than he asks for each piece of it the run drops, and buying would beat playing for it (a rare asks 5.6; a run to
 * wave 4 drops 6.3 of commons and magics for each rare, one to wave 5 4.8; an epic asks 25, a run to wave 5 drops 26.3
 * of gear below epic for each epic, one to wave 6 24.5). A rarity not stocked yet comes as the best one that is.
 * Ascendant's and ultimate's waves are never reached: his stock is held to legendary at most (`stockedAs`), these two
 * only fill out the record.
 */
export const STOCKED_FROM: Record<TradedRarity, number> =
  { common: 1, magic: 1, rare: 5, epic: 6, legendary: 8, ascendant: 12, ultimate: 16 };

/** His stock: the rarities of its pieces, each of a slot of its own the hero's class wears, at the item level of the
 *  best wave the hero has reached, give or take one. The legendary comes as an epic below wave 8; past the two cheap
 *  wares, each slot is held up to what the inventory can pay (`AFFORD_SHARE`), never above what the wave sells. */
export const STOCK_RARITIES: readonly TradedRarity[] = ['magic', 'rare', 'rare', 'epic', 'legendary'];

/** A ware is held to a rarity the hero can afford while he asks no more than this share of the inventory's whole worth. */
export const AFFORD_SHARE = 1;

/**
 * He restocks once every this many runs begun (`records.runs`): tied to play, so waiting doesn't refresh him and a
 * stock can be looked at again after a reload; a new hero meets a stock at once. What's left of the old stock goes.
 */
export const RESTOCK_RUNS = 3;
