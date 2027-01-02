// When the village tour may leave before all of it is built. Its first stop indoors comes some eight seconds in, so the
// wait for the last stop was spent on a still picture (a review: "We really need to start it faster"). It leaves once
// what's left is sure to be done by then, at the pace it has gone so far: held at a cut, it read as broken (a review).

/** how much longer what's left may take in flight than at the pace so far: a frame then builds 4 ms of it, not 10 */
const SLOWER_IN_FLIGHT = 2.5;
/** the least that must have gone by (s), and been done (share), before the pace says anything */
const LEAST = { time: 0.4, share: 0.15 };

/** Whether what's left of some work is sure to be done within `within` s: it began `gone` s ago at share `from`, and is
 *  at `share` now. */
export function sureWithin(within: number, gone: number, from: number, share: number): boolean {
  if (share >= 1) return true;
  const done = share - from;
  if (gone < LEAST.time || done < LEAST.share) return false;
  return ((1 - share) / done) * gone * SLOWER_IN_FLIGHT < within;
}
