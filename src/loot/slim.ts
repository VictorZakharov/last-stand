// A hero's profile as it's worth storing: what nothing reads again left out, each time he's saved (`saveProfile`), so
// neither the browser, the upload nor the cloud keeps it. Everything he owns, wears, has earned or placed stays, and
// every field left reads as it did, on a page from before this too (it only finds less). Pure, with no import of the
// game's, so `slim.test.ts` and `cloudSettle.test.ts` run it under Node (`npm run loot:test`).
//   - the house as a hero left it, once another of the slot's heroes has arranged it since: each reader takes the
//     slot's newest alone (`furnitureOf`, `plansOf`, `arrangementOf` in decor.ts), so the older copies were dead;
//   - his receipts for curios he has collected: the curio is in `decor`, and only one still on its way is read. One
//     bought by another hero stays (it's what keeps that hero's order from coming twice), and so does his newest (it
//     says he has had a delivery: ui/screens/merchant/delivery.ts points the way to a first one);
//   - on the War Table's boards, how many foes a time's run slew, shown nowhere, and the time of day it was set (its
//     day is shown): to the quarter hour, which is the same day in every time zone;
//   - the fraction of a point of damage in an Insight's use.
import type { Profile } from '../types';

type Stamped = { at: number } | null | undefined;
type Receipts = NonNullable<Profile['curioOrders']>;

const QUARTER_HOUR_MS = 15 * 60_000;

/** Whether one of `others` was stamped after `mine`, so `mine` is never read again. */
const outdated = (mine: Stamped, others: Stamped[]): boolean =>
  !!mine && others.some((other) => !!other && Number.isFinite(other.at) && other.at > mine.at);

/** `p`'s saved layouts without those another hero has saved over since (null keeps the others' places). */
function plansKept(plans: Profile['homePlans'], others: readonly Profile[]): Profile['homePlans'] {
  // (as `plansOf` judges a plan: one it passes over replaces nothing)
  const valid = (plan: NonNullable<Profile['homePlans']>[number] | undefined) =>
    (plan && typeof plan.name === 'string' && Number.isSafeInteger(plan.at) ? plan : null);
  if (!Array.isArray(plans)) return undefined;
  const kept = plans.map((plan, i) => (outdated(plan, others.map((other) => valid(other.homePlans?.[i]))) ? null : plan));
  return kept.some(Boolean) ? kept as Profile['homePlans'] : undefined;
}

/** When the order a receipt's key names was placed (`mage/bust/1792365480081`). */
const orderedAt = (key: string): number => Number(key.slice(key.lastIndexOf('/') + 1)) || 0;

/** Hero `classId`'s receipts without those of his own orders he has collected, but the newest. */
function receiptsKept(receipts: Receipts, classId: string): Receipts {
  const collected = Object.keys(receipts).filter((key) => key.startsWith(`${classId}/`) && receipts[key]?.at === 0);
  const newest = collected.reduce((most, key) => (orderedAt(key) > orderedAt(most) ? key : most), collected[0]);
  const gone = new Set(collected.filter((key) => key !== newest));
  return Object.fromEntries(Object.entries(receipts).filter(([key]) => !gone.has(key)));
}

function recordsKept(records: Profile['records']): Profile['records'] {
  if (!records?.trials) return records;
  const times = Object.entries(records.trials).map(([board, list]) => [board, !Array.isArray(list) ? list : list.map((time) => {
    if (!time || typeof time !== 'object') return time;
    const { kills: _unread, ...kept } = time as typeof time & { kills?: number };
    return Number.isFinite(kept.at) ? { ...kept, at: kept.at - kept.at % QUARTER_HOUR_MS } : kept;
  })]);
  return { ...records, trials: Object.fromEntries(times) };
}

function insightsKept(insights: NonNullable<Profile['insights']>): NonNullable<Profile['insights']> {
  // (down, so one not used up stays so: a budget is whole, `lasts` in game/insights.ts)
  const known = Object.entries(insights.known ?? {}).map(([foe, learnt]) =>
    [foe, Number.isFinite(learnt?.used) ? { ...learnt, used: Math.floor(learnt.used) } : learnt]);
  return { ...insights, known: Object.fromEntries(known) };
}

/** `p` as it's stored, a copy (`p` itself unchanged). `others`: the save slot's other heroes as they are stored. */
export function slimProfile(p: Profile, others: readonly Profile[]): Profile {
  const slim: Profile = { ...p, records: recordsKept(p.records) };
  if (outdated(p.furniture, others.map((other) => other.furniture))) delete slim.furniture;
  if (outdated(p.decorShown, others.map((other) => other.decorShown))) delete slim.decorShown;
  if (p.homePlans) slim.homePlans = plansKept(p.homePlans, others);
  if (p.curioOrders) slim.curioOrders = receiptsKept(p.curioOrders, p.classId);
  if (p.insights) slim.insights = insightsKept(p.insights);
  return slim;
}
