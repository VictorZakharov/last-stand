// How the village's map unfolds (ui/villageMap.ts): the sheet is folded as a paper map is, an accordion of four
// leaves across and then once in half, its lower half up behind its upper, and opens the way one does in the hands,
// as a real sheet of paper before the eyes (ui/villageMapLeaves.ts): the packet comes up from below the view, a leaf
// wide and half the sheet tall, leant back; the half folded behind it drops down from the fold across it; then its
// leaves are drawn out of it one after another, each from edge on to flat; and it settles flat on the screen, where
// the flat sheet the kit draws takes its place. Through his eyes it's in the hero's own hands (entities/heldMap.ts),
// and opens as two hands open one: they go down for it and bring it up between them, a closed concertina a leaf
// wide and the whole sheet tall, held by the sides of its two ends and leant back a little; and they draw it apart,
// every fold opening at once, till it stands flat between them. Nothing of it moves that a hand doesn't move (from
// the owner, of a half that rose over the top of a sheet held in both hands: "there is no way map will unfold up by
// itself"): there the fold across it is open from the start. A half folded up behind it and let drop was built and
// taken out: a hand holding a sheet's side is some 20 cm from its heel to its fingertips and a fighter's sheet 27 cm
// tall, so no hold kept his hands on its upper half alone, and the half fell through the heel of each hand (a
// review's "talon" across it). It stays the real sheet. Pure: a share of the way open in, the sheet's turns out
// (`tools/lab/test/villageMapFold.test.mjs`).

/** the panels it folds into: across (the accordion's leaves) and down (folded once in half) */
export const FOLDS = { across: 4, down: 2 };

/** The sheet at a moment of its unfolding. */
export interface LeavesFold {
  /** how far his hands have gone down out of sight to take it out (0 to 1; in his hands alone) */
  stowed: number;
  /** how far the packet has been brought up into view (0 below it, 1 in its place) */
  lifted: number;
  /** how far the whole sheet leans back from the screen, its top away (rad) */
  lean: number;
  /** how far it's raised from the view's middle to where the open sheet's upper half lies (0 to 1) */
  raised: number;
  /** how far the lower half, folded up behind it, is still turned up from hanging flat (rad: a quarter turn edge on,
   *  0 flat; in his hands it hangs flat from the start) */
  flap: number;
  /** each leaf's turn back from flat, its far edge away (rad; in his hands every other leaf's is the other way, its
   *  far edge nearer), and how far each is swung out (0 to 1) */
  turns: number[];
  opened: number[];
  /** how far it has settled flat on the screen, the flat sheet taking its place (0 to 1; never in his hands) */
  settled: number;
}

/** A stage of the unfolding: the shares of the way open it begins and ends at. */
type Stage = readonly [number, number];

/** before the eyes: the packet brought up leaning back (by `lean` rad), the half behind it dropped, its leaves
 *  drawn out as it comes upright, and its settling flat */
const FREE = {
  lift: [0, 0.3], flap: [0.16, 0.44], swing: [0.44, 0.93], unlean: [0.1, 0.9], settle: [0.9, 1], lean: 0.75,
} satisfies Record<string, Stage | number>;
/** in his hands: they go down for it first; they bring it up, and draw it apart as it comes: one pull, begun before
 *  it's all the way up (drawn apart only once it was up, it stood half a second a frozen W and then snapped flat: a
 *  review's "two canned phases (lift, then open)") */
const HANDS = {
  stow: [0, 0.2], lift: [0.15, 0.6], apart: [0.3, 1],
} satisfies Record<string, Stage>;
/** how far the closed concertina leans back in his hands as it comes up, its top away (rad): upright once it's drawn
 *  out */
const HELD_LEAN = 0.55;
/** how far each leaf of the folded concertina is turned in his hands, one way and the other (rad): half of each
 *  leaf's face to the eye, his hands behind the end leaves and a thumb on each. Turned 1.3, all but edge on, his
 *  hands stood edge on beside the packet, palms facing: two reviews' "swollen slab hands", "fingers stiff, straight
 *  and unwrapped... a booklet clapped between two flat hands"; turned 1.0, over half the sheet's width showed and it
 *  never read as folded ("already a half-open W") */
const CLOSED = 1.15;
/** each leaf's swing as a share of the swinging out, and how much later each starts than the one before it */
const LEAF = { swing: 0.52, after: 0.24 };

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
/** how far through a stage `open` is */
const through = (open: number, [from, to]: Stage): number => clamp01((open - from) / (to - from));
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
/** a gentler ease than `easeInOut`: a pull that never stands still and never snaps */
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** How far leaf `column` is swung out (0 edge on behind the leaf before it, 1 flat) with the swinging out `swung` of
 *  the way done: the first leaf is the packet's face, each other starts a little after the one before it. */
function leafOpen(column: number, swung: number): number {
  if (column === 0) return 1;
  return easeInOut(clamp01((swung - (column - 1) * LEAF.after) / LEAF.swing));
}

/** The sheet `open` of the way unfolded in his hands (0 put away, 1 flat): a concertina drawn apart by its ends,
 *  every fold opening at once, its leaves turned one way and the other, upright as it's drawn out. */
function heldAt(open: number): LeavesFold {
  const closed = 1 - smooth(through(open, HANDS.apart));
  // (`+ 0`: a leaf lying flat is turned 0 either way, never -0)
  const turned = closed * CLOSED;
  const turns = Array.from({ length: FOLDS.across }, (_, column) => (column % 2 ? -turned : turned) + 0);
  return {
    stowed: easeInOut(through(open, HANDS.stow)),
    lifted: easeOut(through(open, HANDS.lift)),
    lean: closed * HELD_LEAN,
    raised: 1,
    flap: 0,
    turns,
    opened: turns.map(() => Math.cos(turned)),
    settled: 0,
  };
}

/** The sheet `open` of the way unfolded (0 put away, 1 flat), before the eyes or `inHands`. */
export function leavesAt(open: number, inHands: boolean): LeavesFold {
  if (inHands) return heldAt(open);
  const swung = through(open, FREE.swing);
  const opened = Array.from({ length: FOLDS.across }, (_, column) => leafOpen(column, swung));
  const flap = (1 - easeInOut(through(open, FREE.flap))) * Math.PI / 2;
  return {
    stowed: 1,
    lifted: easeOut(through(open, FREE.lift)),
    lean: (1 - easeInOut(through(open, FREE.unlean))) * FREE.lean,
    // (what shows of it kept in the view's middle as the half drops)
    raised: Math.cos(flap),
    flap,
    turns: opened.map((share) => (1 - share) * Math.PI / 2),
    opened,
    settled: smooth(through(open, FREE.settle)),
  };
}
