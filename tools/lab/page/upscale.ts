// `lab upscale`: a scene drawn at a Resolution's share of the screen's pixels as it's laid onto the screen
// (src/engine/levels.ts: the engine's `set_upscale`), held against the same moment drawn at every pixel. The game
// stands still while one frame is drawn whole and then at each share, laid by one filtered read a pixel and through
// the engine's held cubic: for each, how much of the whole frame's fine detail it keeps (the light's change from a
// pixel to the next, summed) and how far its pixels are from the whole frame's, each pictured from the pixels read
// (a browser's screenshot steps the game, and the frames compared must be one moment).
// From the review of #1241, which draws a dense phone's scene at 0.75 of its pixels each way: a scene scaled up by
// one filtered read is soft. The canary draws the cubic's frames by the filtered read, which must be caught as
// keeping no more detail. What bears lettering is drawn again at the screen's own pixels over the laid frame
// (`rust.sharpDrawn`), and read over its own pixels alone (`upscaleLetters.ts`), out of doors or in a house's room
// (`room`); its canary leaves it as the laid frame has it.
import type { Lab, Pictured, Report, Tile } from './lab';
import type { BiomeId } from '../../../src/data/biomes';
import type { RoomId } from '../../../src/data/houses';
import { faceCamera, holdAdaptation, render, setResolutionShare } from '../../../src/core/renderer';
import type { ViewMode } from '../../../src/core/renderer';
import { shareNow } from './sceneShare';
import { G } from '../../../src/state';
import { TUNE } from '../../../src/engine/bridge';
import { standAt } from './draws';
import { costInTurns, sure, type TurnsCost } from './gpuTurns';
import { canvasOf, drawnCanvas, webGpuPixels } from './pixels';
import { goInto, standAt as standInRoom } from './decorStand';
import {
  LETTER_PIXELS_LEAST, letteringIn, letteringLine, lettersLines, lettersProblems, lettersRead,
  type LettersRead,
} from './upscaleLetters';
import { movesAt, phaseLines, phasePicture, phaseProblems, phaseRead, type PhaseAt } from './upscalePhase';
import { specksLine, specksOf, specksProblems, type SpecksRead } from './upscaleSpecks';

/** Scene and resolution settings for the upscale comparison. */
export interface UpscaleOptions {
  biome: BiomeId;
  view: ViewMode;
  at?: [number, number];
  village: boolean;
  /** with `village`, the house's room he stands in, `at` a spot of its floor (its middle by default) */
  room?: RoomId;
  hour?: number;
  zoom?: number;
  /** the camera's turn, in degrees as a report's Scene line has it */
  turned?: number;
  /** the shares of the screen's pixels each way the scene is drawn at (the quality levels': `sceneShare`) */
  shares: number[];
  /** the points of the screen each frame is pictured round too (shares of its width and height) */
  close: [number, number][];
  /** what the cubic takes of the frame on the GPU too, the frame drawn each way in turns */
  timed: boolean;
  /** the cubic's frames laid by the filtered read: must be caught as keeping no more detail */
  canary: boolean;
  /** lettering must show in the view (a stand chosen for its signs or a room's boards): none is a problem */
  letters: boolean;
  /** the lettering left as the laid frame has it (`rust.sharpDrawn` 0): must be caught as no sharper */
  lettersCanary: boolean;
  /** what of each share's frame changes as the view moves a screen pixel at a time too (`upscalePhase.ts`) */
  phase: boolean;
  /** the game's laying read so with its maps three times as fine: must be caught as shimmering more */
  phaseCanary: boolean;
  /** the grass's blades shaded by their coordinates as they reach a pixel (`rust.grassHeld` 0): its dark specks
   *  must be caught */
  specksCanary: boolean;
  /** the game's tunable values set before the stand, by their paths */
  tune: Record<string, number[]>;
}

/** the frames the view is given to settle after the camera is turned, and those drawn after a Resolution or a
 *  laying is set, the last of them read (the engine sizes its targets as it draws) */
const TURN_FRAMES = 30;
const SETTLE_DRAWS = 3;
/** how much more of the whole frame's detail the cubic must keep than the filtered read, as a share of the
 *  filtered read's, and the most of the whole frame's it may show (over it, it draws edges the scene hasn't) */
const KEPT_MORE = 1.15;
const KEPT_MOST = 1.05;
/** how much more of the whole frame's detail the laying must keep with its maps read finer than with them read at
 *  the level the scene's own pixels pick, as a share of the latter (the least read is 1.002, the crypt at
 *  75%; two draws of one moment differ by a ten-thousandth) */
const FINER_MORE = 1.001;
/** how much further from the whole frame than the filtered read's the cubic's pixels may lie, as a share: a scene
 *  drawn at fewer pixels has its thin things (the grass's blades) a pixel aside of the whole frame's, which a soft
 *  laying averages away and a sharp one shows, so the cubic reads 5 to 6% further; a picture laid askew far more */
const APART_MOST = 1.15;
/** the most the cubic's switch may move a scene drawn at every pixel, of 255: two draws of one moment are 0.01
 *  apart as it is (what the engine moves by its own clock), and a laying that reached it would move every edge */
const WHOLE_MOST = 0.1;
/** a close-up's width, a share of the screen's, and how many times its pixels are enlarged, each a square */
const CLOSE_WIDTH = 0.16;
const CLOSE_TIMES = 3;

/** A frame's bytes as the canvas holds them, four a pixel, rows from the top. */
type Frame = ImageData;

/** What a laid frame, or a part of it, reads beside the frame drawn whole. */
interface Read {
  /** its fine detail as a share of the whole frame's */
  kept: number;
  /** the root of the mean square of their bytes' difference, of 255 */
  apart: number;
}

/** What a laid frame reads beside the frame drawn whole: all of it, and round each point of `--close`. */
interface Laid extends Read {
  /** the same round each close-up's point, in the points' order: a far sign's lettering, read where it stands */
  close: Read[];
}

/** A part of a frame, in its pixels. */
interface Part {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** how much finer the game reads a scaled scene's maps, and whether it draws the lettering again at the screen's
 *  pixels, as the command began (`--tune` may have set either) */
let finerAsPlayed = 1;
let sharpAsPlayed = 1;

/** The scene laid through the cubic, its grain added after, its maps read finer and its lettering drawn again as
 *  the game has them, or as it was: by one filtered read, the grade's grain scaled up with the frame, each map at
 *  the level the scene's own pixels pick, the lettering as the laid frame has it. */
function layBy(cubic: boolean): void {
  TUNE.upscale = cubic ? 1 : 0;
  TUNE.upscaleGrain = cubic ? 1 : 0;
  TUNE.upscaleFiner = cubic ? finerAsPlayed : 0;
  TUNE.sharpDrawn = cubic ? sharpAsPlayed : 0;
}

/** A way a frame is laid for a reading: by one filtered read as it was, as the game lays it, as the game lays it
 *  but for its maps, read at the level the scene's own pixels pick, and as the game lays it but for its lettering,
 *  left as the laid frame has it. */
type Laying = 'filtered' | 'game' | 'coarse' | 'unlettered' | 'finest';

/** The scene laid `how`. */
function layAs(how: Laying): void {
  layBy(how !== 'filtered');
  if (how === 'coarse') TUNE.upscaleFiner = 0;
  if (how === 'unlettered') TUNE.sharpDrawn = 0;
  // (the phase's canary: each map read three times as fine as the scene's scaling asks)
  if (how === 'finest') TUNE.upscaleFiner = 3;
}

/** The frame drawn now, the game's clock where it stands, and read back whole. */
function frameNow(lab: Lab): Frame {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    for (let draw = 0; draw < SETTLE_DRAWS; draw++) render();
  } finally {
    lab.drawing = drawing;
  }
  const canvas = drawnCanvas();
  const frame = webGpuPixels({ left: 0, top: 0, width: canvas.width, height: canvas.height });
  for (let at = 3; at < frame.data.length; at += 4) frame.data[at] = 255;
  return frame;
}

/** What of the scene at `share` changes as the view moves a screen pixel at a time (`upscalePhase.ts`): the scene
 *  at every pixel moved the same its floor, then main's laying and the game's (or the canary's). */
function phaseOf(lab: Lab, share: number, canary: boolean): PhaseAt {
  const moves = movesAt(share);
  const read = (how: Laying, at: number) => {
    setResolutionShare(at);
    layAs(how);
    return phaseRead(() => frameNow(lab), moves);
  };
  const floor = read('game', 1).read;
  const filtered = read('filtered', share).read;
  const game = read(canary ? 'finest' : 'game', share);
  return { share, moves, floor, filtered, game: game.read, still: game.still };
}

/** A pixel's light as shown, of 255. */
const lightAt = (data: Uint8ClampedArray, at: number): number =>
  0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2];

/** All of a frame as a part. */
const allOf = (frame: Frame): Part => ({ left: 0, top: 0, width: frame.width, height: frame.height });

/** The part of a frame a close-up shows: `CLOSE_WIDTH` of it across, the frame's own shape, round a point given as
 *  shares of its width and height and kept inside it. */
function partRound(frame: Frame, [across, down]: [number, number]): Part {
  const width = Math.round(frame.width * CLOSE_WIDTH);
  const height = Math.round(width * frame.height / frame.width);
  const left = Math.round(Math.min(Math.max(0, frame.width * across - width / 2), frame.width - width));
  const top = Math.round(Math.min(Math.max(0, frame.height * down - height / 2), frame.height - height));
  return { left, top, width, height };
}

/** The fine detail of a part of a frame: its light's change from each pixel to the next across and to the next
 *  down, summed. */
function detailOf(frame: Frame, part: Part = allOf(frame)): number {
  const { data, width } = frame;
  let sum = 0;
  for (let row = part.top; row < part.top + part.height - 1; row++) {
    for (let column = part.left; column < part.left + part.width - 1; column++) {
      const at = (row * width + column) * 4;
      const light = lightAt(data, at);
      sum += Math.abs(lightAt(data, at + 4) - light) + Math.abs(lightAt(data, at + width * 4) - light);
    }
  }
  return sum;
}

/** The root of the mean square of two frames' bytes' difference over a part of them, their colour's alone. */
function apartOf(one: Frame, other: Frame, part: Part = allOf(one)): number {
  let squares = 0;
  for (let row = part.top; row < part.top + part.height; row++) {
    for (let column = part.left; column < part.left + part.width; column++) {
      const at = (row * one.width + column) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const by = one.data[at + channel] - other.data[at + channel];
        squares += by * by;
      }
    }
  }
  return Math.sqrt(squares / (part.width * part.height * 3));
}

/** What a part of a laid frame reads beside the same part of the frame drawn whole. */
function readOf(frame: Frame, whole: Frame, part: Part): Read {
  return { kept: detailOf(frame, part) / detailOf(whole, part), apart: apartOf(frame, whole, part) };
}

/** What the cubic takes of the frame on the GPU at the share set, the frame drawn each way in turns at the moment
 *  held (`gpuTurns.ts`); null where the browser gives the engine no GPU clock. */
function cubicCost(lab: Lab): Promise<TurnsCost | null> {
  const drawing = lab.drawing;
  lab.drawing = true;
  return costInTurns(layBy).finally(() => {
    lab.drawing = drawing;
  });
}

/** A cost's line of the report. */
function costLine(cost: TurnsCost | null): string {
  if (!cost) return '    untimed (the browser gives the engine no GPU clock)';
  const takes = `${cost.takes.toFixed(2)} ms, give or take ${cost.error.toFixed(2)}`;
  const told = sure(cost) ? '' : ': not told from nothing';
  const frames = `the frame ${cost.on.toFixed(2)} ms of GPU through it, ${cost.off.toFixed(2)} by the filtered read`;
  return `    the cubic takes ${takes}${told} (${frames}, ${cost.renders} renders each in turns)`;
}

/** `frame` round a point of the screen under `view`, its pixels enlarged `CLOSE_TIMES` as squares. */
function closeUp(frame: Frame, point: [number, number], view: string): Tile {
  const { left, top, width, height } = partRound(frame, point);
  const canvas = document.createElement('canvas');
  canvas.width = width * CLOSE_TIMES;
  canvas.height = height * CLOSE_TIMES;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.drawImage(canvasOf(frame), left, top, width, height, 0, 0, canvas.width, canvas.height);
  return { view, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** `frame` pictured under `label`, whole and round each point of `close`. */
function pictured(frame: Frame, label: string, note: string, close: [number, number][]): Pictured {
  const whole: Tile = {
    view: 'screen',
    png: canvasOf(frame).toDataURL('image/png'),
    width: frame.width,
    height: frame.height,
  };
  const near = close.map((point, index) => closeUp(frame, point, `close${index + 1}`));
  return { label, notes: [note], tiles: [whole, ...near] };
}

const percent = (share: number): string => `${Math.round(share * 100)}%`;

/** A laid frame's lines of the report: the frame's, and one for each close-up. */
function laidLines(name: string, laid: Laid): string[] {
  const told = (read: Read): string => {
    const kept = `${(read.kept * 100).toFixed(1)}% of the whole frame's fine detail`;
    return `${kept}, ${read.apart.toFixed(2)} of 255 from it`;
  };
  const near = laid.close.map((read, index) => `      round close-up ${index + 1}: ${told(read)}`);
  return [`    ${name}: ${told(laid)}`, ...near];
}

/** What keeps the cubic's frame from being sharper than the filtered read's, at a share, and its maps from being
 *  read finer than the scene's own pixels pick (`coarse`); the maps' not `indoors`, where every surface stands near
 *  the eye and its map is magnified at any share (the merchant's room faced at its shelves kept 86.2% either way). */
function problemsAt(share: number, filtered: Laid, cubic: Laid, coarse: Laid, indoors: boolean): string[] {
  const problems: string[] = [];
  const at = `at ${percent(share)}`;
  const keeps = `${(cubic.kept * 100).toFixed(1)}% of the whole frame's detail`;
  if (cubic.kept < filtered.kept * KEPT_MORE) {
    problems.push(`${at} the cubic keeps ${keeps}, the filtered read ${(filtered.kept * 100).toFixed(1)}%: no sharper`);
  }
  if (cubic.kept > KEPT_MOST) problems.push(`${at} the cubic keeps ${keeps}: edges the scene drawn whole hasn't`);
  if (cubic.apart > filtered.apart * APART_MOST) {
    const filteredApart = filtered.apart.toFixed(2);
    const apart = `${cubic.apart.toFixed(2)} of 255 from the whole frame, the filtered read ${filteredApart}`;
    problems.push(`${at} the cubic's pixels are ${apart}`);
  }
  if (!indoors && finerAsPlayed > 0 && cubic.kept < coarse.kept * FINER_MORE) {
    const coarseKeeps = `${(coarse.kept * 100).toFixed(1)}% with its maps at the scene's own level`;
    problems.push(`${at} the laying keeps ${keeps}, ${coarseKeeps}: its maps are read no finer`);
  }
  return problems;
}

/** Inspect the scene after rendering at a fraction of screen resolution. */
export async function upscale(lab: Lab, options: UpscaleOptions): Promise<Report> {
  for (const [path, values] of Object.entries(options.tune)) window.__tune?.(path, values);
  await standAt(lab, { ...options, at: options.room ? undefined : options.at });
  if (options.room) {
    await goInto(lab, options.room);
    const [x, z] = options.at ?? [0, 0];
    await standInRoom(lab, x, z, ((options.turned ?? 180) * Math.PI) / 180 - Math.PI, options.view);
  }
  if (options.turned !== undefined) {
    faceCamera((options.turned * Math.PI) / 180 - Math.PI);
    await lab.step(TURN_FRAMES);
  }
  const kept = { share: shareNow(), upscale: TUNE.upscale, grain: TUNE.upscaleGrain, direct: TUNE.direct };
  const heldAsPlayed = TUNE.grassHeld;
  if (options.specksCanary) TUNE.grassHeld = 0;
  const specks: SpecksRead[] = [];
  finerAsPlayed = TUNE.upscaleFiner;
  sharpAsPlayed = TUNE.sharpDrawn;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const read: { share: number; filtered: Laid; cubic: Laid; coarse: Laid; letters: LettersRead | null }[] = [];
  const phases = new Map<number, PhaseAt>();
  holdAdaptation(true);
  try {
    // (the scene at every pixel is drawn by the making its shares are: at the barest level the engine would draw it
    // straight onto the screen, another making, compiled aside while the frames read here were still the scaled one)
    TUNE.direct = 0;
    setResolutionShare(1);
    const moment = G.time;
    layBy(false);
    const plain = frameNow(lab);
    const twice = apartOf(plain, frameNow(lab));
    layBy(true);
    const whole = frameNow(lab);
    const detail = detailOf(whole);
    // (a scene the screen's size is laid by no one: the cubic's switch must move it no more than a second draw does)
    const changed = apartOf(whole, plain);
    const stand = options.room ? `the ${options.room}'s room` : options.village ? 'the village' : options.biome;
    lines.push(`upscale: ${stand}, the canvas ${whole.width}x${whole.height}, the game's clock held`);
    const moved = `${changed.toFixed(2)} of 255, a second draw of the moment ${twice.toFixed(2)}`;
    lines.push(`  the scene at every pixel: the cubic's switch moves it ${moved}`);
    if (changed > WHOLE_MOST) problems.push(`the cubic's switch moves the scene at every pixel ${moved}`);
    moments.push(pictured(whole, 'upscale-whole', 'the scene at every pixel', options.close));
    specks.push(specksOf(whole, 1));
    const lettering = letteringIn(whole, () => frameNow(lab));
    const lettered = lettering.pixels >= LETTER_PIXELS_LEAST;
    lines.push(letteringLine(lettering, whole));
    if (!lettered && (options.letters || options.lettersCanary)) {
      problems.push(`no lettering to read in this view: ${lettering.pixels} pixels of it show`);
    }
    for (const share of options.shares) {
      setResolutionShare(share);
      const frames: Partial<Record<Laying, Frame>> = {};
      const drawn = (how: Laying, name: string): Frame => {
        layAs(how);
        const frame = frameNow(lab);
        const label = `upscale-${Math.round(share * 100)}-${name}`;
        moments.push(pictured(frame, label, `the scene at ${percent(share)} each way, ${name}`, options.close));
        return frame;
      };
      const laid = (how: Laying, name: string): Laid => {
        const frame = drawn(how, name);
        frames[how] = frame;
        const close = options.close.map((point) => readOf(frame, whole, partRound(whole, point)));
        return { kept: detailOf(frame) / detail, apart: apartOf(frame, whole), close };
      };
      const filtered = laid('filtered', 'filtered');
      const game: Laying = options.lettersCanary ? 'unlettered' : 'game';
      const cubic = laid(options.canary ? 'filtered' : game, 'cubic');
      // (the maps at the scene's own level are the game's laying where it reads them no finer, `rust.upscaleFiner` 0)
      const coarse = finerAsPlayed > 0 ? laid('coarse', 'coarse-maps') : cubic;
      const unlettered = lettered ? drawn('unlettered', 'letters-laid') : null;
      const ours = frames[options.canary ? 'filtered' : game]!;
      const letters = unlettered ? lettersRead(lettering, whole, unlettered, ours) : null;
      read.push({ share, filtered, cubic, coarse, letters });
      specks.push(specksOf(ours, share));
      if (options.phase || options.phaseCanary) phases.set(share, phaseOf(lab, share, options.phaseCanary));
    }
    if (G.time !== moment) problems.push('the game clock moved between the frames read: they show two moments');
    lines.push(specksLine(specks, options.specksCanary));
    const specked = specksProblems(specks);
    if (!options.specksCanary) problems.push(...specked);
    else if (specked.length) lines.push(`    canary: caught (${specked[0]})`);
    else problems.push('the canary, the blades shaded past their edges, left no dark specks');
    for (const { share, filtered, cubic, coarse, letters } of read) {
      lines.push(`  the scene at ${percent(share)} of the screen's pixels each way, laid onto it:`);
      lines.push(...laidLines('by one filtered read', filtered));
      const laidAs = options.canary ? 'the canary, the filtered read as the cubic' : 'as the game lays it';
      lines.push(...laidLines(laidAs, cubic));
      if (finerAsPlayed > 0) {
        lines.push(...laidLines('the same, its maps at the level the scene\'s own pixels pick', coarse));
      }
      if (options.timed) {
        setResolutionShare(share);
        lines.push(costLine(await cubicCost(lab)));
      }
      if (letters) {
        lines.push(...lettersLines(letters, options.lettersCanary));
        const amiss = lettersProblems(`at ${percent(share)}`, letters);
        if (!options.lettersCanary) problems.push(...(options.canary ? [] : amiss));
        else if (amiss.length) lines.push(`    canary: caught (${amiss[0]})`);
        else problems.push(`at ${percent(share)} the canary, the lettering left as laid, passed as drawn again`);
      }
      const phase = phases.get(share);
      if (phase) {
        lines.push(...phaseLines(phase, options.phaseCanary));
        moments.push(phasePicture(phase));
        const shimmers = phaseProblems(phase);
        if (!options.phaseCanary) problems.push(...shimmers);
        else if (shimmers.length) lines.push(`    canary: caught (${shimmers[0]})`);
        else problems.push(`at ${percent(share)} the canary, its maps read three times as fine, shimmers no more`);
      }
      if (options.lettersCanary || options.phaseCanary || options.specksCanary) continue;
      const found = problemsAt(share, filtered, cubic, coarse, options.room !== undefined);
      if (!options.canary) problems.push(...found);
      else if (found.length) lines.push(`    canary: caught (${found[0]})`);
      else problems.push(`at ${percent(share)} the canary, the filtered read as the cubic, passed as sharper`);
    }
  } finally {
    holdAdaptation(false);
    TUNE.upscale = kept.upscale;
    TUNE.upscaleGrain = kept.grain;
    TUNE.upscaleFiner = finerAsPlayed;
    TUNE.sharpDrawn = sharpAsPlayed;
    TUNE.direct = kept.direct;
    TUNE.grassHeld = heldAsPlayed;
    setResolutionShare(kept.share);
    await lab.step(2);
  }
  return { text: lines.join('\n'), problems, moments };
}
