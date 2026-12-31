// `lab passes`: what each of the frame's passes takes of the GPU, as the engine times them within one frame
// (src/perf/gpuParts.ts, Bulwark's gpu/parts.rs): every pass stamped at its start and its end, and the scene drawn as
// a pass for each run of its draws of one kind by one shader, so the rows add up to the frame broken down; beside it
// the frame as it is, by the engine's GPU clock (`timedRenders`). `--features` times each of the lit shading's parts
// (the lights, the sun's shadow, the fog, the maps...) in the whole frame, each taken out and put back in turns
// (`costInTurns`: the engine's own switches, `frameParts` in src/perf/sceneParts.ts, no pipeline made anew).
// Its canary takes the bloom out and reads the frame broken down again: the bloom's passes must fall to under
// `CANARY_MOST` of what they read, and the frame's passes found again with it. (Under three this read three's
// timestamps, every render call named by what it drew; the engine replaced three's drawing, and they read nothing.)
import type { Lab, Report } from './lab';
import type { BiomeId } from '../../../src/data/biomes';
import type { RoomId } from '../../../src/data/houses';
import type { QualityLevel } from '../../../src/data/quality';
import type { ViewMode } from '../../../src/core/renderer';
import { render, sceneSamples, setRenderQuality, setResolutionShare } from '../../../src/core/renderer';
import * as quality from '../../../src/core/quality';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { gpuParts, gpuPartsLines, type GpuParts } from '../../../src/perf/gpuParts';
import { frameParts, type ScenePart } from '../../../src/perf/sceneParts';
import { setTraceConsent } from '../../../src/perf/consent';
import { QUALITY } from '../../../src/data/quality';
import {
  costInTurns, drawnWhole, fenced, fencedByPage, fencedPasses, medianOf, sure, timedRenders, TURNS,
} from './gpuTurns';
import { standAt, VILLAGE_FACING } from './draws';
import { goInto, standAt as standInRoom } from './decorStand';
import { mapOpenAt, mapPutBack, mapSheetTimed } from './mapTimed';
import { moreMayStand } from './crowdTimes';
import { waveCome, waveLine } from './perfWave';
import { passTargetLines } from './passTargets';

/** the most frames a switch of the lit shaders' making is waited for before the frame is timed */
const SWITCH_FRAMES = 1200;

/** Frame and sampling settings for timing GPU passes. */
export interface PassesCommand {
  biome: BiomeId;
  view: ViewMode;
  at?: [number, number];
  level?: QualityLevel;
  /** the scene drawn at this share of the screen's pixels each way, whatever the level's own */
  resolution?: number;
  frames?: number;
  /** each part of the lit shading timed in the whole frame too, taken out in turns */
  features?: boolean;
  /** every part of the frame a profile takes out whose name this matches, timed in the whole frame in turns */
  turns?: string;
  /** what each render pass loads from memory and stores to it (`passTargets.ts`) */
  targets?: boolean;
  /** with `village`, on the hero selection screen */
  heroes?: boolean;
  /** with `village`, the large map open, so many times closer, and its sheet timed by itself (`mapTimed.ts`) */
  map?: number;
  /** with `village`, the house's room he stands in, `at` a spot of its floor (its middle by default) */
  room?: RoomId;
  /** the device played (node/devices.mjs): its frame is this GPU's times `readTimes` */
  device?: { name: string; gpu: number; readTimes: number };
  /** the game paused as its pause menu pauses it (`G.paused`: no update, the same scene drawn): a phone's GPU took
   *  11.5 ms a frame paused and 24 in the lobby, the same view and level (traces N5TH-2XC9, R5FJ-9TNN) */
  paused?: boolean;
  /** in the lobby's village instead, as `draws --village` stands him there (`at` there, the square by default) */
  village: boolean;
  /** with `village`, the hour it's lit for (the page's own when not given) */
  hour?: number;
  /** a wave set off as the run sends it and let fill the arena before the frame is timed (`perf --wave`) */
  wave?: number;
  /** with `wave`, each of its foes this many times, as many more let stand (`perf --crowd`) */
  crowd?: number;
  /** the game's tunables set before the stand, by path (`--tune`) */
  tune: Record<string, number[]>;
  canary: boolean;
}

/** the frames the frame as it is is timed over when the command doesn't say */
const FRAMES = 30;
/** the frames drawn before the frame is pictured and timed: the eye's adaptation come to rest */
const STEADY_FRAMES = 60;
/** the most of what the bloom's passes read that they may read with the bloom taken out (the engine keeps a fifth
 *  of them: 0.17 ms of 0.78 at 2880 by 1800 at 2) */
const CANARY_MOST = 0.5;
/** how the bloom's passes are named among the parts */
const BLOOM = /bloom/i;
/** the frame's parts that are the lit shading's own, by their names (`frameParts`) */
const SHADING = /^the (lit shading|point lights|sun's shadow|lamps' shadows|normal, roughness|fog)/;

/** The browser's next frame, by its own clock (the lab's page clock stands still within a frame). */
function browserFrame(): Promise<void> {
  return window.__labClock.realFrame();
}

/** What the bloom's passes read in a breakdown (ms). */
function bloomOf(found: GpuParts): number {
  return found.parts.filter((part) => BLOOM.test(part.name)).reduce((all, part) => all + part.ms, 0);
}

/** The canary: the frame broken down again with the bloom taken out; its line, and a problem unless the bloom's
 *  passes fell to under `CANARY_MOST` of what they read with it. */
async function canaryLine(found: GpuParts): Promise<Report> {
  const withIt = bloomOf(found);
  const kept = RUST.tune.bloom;
  RUST.tune.bloom = 0;
  let without: GpuParts | undefined;
  try {
    without = await gpuParts(render, browserFrame);
  } finally {
    RUST.tune.bloom = kept;
  }
  if (!without) return { text: '  the canary: not timed', problems: ['canary: the frame without bloom not timed'] };
  const left = bloomOf(without);
  const read = `${withIt.toFixed(2)} ms with it, ${left.toFixed(2)} without`;
  const caught = withIt > 0 && left <= CANARY_MOST * withIt;
  const text = `  the canary: the bloom taken out, its passes ${read}`;
  return { text, problems: caught ? [] : [`canary: the bloom taken out, its passes read ${read}`] };
}

/** What no part of a profile's takes out, as its own: the level's MSAA against none, and the canvas at the screen's
 *  own pixels against one at the scene's fewer (the laying, the panels and the text, all by the canvas's pixels). */
function screenParts(): ScenePart[] {
  const preset = QUALITY[quality.qualityLevel()];
  const tune = RUST.tune;
  const whole = tune.screenCanvas;
  const samples = sceneSamples();
  const canvas: ScenePart = {
    name: 'the canvas at the screen\'s own pixels (without: at the scene\'s)',
    change: (on) => { tune.screenCanvas = on ? whole : 0; },
    restore: () => { tune.screenCanvas = whole; },
  };
  if (samples < 4) return [canvas];
  const msaa: ScenePart = {
    name: `the MSAA, ${samples} samples a pixel (without: one)`,
    change: (on) => setRenderQuality({ ...preset, msaa: on ? preset.msaa : 0 }, quality.qualityBudget()),
    restore: () => setRenderQuality(preset, quality.qualityBudget()),
  };
  return [canvas, msaa];
}

/** The parts `wanted` timed in the whole frame, each taken out and put back in turns, as lines under `head`. */
async function turnLines(head: string, wanted: ScenePart[], draw = render): Promise<string[]> {
  const lines = [`  ${head}, each taken out of the whole frame in turns (what it takes, ± how far it may be off):`];
  for (const part of wanted) {
    if (part.untimed) {
      lines.push(`    ${part.name}: ${part.untimed}`);
      continue;
    }
    try {
      const cost = await costInTurns(part.change, draw, TURNS);
      if (!cost) continue;
      const said = sure(cost) ? '' : ', not told apart from nothing';
      const sides = fenced() ? ` (${cost.on.toFixed(1)} with, ${cost.off.toFixed(1)} without)` : '';
      lines.push(`    ${part.name}: ${cost.takes.toFixed(2)} ± ${cost.error.toFixed(2)} ms${sides}${said}`);
    } finally {
      part.restore?.();
      await drawnWhole(render);
    }
  }
  return lines;
}

/** The parts whose names any of `patterns` (by commas) matches, a profile's and the screen's own. */
function partsMatching(patterns: string): ScenePart[] {
  const wanted = patterns.split(',').map((pattern) => new RegExp(pattern.trim(), 'i'));
  return [...screenParts(), ...frameParts()].filter((part) => wanted.some((pattern) => pattern.test(part.name)));
}

/** ` at h:00` for a village held at an hour, or nothing */
function hourOf(command: PassesCommand): string {
  return command.hour === undefined ? '' : ` at ${command.hour}:00`;
}

/** Where the frame is timed, as its line says it. */
function placeOf(command: PassesCommand): string {
  if (!command.village) return G.arena.biome;
  if (command.room) return `the ${command.room}'s room${hourOf(command)}`;
  return `${command.heroes ? 'the hall of heroes\' screen' : 'the village'}${hourOf(command)}`;
}

/** The frame a played device would take: this GPU's by the rest of its factor (node/devices.mjs). */
function deviceLine(device: NonNullable<PassesCommand['device']>, whole: number): string {
  const frame = whole * device.readTimes;
  return `  as the ${device.name} (its GPU ${device.gpu} times this one's work): ${frame.toFixed(1)} ms a frame, `
    + `${Math.round(1000 / frame)} fps`;
}

/**
 * The place's frames drawn until its light stands still: its lights baked where its level bakes them (a step a frame
 * after he comes in, each a submit of its own ahead of the frame's, which the GPU's clock counts to the frame's end
 * with the page's own work between: 13 ms a frame read for 2) and the eye used to it.
 */
async function steadyLight(lab: Lab): Promise<void> {
  for (let frame = 0; frame < STEADY_FRAMES || RUST.bridge?.lightBaking; frame++) {
    if (frame > SWITCH_FRAMES) throw new Error('passes: the place\'s lights never came to be baked');
    await lab.step(1);
    await browserFrame();
  }
}

/** The question about slow frames never asked: it came up on one side of an A/B alone, a panel more to draw there. */
function noQuestions(): void {
  setTraceConsent('off');
  document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
}

/** Report the GPU time spent in each render pass. */
export async function gpuPasses(lab: Lab, command: PassesCommand): Promise<Report> {
  noQuestions();
  for (const [path, values] of Object.entries(command.tune)) window.__tune?.(path, values);
  if (command.level) quality.useQuality(command.level);
  if (command.resolution !== undefined) setResolutionShare(command.resolution);
  await standAt(lab, { ...command, at: command.room ? undefined : command.at });
  if (command.room) {
    const [x, z] = command.at ?? [0, 0];
    await goInto(lab, command.room);
    await standInRoom(lab, x, z, VILLAGE_FACING, command.view);
  }
  const crowd = command.crowd ?? 1;
  const crowdBack = crowd > 1 ? moreMayStand(crowd) : () => {};
  const come = command.wave && !command.village ? await waveCome(lab, command.wave, crowd) : null;
  G.paused = command.paused === true;
  const drawing = lab.drawing;
  lab.drawing = true;
  // (a boot's watch on each pass is a wait a pass: off while the frame is timed whole)
  if (window.__labGpuWatch) window.__labGpuWatch.on = false;
  await steadyLight(lab);
  if (command.map) await mapOpenAt(lab, command.map);
  lab.drawing = drawing;
  // (pictured as the browser shows it: an A/B's sides compared pixel by pixel, a cost cut keeping the look)
  const pictured = await lab.screen('the frame timed');
  lab.drawing = true;
  const lines = [`${placeOf(command)} ${command.view}, `
    + `${quality.qualityLevel()}, ${innerWidth * devicePixelRatio}x${innerHeight * devicePixelRatio} drawn`
    + (command.map ? `, the large map open ${command.map} times closer` : '')
    + (command.paused ? ', paused' : '')];
  if (come) lines.push(waveLine(come));
  const problems: string[] = [];
  try {
    // (a switch of the lit shaders' making is made aside: timed before it's done, the frame is the other making's)
    for (let frame = 0; RUST.bridge?.levels.plainSwitching && frame < SWITCH_FRAMES; frame++) {
      render();
      await browserFrame();
    }
    lines.push(`  lit by ${RUST.bridge?.levels.plainNow ? 'the plain levels\' own shaders' : 'the whole shaders'}`);
    const whole = medianOf(await timedRenders(render, command.frames ?? FRAMES));
    const found = fenced() ? null : await gpuParts(render, browserFrame);
    if (fenced() && whole > 0) {
      lines.push(`  the frame as it is: ${whole.toFixed(2)} ms by the GPU's fence (the browser gives no timestamps, so `
        + `only its passes' own)${fencedByPage() ? '; most of it the page\'s own work' : ''}`);
      for (const { name, ms } of await fencedPasses(render)) lines.push(`    ${name}: ${ms.toFixed(2)} ms`);
    } else if (!found || !(whole > 0)) {
      problems.push('nothing was timed: the engine\'s GPU clock gave no times');
    } else {
      if (command.device) lines.push(deviceLine(command.device, whole));
      lines.push(...gpuPartsLines(found, whole).map((line) => `  ${line}`));
      if (command.canary) {
        const canary = await canaryLine(found);
        lines.push(canary.text);
        problems.push(...canary.problems);
      }
    }
    if (command.targets) {
      const moved = passTargetLines(lab, command.canary);
      lines.push(moved.text);
      problems.push(...moved.problems);
    }
    if (command.map) lines.push(...await mapSheetTimed(turnLines));
    if (command.features) {
      const shading = frameParts().filter((part) => SHADING.test(part.name));
      lines.push(...await turnLines('the lit shading\'s parts', shading));
    }
    if (command.turns) {
      const wanted = partsMatching(command.turns);
      if (!wanted.length) problems.push(`passes --turns: no part of the frame is named like ${command.turns}`);
      lines.push(...await turnLines(`the parts like ${command.turns}`, wanted));
    }
  } finally {
    if (command.map) mapPutBack();
    lab.drawing = drawing;
    G.paused = false;
    crowdBack();
  }
  return { text: lines.join('\n'), problems, moments: [pictured] };
}
