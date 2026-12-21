// The player's own Patch saves as the place a bank waits when the browser won't store it (src/loot/keptBanks.ts). One
// value holds them all. A guest has no saves, and Patch refuses some writes (its quota, its rate, another tab's write
// between ours): each comes back as an error, and the bank stays owed until a later try. The heroes themselves are in
// the browser's storage alone, for a guest and a signed-in player alike, and never in the regular game's accounts.
import type { BankKeeper, KeptBank } from '../../src/loot/keptBanks.ts';

const KEY = 'banks';

export interface Account {
  readonly player?: unknown;
  saves?: {
    get(key: string): Promise<unknown>;
    update(key: string, change: (value: unknown) => unknown): Promise<unknown>;
  };
}

export function accountBanks(sdk: () => Account | undefined): BankKeeper {
  async function ask<T>(call: (saves: NonNullable<Account['saves']>) => Promise<T>): Promise<T> {
    const patch = sdk();
    if (!patch?.saves || !patch.player) throw Error('No Patch account to keep banks on');
    try { return await call(patch.saves); }
    catch (error) {
      const { details } = error as { details?: { retry_after_s?: number } };
      throw Object.assign(Error('Patch did not take the bank', { cause: error }), { retryAfter: details?.retry_after_s });
    }
  }
  return {
    load: () => ask((saves) => saves.get(KEY)),
    // (an empty list clears the value)
    change: (fn: (list: unknown) => KeptBank[] | undefined) => ask(async (saves) => {
      await saves.update(KEY, (value) => {
        const list = fn(value);
        return list && !list.length ? null : list;
      });
    }),
  };
}
