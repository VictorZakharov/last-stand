// A stretch of the ring's walls (data/castlePlan.ts): its courses over a stump that stays when it's cut away, the walk along
// its top behind stepped merlons, a timber rail on the yard's side, the steps on it up to the towers' floors, and the
// buttresses that bear it.
import { PLACES } from '../../data/castle';
import {
  byWall, COURT, earthAt, FLIGHT, FLIGHTS, flightLong, fromFrame, GATE, GATE_AT, inFrame, POSTERN, RING, RISES, SPIRALS, STEP,
  STRETCHES, TOWER, TURRET, WALLS, type Frame,
} from '../../data/castlePlan';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { newOutline, sawnOut } from './eased';
import { board, fine, framed } from './joinery';
import type { CastleMats } from './mats';
import { bar, boxed, cuttable, kept, meetBox, slabbed, STUMP, type Raising } from './raising';
import { battlement, block, corbelTable, MERLON, MERLON_TOP, merlonsAlong, put, TEXEL } from './wallwork';

const { thick, walk } = WALLS;
/** where the walk's edges are kept, off the wall's inner face: the middle of its parapet, out on its corbels, and of its rail */
/** how far out from the wall's inner face the walk's rail is (m) */
export const RAIL = -0.07;
const EDGE = { parapet: -thick - 0.1, rail: RAIL };
/** how far a stretch's strings run on into the tower it ends at (m) */
const INTO = 0.45;
/** the steps' two sides on it: under the parapet, and out under their own rail */
const STAIR = { outer: -thick + 0.02, inner: 0.05 };
/** a buttressed bay's length (m) */
const BAY = 7.6;

/** A length of a stretch, from one point along it to another, on ground `foot` high. */
interface Run { from: number; to: number; foot: number }
/** ranges along a stretch */
type Ranges = readonly (readonly [from: number, to: number])[];

/** where along the `nth` stretch the gatehouse's side is, `side` of its middle, a little into it */
const byGate = (nth: number, side: number): number => {
  const run = (RING[(nth + 1) % RING.length][0] - RING[nth][0]) / STRETCHES[nth];
  return (GATE.x + side * (GATE.half - 0.25) - RING[nth][0]) / run;
};
/** the stretch from tower to tower, a little into each */
function reachOf(nth: number): readonly [number, number] {
  const into = TOWER.r - 0.45;
  return [nth === GATE_AT ? byGate(nth, 1) : into, (nth + 1) % RING.length === GATE_AT ? byGate(nth, -1) : STRETCHES[nth] - into];
}
/** The `nth` stretch in lengths: broken at the garden's gate, and where the ground inside goes from one court to the other. */
export function runsOf(nth: number): Run[] {
  const [first, last] = reachOf(nth);
  const spans = nth === POSTERN.nth ? [[first, POSTERN.along - POSTERN.half + 0.25], [POSTERN.along + POSTERN.half - 0.25, last]] : [[first, last]];
  return spans.flatMap(([from, to]) => {
    const footAt = (along: number): number => {
      const { x, z } = byWall(nth, along, thick / 2 + 0.5);
      return earthAt(x, z) > COURT / 2 ? COURT : 0;
    };
    const runs: Run[] = [{ from, to: from, foot: footAt(from) }];
    for (let along = from; along < to; along += 0.2) {
      const foot = footAt(along);
      if (foot !== runs[runs.length - 1].foot) runs.push({ from: along, to: along, foot });
      runs[runs.length - 1].to = Math.min(to, along + 0.2);
    }
    return runs;
  });
}

/** half how wide a turret is where the walk's rail comes to it (m) */
const TURRET_HALF = Math.sqrt(TURRET.r ** 2 - (TURRET.off - thick / 2 - EDGE.rail) ** 2) - 0.05;
/** where the walk's rail is open to a stair's head along the `nth` stretch */
const openingsOf = (nth: number): Ranges => [
  ...SPIRALS.filter((spiral) => spiral.nth === nth).map(({ along }) => [along - TURRET_HALF, along + TURRET_HALF] as const),
  ...FLIGHTS.filter((flight) => flight.nth === nth).map((flight) => {
    const head = flight.along + flightLong(flight);
    return [head - 0.04, head + FLIGHT.landing + 0.04] as const;
  }),
];
/** where something else stands against the `nth` stretch, so no buttress does */
const takenOf = (nth: number): Ranges => [
  ...SPIRALS.filter((spiral) => spiral.nth === nth).map(({ along }) => [along - TURRET.r - 0.7, along + TURRET.r + 0.7] as const),
  ...FLIGHTS.filter((flight) => flight.nth === nth).map((flight) => [flight.along - 1.2, flight.along + flightLong(flight) + FLIGHT.landing + 0.8] as const),
];
/** `from` to `to` without what's in `out`, nor any end too short to build */
function without(from: number, to: number, out: Ranges): [number, number][] {
  let left: [number, number][] = [[from, to]];
  for (const [a, b] of out) left = left.flatMap(([p, q]): [number, number][] => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([s, e]) => e - s > 0.3) as [number, number][]);
  return left;
}

/** A buttress's shaft from `from` to `to`: courses of its own dressed stone, each two blocks, the joint now left, now right. */
function dressed(parent: Node, mats: CastleMats, x: number, from: number, to: number, wide: number, deep: number, seed: number): void {
  const courses = Math.max(2, Math.round((to - from) / 0.31));
  const step = (to - from) / courses, joint = 0.012;
  block(parent, wide - 0.03, to - from, deep - 0.015, x, from, (deep - 0.015) / 2, mats.wall);
  for (let k = 0; k < courses; k++) {
    const share = [0.36, 0.62, 0.44, 0.7][(k + seed) % 4];
    const proud = ((k * 5 + seed * 3) % 3) * 0.004;
    for (const [left, right] of [[0, share], [share, 1]]) {
      const long = (right - left) * wide - joint;
      fine(board(parent, long, step - joint, 0.16 + proud, x + ((left + right) / 2 - 0.5) * wide, from + k * step + joint / 2, deep - 0.08 + proud / 2, mats.trim,
        { ease: 0.011, texel: TEXEL }));
    }
  }
}

/** The weathered cap where a buttress `wide` and `deep` is set back to `rest`, its foot at y: a drip along its front, and
 *  a slope from there up to what stands behind it, solid under. */
function sloped(parent: Node, mats: CastleMats, x: number, y: number, wide: number, deep: number, rest: number): void {
  // (each let into the wall by its own depth: their backs lay in one plane)
  board(parent, wide + 0.1, 0.07, deep + 0.058, x, y, (deep + 0.042) / 2, mats.trim, { ease: 0.02, texel: TEXEL });
  const outline = newOutline();
  const [out, rise] = [deep + 0.02, (deep + 0.02 - rest) * 1.15];
  outline.moveTo(-0.004, 0);
  outline.lineTo(out, 0);
  outline.lineTo(out, 0.03);
  outline.lineTo(rest, 0.03 + rise);
  outline.lineTo(-0.004, 0.03 + rise);
  outline.lineTo(-0.004, 0);
  // (drawn from the wall out, then turned so its length lies along the wall)
  put(parent, sawnOut(outline, wide + 0.05, 1), mats.trim, x, y + 0.07, 0, -Math.PI / 2);
}

/** A buttress at x on ground `foot` high: on a broad foot, set back under a sloped cap halfway up and again at its top. */
function buttress(parent: Node, mats: CastleMats, x: number, foot: number, seed: number): void {
  const [half, top] = [foot + 2.3 - foot * 0.35, walk - 1.25];
  board(parent, 1.04, 0.52, 0.42, x, foot, 0.21, mats.trim, { ease: 0.05, texel: TEXEL });
  dressed(parent, mats, x, foot + 0.52, half, 0.9, 0.34, seed);
  sloped(parent, mats, x, half, 0.9, 0.34, 0.24);
  dressed(parent, mats, x, half + 0.085, top, 0.78, 0.24, seed + 1);
  sloped(parent, mats, x, top, 0.78, 0.24, 0);
}

/** A rail of squared oak from `a` to `b`, level or up steps: posts capped and pegged, two rails, a brace a bay. */
export function railing(node: Node, mats: CastleMats, a: Vec3, b: Vec3): void {
  const bays = Math.max(1, Math.round(a.distanceTo(b) / 1.9));
  const at = (k: number): Vec3 => a.clone().lerp(b, k / bays);
  const over = (spot: Vec3, high: number): Vec3 => new Vec3(spot.x, spot.y + high, spot.z);
  for (let k = 0; k <= bays; k++) {
    const { x, y, z } = at(k);
    // (two rails that meet share a post)
    const posts: Vec3[] = node.userData.posts ??= [];
    if (!posts.some((post) => post.distanceTo(at(k)) < 0.13)) {
      posts.push(at(k));
      board(node, 0.12, 1.12, 0.12, x, y - 0.03, z, mats.timber, { ease: 0.014 });
      fine(board(node, 0.16, 0.05, 0.16, x, y + 1.09, z, mats.timber, { ease: 0.016 }));
    }
    if (!k) continue;
    const before = at(k - 1);
    bar(node, over(before, 1.0), over(at(k), 1.0), 0.085, 0.09, mats.timber);
    fine(bar(node, over(before, 0.52), over(at(k), 0.52), 0.054, 0.08, mats.timber));
    fine(bar(node, over(before, k % 2 ? 0.08 : 0.94), over(at(k), k % 2 ? 0.94 : 0.08), 0.045, 0.06, mats.timber));
  }
}

/** What bears the steps on the walk: the wall's own stone, its courses level all the way up. */
function stepped(node: Node, mats: CastleMats, corners: readonly (readonly [x: number, y: number])[]): void {
  const outline = newOutline();
  corners.forEach(([x, y], k) => (k ? outline.lineTo(x, y) : outline.moveTo(x, y)));
  const cut = sawnOut(outline, STAIR.inner - STAIR.outer, 1, 0);
  const { uv, position, normal } = cut.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (Math.abs(normal.getX(k)) > 0.5 ? position.getZ(k) : position.getX(k)) * TEXEL, position.getY(k) * TEXEL);
  put(node, cut, mats.wall, 0, 0, (STAIR.inner + STAIR.outer) / 2);
}

/** The steps on the walk up to a tower's floor, and the parapet stepped up beside them, a merlon and a gap in turn. */
function rises(node: Node, mats: CastleMats, nth: number, toX: (along: number) => number): Ranges {
  return RISES.filter((rise) => rise.nth === nth).map(({ foot, head, top, slant }) => {
    const way = Math.sign(foot - head);
    const count = Math.round((top - walk) / STEP.rise) - 1;
    const tread = 0.06, [deep, middle] = [STAIR.inner - STAIR.outer, (STAIR.inner + STAIR.outer) / 2];
    // (its head filled out to the gatehouse, which the wall meets aslant)
    const behind = slant ? slant + 0.2 : 0.02;
    const profile: [number, number][] = [[toX(head - way * behind), walk - 0.02]];
    if (slant) profile.push([toX(head - way * behind), top - tread], [toX(head), top - tread]);
    for (let k = 1; k <= count; k++) {
      // (a hair under what the tower's own stones come to)
      const high = top - STEP.rise * k - 0.003;
      profile.push([toX(head + way * (k - 1) * STEP.going), high - tread], [toX(head + way * k * STEP.going), high - tread]);
      board(node, STEP.going + 0.03, tread, deep + 0.05 + (k % 2) * 0.006, toX(head + way * (k - 0.5) * STEP.going) + (toX(1) - toX(0)) * way * 0.015, high - tread,
        middle + 0.01, mats.trim, { ease: 0.014, texel: TEXEL });
    }
    profile.push([toX(head + way * count * STEP.going), walk - 0.02]);
    stepped(node, mats, profile);
    if (slant) board(node, behind, tread - 0.004, deep + 0.053, toX(head - (way * behind) / 2), top - tread, middle + 0.01, mats.trim, { ease: 0.014, texel: TEXEL });
    const each = 3;
    for (let k = 0; k * each < count; k++) {
      const long = Math.min(each, count - k * each) * STEP.going;
      const high = top - STEP.rise * k * each - walk + (k % 2 ? MERLON.foot + 0.16 : MERLON_TOP - 0.1);
      // (its ends a hair past the steps', and it's a hair thicker than the parapet it runs into)
      const x = toX(head + way * (k * each * STEP.going + long / 2 + 0.007));
      block(node, long, high, MERLON.thick + 0.012, x, walk, EDGE.parapet, mats.wall);
      board(node, k % 2 ? long - 0.01 : long + 0.05, 0.1, MERLON.thick + (k % 2 ? 0.05 : 0.13), x, walk + high, EDGE.parapet, mats.trim, { ease: 0.02, texel: TEXEL });
    }
    const short = slant ? slant + 0.1 : -0.02;
    const [low, up] = [
      new Vec3(toX(foot), walk, EDGE.rail),
      new Vec3(toX(head + way * short), top - STEP.rise * (1 + short / STEP.going), EDGE.rail),
    ];
    railing(node, mats, low, up);
    return [Math.min(foot, head), Math.max(foot, head)] as const;
  });
}

/** The bits of a stretch past its steps' heads, against the tower or the gate they go up to: no rail of their own. */
const headsOf = (nth: number): Ranges => RISES.filter((rise) => rise.nth === nth).map(({ foot, head, top }) => {
  // (those to the garden gate's tower, half way along, end at its middle)
  const end = nth === POSTERN.nth && top === POSTERN.top ? POSTERN.along : head < foot ? -1 : STRETCHES[nth] + 1;
  return head < foot ? [end, head + 0.01] : [head - 0.01, end];
});

/** how far something hung on a wall keeps from a buttress's middle, and from the end of what's built against the wall (m) */
const BARE = { buttress: 1.1, built: 0.7 };
/** Where something can hang on the `nth` stretch's inner face, clear of its buttresses and of what's `leant` there: how far along
 *  it, the nearest there is to `share` of the way. */
export function bareAt(nth: number, share: number, leant: Ranges): number {
  const taken = [...takenOf(nth), ...leant];
  const spots = runsOf(nth).flatMap((run) => {
    const count = Math.floor((run.to - run.from - BARE.built * 2) / 0.25);
    const buttresses = buttressesOf(nth, run);
    return Array.from({ length: Math.max(0, count) }, (_, k) => run.from + BARE.built + k * 0.25)
      .filter((along) => buttresses.every((at) => Math.abs(at - along) > BARE.buttress));
  }).filter((along) => taken.every(([from, to]) => along < from - BARE.built || along > to + BARE.built));
  if (!spots.length) throw new Error(`castle: wall ${nth} has nowhere bare`);
  const wanted = share * STRETCHES[nth];
  return spots.reduce((best, along) => (Math.abs(along - wanted) < Math.abs(best - wanted) ? along : best));
}
/** where a run's buttresses are, along the stretch */
function buttressesOf(nth: number, { from, to }: Run): number[] {
  const count = Math.max(1, Math.round((to - from) / BAY));
  return Array.from({ length: count }, (_, k) => from + ((k + 0.5) / count) * (to - from))
    .filter((along) => takenOf(nth).every(([a, b]) => along < a || along > b) && !isLeantOn(nth, along));
}
/** what's roofed against the walls, and half its length: a buttress there came up through its slates */
const LEAN_TOS: readonly (readonly [Frame, number])[] = [[PLACES.smithy, 5.3], [PLACES.stable, 7.7], [PLACES.barracks, 6.2], [PLACES.stores, 3.3], [PLACES.mews, 2.9]];
function isLeantOn(nth: number, along: number): boolean {
  const { x, z } = byWall(nth, along, thick / 2);
  return LEAN_TOS.some(([frame, half]) => {
    const [left, out] = fromFrame(frame, x, z);
    return Math.abs(left) < half + 0.3 && Math.abs(out) < 0.6;
  });
}

/** The `nth` stretch raised: its frame is its inner face's middle, +z to the inside and +x back along it. */
export function* stretch(raising: Raising, nth: number): Generator<void, { node: Node; frame: Frame }, undefined> {
  const { mats } = raising;
  const middle = STRETCHES[nth] / 2;
  const frame = byWall(nth, middle, thick / 2);
  const toX = (along: number): number => middle - along;
  const name = `castle wall ${nth}`;
  const runs = runsOf(nth);
  const [first, last] = [runs[0].from, runs[runs.length - 1].to];
  const node = cuttable(raising, name, frame, boxed(toX(last), toX(first), -thick - 0.35, 0.35), walk + 1.2);
  const stump = kept(raising, `${name} stump`, frame);
  const climbs = rises(node, mats, nth, toX);
  const openings = openingsOf(nth);
  for (const run of runs) {
    const { from, to, foot } = run;
    const [x, long] = [toX((from + to) / 2), to - from];
    block(stump, long, foot + STUMP, thick, x, 0, -thick / 2, mats.wall);
    block(node, long - 0.012, walk - foot - STUMP - 0.06, thick, x, foot + STUMP, -thick / 2, mats.wall);
    // (a splayed foot, a string on its corbels under the walk, the walk's flags)
    board(node, long - 0.02, 0.42, 0.16, x, foot, 0, mats.wall, { ease: 0.06, texel: TEXEL });
    const corbels = Math.round(long / 1.05);
    for (let k = 0; k < corbels; k++) {
      const at = x + ((k + 0.5) / corbels - 0.5) * (long - 0.3);
      fine(board(node, 0.22, 0.26, 0.16, at, walk - 0.76, 0.045, mats.trim, { ease: 0.03, texel: TEXEL }));
    }
    // (both on into what the stretch ends at: against a round tower their square ends stood out before it)
    const [before, past] = [from === first ? INTO : 0, to === last ? INTO : 0];
    const [onX, onLong] = [x + (before - past) / 2, long + before + past];
    board(node, onLong - 0.02, 0.18, 0.2, onX, walk - 0.5, 0.06, mats.trim, { ease: 0.035, texel: TEXEL });
    board(node, onLong, 0.12, thick + 0.36, onX, walk - 0.12, -thick / 2 - 0.06, mats.trim, { ease: 0.02, texel: TEXEL });
    // (inside its own edge of dressed stone, and a hair over the towers' floors it runs in to)
    slabbed(node, mats, shapes.plane(long, thick - 0.12), x, walk + 0.005, -thick / 2 - 0.05);
    buttressesOf(nth, run).forEach((along, k) => buttress(node, mats, toX(along), foot, k + nth));
    // --- the parapet, on its corbels where the garden sees it ---
    for (const [a, b] of without(from, to, climbs)) {
      battlement(node, toX(b), toX(a), walk, EDGE.parapet, mats, mats.wall);
      for (const x of merlonsAlong(toX(b), toX(a))) {
        const [px, pz] = inFrame(frame, x, EDGE.parapet);
        raising.perches.push(new Vec3(px, walk + MERLON_TOP, pz));
      }
    }
    if (nth === POSTERN.nth) corbelTable(framed(node, x, 0, -thick, Math.PI), mats, long, walk - 0.1, 0, 0.3);
    else board(node, long, 0.3, 0.3, x, walk - 0.4, -thick - 0.11, mats.trim, { ease: 0.09, texel: TEXEL });
    for (const [a, b] of without(from, to, [...climbs, ...headsOf(nth), ...openings])) {
      railing(node, mats, new Vec3(toX(b), walk, EDGE.rail), new Vec3(toX(a), walk, EDGE.rail));
    }
    // --- what's met of it: the wall from the ground, its edges from the walk ---
    meetBox(raising, frame, name, { x: [toX(to), toX(from)], y: [0, walk], z: [-thick, 0] }, { aloft: false });
    meetBox(raising, frame, `${name} parapet`, { x: [toX(to), toX(from)], y: [0, walk + 1.2], z: [-thick - 0.5, -thick + 0.11] }, { aloft: true, line: true });
    for (const [a, b] of without(from, to, openings)) {
      // (no thicker than it's drawn: a flight runs down close along it, and by its end he was caught on it at the first step)
      meetBox(raising, frame, `${name} rail`, { x: [toX(b), toX(a)], y: [0, walk + 1.2], z: [-0.13, 0.05] }, { aloft: true, line: true });
    }
    yield;
  }
  return { node, frame };
}
