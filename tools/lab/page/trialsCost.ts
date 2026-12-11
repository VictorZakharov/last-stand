// `lab trialscost`: what the Stone Chamber costs the GPU where the player stands in it, by the engine's own clock,
// as a device players play on would draw it (`--device phone`: its screen drawn here at more pixels, its quality).
// `lab trials` says what the engine draws there (its draws and triangles); this times them. `perf --device` times
// the forest or the village alone, and the chamber is reached only through Hollis's quest and the crack.
import type { Lab, Report } from './lab';
import { stand, viewAs, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { costInTurns, drawnWhole, timedRenders } from './gpuTurns';
import { quantile } from './timing';
import { countedFrame } from './villageHallCull';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { faceCamera, settleCamera, render } from '../../../src/core/renderer';
import * as quality from '../../../src/core/quality';
import type { QualityLevel } from '../../../src/data/quality';
import { acceptTrials, openRuins, trialsOf, wakeChamber } from '../../../src/game/trialsQuest';
import { insideOf } from '../../../src/data/houses';
import { CRACK, TRIALS_WAVE } from '../../../src/data/trials';
import { guardReach } from '../../../src/world/trials/shape';
import { begun, kept, type Seen } from './trialFight';
import { TexturesMade } from './texturesMade';
import { gpuParts, gpuPartsLines } from '../../../src/perf/gpuParts';

/** The device played, as the command line gives it (lab/node/devices.mjs). */
export interface CostDevice {
  name: string;
  what: string;
  gpu: number;
}

/** `lab trialscost`'s options. */
export interface TrialsCostOptions {
  device?: CostDevice;
  quality?: { level: QualityLevel; pixels?: number };
  canary: boolean;
}

/** A stand the frame is timed at: its name, and how he's put there. */
interface Stand {
  name: string;
  place: (lab: Lab) => Promise<void>;
}

/** frames to settle at a stand before it's timed */
const SETTLE = 20;
/** the way round the island he stands at the rim (rad), as `lab trials`' rim picture */
const RIM_STAND = -2.0;
/** the rounds and frames a side of each stand's timing: the frame drawn once, and twice (the canary) */
const TURNS = { rounds: 6, renders: 6 };
/** the frames timed at each stand, and the share of them under the time said: the GPU is shared with the PC's other
 *  work, which lands on some frames (one tree's median read 122 ms in a run and 29 in the next), so the best quarter
 *  is said beside the median, the frame as this GPU draws it with the least else on it */
const FRAMES = 48;
const BEST_SHARE = 0.25;
/** the least the frame drawn twice must read over the frame drawn once, or the clock measured nothing */
const TWICE_LEAST = 1.5;

/** The camera turned and settled behind him as he faces `facing` (rad about y). */
function turnTo(facing: number): void {
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** The stands timed: through his eyes at the way in, and over his shoulder at the rim, as `lab trials` counts them. */
const STANDS: readonly Stand[] = [
  {
    name: 'through his eyes at the way in',
    place: async (lab) => {
      const enter = insideOf('trials');
      await stand(lab, [enter.x, enter.z], enter.facing);
      await viewAs(lab, 'first');
      turnTo(enter.facing);
    },
  },
  {
    name: 'over his shoulder at the rim',
    place: async (lab) => {
      await viewAs(lab, 'third');
      const r = guardReach(RIM_STAND) - 0.4, facing = RIM_STAND - 0.55;
      await stand(lab, [Math.sin(RIM_STAND) * r, Math.cos(RIM_STAND) * r], facing);
      turnTo(facing);
    },
  },
];

/** The stands timed in the Guardian's Deep, once Begin has taken him down: where he comes down, over his shoulder
 *  and from above, the Sentinels kneeling as statues round the stone (the fight's ground before it begins). */
const DEEP_STANDS: readonly Stand[] = [
  { name: 'in the Deep over his shoulder', place: (lab) => viewAs(lab, 'third') },
  { name: 'in the Deep from above', place: (lab) => viewAs(lab, 'top') },
];

/** Down the crack into the chamber, the quest taken up for it. */
async function intoChamber(lab: Lab): Promise<void> {
  const records = G.profile.records;
  records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  acceptTrials();
  // (the Sunken Key turned without its cutscene, lab ruinswake's: round 20)
  openRuins();
  wakeChamber(); // (the chamber awake: its waking is `lab chamberwake`'s)
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialscost: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** The ms as text, to a tenth. */
const ms = (value: number): string => value.toFixed(1);

/** A stand's line: its frame on the GPU (its best quarter, and its median), and its frames a second as the device if
 *  one is played, by the best quarter. */
function standLine(name: string, times: number[], device?: CostDevice): string {
  const sorted = [...times].sort((a, b) => a - b);
  const best = quantile(sorted, BEST_SHARE), middle = quantile(sorted, 0.5);
  const as = device ? `, as the ${device.name}: ${Math.round(1000 / best)} fps` : '';
  return `${name}: the GPU ${ms(best)} ms a frame (median ${ms(middle)})${as}`;
}

/** the frame's parts named under each stand's line, the dearest first: the breakdown says where a slow stand's time
 *  went (a frame at the way in read 34 ms one run and 8.5 the next, its draws and triangles the same) */
const PARTS_NAMED = 5;

/** The browser's next frame, by its own clock (the lab's page clock stands still within a frame). */
function browserFrame(): Promise<void> {
  return window.__labClock.realFrame();
}

/** The frame where he stands broken down by its parts (`gpuParts`), its dearest rows as lines under its stand's. */
async function partsLines(whole: number): Promise<string[]> {
  const found = await gpuParts(render, browserFrame);
  if (!found) return ['  the frame by its parts: not timed'];
  const [head, ...rows] = gpuPartsLines(found, whole);
  const dearest = [...rows].sort((a, b) => partMs(b) - partMs(a)).slice(0, PARTS_NAMED);
  return [`  ${head.slice(0, head.indexOf(' (broken down'))}`, ...dearest.map((row) => `  ${row}`)];
}

/** A breakdown row's time (ms), read off its line (`  name: 1.23 ms, 15%`). */
function partMs(row: string): number {
  return Number(/: ([\d.]+) ms/.exec(row)?.[1] ?? 0);
}

/** Each stand of `stands` placed, settled and timed: its line, or its problem. */
async function timeStands(lab: Lab, stands: readonly Stand[], options: TrialsCostOptions, lines: string[],
  problems: string[]): Promise<void> {
  for (const at of stands) {
    await at.place(lab);
    await lab.step(SETTLE, kept);
    const frame = countedFrame(lab);
    await drawnWhole(render);
    const times = await timedRenders(render, FRAMES);
    if (!times.length) {
      problems.push(`${at.name}: nothing was timed (the engine's GPU clock gave no times)`);
      continue;
    }
    const drawn = `${frame.draws} draws, ${Math.round(frame.triangles / 1000)}k triangles`;
    lines.push(`${standLine(at.name, times, options.device)} (${drawn})`);
    lines.push(...await partsLines(quantile([...times].sort((a, b) => a - b), 0.5)));
    if (!options.canary) continue;
    const cost = await costInTurns(() => {}, render, TURNS, (twice) => (twice ? 2 : 1));
    if (!cost) {
      problems.push(`canary at ${at.name}: nothing was timed`);
      continue;
    }
    const over = cost.on / cost.off;
    lines.push(`  canary: the frame drawn twice read ${over.toFixed(2)} times once`);
    if (over < TWICE_LEAST) problems.push(`canary missed at ${at.name}: drawn twice read ${over.toFixed(2)} times`);
  }
}

/** the bytes a texel holds on the GPU, a picture's 8-bit RGBA, and a full chain of smaller levels a third more */
const TEXEL_BYTES = 4 * (4 / 3);
/** the textures the Deep's build made named in its line, the most shared first */
const TEXTURES_NAMED = 6;

/** The textures made as the Deep was built and still held, in a line: their count, texels and bytes. */
function texturesLine(made: TexturesMade): string {
  const count = made.now();
  const texels = count.texels - count.texelsDestroyed;
  const megabytes = texels * TEXEL_BYTES / (1024 * 1024);
  const held = made.stillHeld(TEXTURES_NAMED).join(', ');
  return `the Deep built: ${count.textures - count.destroyed} textures kept on the GPU, `
    + `${(texels / 1e6).toFixed(2)} M texels, about ${megabytes.toFixed(1)} MB (${held || 'none'})`;
}

/** The stone's Begin pressed as a player does (the textures its build makes counted), and the Deep's stands timed
 *  once he's come down in it. */
async function deepTimed(lab: Lab, options: TrialsCostOptions, lines: string[], problems: string[]): Promise<void> {
  const seen: Seen = { lines: [], problems: [], moments: [] };
  const made = new TexturesMade();
  made.watch();
  try {
    if (!await begun(lab, seen)) {
      problems.push(...seen.problems.map((problem) => `the Deep: ${problem}`));
      return;
    }
    lines.push(texturesLine(made));
  } finally {
    made.stop();
  }
  await timeStands(lab, DEEP_STANDS, options, lines, problems);
}

export async function trialsCost(lab: Lab, options: TrialsCostOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  const level = quality.qualityLevel();
  const budget = quality.qualityBudget();
  if (options.quality) quality.useQuality(options.quality.level, options.quality.pixels ?? Infinity);
  const drawing = lab.drawing;
  lab.drawing = true;
  const lines: string[] = [];
  const problems: string[] = [];
  const pixels = Math.round(innerWidth * devicePixelRatio) + 'x' + Math.round(innerHeight * devicePixelRatio);
  const device = options.device;
  lines.push(device
    ? `played as the ${device.name}, ${device.what}: drawn at ${pixels}, ${device.gpu} times its pixels`
    : `drawn at ${pixels}`);
  lines.push(`quality ${quality.qualityLevel()}`);
  try {
    await intoChamber(lab);
    await timeStands(lab, STANDS, options, lines, problems);
    await deepTimed(lab, options, lines, problems);
  } finally {
    lab.drawing = drawing;
    if (options.quality) quality.useQuality(level, budget);
  }
  return { text: lines.join('\n'), problems };
}
