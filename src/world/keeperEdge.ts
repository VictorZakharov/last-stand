// How the keeper's hand comes down onto a top he wipes and leaves it: up over its edge, never through it. A wipe's goal
// is out over the top and his rag's place is at his hip under it, and a hand sent straight from one to the other took
// its fingers down through the edge, up to 13.7 cm in, as each wipe began, as it ended and as he took his rag over the
// cask (`lab keeperday --parts tasks`, seen by the pose review of #1689).
import { Vec3 } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';

/** A top he wipes (room m): a box by its half sizes, or a round one by its radius. */
export interface Top { x: number; z: number; y: number; r?: number; hx?: number; hz?: number }

/** the canary's: his hand sent straight through the edge; `fromBelow`, lifted over it from under the top too;
 *  `ragEarly`, his rag taken or tucked before his hand's
 *  at his belt; `intoTub`, his empty hands put into the wash tub as he goes by it;
 *  `byKnuckles`, brought down onto a mug by the back of his fist */
export const KEEPER_EDGE = { through: false, fromBelow: false, ragEarly: false, intoTub: false, byKnuckles: false };
/** (all m) `high` over the top his grip crosses its edge, as his fingers hang that far under it; `clear` of the edge
 *  his fingertips are; how `near` that height he goes on in over the top; `flat` his lifted hand is up to there; and how
 *  far `beside` the edge it comes up */
export const OVER = { high: 0.15, clear: 0.17, near: 0.04, flat: 0.12, beside: 0.07 };

/** how much of its way along an edge a hand goes as it comes in over it, once it's up (0 none: straight in, and only
 *  then across). Straight in to the cask's lever, 58 cm to its side, he stood a second at the tap waiting for it. */
export const EDGE_ACROSS = tunable('keeperEdge', { across: 0.5 });

/** the share of its way out past an edge from which a hand sent close beside it may go down */
const PAST_SHARE = 0.7;
/** How far off a top's edge (m) a hand is past it, sent to `to` off it. Sent nearer than `OVER.clear`, to his belt in the
 *  aisle, it's past it once most of the way there: kept up till it was `clear`, it never came down, and was pressed into
 *  his chest as he walked on (`lab tavern`, #1689). */
const pastBy = (to: number) => (to <= 0 ? OVER.clear : Math.min(OVER.clear, Math.max(OVER.beside, to * PAST_SHARE)));

/** how far outside a top's edge a place is (m; under 0 over it) */
export function offTop(at: { x: number; z: number }, top: Top): number {
  if (top.r !== undefined) return Math.hypot(at.x - top.x, at.z - top.z) - top.r;
  const dx = Math.abs(at.x - top.x) - top.hx!, dz = Math.abs(at.z - top.z) - top.hz!;
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}

/** Whether a hand `off` a top's edge (m) hangs beside it and under it, no edge between it and anywhere outside: by its
 *  fingers within a hand's thickness of the edge, else by the top itself. */
const under = (hand: Vec3, off: number, top: Top) => off > 0 && hand.y < top.y - (off > OVER.beside ? 0 : OVER.near);

/** the way straight in over the edge nearest a place outside a top (a unit way, level) */
function wayIn(at: { x: number; z: number }, top: Top): { x: number; z: number } {
  const x = top.x - at.x, z = top.z - at.z;
  if (top.r !== undefined) return { x: x / (Math.hypot(x, z) || 1), z: z / (Math.hypot(x, z) || 1) };
  return Math.abs(x) - top.hx! > Math.abs(z) - top.hz! ? { x: Math.sign(x), z: 0 } : { x: 0, z: Math.sign(z) };
}

/** His rag brought up before him on his last steps to a wait at the bar (all m): from how far off, once his hand is how
 *  `clear` of the back counter; how far ahead of him, over the bar's top and aside. Taken from his hip only as he stood
 *  there, it was a second before it lay on the bar, most of a short wait (`lab tavern`: his rag seen spread half the
 *  time). */
export const RAG_READY = { from: 1.1, clear: 0.09, ahead: 0.24, over: OVER.high + 0.02, aside: -0.2 };

/** Where a hand hangs as he stands or walks (all m): ahead of him, up, out to its side. How far `off` a table's edge it's
 *  kept there; how near an edge he stands to have both hands in before he turns (taken in as it came round to the rim, a
 *  hand was there first); and how far ahead of that a hand swings at a metre a second (it swung 4 cm into the party table
 *  as he walked up). */
export const HANGS = { ahead: 0.06, up: 0.74, side: 0.29, off: 0.17, turns: 0.45, swings: 0.24 };

/** Where a free hand goes instead of hanging by a table he stands at or passes close, and the table, or null where it
 *  hangs clear (`hand` where it is, `hangs` where it would hang, changed, `swung` the furthest it swings ahead, `body`
 *  him; room m): in towards him off the table's edge, and up over the edge where it lay on the table. Left to hang, the
 *  hand he had leant on went back through the party table's rim as he turned from serving there (`lab wordwatch
 *  --service`), and as he passed the long table it was 10 cm into it. */
export function besideTable(hand: Vec3, hangs: Vec3, swung: Vec3, body: { x: number; z: number }, stands: boolean,
  tables: readonly Top[]): { at: Vec3; top: Top } | null {
  if (KEEPER_EDGE.through) return null;
  const on = (table: Top) => offTop(hand, table) < OVER.clear && hand.y > table.y - OVER.near;
  const top = tables.find((table) => on(table) || Math.min(offTop(hangs, table), offTop(swung, table)) < HANGS.off
    || (stands && offTop(body, table) < HANGS.turns));
  if (!top) return null;
  const inward = wayIn(body, top), by = Math.max(0, HANGS.off - offTop(hangs, top));
  hangs.set(hangs.x - inward.x * by, hangs.y, hangs.z - inward.z * by);
  return { at: on(top) ? overEdge(hand, hangs, top) : hangs, top };
}

/** how far off a counter's edge a hand brought down between the two is sent (m: its open fingers' room), and how it goes
 *  round his belly: `ahead` of him till it's `aside` of him, and `over` ahead of him while it's still up over an edge
 *  (brought in level with his side up there, his arm folded up into his chest, 8 cm) */
const COMES_DOWN = { off: 0.13, ahead: 0.38, aside: 0.22, over: 0.28 };
/** Where a hand up over the counters goes to hang: `hangs` (changed, room m) moved in off the edges either side of him,
 *  straight back towards him. */
export function downBetween(hangs: Vec3, body: { x: number }, counters: readonly Top[]): Vec3 {
  for (const top of counters) {
    const short = COMES_DOWN.off - (Math.abs(hangs.x - top.x) - top.hx!);
    if (short > 0 && offTop(hangs, top) < COMES_DOWN.off) hangs.x += Math.sign(body.x - top.x) * short;
  }
  return hangs;
}
/** How far ahead of him a hand still before his belly is sent as it comes down (m, 0 once it's out to its side): let
 *  straight down off the bar he faces, it went 3 to 5 cm into his chest. `aside` how far out from his middle it is. */
export const roundBelly = (aside: number, overEdge: boolean): number =>
  (aside < COMES_DOWN.aside ? COMES_DOWN.ahead : overEdge ? COMES_DOWN.over : 0);

/** How far off an edge a free hand's swing may take it before the swing is held in, and over how much less room it's
 *  held still (m). */
const SWING_ROOM = { off: 0.08, over: 0.08 };
/** How much of a free arm's swing is held in between the bar and the back counter (0 none, 1 all of it): `swung` the
 *  furthest his walk swings the hand, ahead and back (room m). (The gap is wide enough for him with his arms at his
 *  sides, and not for an arm swung ahead of him as he walks up to a counter: his fingertips went 12.8 cm into the bar.
 *  When it was 55 cm they hung up to 20 cm in the back counter, and carried before him instead they read as a man
 *  feeling his way in the dark, #1689.) */
export function swingHeld(swung: readonly Vec3[], counters: readonly Top[]): number {
  if (KEEPER_EDGE.through) return 0;
  const room = Math.min(...swung.flatMap((hand) => counters.map((top) => offTop(hand, top))));
  return Math.min(1, Math.max(0, (SWING_ROOM.off + SWING_ROOM.over - room) / SWING_ROOM.over));
}

/** How close to his side a free arm hangs by the counters (0 as it hangs anywhere, 1 against it): `hangs` where its hand
 *  would hang (room m). He comes 36 cm off the bar to take a mug from it, and his fingertips hung 2 to 5 cm in it. */
export function heldIn(hangs: Vec3, counters: readonly Top[]): number {
  if (KEEPER_EDGE.through) return 0;
  return Math.min(1, Math.max(0, (COMES_DOWN.off - Math.min(...counters.map((top) => offTop(hangs, top)))) / SWING_ROOM.over));
}

/** Whether his hand is being lifted off a top it lies low over: kept flat until it's up (closed as it left, its fingers
 *  curled down into the top, 4 to 6 cm). Read by his fingers, not his grip: leant on the edge of the small table, his
 *  palm was off it already and his fingers weren't. Past the edge it's lifted no more: opened flat still on its way down to
 *  his belt, his forearm went 3.6 cm into his hip (`lab keeperday --parts tasks`). */
export function liftingOff(hand: Vec3, goal: Vec3, top: Top): boolean {
  const to = offTop(goal, top), off = offTop(hand, top);
  const over = off < pastBy(to) && !under(hand, off, top) && hand.y > top.y - OVER.near && hand.y < top.y + OVER.flat;
  if (KEEPER_EDGE.through || !over) return false;
  return goal.y > hand.y + OVER.near || to > 0;
}

/** How far out to its side a hand is kept as it comes by him (m): `up` from his belt beside a top, and `by` his hip with a
 *  table on its other side, where it goes ahead of his hip instead, `ahead` as far again as it lacks, `most` at most.
 *  His forearm went 2.6 cm into his chest and as far into his hip (`lab keeperday --parts serve`, `tasks`, #1689). */
export const WIDE = { up: 0.22, by: 0.25, ahead: 4, most: 0.16 };

/** how high over a mug's grip his hand comes to it (m), how near over it he starts down (m, level), and how near he's
 *  over it (told to stay up by the last cm of it, his hand hung over a mug on the small table till his reach ran out) */
const DOWN_ON = { high: 0.08, near: 0.12, over: 0.03 };
/** A fist closing round what stands on a top comes down onto it: his fingers are still opening down as he comes to it,
 *  and led in level they went 4.5 cm through the counter's edge (`goal` changed, room m). */
export function downOnto(hand: Vec3, goal: Vec3): Vec3 {
  if (KEEPER_EDGE.through) return goal;
  const off = Math.hypot(goal.x - hand.x, goal.z - hand.z);
  goal.y += DOWN_ON.high * Math.min(1, Math.max(0, off - DOWN_ON.over) / (DOWN_ON.near - DOWN_ON.over));
  return goal;
}

/**
 * Where his hand heads next on its way from `hand` to `goal` (both room m; `goal` is changed), given the top between
 * them: lifted over the edge while his fingers are still over the top or have yet to come over it. `past`: how far
 * outside the edge it may go down (m: a fist's less than an open hand's).
 */
export function overEdge(hand: Vec3, goal: Vec3, top: Top, past?: number): Vec3 {
  if (KEEPER_EDGE.through) return goal;
  const from = offTop(hand, top), to = offTop(goal, top), high = top.y + OVER.high;
  // (hanging outside it under its top there's no edge between: his hand by his belt was sent up beside the bar for the rag
  // at his belt, and the rag was in it in mid-air, 5.5 cm in a frame, `lab keeperday --parts calledback`, #1689)
  if (to > 0 && under(hand, from, top) && !KEEPER_EDGE.fromBelow) return goal;
  if (from < (past ?? pastBy(to)) && to > 0) {
    // (off it: up first, out once his grip is up, down once his fingers are past the edge)
    goal.y = Math.max(goal.y, high);
    if (from < 0 && hand.y < high - OVER.near) goal.set(hand.x, goal.y, hand.z);
  } else if (from > 0 && to <= 0) {
    // (onto it: up beside it first, then straight in over its edge at that height, and only then across it: sent across
    // at once to the long table's far side, his forearm went 4.7 cm into his belly)
    // (and back off the edge as it comes up beside it, hanging against the counter as he stands in the aisle: its
    // knuckles came up 2 cm inside the edge)
    const up = hand.y >= high - OVER.near, inward = wayIn(hand, top), far = up ? from + OVER.high : Math.min(0, from - OVER.beside);
    // (once up, some of the way along the edge too)
    const dx = goal.x - hand.x, dz = goal.z - hand.z, straight = dx * inward.x + dz * inward.z;
    const along = up ? EDGE_ACROSS.across : 0;
    goal.set(hand.x + inward.x * far + (dx - inward.x * straight) * along, Math.max(goal.y, high),
      hand.z + inward.z * far + (dz - inward.z * straight) * along);
  }
  return goal;
}
