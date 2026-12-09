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
    for (const at of STANDS) {
      await at.place(lab);
      await lab.step(SETTLE);
      const frame = countedFrame(lab);
      await drawnWhole(render);
      const times = await timedRenders(render, FRAMES);
      if (!times.length) {
        problems.push(`${at.name}: nothing was timed (the engine's GPU clock gave no times)`);
        continue;
      }
      const drawn = `${frame.draws} draws, ${Math.round(frame.triangles / 1000)}k triangles`;
      lines.push(`${standLine(at.name, times, device)} (${drawn})`);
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
  } finally {
    lab.drawing = drawing;
    if (options.quality) quality.useQuality(level, budget);
  }
  return { text: lines.join('\n'), problems };
}
