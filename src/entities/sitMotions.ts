// Which of the studio's motions a hero sits down by (`sitMotion.ts` plays it): by what he holds and what he sits on.
// Each is a file of its own, fetched as soon as he holds what it's for (`readyMotions`).
import type { Node } from '../engine/api/index.ts';
import { G } from '../state';
import type { Seat, SeatSpot } from '../world/seatKit';
import { handsNeeded, highBacked, leansOn } from '../world/seats';
import { drawnTopAt, onOneSpot, ownCircles } from '../world/seatKit';
import type { BakedMotion } from './bakedMotion';

/** A short weapon's place on his belt (`models/beltHook.ts`): its hook's ring, how far up the weapon the ring has it
 *  (m), and what the motions' files call it there (an axe and a mace hang as a sword does, a scepter as a wand). */
export interface OnBelt { ring: Node; at: number; as: 'sword' | 'wand' }

/** A piece he holds: its node, the hand that holds it, and what the motions' files call it if it's one of a kind, or
 *  long: a two-hander, or one of a pair. */
export interface Stowed { node: Node; left: boolean; kind?: 'bow' | 'staff'; long?: boolean; belt?: OnBelt }

const FILES = import.meta.glob<{ default: BakedMotion }>('../data/sitMotions/*.json');
const kept = new Map<string, BakedMotion | null>();
const coming = new Set<string>();

/** The motion named: undefined while it's fetched (asked for here), null if there's none or it can't be had. */
export function motionNamed(name: string): BakedMotion | null | undefined {
  if (kept.has(name)) return kept.get(name);
  const fetch = FILES[`../data/sitMotions/${name}.json`];
  if (!fetch) return null;
  if (!coming.has(name)) {
    coming.add(name);
    fetch().then((file) => kept.set(name, file.default), () => {
      // (asked for again at the next seat: the network may be back)
      coming.delete(name);
      kept.set(name, null);
      setTimeout(() => kept.delete(name), 5000);
    });
  }
  return undefined;
}

/** Every motion fetched (the lab's clock runs far ahead of a fetch). */
export async function motionsFetched(): Promise<void> {
  await Promise.all(Object.entries(FILES).map(async ([path, fetch]) => {
    kept.set(path.slice(path.lastIndexOf('/') + 1, -'.json'.length), (await fetch()).default);
  }));
}

/** What he holds, as the motions' files name it; none with empty hands. */
function holdingOf(stows: readonly Stowed[], weapon: string | null): string | null {
  if (!stows.length) return null;
  const shield = stows.some(({ node }) => node.name === 'shield');
  if (stows.length > 1) return shield ? 'oneShield' : 'pair';
  if (shield) return 'shield';
  if (stows[0].kind) return stows[0].kind;
  return stows[0].long ? (weapon ?? '').toLowerCase() : 'one';
}

/** What hangs on his belt, as its motion's file names it: none unless all he holds hangs there, but for a shield, which
 *  goes on his back. */
function hangingOf(stows: readonly Stowed[]): string | null {
  const weapons = stows.filter(({ node }) => node.name !== 'shield').sort((a, b) => Number(a.left) - Number(b.left));
  if (!weapons.length || weapons.some(({ belt }) => !belt)) return null;
  const [first, ...rest] = [...weapons.map(({ belt }) => belt!.as), ...(weapons.length < stows.length ? ['shield'] : [])];
  return first + rest.map((word) => word[0].toUpperCase() + word.slice(1)).join('');
}

/** the most a stool is, from its middle to its edge (m): wider, or longer, what hangs at his hips would be in it */
const STOOL = 0.22;

/** Whether `seat` is a stool: one spot, narrower than his hips, nothing behind him or at his sides. */
const isStool = (seat: Seat): boolean => (
  onOneSpot(seat) && !seat.bed && !seat.ground && !seat.piano && seat.entry?.rail === undefined
  && ownCircles(seat).length > 0 && ownCircles(seat).every(({ r }) => r <= STOOL)
);

/** Whether all he holds is a staff short enough for his belt (a wand, a scepter): stood on its foot as a staff is, his
 *  hand couldn't reach it on the floor, and it was left upright in the air beside his bed. */
const isShortStaff = (stows: readonly Stowed[]): boolean => stows.length === 1 && stows[0].belt?.as === 'wand';
/** he leans it on the bed as he does a sword, head down */
const BED_SHORT = 'bed-one';

/** the kinds of seat the motions are for, each a file's first word */
const KINDS = ['back', 'bed', 'chair', 'fire', 'log'] as const;

/** Every motion for what he holds asked for now, ahead of the first seat. Asked for as he came to one, a slow one, or
 *  one of a build replaced since, left him sat with his staff held out in the air (from play, at the chessboard). */
export function readyMotions(stows: readonly Stowed[], weapon: string | null): void {
  const holding = holdingOf(stows, weapon);
  if (holding) for (const kind of KINDS) motionNamed(`${kind}-${holding}`);
  if (isShortStaff(stows)) motionNamed(BED_SHORT);
  const hanging = hangingOf(stows);
  if (hanging) motionNamed(`belt-${hanging}`);
}

/** The motion he sits down at `spot` by, its name; none where he keeps a one-hander on his lap, nor where what he
 *  carries isn't drawn. */
export function motionFor(spot: SeatSpot, stows: readonly Stowed[], weapon: string | null): string | null {
  const { seat, fx, fz, yaw } = spot;
  const holding = holdingOf(stows, weapon);
  if (!holding || highBacked(seat)) return null;
  // (lying back needs his hands: all of it leaned, and steep, or his legs went through it as he swung them up)
  if (seat.bed) return isShortStaff(stows) ? BED_SHORT : `bed-${holding}`;
  if (seat.ground) return `fire-${holding}`;
  if (handsNeeded(seat, G.arena.room ?? null)) {
    const hanging = isStool(seat) && hangingOf(stows);
    return hanging ? `belt-${hanging}` : `back-${holding}`;
  }
  if (holding === 'one') return null;
  if (stows.length === 1 && stows[0].long) return `log-${holding}`;
  // (an armchair's arms stand where he'd let it down beside him, sat: held out before them till it's past)
  if (isArmchair(seat)) return `chair-${holding}`;
  // (what leans on a log needs it to run on that far to either side of him)
  const leans = stows.every(({ left }) => {
    const aside = left ? ASIDE : -ASIDE;
    return leansOn(seat, fx + Math.cos(yaw) * aside, fz - Math.sin(yaw) * aside);
  });
  return leans ? `log-${holding}` : `back-${holding}`;
}

/** how far to his side a piece leans on a log (m) */
const ASIDE = 0.55;

/** the least an armchair is, from its middle to its edge, to lean gear on (m) */
const ARMCHAIR = 0.4;

/** Whether `seat` is an armchair, what he leans going against its arms' fronts. */
const isArmchair = (seat: Seat): boolean => (
  !seat.bed && !!seat.faces && !seat.entry && !seat.piano && seat.ax === seat.bx && seat.az === seat.bz
  && seat.circles.some(({ r }) => r >= ARMCHAIR)
);

/** How far ahead of his hips a bed's side is (m). */
export const edgeOf = (seat: Seat): number => (seat.side ?? Math.max(...seat.circles.map(({ r }) => r))) - seat.sit;

/** how far out from a seat's line its front is looked for, and by what steps (m) */
const FRONT = { most: 0.7, step: 0.025 };

/** The front of `seat` as drawn, for a hero before it at (`x`, `z`): asked for `aside` of him (to his left, m), how
 *  far ahead of his hips it is at a height over `floor`, or none so high. Its logs lie sunk in the ground and its
 *  columns are broken: taken for round and half as thick as they're high, gear leaned 9 cm into them. */
export function frontOf(seat: Seat, x: number, z: number, floor: number): (aside: number) => (height: number) => number {
  const [lx, lz] = [seat.bx - seat.ax, seat.bz - seat.az];
  const long = lx * lx + lz * lz;
  const along = long > 1e-6 ? Math.min(1, Math.max(0, ((x - seat.ax) * lx + (z - seat.az) * lz) / long)) : 0;
  const [cx, cz] = [seat.ax + lx * along, seat.az + lz * along];
  const off = Math.hypot(x - cx, z - cz) || 1;
  const [outX, outZ] = [(x - cx) / off, (z - cz) / off];
  return (aside) => {
    const tops: number[] = [];
    for (let out = 0; out <= FRONT.most; out += FRONT.step) {
      tops.push(drawnTopAt(seat, cx + outX * out + outZ * aside, cz + outZ * out - outX * aside) - floor);
    }
    return (height) => {
      const last = tops.findLastIndex((top) => top >= height);
      return last < 0 ? -Infinity : last * FRONT.step - seat.sit;
    };
  };
}
