// `lab resize --drag`: the window dragged by its corner, a new size every frame as a drag gives one, in the village
// and in a run (from play, VictorZakharov/last-stand#1236: "doing live browser resize drops fps to <20", "should be
// butter smooth"). Each frame of the drag is timed by the browser's own clock and by its parts (the browser's turn
// with the window put on its size: the resize heard, the page's styles and layout, its own frame; the game's frame;
// the GPU's wait), beside the frames before the drag began, which put the window on the size it has, and what the
// drag made again is counted: the label atlas emptied (every text painted again), the changes the kit sent the
// engine, the bottom bar's sets of pieces. A drag's frame is held to the still frames' and drawn at its own window's
// scales, and the last size must show sharp once the drag has ended: the texts painted at its scale.
import { engineWorkDone } from '../../../src/engine/pipelinesAside';
import { sculptedSets } from '../../../src/ui/barPieceStore';
import { kitSent } from '../../../src/ui/kit/kitCounts';
import { textsUnpainted } from '../../../src/ui/kit/panel';
import { atlasRepacks } from '../../../src/ui/overlay/layer';
import { openPanels } from '../../../src/ui/menus';
import { setPerfHud } from '../../../src/ui/perfHud';
import * as scale from '../../../src/ui/scale';
import { canvasUnfitted, framesToStand, sculptedMoving, styledMoving } from './dragCounts';
import { DragParts } from './dragParts';
import { FlickerWatch, type FlickerRead } from './resizeFlicker';
import { HAND_BEFORE, handFrames, withGpu } from './handDrag';
import {
  LONG_MS, frameLength, handProblems, longFrames, movedGaps, unfitted, type HandFrame,
} from './handDragRead';
import { KitSenders } from './kitSenders';
import { canaryReport, plantFaults, plantWithBag } from './resizeDragCanaries';
import { TexturesMade, type MadeCount } from './texturesMade';
import { uploadsBetween, uploadsSoFar, type UploadCount } from './uploads';
import { realWait, type Lab, type Report, type Screen } from './lab';
import {
  DRAG_LIMITS, dragProblems, median, most, pageWork, type DragFrame, type DragRead,
} from './resizeDragRead';
import { closeVillageHud, openVillageHud } from './uiVillageHud';

/** what `lab resize --drag` takes */
export interface ResizeDragOptions {
  canary: boolean;
  /** what sent the engine the most of the kit's changes through each drag, named by its caller (`KitSenders`) */
  senders: boolean;
  /** each dragged frame said in a line of its own: its size, its parts, the HUD's scale, the atlas and the bar */
  frames: boolean;
  /** the GPU's frame by its parts, still and dragged at each of the HUD's scales (`DragParts`) */
  parts: boolean;
  /** the owner's own drag played at its pace, its pauses kept, in place of a size a frame (`handDrag.ts`) */
  hand: boolean;
  /** a small picture of each dragged frame (`resizeFlicker.ts`) */
  film: boolean;
  /** the village dragged with the inventory open */
  bag: boolean;
}

/** a place's drag as read, with what sent the kit's changes (`--senders`), the GPU's parts (`--parts`) and the
 *  hand's frames (`--hand`) */
type PlaceRead = DragRead & {
  senders: string[];
  parts: string[];
  hand: HandFrame[] | null;
  held: string[];
  flicker: FlickerRead;
};

/** the kinds of textures named that the drag made and still held once its last size stood */
const HELD_NAMED = 5;

/** the senders named a place with `--senders` */
const SENDERS_NAMED = 8;

// the owner's window: 1920 by 1080 at 125% display scaling, dragged by its corner to about two thirds and back
const FULL: Screen = { width: 1536, height: 864, ratio: 1.25 };
const SMALL: Screen = { width: 1040, height: 600, ratio: 1.25 };
/** the sizes the drag passes through each way, one a frame */
const SIZES_A_WAY = 30;
/** the frames timed before the drag begins */
const STILL_FRAMES = 30;
/** the frames stepped for a place to settle before any is timed */
const SETTLE_FRAMES = 20;
/** the browser's time (ms) after the drag's last size before the screen is read: the bottom bar's pieces made for
 *  the scale it's fitted at once it has stood a moment (`SETTLE_MS` in ui/barPieceStore.ts), the texts painted again
 *  a few a frame */
const STANDS_MS = 1000;
/** the frames stepped while the last size stands, the browser let go between them, at the least (`framesToStand`) */
const STANDS_FRAMES = 12;

/** Counts the resizes the page hears. */
class ResizesHeard {
  private heard = 0;
  private readonly count = (): void => {
    this.heard++;
  };

  constructor() {
    window.addEventListener('resize', this.count);
  }

  /** How many were heard since the last take. */
  take(): number {
    const taken = this.heard;
    this.heard = 0;
    return taken;
  }

  stop(): void {
    window.removeEventListener('resize', this.count);
  }
}

/** The size at `share` of the way from the full window to the small one. */
function sizeAt(share: number): Screen {
  const between = (from: number, to: number): number => Math.round(from + (to - from) * share);
  return { width: between(FULL.width, SMALL.width), height: between(FULL.height, SMALL.height), ratio: FULL.ratio };
}

/** The drag's sizes: to the small window and back to the full one, each differing from the one before. */
function dragSizes(): Screen[] {
  const sizes: Screen[] = [];
  for (let step = 1; step <= SIZES_A_WAY; step++) sizes.push(sizeAt(step / SIZES_A_WAY));
  for (let step = SIZES_A_WAY - 1; step >= 0; step--) sizes.push(sizeAt(step / SIZES_A_WAY));
  return sizes;
}

const { uiScales } = scale;
/** the textures the page makes, counted through the command */
const TEXTURES = new TexturesMade();

/** The bytes of a stretch's uploads, every call's together. */
function bytesOf(uploads: Map<string, UploadCount>): number {
  return [...uploads.values()].reduce((sum, upload) => sum + upload.bytes, 0);
}

/** the GPU's waits still to end: every frame's is read once its place's frames are all drawn */
const pending: Promise<void>[] = [];

/** The textures made and let go between two counts, put on `frame`. */
function madeBetween(frame: DragFrame, before: MadeCount, after: MadeCount): void {
  frame.texturesMade = after.textures - before.textures;
  frame.texelsMade = (after.texels - before.texels) / 1e6;
  frame.texturesFreed = after.destroyed - before.destroyed;
  frame.texelsFreed = (after.texelsDestroyed - before.texelsDestroyed) / 1e6;
}

/** The window put on `size` and one frame stepped and drawn, each timed by the browser's clock, with the GPU's
 *  wait after it. */
async function timedFrame(lab: Lab, heard: ResizesHeard, size: Screen): Promise<DragFrame> {
  const now = window.__labClock.realNow;
  const sent = kitSent();
  const emptied = atlasRepacks.emptied;
  const uploaded = uploadsSoFar();
  const made = TEXTURES.now();
  heard.take();
  const turned = now();
  await lab.showOn(size);
  const began = now();
  await lab.step(1);
  const stepped = now();
  const frame: DragFrame = {
    turn: began - turned,
    heard: heard.take(),
    frame: stepped - began,
    gpu: 0,
    sent: kitSent() - sent,
    emptied: atlasRepacks.emptied - emptied,
    scale: uiScales.hud,
    size: `${size.width}x${size.height}`,
    making: sculptedSets().making,
    uploadedKb: bytesOf(uploadsBetween(uploaded, uploadsSoFar())) / 1024,
    fitted: uiScales.hud === scale.scalesFor(size.width, size.height).hud,
  };
  madeBetween(frame, made, TEXTURES.now());
  // (not waited for: a drag's next size comes with the next frame, the GPU done with this one or not, and a wait
  // of the GPU's on a shared PC would let the size stand between two of the drag's sizes)
  const gpuDone = engineWorkDone().then(() => {
    frame.gpu = now() - stepped;
  });
  pending.push(gpuDone);
  return frame;
}

/** `count` frames with no resize: the window put on the size it has each time, as a drag's frames put it on
 *  another, so the lab's own call is in both. */
async function stillFrames(lab: Lab, heard: ResizesHeard, size: Screen, parts: DragParts | null,
): Promise<DragFrame[]> {
  const frames: DragFrame[] = [];
  for (let i = 0; i < STILL_FRAMES; i++) {
    const frame = await timedFrame(lab, heard, size);
    if (frame.heard) throw new Error('lab: resize --drag: a still frame heard a resize');
    parts?.take('still');
    frames.push(frame);
  }
  return frames;
}

/** The window dragged through its sizes, a frame each. What sent the kit's changes is counted into `senders`. */
async function dragFrames(lab: Lab, heard: ResizesHeard, senders: KitSenders | null, parts: DragParts | null,
  watch: FlickerWatch,
): Promise<DragFrame[]> {
  const frames: DragFrame[] = [];
  senders?.watch();
  try {
    for (const size of dragSizes()) {
      const frame = await timedFrame(lab, heard, size);
      if (!frame.heard) throw new Error(`lab: resize --drag: no resize was heard at ${size.width}x${size.height}`);
      watch.take(size);
      parts?.take(`dragged at the HUD's ${frame.scale}`);
      frames.push(frame);
    }
  } finally {
    senders?.stop();
  }
  return frames;
}

/** The owner's drag played at its own pace (`handDrag.ts`). */
async function handDrag(lab: Lab, heard: ResizesHeard, watch: FlickerWatch,
): Promise<{ drag: DragFrame[]; hand: HandFrame[] }> {
  const watched = async (size: Screen): Promise<DragFrame> => {
    const frame = await timedFrame(lab, heard, size);
    watch.take(size);
    return frame;
  };
  const { frames, dragged } = await handFrames(watched);
  await Promise.all(pending.splice(0));
  return { drag: dragged, hand: withGpu(frames, dragged) };
}

/** The last size left to stand: its frames stepped on the browser's time, then what the screen shows read. */
async function standsAfter(lab: Lab): Promise<{ unpainted: number; making: boolean; scale: number }> {
  const frames = Math.max(STANDS_FRAMES, framesToStand());
  for (let frame = 0; frame < frames; frame++) {
    await lab.step(1);
    await realWait(STANDS_MS / frames);
  }
  // (what's kept painted out of sight too: the closed pause menu's lines stayed blank for good)
  return { unpainted: textsUnpainted(true).length, making: sculptedSets().making, scale: uiScales.hud };
}

/** One place's drag: the still frames before it, the drag's, and the screen once its last size has stood; with
 *  `senders`, what sent the kit's changes through the drag. */
async function dragIn(lab: Lab, place: string, options: ResizeDragOptions): Promise<PlaceRead> {
  const heard = new ResizesHeard();
  const counted = options.senders ? new KitSenders() : null;
  const watch = new FlickerWatch(options.film ? place : null);
  let parts: DragParts | null = null;
  const from = options.hand ? HAND_BEFORE : FULL;
  try {
    await lab.showOn(from);
    for (let frame = 0; frame < SETTLE_FRAMES; frame++) {
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    if (options.parts) parts = new DragParts();
    const still = await stillFrames(lab, heard, from, parts);
    await Promise.all(pending.splice(0));
    TEXTURES.forgetHeld();
    const sets = sculptedSets().sets;
    const sculpted = sculptedMoving();
    const styled = styledMoving();
    let drag: DragFrame[];
    let hand: HandFrame[] | null = null;
    let scaleBefore = uiScales.hud;
    if (options.hand) {
      ({ drag, hand } = await handDrag(lab, heard, watch));
      // (the hand's drag ends on another size than it began: the scale the size it ends on is fitted with)
      scaleBefore = scale.scalesFor(innerWidth, innerHeight).hud;
    } else {
      drag = await dragFrames(lab, heard, counted, parts, watch);
    }
    await Promise.all(pending.splice(0));
    const after = { ...await standsAfter(lab), unfitted: canvasUnfitted() };
    const held = TEXTURES.stillHeld(HELD_NAMED);
    const named = counted?.lines(drag.length, SENDERS_NAMED) ?? [];
    const stretches = ['still', ...new Set(drag.map((frame) => `dragged at the HUD's ${frame.scale}`))];
    const partLines = parts ? stretches.flatMap((stretch) => parts?.lines(place, stretch) ?? []) : [];
    const setsMade = sculptedSets().sets - sets;
    const movingMade = sculptedMoving() - sculpted;
    const movingStyled = styledMoving() - styled;
    const read = {
      place, still, drag, after, scaleBefore, setsMade, movingMade, movingStyled, paced: options.hand,
    };
    // The flicker check resizes the window again for every sample. Those settled sizes can each
    // make a new set of artwork and new textures, so finish the drag's counts before replaying them.
    const flicker = await watch.read(lab, place);
    return { ...read, senders: named, parts: partLines, hand, held, flicker };
  } finally {
    parts?.stop();
    heard.stop();
  }
}

/** A list of frames' parts at the median and the worst, as a line's words. */
function partsLine(frames: DragFrame[]): string {
  const part = (pick: (frame: DragFrame) => number): string => {
    return `${median(frames.map(pick)).toFixed(1)} (${most(frames.map(pick)).toFixed(1)})`;
  };
  return `${part(pageWork)} ms of the page's work [the browser's turn ${part((frame) => frame.turn)}, `
    + `the game's frame ${part((frame) => frame.frame)}], the GPU's wait ${part((frame) => frame.gpu)}`;
}

/** A dragged frame's line (`--frames`). */
function frameLine(place: string, frame: DragFrame): string {
  const emptied = frame.emptied ? ', the atlas emptied' : '';
  const making = frame.making ? ', the bar\'s pieces being made' : '';
  const uploaded = `${(frame.uploadedKb ?? 0).toFixed(0)} KB uploaded`;
  const made = `${frame.texturesMade ?? 0} textures made (${(frame.texelsMade ?? 0).toFixed(1)} M texels), `
    + `${frame.texturesFreed ?? 0} let go (${(frame.texelsFreed ?? 0).toFixed(1)} M)`;
  return `${place}, ${frame.size}: the browser's turn ${frame.turn.toFixed(1)}, the game's frame `
    + `${frame.frame.toFixed(1)}, the GPU's wait ${frame.gpu.toFixed(1)} ms; ${frame.sent} changes sent, `
    + `${uploaded}, ${made}, the HUD at ${frame.scale}${emptied}${making}`;
}

/** A hand's drag in a line: its frames, where the scales were fitted, and its longest frames. */
function handLine(place: string, hand: HandFrame[]): string {
  const seconds = (hand[hand.length - 1]?.at ?? 0) / 1000;
  const rate = seconds > 0 ? (hand.length / seconds).toFixed(0) : '?';
  const longest = most(hand.map((_, at) => frameLength(hand, at)));
  return `${place}, the owner's drag played: ${hand.length} frames (${rate} a second), `
    + `${hand.filter((frame) => frame.moved).length} of them a new size; ${unfitted(hand).length} drawn at a scale `
    + `not their window's; ${longFrames(hand).length} over ${LONG_MS} ms till the next or their GPU's done, `
    + `the longest ${longest.toFixed(1)}; ${gapsSaid(movedGaps(hand))}`;
}

/** The gaps after the hand's moves in words: their median, the longest, and how many over `LONG_MS`. */
function gapsSaid(gaps: number[]): string {
  const over = gaps.filter((gap) => gap > LONG_MS).length;
  return `the next frame came ${median(gaps).toFixed(1)} ms after a move (${most(gaps).toFixed(1)}), `
    + `${over} over ${LONG_MS} ms`;
}

/** A place's lines of the report, what sent the kit's changes where they were counted, and with `frames` each
 *  dragged frame's. */
function linesOf(read: PlaceRead, frames: boolean): string[] {
  const emptied = read.drag.reduce((sum, frame) => sum + frame.emptied, 0);
  const sent = median(read.drag.map((frame) => frame.sent));
  const scales = new Set(read.drag.map((frame) => frame.scale)).size;
  return [
    `${read.place}, still: a frame ${partsLine(read.still)}; `
      + `${median(read.still.map((frame) => frame.sent))} changes sent the engine a frame`,
    `${read.place}, dragged through ${read.drag.length} sizes: a frame ${partsLine(read.drag)}; `
      + `${sent} changes sent the engine a frame, the HUD at ${scales} scales, the label atlas emptied `
      + `${emptied} times, `
      + `${read.setsMade} sets of the bar's pieces made, ${read.movingMade} pieces sculpted while it moved, `
      + `the page's scales written ${read.movingStyled} times while it moved`,
    `${read.place}, the last size stood: the HUD's scale ${read.after.scale} (${read.scaleBefore} before the drag), `
      + `${read.after.unpainted} texts unpainted, ${read.after.unfitted ?? 'the canvas fitted to the window'}`,
    ...(read.hand ? [handLine(read.place, read.hand)] : []),
    `${read.place}, made through the drag and still held as its last size stood: ${read.held.join(', ') || 'none'}`,
    ...read.senders.map((sender) => `${read.place}, sent by ${sender}`),
    ...read.parts,
    ...read.flicker.offStood,
    ...read.flicker.rowsShort,
    ...(frames ? read.drag.map((frame) => frameLine(read.place, frame)) : []),
  ];
}

/** What's wrong with a place's drag: a size a frame's, and a hand's fittings where it read them. */
function placeProblems(read: PlaceRead): string[] {
  const flickers = [...read.flicker.offStood, ...read.flicker.rowsShort];
  return [...dragProblems(read), ...(read.hand ? handProblems(read.place, read.hand) : []), ...flickers];
}

/** what a size a frame's drag is, and the hand's, said at the report's head */
const SIZES_WHAT = `${FULL.width}x${FULL.height} to ${SMALL.width}x${SMALL.height} css px at ${FULL.ratio} and back, `
  + 'a size a frame';
const HAND_WHAT = `the owner's drag (trace D3DV-CHAR) from ${HAND_BEFORE.width}x${HAND_BEFORE.height} css px at `
  + `${HAND_BEFORE.ratio}, at its pace, its pauses kept`;

/** The window dragged in the village and in a run, each frame against the still frames before it. */
export async function resizeDrag(lab: Lab, options: ResizeDragOptions): Promise<Report> {
  const oldScreen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const oldDrawing = lab.drawing;
  const lines = [`${options.hand ? HAND_WHAT : SIZES_WHAT} (medians, the worst in brackets; a drag's frame may `
    + `take ${DRAG_LIMITS.over} times a still one's and ${DRAG_LIMITS.slack} ms)`];
  const problems: string[] = [];
  const reads: PlaceRead[] = [];
  try {
    if (options.canary) plantFaults(true, options.hand);
    lab.drawing = true;
    TEXTURES.watch(options.canary);
    setPerfHud(false, false);
    await lab.showOn(FULL);
    await openVillageHud(lab, false);
    if (options.bag) openPanels('inventory');
    if (options.bag && options.canary) plantWithBag(true);
    reads.push(await dragIn(lab, options.bag ? 'the village, the bag open' : 'the village', options));
    plantWithBag(false);
    if (options.bag) openPanels(null);
    closeVillageHud();
    await lab.setup({});
    reads.push(await dragIn(lab, 'a run', options));
    for (const read of reads) {
      lines.push(...linesOf(read, options.frames));
      problems.push(...placeProblems(read));
    }
  } finally {
    if (options.canary) plantFaults(false, options.hand);
    TEXTURES.stop();
    lab.drawing = oldDrawing;
    await lab.showOn(oldScreen);
  }
  if (options.canary) return canaryReport(lines, reads, placeProblems);
  const moments = reads.flatMap((read) => read.flicker.film);
  return { text: lines.join('\n'), problems, moments };
}
