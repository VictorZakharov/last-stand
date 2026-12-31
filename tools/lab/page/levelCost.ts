// `lab levelcost`: what some of a quality level's settings take of the frame on the GPU. The level the page booted
// at is drawn as it is and, in turns within the one page, with those settings set otherwise (`--with
// sceneShare=1,msaa=0`: the level with its scene at every pixel of the screen and no samples, as it drew before the
// levels carried a share of the screen), each frame timed by the engine's GPU clock at one held moment. Two pages
// timed one after the other say little of it: `passes --ab` read High's frame, the same on both commits, 5.4 ms on
// one and 8.3 on the other (two browsers at once on the one GPU, the village at two moments).
import type { Lab, Report } from './lab';
import type { QualityLevel } from '../../../src/data/quality';
import { QUALITY } from '../../../src/data/quality';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import { holdAdaptation, render, sceneSamples } from '../../../src/core/renderer';
import { engineCanvas, RUST, rustSceneSize } from '../../../src/engine/index';
import { G } from '../../../src/state';
import { standAt, type Stand } from './draws';
import { drawnWhole, medianError, medianOf, timedRenders } from './gpuTurns';
import { levelDrawn } from './levelDrawn';

/** A setting's value as `--with` gives it. */
export type SettingValue = number | boolean;

/** Quality settings to isolate when timing a level. */
export interface LevelCostOptions extends Stand {
  /** the level's settings set otherwise for the other side (`SETTINGS` in data/quality.ts), by their names */
  with: Record<string, SettingValue>;
  /** every level in turns at two shares of the screen (`levelCosts.ts`), `with` unread */
  levels: boolean;
  /** the rounds of turns */
  rounds: number;
  /** the settings left as they are on the other side too: must be caught as the same frame drawn */
  canary: boolean;
  /** the game's tunable values set before the stand, by their paths */
  tune: Record<string, number[]>;
}

/** the frames timed a side in each round */
const RENDERS = 6;
/** the frames drawn untimed after a side is put to use, its targets made and the GPU's clock brought up */
const WARM_FRAMES = 4;

/** What a side draws, as a line says it and as the two sides are told apart. */
export interface Drawn {
  scene: string;
  samples: number;
  direct: boolean;
}

/** One side of the turns: what it draws and each timed frame's ms. */
export interface Side {
  drawn: Drawn | null;
  times: number[];
}

/** What the frame draws now. */
function drawnNow(): Drawn {
  const scene = rustSceneSize();
  return {
    scene: `${scene.width}x${scene.height}`,
    samples: Math.max(1, sceneSamples()),
    direct: Boolean(RUST.bridge?.levels.direct),
  };
}

/** `drawn` as a line says it. */
export function said(drawn: Drawn): string {
  const samples = drawn.samples === 1 ? '1 sample a pixel' : `${drawn.samples} samples a pixel`;
  return `the scene ${drawn.scene}, ${samples}, ${drawn.direct ? 'straight onto the screen' : 'into a frame of light'}`;
}

/** Whether two sides draw the same frame, by what they say they draw. */
const alike = (one: Drawn, other: Drawn): boolean => said(one) === said(other);

/**
 * `level` put to use with `swaps` over its preset, as the pause menu puts a level to use, and drawn by its own making
 * (`levelDrawn.ts`), whole: the preset is given back its own at once (what the level put to use keeps is read from
 * it as it's applied).
 */
async function levelWith(lab: Lab, level: QualityLevel, swaps: Record<string, SettingValue>): Promise<void> {
  const preset = QUALITY[level] as unknown as Record<string, unknown>;
  const own = { ...preset };
  Object.assign(preset, swaps);
  try {
    useQuality(level);
  } finally {
    Object.assign(preset, own);
  }
  await levelDrawn(lab);
  await drawnWhole(render);
}

/** `side` put to use, warmed, and `RENDERS` of its frames timed into it. */
export async function timeSide(
  lab: Lab,
  level: QualityLevel,
  swaps: Record<string, SettingValue>,
  side: Side
): Promise<void> {
  await levelWith(lab, level, swaps);
  for (let frame = 0; frame < WARM_FRAMES; frame++) {
    await window.__labClock.realFrame();
    render();
  }
  side.drawn = drawnNow();
  side.times.push(...await timedRenders(render, RENDERS));
}

/** The settings named, or a problem for each the level hasn't got. */
function unknownSettings(level: QualityLevel, swaps: Record<string, SettingValue>): string[] {
  const preset = QUALITY[level] as unknown as Record<string, unknown>;
  const unknown = Object.keys(swaps).filter((name) => !(name in preset));
  return unknown.map((name) => `no quality setting "${name}" (SETTINGS in src/data/quality.ts)`);
}

/** `swaps` as `--with` wrote them. */
const swapsSaid = (swaps: Record<string, SettingValue>): string =>
  Object.entries(swaps).map(([name, value]) => `${name}=${value}`).join(', ');

/** The report's lines of the two sides' times, and each round's difference (ms, as it is less the other). */
function costLines(asItIs: Side, other: Side, differences: number[], swaps: string): string[] {
  const own = medianOf(asItIs.times);
  const others = medianOf(other.times);
  const takes = medianOf(differences);
  const error = medianError(differences);
  const told = Math.abs(takes) > 2 * error ? '' : ': not told from nothing';
  const times = own > 0 ? `${(others / own).toFixed(2)} times its frame` : 'no time read';
  return [
    `  as it is (${said(asItIs.drawn!)}): ${own.toFixed(2)} ms a frame of GPU`,
    `  with ${swaps} (${said(other.drawn!)}): ${others.toFixed(2)} ms, ${times}`,
    `  the difference ${(-takes).toFixed(2)} ms, give or take ${error.toFixed(2)}${told} `
      + `(${Math.min(asItIs.times.length, other.times.length)} renders each, in ${differences.length} rounds of turns)`,
  ];
}

/** Measure the cost of individual settings within a quality level. */
export async function levelCost(lab: Lab, options: LevelCostOptions): Promise<Report> {
  for (const [path, values] of Object.entries(options.tune)) window.__tune?.(path, values);
  if (options.levels) return (await import('./levelCosts')).levelCosts(lab, options);
  const level = qualityLevel();
  const unknown = unknownSettings(level, options.with);
  if (unknown.length) return { text: '', problems: unknown };
  await standAt(lab, options);
  const swaps = options.canary ? {} : options.with;
  const asItIs: Side = { drawn: null, times: [] };
  const other: Side = { drawn: null, times: [] };
  const differences: number[] = [];
  const drawing = lab.drawing;
  const moment = G.time;
  lab.drawing = true;
  holdAdaptation(true);
  try {
    for (let round = 0; round < options.rounds; round++) {
      const before = { own: asItIs.times.length, other: other.times.length };
      for (const own of round % 2 ? [false, true] : [true, false]) {
        await timeSide(lab, level, own ? {} : swaps, own ? asItIs : other);
      }
      const owns = asItIs.times.slice(before.own);
      const others = other.times.slice(before.other);
      if (owns.length && others.length) differences.push(medianOf(owns) - medianOf(others));
    }
  } finally {
    await levelWith(lab, level, {});
    holdAdaptation(false);
    lab.drawing = drawing;
  }
  const canvas = engineCanvas();
  const stand = options.village ? 'the village' : options.biome;
  const lines = [`levelcost: ${stand}, ${level}, the canvas ${canvas?.width}x${canvas?.height}, the game's clock held`];
  const problems: string[] = [];
  if (G.time !== moment) problems.push('the game\'s clock moved between the frames timed');
  if (!differences.length || !asItIs.drawn || !other.drawn) {
    return { text: lines.join('\n'), problems: [...problems, 'untimed: the browser gives the engine no GPU clock'] };
  }
  lines.push(...costLines(asItIs, other, differences, swapsSaid(options.with)));
  const same = alike(asItIs.drawn, other.drawn);
  // (the state measured checked to have happened: the other side must draw another frame than the level's own)
  if (options.canary) {
    lines.push(same ? '  canary: caught (the two sides drew the same frame)' : '  canary: missed');
    if (!same) problems.push('the canary, the settings left as they are, read as another frame drawn');
  } else if (same) {
    problems.push(`with ${swapsSaid(options.with)} the frame drawn is the level's own: nothing was compared`);
  }
  return { text: lines.join('\n'), problems };
}
