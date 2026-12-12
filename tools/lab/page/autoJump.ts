// `lab auto`'s part on a first visit's climb (src/core/quality.ts `jumpNow`, `jumpFrom`): Auto from a first visit's
// Low to the level the device holds, on each device players play, timed to its last step. From the owner: "right now
// it starts on low then takes like 10sec to step up to medium, then 10sec to go high..... can we just calculate from
// low how much the machine can handle and jump right there ?" Each device is played by its GPU's time a frame at
// each level, what else a shown frame takes and its screen's rate, each frame's GPU time told Auto as the engine's
// clock tells it, the screen's rate as the recorder does. The desktops' times are this GPU's own in the village
// (`lab levelcost --levels --village --hour 12`), the S25's its reports' (Very low 9.4 ms, Low 22) and, above Low,
// Low's by the levels' cost on the phone's screen (`ABOVE_LOW`), the laptop's its reports' at Low (35 to 47 ms). A
// climb must end on the level the device holds, by its last step within `SETTLED_MOST_S`, and never go up after it
// came down (no oscillation). The canary
// is Auto a level at a time (`AUTO_QUALITY.jump` off, main's climb): a desktop must be caught too slow.
import type { QualityLevel } from '../../../src/data/quality';
import { AUTO_QUALITY, QUALITY_ORDER } from '../../../src/data/quality';
import {
  autoSettled, autoTarget, noteGpuFrame, noteRefresh, qualityLevel, qualitySetting, sampleQuality, setQuality,
} from '../../../src/core/quality';
import { removeCookie } from '../../../src/core/cookies';

/** Auto's cookies (src/core/quality.ts): the level it settled on, a missed trial's boots, the best frame rate read */
const COOKIES = ['last-stand-quality-auto', 'last-stand-quality-trial', 'last-stand-quality-best'];

/** A device: its GPU's time a frame at each level (ms), what else a shown frame takes (ms), its screen (Hz), and
 *  the level it holds, where a first visit's climb must end. */
export interface Device {
  label: string;
  gpu: Record<QualityLevel, number>;
  rest: number;
  screen: number;
  holds: QualityLevel;
}

/** High's and Medium's frames as times Low's, each at its own share, at the S25's screen played here (`lab levelcost
 *  --levels --village --hour 12 --device phone`): the devices' own, never Auto's model (`LEVEL_COST`) under test */
const ABOVE_LOW = { high: 5.59, medium: 2.09 };

/** A device's GPU times at each level from its reports' Low and Very low (ms): the levels above by `ABOVE_LOW`. */
function fromLow(low: number, below: number): Record<QualityLevel, number> {
  return { high: low * ABOVE_LOW.high, medium: low * ABOVE_LOW.medium, low, verylow: below };
}

/** how much slower a phone's GPU runs once warm (the S25's Very low, 9.4 ms to 20 after a burst: `autoRoom.ts`) */
const HOT = 2.1;

const S25 = fromLow(22, 9.4);

export const DEVICES: Device[] = [
  {
    label: 'a desktop at 2560x1440, 144 Hz (this 4070 Ti in the village)',
    gpu: { high: 2.39, medium: 0.9, low: 0.52, verylow: 0.31 }, rest: 2, screen: 144, holds: 'high',
  },
  {
    label: 'a desktop at 5760x3600, 144 Hz (this 4070 Ti, 2880x1800@2)',
    gpu: { high: 10.97, medium: 3.5, low: 2.04, verylow: 1.57 }, rest: 2, screen: 144, holds: 'medium',
  },
  { label: 'the S25 (phone), 120 Hz', gpu: S25, rest: 6, screen: 120, holds: 'verylow' },
  {
    label: 'the S25 warm (phone-hot), 120 Hz',
    gpu: { high: S25.high * HOT, medium: S25.medium * HOT, low: S25.low * HOT, verylow: S25.verylow * HOT },
    rest: 6, screen: 120, holds: 'verylow',
  },
  {
    label: 'a laptop\'s integrated GPU (laptop), 60 Hz', gpu: fromLow(40, 27), rest: 10, screen: 60,
    holds: 'verylow',
  },
  // (GPUs the estimate flatters, their levels above Low dearer than Auto's model, `LEVEL_COST`, says: the jump
  // misses, and steps down once by the missed level's own GPU times, never back up)
  {
    label: 'a GPU whose High is twice the estimate, 144 Hz',
    gpu: { high: 12, medium: 3, low: 1, verylow: 0.8 }, rest: 2, screen: 144, holds: 'medium',
  },
  {
    label: 'a GPU whose High and Medium both miss, 144 Hz',
    gpu: { high: 14, medium: 9, low: 1, verylow: 0.8 }, rest: 2, screen: 144, holds: 'low',
  },
];

/** how long a first visit is played (s) */
const PLAYED_S = 40;
/** the latest a climb's last step may come (s): a settle, a window at Low, the lowest level's read and the jump's
 *  trial kept (2 + 1 + 4 + 4), or a trial of the level above left after it (#1351: 14 while a trial was kept after
 *  a 4 s window) */
const SETTLED_MOST_S = 12;

/** A climb as it went: each step with when it came (s), where it ended, what it kept, and when it last stepped. */
interface Climb {
  steps: string[];
  end: QualityLevel;
  kept: QualityLevel;
  lastAt: number;
  /** when the level it ended on was put to use for the last time (s): what the player sees from then on */
  shownAt: number;
  /** the levels it went through, in order, the first Low */
  levels: QualityLevel[];
}

/** Auto's frames from a first visit on `device`, with `jump` on or off. */
function climb(device: Device, jump: boolean): Climb {
  const own = { ...AUTO_QUALITY };
  const setting = qualitySetting();
  AUTO_QUALITY.jump = jump;
  try {
    for (const name of COOKIES) removeCookie(name);
    setQuality('auto');
    noteRefresh(device.screen);
    const steps: string[] = [];
    const levels: QualityLevel[] = [qualityLevel()];
    let lastAt = 0;
    let shownAt = 0;
    for (let at = 0; at < PLAYED_S;) {
      const gpu = device.gpu[qualityLevel()];
      const dt = Math.max(gpu + device.rest, 1000 / device.screen) / 1000;
      at += dt;
      noteGpuFrame(gpu);
      const said = sampleQuality(dt);
      if (!said) continue;
      steps.push(`${at.toFixed(1)} s: ${said}`);
      lastAt = at;
      // (the lowest level's read is Auto's reading, not a step: the level it goes on from is the one recorded)
      if (said.startsWith('reading')) continue;
      if (qualityLevel() === levels.at(-1)) continue;
      levels.push(qualityLevel());
      shownAt = at;
    }
    return { steps, end: qualityLevel(), kept: autoSettled(), lastAt, shownAt, levels };
  } finally {
    Object.assign(AUTO_QUALITY, own);
    noteRefresh(0);
    for (const name of COOKIES) removeCookie(name);
    setQuality(setting);
  }
}

/** How often a climb went up after coming down: an oscillation, which must be none (the lowest level's read is left
 *  out of the levels it went through). */
function reversals(c: Climb): number {
  let count = 0;
  let cameDown = false;
  const at = (l: QualityLevel): number => QUALITY_ORDER.indexOf(l);
  for (let i = 1; i < c.levels.length; i++) {
    if (at(c.levels[i]) > at(c.levels[i - 1])) cameDown = true;
    else if (cameDown) count++;
  }
  return count;
}

/** A climb in a line. */
const climbLine = (label: string, c: Climb): string => `  ${label}: at ${c.end} after ${PLAYED_S} s, ${c.kept} kept, `
  + `shown from ${c.shownAt.toFixed(1)} s, its last step at ${c.lastAt.toFixed(1)} s, `
  + `through ${c.levels.join(' > ')} (${c.steps.join('; ') || 'no step'})`;

/** the problem a climb too slow raises (the canary's must) */
const TOO_SLOW = 'took';

/** The problems of a climb on `device`. */
function climbProblems(device: Device, c: Climb): string[] {
  const problems: string[] = [];
  if (c.end !== device.holds) problems.push(`${device.label}: Auto ended at ${c.end}, not ${device.holds}`);
  if (c.kept !== device.holds) problems.push(`${device.label}: Auto kept ${c.kept}, not ${device.holds}`);
  if (c.lastAt > SETTLED_MOST_S) {
    problems.push(`${device.label}: Auto ${TOO_SLOW} ${c.lastAt.toFixed(1)} s to settle, over ${SETTLED_MOST_S}`);
  }
  const back = reversals(c);
  if (back) problems.push(`${device.label}: Auto went back up ${back} times after coming down`);
  return problems;
}

/** A first visit's climb on each device, as lines; their problems added to `problems`. */
export function jumpCases(canary: boolean, problems: string[]): string[] {
  const lines = [`A first visit's climb from Low, each device to the level it holds within ${SETTLED_MOST_S} s, `
    + `never back up (Auto holding ${autoTarget().toFixed(0)} fps where no best is read):`];
  for (const device of DEVICES) {
    const c = climb(device, true);
    lines.push(climbLine(device.label, c));
    problems.push(...climbProblems(device, c));
  }
  if (!canary) return lines;
  // (main's climb, a level at a time: the desktop that holds High must be caught too slow)
  const desktop = DEVICES[0];
  const slow = climb(desktop, false);
  lines.push(climbLine(`canary, ${desktop.label} a level at a time`, slow));
  const caught = climbProblems(desktop, slow).some((problem) => problem.includes(TOO_SLOW));
  lines.push(`  canary: a level at a time ${caught ? 'caught' : 'went unseen'}`);
  if (!caught) problems.push('canary: Auto a level at a time went unseen');
  return lines;
}

/** Each device's climb a level at a time and by the jump, for the PR's table: device, level and last step each. */
export function climbTable(): string[] {
  const lines = ['| Device | A level at a time (main) | Jump |', '| --- | --- | --- |'];
  for (const device of DEVICES) {
    const before = climb(device, false);
    const after = climb(device, true);
    const cell = (c: Climb): string => `${c.end}: shown at ${c.shownAt.toFixed(1)} s, kept at `
      + `${c.lastAt.toFixed(1)} s (${c.levels.join(' > ')})`;
    lines.push(`| ${device.label} | ${cell(before)} | ${cell(after)} |`);
  }
  return lines;
}
