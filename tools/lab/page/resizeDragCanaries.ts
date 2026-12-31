// `lab resize --drag --canary`: the faults its canaries plant, and the report that holds each to being found in
// each place. A size a frame's drag plants every text painted again at each new scale; the hand's (`--hand`), the
// scales fitted only once the size has stood; both, every texture the drag let go kept and the scene's targets made
// again at every size (src/engine/heldScene.ts, #1236), and the UI laid out on the canvas's width before the frame's
// resize (its bottom bar drawn moved and scaled in the dragged frames); with the bag open, the panels written at a
// new scale after the frame's ticks read their boxes (the inventory's row laid out at the scale before).
import * as pieceStore from '../../../src/ui/barPieceStore';
import * as panel from '../../../src/ui/kit/panel';
import * as layer from '../../../src/ui/overlay/layer';
import * as scale from '../../../src/ui/scale';
import type { Report } from './lab';

/** A canary: what it plants, and words of the problem it must raise. */
interface Canary {
  what: string;
  found: string;
}

/** the canaries' faults, where the tree has them (an A/B's other commit may not): the scales fitted only once the
 *  size has stood (`--hand`'s), and every text painted again at each new scale (a size a frame's) */
const latePlant = (scale as { SCALE_PLANT?: { lateMs: number } }).SCALE_PLANT;
const atlasPlant = (layer as { atlasPlant?: { emptyAtRatio?: boolean } }).atlasPlant;
/** the panels' two resizes ahead of the frame (`RESIZE_AHEAD` in src/ui/kit/panel.ts), where the tree has them */
const resizeAhead = (panel as { RESIZE_AHEAD?: { rescale: boolean; ratio: boolean } }).RESIZE_AHEAD;
/** the bar's pieces sculpted while the size moves, as before (`SCULPT_PLANT` in src/ui/barPieceStore.ts) */
const sculptPlant = (pieceStore as { SCULPT_PLANT?: { whileMoving?: boolean } }).SCULPT_PLANT;
/** the page's scales written at every size, as before (`STYLED_PLANT` in src/ui/scale.ts) */
const styledPlant = (scale as { STYLED_PLANT?: { everySize?: boolean } }).STYLED_PLANT;
/** how long the hand's canary has the scales wait for a size to stand (ms), as the drag's wait had them */
const LATE_MS = 300;
/** the scene's targets kept while the size moves, by its tunable (none on a commit without it) */
const HELD_TUNE = 'heldScene.on';

/** the canaries planted in both drags */
const BOTH: Canary[] = [
  {
    what: 'the UI laid out on the canvas\'s width before the frame\'s resize',
    found: 'bottom bar\'s pixels drawn otherwise',
  },
  {
    what: "every texture the drag let go kept (its destroy skipped, as wgpu's web backend did)",
    found: 'never let go',
  },
  { what: "the scene's targets made again at every size", found: "made the scene's targets again" },
  { what: "the bar's pieces sculpted while the size moves", found: 'sculpted while the size moved' },
  { what: "the page's scales written at every size", found: 'scales were written' },
];
/** a size a frame's, and the hand's */
const CANARIES: Canary[] = [
  { what: 'every text painted again at each new scale', found: 'emptied the label atlas' },
  ...BOTH,
];
const HAND_CANARIES: Canary[] = [
  { what: 'the scales fitted only once the size has stood', found: 'drawn at a scale not their window' },
  ...BOTH,
];
/** planted where the bag is open alone (`plantWithBag`) */
const BAG_CANARY: Canary = {
  what: 'the panels written at a new scale after the frame\'s ticks read their boxes', found: 'drawn off where',
};
/** the place a drag with the bag open is named by */
const BAG_PLACE = 'the bag open';

/** Whether this tree holds the scene's targets (its tunable is registered). */
function holdsScene(): boolean {
  try {
    return !!window.__tuned?.(HELD_TUNE);
  } catch {
    return false;
  }
}

/** The faults planted for a drag (`hand`: the owner's), or each put right (`on` false). */
export function plantFaults(on: boolean, hand: boolean): void {
  if (latePlant) latePlant.lateMs = on && hand ? LATE_MS : 0;
  if (atlasPlant) atlasPlant.emptyAtRatio = on && !hand;
  if (holdsScene()) window.__tune?.(HELD_TUNE, [on ? 0 : 1]);
  if (resizeAhead) resizeAhead.ratio = !on;
  if (sculptPlant) sculptPlant.whileMoving = on;
  if (styledPlant) styledPlant.everySize = on;
}

/** The fault planted while the bag is open (its panels' boxes read in the ticks), or put right (`on` false). */
export function plantWithBag(on: boolean): void {
  if (resizeAhead) resizeAhead.rescale = !on;
}

/** A place's drag as the canaries' report reads it. */
interface CanaryRead {
  place: string;
  hand: unknown;
}

/** The canaries planted in a place's drag. */
function canariesOf(read: CanaryRead): Canary[] {
  const planted = read.hand ? HAND_CANARIES : CANARIES;
  return read.place.includes(BAG_PLACE) ? [...planted, BAG_CANARY] : planted;
}

/** The canaries' report: each planted fault must be among the problems found (`problemsOf`) in each place. */
export function canaryReport<Read extends CanaryRead>(lines: string[], reads: Read[],
  problemsOf: (read: Read) => string[]): Report {
  const plantsAll = !!latePlant && !!atlasPlant && !!resizeAhead && sculptPlant?.whileMoving !== undefined
    && styledPlant?.everySize !== undefined && holdsScene();
  if (!plantsAll) {
    return { text: lines.join('\n'), problems: ['canary: this tree plants not every fault'] };
  }
  const missed: string[] = [];
  let planted = 0;
  for (const read of reads) {
    const found = problemsOf(read);
    const canaries = canariesOf(read);
    planted += canaries.length;
    for (const canary of canaries) {
      if (!found.some((problem) => problem.includes(canary.found))) {
        missed.push(`canary: ${canary.what} went unseen in ${read.place}`);
      }
    }
  }
  lines.push(`canaries: ${planted - missed.length} of ${planted} caught`);
  return { text: lines.join('\n'), problems: missed };
}
