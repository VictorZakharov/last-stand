// `lab bagopen`: what the frame costs in which the bag (the inventory, I) opens or shuts, by its parts. From the
// owner, of showing a panel: "our goal is not more than 1ms to show this... I dont know how it can be more than
// that". The bottom bar's own share of that frame is `lab barshow`'s; this is everything else in it: what the game
// writes to its page (`openPanels`), the page's styles and layout after those writes (which the browser brings up to
// date in that frame whoever asks first), the panels' sheets followed, their texts painted and sent, and the frame's
// draw. Each is timed by the browser's clock against a frame in which nothing happens, in turns, the middle of them
// said: a quiet frame with the bag shut, and one with it open, whose panels are drawn every frame it shows (that
// share of the opening frame is no cost of the opening).
//
// A time isn't the same twice on a shared PC, so two things are held. The page's styles after the event's writes, as
// a share of what styling the lobby's panels' elements again costs on the same page then (`pageStyles.ts`'s
// yardstick: under `STYLES_SHARE` of it). And the counts, as ceilings (`MOST`): the page's elements written (a
// mutation's targets), the sheets' nodes followed, the pictures painted, the changes sent to the engine and the
// asks of the page's styles in the event's frame. The canary puts three old ways back, each of which its hold
// must catch (`bagOpenCanary.ts`).
import { perfClock } from '../../../src/core/perfClock';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { kitSent, layoutReads } from '../../../src/ui/kit/kitCounts';
import { SheetTree } from '../../../src/ui/kit/sheet';
import { openPanels, panelsOpen } from '../../../src/ui/menus';
import { noPaints, paintsIn, sizesSaid, type FramePaints } from './framePaints';
import type { Lab, Report } from './lab';
import { asksIn, noAsks, paidSaid, type PageAsks } from './pageAsks';
import { canaryReport, keepColumnPictures, plantOldWays, unplantOldWays } from './bagOpenCanary';
import { layoutTimed, restyleYardstick, STOWED_PANELS, styleAllBagItems, stylesTimed } from './pageStyles';
import { againSaid, writesAgain, type WriteAgain } from './pageWrites';
import { describe } from './uiKit';
import { closeVillageHud, openVillageHud, standOnTheSquare } from './uiVillageHud';

/** What `lab bagopen` is asked. */
export interface BagOpenOptions {
  canary: boolean;
}

/** the turns of each event, and the frames stepped after each for the panels to settle (counted with it) */
const TURNS = 9;
const AFTER = 8;
/** the frames the panels' fade takes and a few more (0.35 s of the lab's clock), stepped before a quiet frame's read */
const FADED = 30;
/** the written elements named in the report, at most */
const NAMED = 24;

/** The most an event's frame may count (each the same every run, with a few to spare for a hero's bar): the
 *  sheets' nodes followed (18 as it is; 92 with the lobby's tree followed whole), the changes sent to the engine
 *  (11 to 16; some 100 then), the page's elements written (13), the pictures painted (none; 10 as the bag shut
 *  in the yard while the minimap's column let its pictures go) and how often the page's styles were asked for.
 *  A frame's time isn't held: it isn't the same twice on a shared PC. */
const MOST = { followed: 30, sent: 30, written: 20, pictures: 2, asks: 14 };
/** the most the page's styles and layout after an event's writes may take, as a share of the yardstick's restyle:
 *  0.2 to 0.3 as it is, 1.3 and more with the panels made inert */
const STYLES_SHARE = 0.6;

/** Each count in words. */
const SAID: Record<keyof typeof MOST, string> = {
  followed: 'nodes of the sheets followed',
  sent: 'changes sent to the engine',
  written: 'elements of the page written',
  pictures: 'pictures painted',
  asks: 'asks of the page\'s styles',
};

const realNow = (): number => window.__labClock.realNow();

/** One turn of an event, or of a quiet frame: its times (ms, the browser's clock) and its counts. */
interface Turn {
  /** Styles and layout still pending from the preceding simulated frames. */
  priorMs: number;
  /** the game's own writes to its page (`openPanels`) */
  writeMs: number;
  /** the page's styles, then its layout, brought up to date after those writes */
  stylesMs: number;
  layoutMs: number;
  /** the frame's callback, by its named parts (`perf/frameParts.ts`) */
  parts: Map<string, number>;
  frameMs: number;
  /** the page's styles and layout again after the frame's own writes to the page */
  afterMs: number;
  /** the page's elements written by the event and its frame, each with what of it was written (an attribute's
   *  name, `children`, `words`) */
  written: Map<Element, Set<string>>;
  /** the mutations themselves, and for an event's last turn each attribute of them written again by itself */
  records: MutationRecord[];
  again?: WriteAgain[];
  /** in the event's frame, and in the frames after it: the sheets' nodes followed, the page's boxes the kit read,
   *  the changes sent to the engine, the pictures painted */
  frame: Counts;
  after: Counts;
}

/** A frame's counts. */
interface Counts {
  followed: number;
  bySheet?: Map<string, number>;
  wholeBag?: boolean;
  boxesRead: number;
  sent: number;
  paints: FramePaints;
  asked: PageAsks;
}

const noCounts = (): Counts => ({ followed: 0, boxesRead: 0, sent: 0, paints: noPaints(), asked: noAsks() });

/** The sheets' own follow of a node (`SheetTree.followOwn`, private to it), as the measure wraps it. */
interface Follows { followOwn: (...asked: unknown[]) => unknown }

/** What `run` cost in the sheets' nodes followed, the page's boxes read, the changes sent and the pictures painted. */
export async function countsIn(run: () => Promise<void>): Promise<Counts> {
  const counts = noCounts();
  const trees = SheetTree.prototype as unknown as Follows;
  const followOwn = trees.followOwn;
  trees.followOwn = function countedFollow(this: SheetTree, ...asked: unknown[]): unknown {
    counts.followed++;
    const sheet = this.root.element.id || this.root.element.tagName;
    const visited = counts.bySheet ??= new Map();
    visited.set(sheet, (visited.get(sheet) ?? 0) + 1);
    // A closed panel can now spread a whole pass over many frames and stay under the
    // single-frame count. Catch a full inventory traversal when it starts, too.
    if (asked[0] === this.root && this.root.element.id === 'menu' && !(this as unknown as { some: boolean }).some) {
      counts.wholeBag = true;
    }
    return followOwn.apply(this, asked);
  };
  const sentBefore = kitSent();
  const readBefore = layoutReads();
  try {
    counts.asked = await asksIn(async () => {
      counts.paints = await paintsIn(run);
    });
  } finally {
    trees.followOwn = followOwn;
  }
  counts.sent = kitSent() - sentBefore;
  counts.boxesRead = layoutReads() - readBefore;
  return counts;
}

/** The elements `records` wrote, each with how many records. */
function writtenIn(records: MutationRecord[]): Map<Element, Set<string>> {
  const written = new Map<Element, Set<string>>();
  for (const record of records) {
    const target = record.target instanceof Element ? record.target : record.target.parentElement;
    if (!target) continue;
    const what = written.get(target) ?? new Set<string>();
    what.add(record.attributeName ?? (record.type === 'childList' ? 'children' : 'words'));
    written.set(target, what);
  }
  return written;
}

/** The event's own frame (a function of its own, for `--profile=eventFrame`). */
async function eventFrame(lab: Lab): Promise<void> {
  await lab.step(1);
}

/** The frames after it. */
async function framesAfter(lab: Lab): Promise<void> {
  await lab.step(AFTER);
}

/** One turn: `event` run (nothing, for a quiet frame), the frame after it and the `AFTER` frames after that. */
async function turnOf(lab: Lab, event: (() => void) | null): Promise<Turn> {
  // lab.step(AFTER) can advance several frames within one browser task. With no visibility
  // read in the HUD, Chrome still owes layout for the *opposite* event at this point.
  // Measure it before touching the bag, and retain it in the total and the 20 ms count.
  const priorMs = stylesTimed() + layoutTimed();
  const records: MutationRecord[] = [];
  const watch = new MutationObserver((seen) => { records.push(...seen); });
  const all = { subtree: true, attributes: true, attributeOldValue: true, childList: true, characterData: true };
  watch.observe(document.documentElement, all);
  const began = realNow();
  event?.();
  const writeMs = realNow() - began;
  const stylesMs = stylesTimed();
  const layoutMs = layoutTimed();
  const frameBegan = realNow();
  const frame = await countsIn(() => eventFrame(lab));
  const frameMs = realNow() - frameBegan;
  const parts = new Map(lastFrameParts().map((part) => [part.name, part.ms]));
  const afterMs = stylesTimed() + layoutTimed();
  // (a mutation's records come at a microtask's end: the frame's await above has passed several)
  records.push(...watch.takeRecords());
  watch.disconnect();
  const after = await countsIn(() => framesAfter(lab));
  const written = writtenIn(records);
  return { priorMs, writeMs, stylesMs, layoutMs, parts, frameMs, afterMs, written, records, frame, after };
}

/** The middle one of `values`. */
function middle(values: number[]): number {
  const sorted = [...values].sort((one, other) => one - other);
  return sorted[sorted.length >> 1];
}

/** The middle of each time over `turns`, and of each frame part. */
function middleOf(turns: Turn[]): Omit<Turn, 'written' | 'records' | 'again' | 'frame' | 'after'> {
  const names = new Set(turns.flatMap((turn) => [...turn.parts.keys()]));
  const parts = new Map<string, number>();
  for (const name of names) parts.set(name, middle(turns.map((turn) => turn.parts.get(name) ?? 0)));
  return {
    priorMs: middle(turns.map((turn) => turn.priorMs)),
    writeMs: middle(turns.map((turn) => turn.writeMs)),
    stylesMs: middle(turns.map((turn) => turn.stylesMs)),
    layoutMs: middle(turns.map((turn) => turn.layoutMs)),
    frameMs: middle(turns.map((turn) => turn.frameMs)),
    afterMs: middle(turns.map((turn) => turn.afterMs)),
    parts,
  };
}

/** A turn's whole time: the writes, the page brought up to date before and after the frame, the frame. */
const wholeMs = (turn: Omit<Turn, 'written' | 'records' | 'again' | 'frame' | 'after'>): number => {
  return turn.priorMs + turn.writeMs + turn.stylesMs + turn.layoutMs + turn.frameMs + turn.afterMs;
};

const ms = (value: number): string => value.toFixed(1);

/** `counts` in words. */
export function countsSaid(counts: Counts): string {
  const { followed, boxesRead, sent, paints, asked } = counts;
  const pixels = Math.round(paints.pixels / 1000);
  const sizes = paints.pictures ? `: ${sizesSaid(paints)}` : '';
  const sheets = [...counts.bySheet ?? []].map(([name, n]) => `${name} ${n}`).join(', ');
  return `${followed} nodes followed (${sheets}), ${boxesRead} boxes read, ${sent} changes sent, `
    + `${paints.pictures} pictures painted (${pixels} thousand pixels${sizes}), `
    + `the page's styles asked ${asked.asks} times`;
}

/** The elements a turn wrote, each with what of it was written, in words. */
function writtenSaid(written: Map<Element, Set<string>>): string {
  const rows = [...written];
  const named = rows.slice(0, NAMED).map(([element, what]) => `${describe(element)} ${[...what].join('+')}`);
  const more = rows.length > NAMED ? `, and ${rows.length - NAMED} more` : '';
  return `${rows.length} elements written (${named.join(', ')}${more})`;
}

/** An event's lines: its times against the quiet frame's, part by part, and its counts. */
function eventLines(name: string, turns: Turn[], quiet: Turn[], quietOpen: Turn[]): string[] {
  const now = middleOf(turns);
  const still = middleOf(quiet);
  const over = wholeMs(now) - wholeMs(still);
  const overOpen = wholeMs(now) - wholeMs(middleOf(quietOpen));
  const costs = turns.map(wholeMs);
  const peak = turns[costs.indexOf(Math.max(...costs))];
  const slowest = [...peak.parts, ['writes', peak.writeMs] as const,
    ['pending layout before input', peak.priorMs] as const,
    ['styles and layout', peak.stylesMs + peak.layoutMs + peak.afterMs] as const]
    .sort((a, b) => b[1] - a[1]).slice(0, 4).map(([part, time]) => `${part} ${ms(time)}`);
  const parts = [...now.parts]
    .map(([part, time]) => ({ part, time, more: time - (still.parts.get(part) ?? 0) }))
    .filter((row) => Math.abs(row.more) >= 0.05)
    .sort((one, other) => other.more - one.more)
    .map((row) => `${row.part} ${ms(row.time)} (${row.more >= 0 ? '+' : ''}${ms(row.more)})`);
  const last = turns[turns.length - 1];
  const askMs = middle(turns.map((turn) => turn.frame.asked.askMs));
  const stillAskMs = middle(quiet.map((turn) => turn.frame.asked.askMs));
  return [
    `${name}: ${ms(wholeMs(now))} ms against a quiet frame's ${ms(wholeMs(still))} (${ms(over)} over it, `
      + `${ms(overOpen)} over one with the bag open): `
      + `pending layout before input ${ms(now.priorMs)}, its writes ${ms(now.writeMs)}, `
      + `the page's styles ${ms(now.stylesMs)} and layout ${ms(now.layoutMs)} after `
      + `them, the frame ${ms(now.frameMs)} (a quiet one ${ms(still.frameMs)}), the page again after it `
      + `${ms(now.afterMs)}`,
    `${name}: ${costs.filter(t => t >= 20).length}/${costs.length} at least 20 ms, `
      + `peak ${ms(Math.max(...costs))} ms including the first turn`,
    `${name}: longest turn's parts (ms) ${slowest.join(', ')}`,
    `${name}: the frame's parts over a quiet frame's (ms, not the same twice): ${parts.join(', ') || 'none'}`,
    `${name}: of the frame, the page's styles as its panels asked for them ${ms(askMs)} ms (a quiet frame's `
      + `${ms(stillAskMs)}): what the frame itself wrote to the page, brought up to date for the first to ask `
      + `after each write (in the last turn: ${paidSaid(last.frame.asked)})`,
    `${name}: ${writtenSaid(last.written)}`,
    `${name}: its attributes written again one at a time, the page's styles after each: `
      + againSaid(last.again ?? []),
    `${name}: in its frame ${countsSaid(last.frame)}; in the ${AFTER} after, ${countsSaid(last.after)}`,
  ];
}

/** The canary's plant: called as the bag is opened (`open`) or shut, after `openPanels`. */
type Plant = (open: boolean) => void;

/** A full restyle timed beside each event, outside its frame and its observer. */
type EventTurn = Turn & { referenceMs: number };
const share = (turn: EventTurn): number => (turn.stylesMs + turn.layoutMs) / turn.referenceMs;

/** Each turn includes the first input. Restore the reference before even preparing the opposite event. */
async function turnsOf(lab: Lab, open: boolean, plant: Plant | null): Promise<EventTurn[]> {
  const turns: EventTurn[] = [];
  for (let turn = 0; turn < TURNS; turn++) {
    const referenceMs = restyleYardstick();
    openPanels(open ? null : 'inventory');
    plant?.(!open);
    await lab.step(AFTER);
    const reading = await turnOf(lab, () => {
      openPanels(open ? 'inventory' : null);
      plant?.(open);
    });
    turns.push({ ...reading, referenceMs });
  }
  // (each write alone, as the event left the page; then frames for the game's observers to settle)
  const last = turns[turns.length - 1];
  last.again = writesAgain(last.records, describe);
  await lab.step(AFTER);
  openPanels(null);
  plant?.(false);
  await lab.step(AFTER);
  return turns;
}

/** The quiet frame's turns. */
async function quietTurns(lab: Lab): Promise<Turn[]> {
  const turns: Turn[] = [];
  for (let turn = 0; turn < TURNS; turn++) turns.push(await turnOf(lab, null));
  return turns;
}

/** What of `turn`'s frame counts over the most an event's may, in words. */
function overMost(name: string, turn: Turn): string[] {
  const read: Record<keyof typeof MOST, number> = {
    followed: turn.frame.followed,
    sent: turn.frame.sent,
    written: turn.written.size,
    pictures: turn.frame.paints.pictures,
    asks: turn.frame.asked.asks,
  };
  const kinds = Object.keys(MOST) as (keyof typeof MOST)[];
  const problems = kinds
    .filter((kind) => read[kind] > MOST[kind])
    .map((kind) => `${name}: ${read[kind]} ${SAID[kind]} in its frame, ${MOST[kind]} at most`);
  if (turn.frame.wholeBag || turn.after.wholeBag) problems.push(`${name}: the whole bag was followed`);
  return problems;
}

/** The quiet frame's turns with the bag open, its panels faded in; the bag is shut again after. */
async function quietOpenTurns(lab: Lab): Promise<Turn[]> {
  openPanels('inventory');
  await lab.step(FADED);
  if (panelsOpen() !== 'inventory') throw new Error('lab: bagopen: the inventory did not open');
  const turns = await quietTurns(lab);
  openPanels(null);
  await lab.step(FADED);
  return turns;
}

/** A quiet frame with the bag open against one with it shut, part by part: what the open bag costs every frame. */
function openLine(place: string, quiet: Turn[], quietOpen: Turn[]): string {
  const shut = middleOf(quiet);
  const open = middleOf(quietOpen);
  const parts = [...open.parts]
    .map(([part, time]) => ({ part, more: time - (shut.parts.get(part) ?? 0) }))
    .filter((row) => Math.abs(row.more) >= 0.05)
    .sort((one, other) => other.more - one.more)
    .map((row) => `${row.part} ${row.more >= 0 ? '+' : ''}${ms(row.more)}`);
  return `a quiet frame ${place}: ${ms(shut.frameMs)} ms with the bag shut, ${ms(open.frameMs)} with it open `
    + `(every frame it shows: ${parts.join(', ') || 'no part apart'})`;
}

/** Compare each event with its own reference before taking the median. */
function stylesOver(name: string, turns: EventTurn[]): string[] {
  const ratio = middle(turns.map(share));
  const problems: string[] = [];
  // A change in CPU load between calibration and input can hide the old write in the ratio.
  // Check the actual DOM mutations independently, including a one-off write on the first turn.
  if (turns.some(turn => [...turn.written].some(([element, attrs]) =>
    attrs.has('inert') && element.matches(STOWED_PANELS)))) {
    problems.push(`${name}: inert written on a stowed panel`);
  }
  if (ratio > STYLES_SHARE) {
    problems.push(`${name}: the page's styles after its writes took ${ratio.toFixed(2)} of the paired restyle, `
      + `${STYLES_SHARE} at most`);
  }
  return problems;
}

/** A place's lines, and what of its events is over the most. */
interface PlaceRead { lines: string[]; problems: string[] }

/** The bag opened and shut at one place: its lines, and what of each event's last turn is over the most. */
async function placeRead(lab: Lab, place: string, plant: Plant | null): Promise<PlaceRead> {
  // On a cold boot the closed panels may still be unstyled. Populate them before timing
  // either the quiet reference or a full restyle. The first opening is timed in behind.
  const quietOpen = await quietOpenTurns(lab);
  const quiet = await quietTurns(lab);
  const opened = await turnsOf(lab, true, plant);
  const shut = await turnsOf(lab, false, plant);
  const reference = (turns: EventTurn[]) => `${ms(middle(turns.map(turn => turn.referenceMs)))} ms, `
    + `event share ${middle(turns.map(share)).toFixed(2)}`;
  const lines = [
    `${place}, the yardstick: opening ${reference(opened)}, closing ${reference(shut)}`,
    openLine(place, quiet, quietOpen),
    ...eventLines(`the bag opened ${place}`, opened, quiet, quietOpen),
    ...eventLines(`the bag shut ${place}`, shut, quiet, quietOpen),
  ];
  const problems = [
    ...stylesOver(`the bag opened ${place}`, opened),
    ...stylesOver(`the bag shut ${place}`, shut),
    ...overMost(`the bag opened ${place}`, opened[opened.length - 1]),
    ...overMost(`the bag shut ${place}`, shut[shut.length - 1]),
  ];
  return { lines, problems };
}

/** `lab bagopen`: the bag opened and shut on the square and in the yard, each frame by its parts. */
export async function bagOpen(lab: Lab, options: BagOpenOptions): Promise<Report> {
  const oldDrawing = lab.drawing;
  const oldClock = perfClock.now;
  const lines: string[] = [`the window ${innerWidth}x${innerHeight}@${devicePixelRatio}`];
  const problems: string[] = [];
  const plant: Plant | null = options.canary ? plantOldWays : null;
  const restore = options.canary ? styleAllBagItems() : null;
  try {
    if (options.canary) keepColumnPictures(false);
    lab.drawing = true;
    perfClock.now = realNow;
    await standOnTheSquare(lab);
    const square = await placeRead(lab, 'on the square', plant);
    await openVillageHud(lab, false);
    const yard = await placeRead(lab, 'in the yard', plant);
    lines.push(...square.lines, ...yard.lines);
    problems.push(...square.problems, ...yard.problems);
  } finally {
    restore?.();
    perfClock.now = oldClock;
    openPanels(null);
    unplantOldWays();
    closeVillageHud();
    lab.drawing = oldDrawing;
  }
  if (options.canary) return canaryReport(lines, problems);
  return { text: lines.join('\n'), problems };
}
