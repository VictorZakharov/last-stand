// When his fist is on a piece: while it's in his hand, and while he keeps his hand on it as it
// stands on its point or is
// tipped back (`kept`). And his arm brought to where the piece's grip is, for as long.
import type { ArmKey, PieceKey, Place } from './motion.ts';
import type { Key } from './tracks.ts';

type Places = Record<string, Place>;
/** Interval on the motion timeline. */
export type Stretch = [from: number, to: number];

/** how long a piece let go takes to drop the last of the way (s) */
const DROPS = 0.2;
const STEP = 1 / 120;
/** how long his arm takes to come to a piece it wasn't quite at, and to leave it (s) */
const COMES = 0.3;

/** How long a piece takes from where it was to its `k`th place (s). */
export function takesOf(keys: readonly PieceKey[], places: Places, k: number): number {
  return keys[k][2] ?? places[keys[k][1]]?.takes ?? places[keys[k - 1]?.[1]]?.takes ?? DROPS;
}

/** The way `t` is on: every place from where the piece last stood still to where it next does, and when it's at each;
 *  those between are gone `through`. None while it stands. */
export function wayAt(keys: readonly PieceKey[],
  places: Places, t: number): { stops: string[]; times: number[] } | null {
  const through = (k: number) => !!places[keys[k]?.[1]]?.through;
  let first = keys.findLastIndex(([at]) => at <= t);
  if (first < 0) return null;
  let last = first;
  while (first > 0 && through(first - 1)) first--;
  while (last < keys.length - 1 && through(last)) last++;
  const arrives = keys[last][0] + takesOf(keys, places, last);
  if (t >= arrives) return null;
  const going = keys.slice(first, last + 1);
  return {
    stops: [keys[first - 1]?.[1] ?? 'hand', ...going.map(([, where]) => where)],
    times: [...going.map(([at]) => at), arrives],
  };
}

/** Whether his fist is on the piece at `t`. */
export function heldAt(keys: readonly PieceKey[], places: Places, t: number): boolean {
  const k = keys.findLastIndex(([at]) => at <= t);
  if (k < 0 || keys[k][1] === 'hand') return true;
  const { kept } = places[keys[k][1]];
  const left = keys[k - 1]?.[1] ?? 'hand';
  const onWay = t - keys[k][0] < takesOf(keys, places, k);
  if (!onWay || left === 'hand') return !!kept;
  return kept === true || places[left].kept === true;
}

/** Every stretch of the motion his fist is on the piece (s). */
export function stretchesHeld(keys: readonly PieceKey[], places: Places, seconds: number): Stretch[] {
  const stretches: Stretch[] = [];
  for (let t = 0; t <= seconds; t += STEP) {
    if (!heldAt(keys, places, t)) continue;
    const last = stretches.at(-1);
    if (last && t - last[1] < STEP * 1.5) last[1] = t;
    else stretches.push([t, t]);
  }
  return stretches;
}

/** How far his fist is turned the other way up on the piece at `t` (0 to 1), and how far it opens to turn, or to take
 *  a new grip on the way to a place that says he `regrips`. */
export function flippedAt(keys: readonly PieceKey[], places: Places, t: number): { by: number; opens: number } {
  const k = keys.findLastIndex(([at]) => at <= t);
  const now = places[keys[k]?.[1]]?.flipped ? 1 : 0;
  const was = places[keys[k - 1]?.[1]]?.flipped ? 1 : 0;
  const turns = now !== was || !!places[keys[k]?.[1]]?.regrips;
  if (k < 0 || !turns) return { by: now, opens: 0 };
  const share = Math.min(1, (t - keys[k][0]) / takesOf(keys, places, k));
  return { by: was + (now - was) * share, opens: Math.sin(Math.PI * share) };
}

/** How near `t` is to a stretch (0 to 1): 1 in it, and none `over` seconds from it. */
export function nearOf(stretches: readonly Stretch[], t: number, over: number): number {
  const away = Math.min(...stretches.map(([from, to]) => Math.max(from - t, t - to, 0)));
  return Math.max(0, 1 - away / over);
}

/** `keys` with his left hand's stretches on a two-hander's haft told every `every` seconds, in place of any there. */
export function withHaft(keys: readonly Key<ArmKey>[], both: readonly Stretch[], every: number): Key<ArmKey>[] {
  const free = keys.filter(([at]) => nearOf(both, at, 1e-6) === 0);
  const on = both.flatMap(([from, to]) => {
    const steps = Math.max(1, Math.round((to - from) / every));
    return Array.from({ length: steps + 1 }, (_, k): Key<ArmKey> => [from + (to - from) * k / steps, 'haft']);
  });
  return [...free, ...on].sort((a, b) => a[0] - b[0]);
}

/** How far his arm goes with the piece it's kept on at `t` (0 to 1). */
export const followsAt = (stretches: readonly Stretch[], t: number): number => nearOf(stretches, t, COMES);
