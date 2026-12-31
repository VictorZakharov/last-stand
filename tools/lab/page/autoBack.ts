// `lab auto`'s part on the way back up (src/core/quality.ts `comeBackNow`, core/autoPace.ts): after a dip and after a
// smaller screen. From play (#1351): "takes too long to settle on the right resolution", the picture soft "after a
// window or screen change, and after a heavy moment in a fight, when Auto has stepped down to hold its frame rate".
// A dip: each device of a first visit's climb (`autoJump.ts`) settled on the level it holds, its GPU three times as
// slow for 6 s twice (a heavy moment: a swarm and its effects), Auto timed from each dip's end to the level it holds
// put to use and kept. Main tried the level a step down left once a visit, after 30 s of play: a first dip came back
// 37 s after it, a second never. Each dip must be back within `BACK_MOST_S`, and Auto never below the level once back
// till the next dip (no oscillation). Played in the village, where a trial may run: a step decided in a fight waits
// for its end and the level above for the village (`lab autowave`), so in a run the way back starts on the village's
// first frames. A smaller screen: the 4070 Ti settled on Medium at 2880x1800@2, its window then made 2560x1440, where
// it holds High: Auto must be there within `SCREEN_MOST_S`; main tried nothing (no step down to come back from). The
// canaries: main's way back (`retry` 30 s and no second try, a trial kept after a 4 s window), and no say of the
// screen (`screenDrop` 1): both must be caught.
import type { QualityLevel } from '../../../src/data/quality';
import { AUTO_QUALITY, QUALITY_ORDER } from '../../../src/data/quality';
import {
  autoScreen, autoSettled, autoTrying, bootAuto, noteGpuFrame, noteRefresh, qualityLevel, qualitySetting,
  sampleQuality, setQuality,
} from '../../../src/core/quality';
import { removeCookie, writeCookie } from '../../../src/core/cookies';
import { DEVICES, type Device } from './autoJump';

/** Auto's cookies (src/core/quality.ts): the level it settled on, a missed trial's boots, the best frame rate read */
const AUTO_COOKIE = 'last-stand-quality-auto';
const TRIAL_COOKIE = 'last-stand-quality-trial';
const BEST_COOKIE = 'last-stand-quality-best';
const COOKIES = [AUTO_COOKIE, TRIAL_COOKIE, BEST_COOKIE];

/** how many times slower the GPU is in a dip */
const DIP = 3;
/** the dips, each from and to (s of play): the second after the level held over a minute again, as a run's waves
 *  hold it between two heavy moments (a level held `retryMost` s starts its tries again: `freshDip`) */
const DIPS: [number, number][] = [[10, 16], [100, 106]];
/** how long a visit with dips is played (s) */
const PLAYED_S = 140;
/** the latest Auto may be back at the level the device holds after a dip's end (s): a step's settle and the wait to
 *  try it again (2 + 8), the level read (1), the trial's settle and window kept (2 + 2), and a trial of the level
 *  above left (3) */
const BACK_MOST_S = 20;
/** main's way back: the level a step down left tried once a visit after 30 s, a trial kept after a 4 s window */
const MAIN_WAY_BACK: Partial<typeof AUTO_QUALITY> = { retry: 30, retryMost: 30, keepWindow: 4 };

/** A device's frame at `level` (ms): its GPU's, `slow` times as slow, and the rest, at its screen's rate at most. */
const frameMs = (device: Device, level: QualityLevel, slow: number): number =>
  Math.max(device.gpu[level] * slow + device.rest, 1000 / device.screen);

/** Whether `level` is below `holds`. */
const levelBelow = (level: QualityLevel, holds: QualityLevel): boolean =>
  QUALITY_ORDER.indexOf(level) > QUALITY_ORDER.indexOf(holds);

/** Whether Auto is at `holds`, kept, nothing tried. */
const holdsAt = (holds: QualityLevel): boolean => qualityLevel() === holds && !autoTrying() && autoSettled() === holds;

/** `fn` run with Auto booted settled on `settled`, the best frame rate `best` read today, the screen at `hz` and
 *  `pace` over Auto's own; all put back after. */
function booted<T>(settled: QualityLevel, best: number, hz: number, pace: Partial<typeof AUTO_QUALITY>,
  fn: () => T): T {
  const own = { ...AUTO_QUALITY };
  const setting = qualitySetting();
  Object.assign(AUTO_QUALITY, pace);
  try {
    setQuality('auto');
    writeCookie(AUTO_COOKIE, settled);
    writeCookie(TRIAL_COOKIE, '0/0');
    writeCookie(BEST_COOKIE, `${best.toFixed(1)}/${Math.floor(Date.now() / 86_400_000)}`);
    noteRefresh(hz);
    bootAuto(settled);
    return fn();
  } finally {
    Object.assign(AUTO_QUALITY, own);
    noteRefresh(0);
    autoScreen(null);
    for (const name of COOKIES) removeCookie(name);
    setQuality(setting);
  }
}

/** A visit with its dips, as it went: each step with when it came (s), when it was back after each dip (s from the
 *  dip's end; Infinity: never), the times it went below the level it holds once back, where it ended and kept. */
interface Visit {
  steps: string[];
  back: number[];
  fell: number;
  end: QualityLevel;
  kept: QualityLevel;
}

/** `device` settled on the level it holds, its best frame rate read, played through `DIPS` with `pace` over Auto's. */
function visit(device: Device, pace: Partial<typeof AUTO_QUALITY>): Visit {
  return booted(device.holds, 1000 / frameMs(device, 'verylow', 1), device.screen, pace, () => {
    const steps: string[] = [];
    const back = DIPS.map(() => Infinity);
    // (each dip's way: its frames being played or judged, the level left, or back at the one the device holds)
    const way = DIPS.map((): 'dipping' | 'left' | 'back' => 'dipping');
    let fell = 0;
    for (let at = 0; at < PLAYED_S;) {
      const slow = DIPS.some(([from, to]) => at >= from && at < to) ? DIP : 1;
      const dt = frameMs(device, qualityLevel(), slow) / 1000;
      noteGpuFrame(device.gpu[qualityLevel()] * slow);
      at += dt;
      const said = sampleQuality(dt);
      if (said) steps.push(`${at.toFixed(1)} s: ${said}`);
      const k = DIPS.findLastIndex(([from]) => at >= from);
      if (k < 0) continue;
      const to = DIPS[k][1];
      // (a step down a window past the dip's end is still the dip's: its frames were in the window)
      const judged = at >= to + AUTO_QUALITY.window;
      if (levelBelow(qualityLevel(), device.holds)) {
        if (way[k] === 'back' && judged) fell++;
        if (way[k] === 'back') back[k] = Infinity;
        way[k] = 'left';
      } else if (at >= to && holdsAt(device.holds) && (way[k] === 'left' || (way[k] === 'dipping' && judged))) {
        back[k] = way[k] === 'left' ? at - to : 0;
        way[k] = 'back';
      }
    }
    return { steps, back, fell, end: qualityLevel(), kept: autoSettled() };
  });
}

/** A visit in a line. */
const visitLine = (label: string, v: Visit): string => `  ${label}: back ${v.back.map((s, i) => `${Number.isFinite(s)
  ? `${s.toFixed(1)} s` : 'never'} after dip ${i + 1}`).join(', ')}, at ${v.end} after ${PLAYED_S} s, ${v.kept} kept `
  + `(${v.steps.join('; ') || 'no step'})`;

/** the problem a way back too slow raises (the canaries' must) */
const TOO_SLOW = 'back after';

/** The problems of a visit of `device`. */
function visitProblems(device: Device, v: Visit): string[] {
  const problems: string[] = [];
  v.back.forEach((s, i) => {
    if (s <= BACK_MOST_S) return;
    problems.push(
      `${device.label}: Auto ${TOO_SLOW} dip ${i + 1} ${Number.isFinite(s) ? `${s.toFixed(1)} s` : 'never'}, ` +
        `over ${BACK_MOST_S}`
    );
  });
  if (v.fell) problems.push(`${device.label}: Auto went below ${device.holds} ${v.fell} times once back`);
  if (v.end !== device.holds || v.kept !== device.holds) {
    problems.push(`${device.label}: Auto ended at ${v.end} (${v.kept} kept), not ${device.holds}`);
  }
  return problems;
}

/** the 4070 Ti at 2880x1800@2, then at 2560x1440 (`DEVICES`' second and first), and their screens' pixels */
const BIG = DEVICES[1];
const SMALL = DEVICES[0];
const BIG_PIXELS = 5760 * 3600;
const SMALL_PIXELS = 2560 * 1440;
/** when the window is made smaller (s), and how long that visit is played */
const SMALLER_AT = 20;
const SCREEN_PLAYED_S = 50;
/** the latest Auto may be at the level the smaller screen holds after the change (s): the screen held (2), the level
 *  read (1), the trial's settle and window kept (2 + 2), and a frame */
const SCREEN_MOST_S = 8;

/** A smaller screen's visit: the steps, when Auto was at the level the small screen holds, kept (s from the change;
 *  Infinity: never), and where it ended. */
interface Smaller { steps: string[]; at: number; end: QualityLevel }

/** The 4070 Ti settled on the level its big screen holds, its window made smaller at `SMALLER_AT`. */
function smaller(pace: Partial<typeof AUTO_QUALITY>): Smaller {
  return booted(BIG.holds, BIG.screen, BIG.screen, pace, () => {
    const steps: string[] = [];
    let reached = Infinity;
    for (let at = 0; at < SCREEN_PLAYED_S;) {
      const device = at < SMALLER_AT ? BIG : SMALL;
      autoScreen(() => (device === BIG ? BIG_PIXELS : SMALL_PIXELS));
      const dt = frameMs(device, qualityLevel(), 1) / 1000;
      noteGpuFrame(device.gpu[qualityLevel()]);
      at += dt;
      const said = sampleQuality(dt);
      if (said) steps.push(`${at.toFixed(1)} s: ${said}`);
      if (at >= SMALLER_AT && !Number.isFinite(reached) && holdsAt(SMALL.holds)) reached = at - SMALLER_AT;
    }
    return { steps, at: reached, end: qualityLevel() };
  });
}

/** A smaller screen's visit in a line. */
const smallerLine = (label: string, s: Smaller): string => `  ${label}: at ${SMALL.holds} ${Number.isFinite(s.at)
  ? `${s.at.toFixed(1)} s after` : 'never after'} the change, at ${s.end} after ${SCREEN_PLAYED_S} s `
  + `(${s.steps.join('; ') || 'no step'})`;

/** The way back up after a dip on each device and after a smaller screen, as lines; their problems added to
 *  `problems`. */
export function backCases(canary: boolean, problems: string[]): string[] {
  const lines = [`After a dip (the GPU ${DIP} times as slow for ${DIPS[0][1] - DIPS[0][0]} s, twice), each device back `
    + `at the level it holds within ${BACK_MOST_S} s of the dip's end, never below it once back:`];
  for (const device of DEVICES) {
    const v = visit(device, {});
    lines.push(visitLine(device.label, v));
    problems.push(...visitProblems(device, v));
  }
  const s = smaller({});
  lines.push(`After a smaller screen (${BIG.label}, made 2560x1440 at ${SMALLER_AT} s), at ${SMALL.holds} within `
    + `${SCREEN_MOST_S} s:`);
  lines.push(smallerLine('the window made smaller', s));
  if (s.at > SCREEN_MOST_S || s.end !== SMALL.holds) {
    problems.push(`the window made smaller: Auto ended at ${s.end}, ${SMALL.holds} ${TOO_SLOW} the change `
      + `${Number.isFinite(s.at) ? `${s.at.toFixed(1)} s` : 'never'}, over ${SCREEN_MOST_S}`);
  }
  if (!canary) return lines;
  // (main's way back: the desktop that holds High must be caught too slow)
  const desktop = DEVICES[0];
  const main = visit(desktop, MAIN_WAY_BACK);
  lines.push(visitLine(`canary, ${desktop.label} by main's way back`, main));
  const caught = visitProblems(desktop, main).some((problem) => problem.includes(TOO_SLOW));
  lines.push(`  canary: main's way back ${caught ? 'caught' : 'went unseen'}`);
  if (!caught) problems.push("canary: main's way back went unseen");
  // (no say of the screen: the smaller window never tried)
  const blind = smaller({ screenDrop: 1 });
  lines.push(smallerLine('canary, the window made smaller with no say of the screen', blind));
  const seen = blind.at > SCREEN_MOST_S;
  lines.push(`  canary: no say of the screen ${seen ? 'caught' : 'went unseen'}`);
  if (!seen) problems.push('canary: no say of the screen went unseen');
  return lines;
}
