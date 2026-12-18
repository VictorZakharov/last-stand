import type { Profile } from '../types';

// The smallest price increment is a level step on a rare with Odo's markup.
// Keep the saved ledger integral so splitting a payment never loses change.
const units = 10000;
const ticks = (value: number) => Math.round(value * units);
function balance(p: Profile): number {
  const n = p.storeCredit ?? 0;
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

export const creditOf = (p: Profile) => balance(p) / units;
export const showValue = (value: number) => String(ticks(value) / units);

/** The same quote drives the review line and the committed trade. Only the
 * shortfall is charged. Extra value on an explicit offer goes on account. */
export function quote(p: Profile, price: number, offered: number) {
  const before = balance(p);
  const cost = ticks(price), value = ticks(offered);
  const left = before + value - cost;
  return {
    applied: Math.min(before, Math.max(0, cost - value)) / units,
    change: Math.max(0, value - cost) / units,
    after: Math.max(0, left) / units,
    missing: Math.max(0, -left) / units,
    valid: Number.isSafeInteger(left) && left >= 0 && value >= 0 && cost >= 0,
    ticks: left,
  };
}
