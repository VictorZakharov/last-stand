// `lab auto`: Auto quality's walk down on a slow device (src/core/quality.ts). Auto is set as a player sets it, which
// starts it at Low; downgrade cases explicitly simulate an older saved High. Each frame is fed as a GPU-bound device
// takes it, in proportion to the scene's pixels and the level's cost (`DEVICE`: the device of trace JGNM-1NCF
// and its report, 5 frames a second at High on a 2864x1536 canvas, 15 ms a frame at Low on 0.52 Mpx). Each of Auto's
// steps is listed with when it came, and the time until the device holds its target: from play, "for the first
// minute or two, it was 5 fps". Run it on the tester's screen too: --screen 1432x768@2. The lab's frames are a 60th
// of a second each, so Auto is fed the device's times directly, its own code run as the game runs it.
// Then Auto as a boot starts it, at a level it settled on before: successful trials climb all the way to High,
// while an unsuccessful trial returns to the last level proved capable,
// on a device that can't, never past it, and the cookie as it was.
// A device that runs the level above under the target but not far under it (trace 9JA7-BSSS: a phone settled on
// Medium, at 26 to 47 frames a second on High) must leave it within a settle and a quick window, and boots in a row
// on it must skip the trial after each miss, twice as many boots each time (1, 2, 4, 8), its trial's frames marked
// Auto's (`autoTrying`, which the performance recorder leaves out of play).
// Canaries: Auto's old pace (a level every 4 s window, frames over 250 ms not counted), which must be found too slow,
// and must leave the phone's High too late; a boot that starts at the settled level as Auto used to, whose fast device
// must be found never stepped back up; and the trial's cookie lost between boots, which must be found trying every
// boot.
// Then a strong GPU's real boot and lobby walk (`node/autoTraces/`: a performance trace's frames, the owner's 4070 Ti
// in P307-C0HE) played through Auto from the level it had settled on and from a first visit's Low: Auto must end on
// High, its GPU's frames far within the target's while its loading and its CPU held the frames up. Its canary is Auto
// as main judged it (every frame but a warm-up's judged, the GPU's time unread, no try again): it must settle lower.
// A device whose GPU is what's slow, its GPU times known, must still step down, and a fast device stepped down by a
// stretch of slow frames with no GPU times must come back up within a try again's wait, a settle and a window.
import type { Report } from './lab';
import { AUTO_QUALITY } from '../../../src/data/quality';
import type { QualityLevel } from '../../../src/data/quality';
import {
  autoAtBottom, autoSettled, autoTarget, autoTrying, bootAuto, holdQuality, loadingFrame, noteGpuFrame, noteRefresh,
  qualityLevel, qualitySetting, sampleQuality, sampleHallQuality, endHallQuality, setQuality, useQuality,
} from '../../../src/core/quality';
import { STATE } from '../../../src/perf/traceFormat';
import { heroDetail } from '../../../src/entities/models/armor';
import { scenePixels } from '../../../src/core/renderer';
import { removeCookie, writeCookie } from '../../../src/core/cookies';
import { bestCases } from './autoBest';
import { roomCases } from './autoRoom';
import { climbTable, jumpCases } from './autoJump';
import { backCases } from './autoBack';

/** Auto's cookie, the level it settled on (`AUTO_COOKIE` in src/core/quality.ts) */
const AUTO_COOKIE = 'last-stand-quality-auto';
/** the missed trial's cookie, the boots it still skips (`TRIAL_COOKIE` in src/core/quality.ts) */
const TRIAL_COOKIE = 'last-stand-quality-trial';

/** A performance trace's frames as `lab auto` plays them (`node/autoTraces.mjs`). */
export interface TraceFrames {
  code: string;
  gpuName: string;
  hallOnly?: boolean;
  closedAt?: number;
  refreshHz?: number;
  /** when the game was shown (ms from the first frame): Auto samples nothing before */
  shownAt: number;
  /** the level each stretch was drawn at, from when (ms) */
  levels: [number, QualityLevel][];
  /** each frame's interval and the GPU's time for it (ms; -1 none), its states (`STATE`), the programs compiled */
  interval: number[];
  gpu: number[];
  state: number[];
  programs: number[];
}

/** What `lab auto` is given. */
export interface AutoOptions {
  canary: boolean;
  traces: TraceFrames[];
  /** each device's first visit a level at a time and by the jump, as a table (`autoJump.ts`) */
  table?: boolean;
}

/** The slow device: its frame's time (ms) a million scene pixels at each level (High's MSAA and shadows dearest). */
const DEVICE: Record<QualityLevel, number> = { high: 45, medium: 36, low: 29, verylow: 24 };
/** the longest Auto may take to bring the device to its target, or to the last level (Very low) where its pixels
 *  can't (s): Auto keeps the screen's own at every level (src/core/quality.ts) */
const MOST_S = 8;
/** the longest it's run before giving up (s) */
const GIVE_UP_S = 300;
/** Auto's pace before the walk was sped up: the canary's (its quick path never judged before the 4 s path) */
const OLD_PACE = { quickWindow: Infinity, longestFrame: 0.25 };
/** The fast device with hitches: its frame (s), a hitch every so many frames and how long (s), and for how long */
const FAST_FRAME_S = 1 / 60;
const HITCH_EVERY = 120;
const HITCH_S = 0.8;
const HITCHED_S = 30;

/** A step Auto took: when (s from the start), and where it went. */
interface Step { at: number; said: string; fps: number }

/** The device's frame time now (s). */
const frameS = (): number => (scenePixels() / 1e6) * DEVICE[qualityLevel()] / 1000;

/** Auto walked down on the device from High: its steps, and when the device first held its target (s; -1 never). */
function walk(): { steps: Step[]; heldAt: number; start: string } {
  setQuality('auto');
  bootAuto('high');
  const start = `${qualityLevel()}@${Math.round(scenePixels())}, ${(1 / frameS()).toFixed(1)} fps`;
  const steps: Step[] = [];
  let at = 0;
  let heldAt = -1;
  while (at < GIVE_UP_S) {
    const dt = frameS();
    if (heldAt < 0 && 1 / dt >= AUTO_QUALITY.minFps) heldAt = at;
    if (heldAt >= 0 || autoAtBottom()) break;
    at += dt;
    const said = sampleQuality(dt);
    if (said) steps.push({ at, said, fps: 1 / frameS() });
  }
  return { steps, heldAt, start };
}

/** `fn` run with `pace` over Auto's own, both put back after. */
function withPace<T>(pace: Partial<typeof AUTO_QUALITY>, fn: () => T): T {
  const own = { ...AUTO_QUALITY };
  const setting = qualitySetting();
  Object.assign(AUTO_QUALITY, pace);
  try {
    return fn();
  } finally {
    Object.assign(AUTO_QUALITY, own);
    setQuality(setting);
  }
}

/** The walk run with `pace` over Auto's own. */
const walkAt = (pace: Partial<typeof AUTO_QUALITY>): ReturnType<typeof walk> => withPace(pace, walk);

/** A fast device's frames with a long hitch every two seconds, fed to Auto from High: the steps it took (none). */
function hitched(): string[] {
  return withPace({}, () => {
    setQuality('auto');
    bootAuto('high');
    const steps: string[] = [];
    for (let frame = 1, at = 0; at < HITCHED_S; frame++) {
      const dt = frame % HITCH_EVERY === 0 ? HITCH_S : FAST_FRAME_S;
      at += dt;
      const said = sampleQuality(dt);
      if (said) steps.push(`${at.toFixed(1)} s: ${said}`);
    }
    return steps;
  });
}

/** A boot of Auto's from a level it settled on: on a device whose frame (s) at each level is `deviceS`, how it went. */
interface Boot {
  /** the level it started at */
  start: QualityLevel;
  /** where it was after `BOOT_S` */
  end: QualityLevel;
  /** what its cookie keeps for the next boot */
  saved: QualityLevel;
  /** when it last stepped or kept a level (s), and what it said */
  steps: string[];
  /** whether it tried the level above */
  tried: boolean;
  /** how long its frames were marked Auto's trial (s) */
  tryingS: number;
}

/** how long a boot is fed frames (s) */
const BOOT_S = 30;
/** the longest a boot may take to keep the level above or leave it (s): two settles and a window */
const BOOT_MOST_S = 10;

/** Auto booted from `settled` (as it used to, with no level above tried, when `old`) and fed `deviceS`'s frames. */
function boot(settled: QualityLevel, deviceS: (level: QualityLevel) => number, old = false): Boot {
  return withPace({}, () => {
    setQuality('auto');
    return bootOnce(settled, deviceS, old);
  });
}

/** One boot of Auto's from `settled` (the trial's cookie as the last boot left it), fed `deviceS`'s frames. */
function bootOnce(settled: QualityLevel, deviceS: (level: QualityLevel) => number, old = false): Boot {
  // (the cookie as a boot finds it, independent of the fresh-start Low)
  writeCookie(AUTO_COOKIE, settled);
  if (old) {
    bootAuto('high');
    useQuality(settled);
  } else bootAuto(settled);
  const start = qualityLevel();
  const steps: string[] = [];
  let tryingS = 0;
  for (let at = 0; at < BOOT_S;) {
    const dt = deviceS(qualityLevel());
    at += dt;
    const said = sampleQuality(dt);
    if (autoTrying()) tryingS += dt;
    if (said) steps.push(`${at.toFixed(1)} s: ${said}`);
  }
  const tried = steps.some((said) => said.includes('trying'));
  return { start, end: qualityLevel(), saved: autoSettled(), steps, tried, tryingS };
}

/** when a boot's last step came (s) */
const lastStepS = (b: Boot): number => Number.parseFloat(b.steps.at(-1) ?? '0');

/** A boot in a line. */
const bootLine = (label: string, b: Boot): string => `  ${label}: started at ${b.start}, at ${b.end} after `
  + `${BOOT_S} s, ${b.saved} kept for the next boot${b.steps.length ? ` (${b.steps.join('; ')})` : ''}`;

/** A fast device's frame at any level (s) */
const fastS = (): number => FAST_FRAME_S;
/** A device that holds Medium and not High, far below the target there (s) */
const mediumOnlyS = (level: QualityLevel): number => level === 'high' ? 1 / 20 : FAST_FRAME_S;
/** The phone of trace 9JA7-BSSS: Medium held, High under the target but not far under it (s) */
const nearMediumS = (level: QualityLevel): number => level === 'high' ? 1 / 38 : FAST_FRAME_S;
/** the longest a device may run a level above that it can't hold (s): its settle, a quick window and a frame */
const TRIAL_MOST_S = AUTO_QUALITY.settle + AUTO_QUALITY.quickWindow + 0.2;
/** the problem a trial kept too long raises (the old pace's canary must raise it) */
const TRIED_LONG = "ran the level above it can't hold for";
/** A device that holds only Low, far below the target above it (s) */
const lowOnlyS = (level: QualityLevel): number => level === 'low' ? FAST_FRAME_S : 1 / 15;

/** Each boot's problems: where it should end, and what it should keep. */
function bootProblems(label: string, b: Boot, end: QualityLevel, problems: string[]): void {
  if (b.end !== end) problems.push(`${label}: Auto ended at ${b.end}, not ${end}`);
  if (b.saved !== end) problems.push(`${label}: Auto kept ${b.saved} for the next boot, not ${end}`);
  const took = lastStepS(b);
  const extraLevels = Math.max(0, ['high', 'medium', 'low', 'verylow'].indexOf(b.start) - 1);
  const most = BOOT_MOST_S + extraLevels * (AUTO_QUALITY.settle + AUTO_QUALITY.window);
  if (took > most) problems.push(`${label}: Auto took ${took.toFixed(1)} s, over ${most}`);
  const missed = b.tried && b.end === b.start;
  if (missed && b.tryingS > TRIAL_MOST_S) {
    problems.push(`${label}: Auto ${TRIED_LONG} ${b.tryingS.toFixed(1)} s, over ${TRIAL_MOST_S.toFixed(1)}`);
  }
}

/** A boot to judge: a device settled on a level, its frame at each level (s), and where Auto must end. */
interface BootCase {
  label: string;
  settled: QualityLevel;
  device: (level: QualityLevel) => number;
  end: QualityLevel;
}

/** The boots from a settled level, as lines; their problems added to `problems`. */
function boots(canary: boolean, problems: string[]): string[] {
  const lines = ['Auto as a boot starts it, from the level it settled on before:'];
  const cases: BootCase[] = [
    { label: 'a fast device settled on Medium', settled: 'medium', device: fastS, end: 'high' },
    { label: 'a fast device settled on Low', settled: 'low', device: fastS, end: 'high' },
    { label: 'a fast device settled on Very low', settled: 'verylow', device: fastS, end: 'high' },
    { label: 'a device holding Medium, starting Low', settled: 'low', device: mediumOnlyS, end: 'medium' },
    { label: 'a device holding Medium alone, settled there', settled: 'medium', device: mediumOnlyS, end: 'medium' },
    { label: 'a phone holding Medium, High at 38 fps', settled: 'medium', device: nearMediumS, end: 'medium' },
    { label: 'a device holding Low alone, settled there', settled: 'low', device: lowOnlyS, end: 'low' },
    { label: 'a fast device settled on High', settled: 'high', device: fastS, end: 'high' },
  ];
  for (const { label, settled, device, end } of cases) {
    const b = boot(settled, device);
    lines.push(bootLine(label, b));
    bootProblems(label, b, end, problems);
  }
  lines.push(inARow(false, problems));
  if (!canary) return lines;
  lines.push(...slowTrialCanary(problems));
  lines.push(...lostCookieCanary(problems));
  const old = boot('medium', fastS, true);
  lines.push(bootLine('canary, a fast device settled on Medium booted as Auto used to', old));
  const caught = old.end !== 'high';
  lines.push(`  canary: Auto never stepping back up ${caught ? 'caught' : 'went unseen'}`);
  if (!caught) problems.push('canary: Auto never stepping back up went unseen');
  return lines;
}

/** how many boots in a row the phone is booted */
const BOOTS_IN_A_ROW = 12;
/** the boots of those that must try the level above (1-based): each miss skips 1, then 2, 4 and 8 boots */
const TRIED_AT = [1, 3, 6, 11];
/** the problem boots tried at other boots raise (the lost cookie's canary must raise it) */
const TRIED_BOOTS = 'tried the level above at boots';

/** The phone booted `BOOTS_IN_A_ROW` times (its trial's cookie lost before each when `lose`): the boots that tried. */
function inARow(lose: boolean, problems: string[]): string {
  const tried = withPace({}, () => {
    setQuality('auto');
    const at: number[] = [];
    for (let n = 1; n <= BOOTS_IN_A_ROW; n++) {
      if (lose) removeCookie(TRIAL_COOKIE);
      if (bootOnce('medium', nearMediumS).tried) at.push(n);
    }
    return at;
  });
  const label = lose ? 'canary, the phone booted with its trial cookie lost' : 'the phone booted';
  const said = `${label} ${BOOTS_IN_A_ROW} times: ${TRIED_BOOTS} ${tried.join(', ')}`;
  if (tried.join() !== TRIED_AT.join()) problems.push(`${said}, not ${TRIED_AT.join(', ')}`);
  return `  ${said}`;
}

/** The phone booted at Auto's old pace: its trial must be found kept too long. */
function slowTrialCanary(problems: string[]): string[] {
  const slow = withPace(OLD_PACE, () => {
    setQuality('auto');
    return bootOnce('medium', nearMediumS);
  });
  const found: string[] = [];
  bootProblems('canary', slow, 'medium', found);
  const caught = found.some((problem) => problem.includes(TRIED_LONG));
  if (!caught) problems.push("canary: the old pace's trial went unseen");
  return [
    bootLine('canary, the phone booted at the old pace', slow),
    `  canary: the old pace's trial ${caught ? 'caught' : 'went unseen'}`,
  ];
}

/** The phone booted with its trial's cookie lost each time: it must be found trying every boot. */
function lostCookieCanary(problems: string[]): string[] {
  const found: string[] = [];
  const line = inARow(true, found);
  const caught = found.some((problem) => problem.includes(TRIED_BOOTS));
  if (!caught) problems.push("canary: the trial's cookie lost went unseen");
  return [line, `  canary: the trial's cookie lost ${caught ? 'caught' : 'went unseen'}`];
}

/** The walk's time to the target, or to the bottom when the device never got there (s). */
const tookS = (w: ReturnType<typeof walk>): number => (w.heldAt >= 0 ? w.heldAt : w.steps.at(-1)?.at ?? 0);

/** The walk in lines. */
function walkLines(label: string, w: ReturnType<typeof walk>): string[] {
  const held = w.heldAt >= 0 ? `held ${AUTO_QUALITY.minFps} fps after ${w.heldAt.toFixed(1)} s`
    : `never held ${AUTO_QUALITY.minFps} fps (at the bottom after ${tookS(w).toFixed(1)} s)`;
  return [
    `  ${label}: from ${w.start}, ${w.steps.length} steps, ${held}`,
    ...w.steps.map((s) => `    ${s.at.toFixed(1)} s: ${s.said}, ${s.fps.toFixed(1)} fps`),
  ];
}

/** Auto's judgement as main had it before this measure: the GPU's time unread, a step down never tried again */
const MAIN_PACE = { gpuFrames: Infinity, retry: Infinity };

/** A frame's GPU cost at the level Auto is at, from the level it was drawn at (the slow device's ratios, `DEVICE`) */
const gpuAt = (ms: number, drawn: QualityLevel, now: QualityLevel): number => ms * DEVICE[now] / DEVICE[drawn];

/** The level `trace` was drawn at, `ms` from its first frame. */
function drawnAt(trace: TraceFrames, ms: number): QualityLevel {
  let drawn = trace.levels[0][1];
  for (const [at, level] of trace.levels) if (at <= ms) drawn = level;
  return drawn;
}

/** How a trace's play went through Auto: where it ended, what it keeps, its steps. */
interface Played { end: QualityLevel; saved: QualityLevel; steps: string[] }

/**
 * `trace`'s frames from its reveal fed to Auto as the game feeds them (main.ts `frame`): a paused or hidden frame not
 * sampled, a loading one held (as main held them, a warm-up's alone, when `asMain`), the GPU's time noted at the level
 * Auto is at (scaled from the level the frame was drawn at), the frame as long as its GPU's time at least.
 */
function playTrace(trace: TraceFrames, asMain: boolean, hall = false): Played {
  const steps: string[] = [];
  let ms = 0;
  for (let i = 0; i < trace.interval.length; i++) {
    ms += trace.interval[i];
    if (hall && trace.closedAt && ms >= trace.closedAt) {
      endHallQuality();
      hall = false;
      if (asMain) bootAuto('low'); // canary: silently restore Low as the old hall did
      steps.push(`${(ms / 1000).toFixed(1)} s: picked at ${qualityLevel()}`);
    }
    const state = trace.state[i];
    if (ms < trace.shownAt || state & (STATE.paused | STATE.hidden)) continue;
    // The trace counts all pipelines made, while main.ts holds only late compiles.
    // Planned warm-up still lets the hall and village use GPU stamps to climb.
    const warming = Boolean(state & STATE.warming);
    const compiled = !warming && i > 0 && trace.programs[i] > trace.programs[i - 1];
    const readying = Boolean(state & STATE.readying);
    const loading = asMain && !trace.closedAt ? warming : loadingFrame({ warming: false, readying, compiled });
    if (loading) {
      holdQuality();
      continue;
    }
    // perfHud takes the GPU reading at the end of a frame. Auto sees it on the next frame.
    const last = trace.gpu[i - 1];
    const gpu = last > 0 ? gpuAt(last, drawnAt(trace, ms - trace.interval[i]), qualityLevel()) : 0;
    if (gpu > 0) noteGpuFrame(gpu);
    const said = (hall ? sampleHallQuality : sampleQuality)(Math.max(trace.interval[i], gpu) / 1000, warming);
    if (said) steps.push(`${(ms / 1000).toFixed(1)} s: ${said}`);
  }
  return { end: qualityLevel(), saved: autoSettled(), steps };
}

/** `trace` played from a boot of Auto's settled on `settled` (a first visit's when null), as main judged if
 *  `asMain`. */
function played(trace: TraceFrames, settled: QualityLevel | null, asMain: boolean): Played {
  return withPace(asMain ? MAIN_PACE : {}, () => {
    setQuality('auto');
    if (settled) {
      writeCookie(AUTO_COOKIE, settled);
      writeCookie(TRIAL_COOKIE, '0/0');
      bootAuto(settled);
    }
    return playTrace(trace, asMain);
  });
}

/** A play in a line. */
const playedLine = (label: string, p: Played): string => `  ${label}: at ${p.end}, ${p.saved} kept for the next `
  + `boot${p.steps.length ? ` (${p.steps.join('; ')})` : ''}`;

/** The kept traces of strong GPUs played from their settled level and a first visit's, each as main judged too. */
function tracesPlayed(options: AutoOptions, problems: string[]): string[] {
  const lines = ["A strong GPU's real boot and lobby walk played through Auto (its frames, its GPU's times):"];
  // The first visit can stay in the hall for the whole trace (69QT-7K9N).
  // Exercise the same device there, including any warm-ups, separately from play.
  for (const trace of options.traces) {
    if (trace.closedAt) {
      // A short report can end before the village can settle the trial. Count every level
      // change from the pick, including a return to High that would hide a dip at the end.
      withPace({ learnBest: true }, () => {
        noteRefresh(trace.refreshHz ?? 0);
        try {
          for (const legacy of options.canary ? [false, true] : [false]) {
            removeCookie('last-stand-quality-best');
            setQuality('auto');
            const replay = playTrace(trace, legacy, true);
            const pick = replay.steps.findIndex(s => s.includes('picked at '));
            const steady = pick > 0 && replay.steps[pick].endsWith('picked at high') && replay.end === 'high'
              && replay.steps.slice(pick + 1).every(step => step.endsWith('high kept'));
            lines.push(playedLine(trace.code + (legacy ? ' restoring Low (canary)' : ' through the pick'), replay));
            if (steady === legacy)
              problems.push(trace.code + (legacy ? ': missed Low on close' : ': lost High at or after the pick'));
          }
        } finally {
          endHallQuality();
          noteRefresh(0);
          removeCookie('last-stand-quality-best');
        }
      });
      continue;
    }
    if (trace.hallOnly) {
      withPace({}, () => {
        setQuality('auto');
        const detail = heroDetail();
        try {
          const preview = playTrace(trace, false, true);
          lines.push(playedLine(trace.code + ' in hero selection', preview));
          if (preview.end !== 'high' || preview.saved !== 'low' || heroDetail() !== detail)
            problems.push(trace.code + ': expected High in the hall with the Low spare and saved level intact');
        } finally { endHallQuality(); }
        if (qualityLevel() !== 'high' || !autoTrying() || autoSettled() !== 'low' || heroDetail() !== detail)
          problems.push(trace.code + ': the village lost the High trial or changed the prepared hero');
      });
      continue;
    }
    const settled = trace.levels[0][1];
    const starts: [string, QualityLevel | null][] = [[`settled on ${settled}`, settled], ['a first visit', null]];
    lines.push(`  ${trace.code} (${trace.gpuName}), ${trace.interval.length} frames:`);
    for (const [start, level] of starts) {
      const now = played(trace, level, false);
      lines.push(playedLine(`  ${start}`, now));
      if (now.end !== 'high' || now.saved !== 'high') {
        problems.push(`${trace.code} ${start}: Auto ended at ${now.end} (${now.saved} kept), not High`);
      }
      if (!options.canary) continue;
      const main = played(trace, level, true);
      const caught = main.saved !== 'high';
      lines.push(playedLine(`  canary, ${start} as main judged`, main));
      lines.push(`    canary: main settling under High ${caught ? 'caught' : 'went unseen'}`);
      if (!caught && level) problems.push(`canary: ${trace.code} ${start} as main judged went unseen`);
    }
  }
  return lines;
}

/** A device's frames fed to Auto from `settled` for `seconds`: each frame (s) and its GPU's time (ms, 0: none
 *  known). */
function fed(settled: QualityLevel, seconds: number, frame: (at: number, level: QualityLevel) => [number, number],
  pace: Partial<typeof AUTO_QUALITY> = {}): Played {
  return withPace(pace, () => {
    setQuality('auto');
    writeCookie(AUTO_COOKIE, settled);
    writeCookie(TRIAL_COOKIE, '0/0');
    bootAuto(settled);
    const steps: string[] = [];
    for (let at = 0; at < seconds;) {
      const [dt, gpu] = frame(at, qualityLevel());
      at += dt;
      if (gpu > 0) noteGpuFrame(gpu);
      const said = sampleQuality(dt);
      if (said) steps.push(`${at.toFixed(1)} s: ${said}`);
    }
    return { end: qualityLevel(), saved: autoSettled(), steps };
  });
}

/** the stretch of slow frames in the hitch case (s from the boot) */
const SLOW_STRETCH = { from: 8, to: 14 };
/** how long the hitch case is fed (s): past its way back up */
const HITCH_FED_S = 90;

/** The GPU's say: a CPU-bound strong GPU kept on High, a GPU-bound one stepped down, a hitch's step come back. */
function gpuCases(canary: boolean, problems: string[]): string[] {
  const lines = ["The GPU's own time a frame:"];
  // (40 fps for the CPU's work, the GPU 8 ms: no lower level helps)
  const cpuBound = fed('high', BOOT_S, () => [1 / 40, 8]);
  lines.push(playedLine('a strong GPU held to 40 fps by its CPU, the GPU 8 ms a frame', cpuBound));
  if (cpuBound.end !== 'high') problems.push(`a CPU-bound strong GPU ended at ${cpuBound.end}, not High`);
  // (the GPU the frame: 30 ms at High, its cost at each level as the slow device's)
  const gpuBound = fed('high', BOOT_S, (_at, level) => {
    const ms = 30 * DEVICE[level] / DEVICE.high;
    return [ms / 1000, ms];
  });
  lines.push(playedLine('a GPU held to 33 fps by its GPU, its times known', gpuBound));
  if (gpuBound.end === 'high') problems.push('a GPU-bound device with its GPU times known never stepped down');
  // (a fast device with no GPU times, slowed for 6 s by something else: stepped down, then back once tried again)
  const slowFor = SLOW_STRETCH.to - SLOW_STRETCH.from;
  const slowed = (at: number): [number, number] => {
    const slow = at >= SLOW_STRETCH.from && at < SLOW_STRETCH.to;
    return [slow ? 1 / 30 : FAST_FRAME_S, 0];
  };
  const hitch = fed('high', HITCH_FED_S, slowed);
  lines.push(playedLine(`a fast device with no GPU times, slowed ${slowFor} s once`, hitch));
  // (its last step a window after the stretch at most, then the wait and a trial of each level it went down)
  const trial = AUTO_QUALITY.settle + AUTO_QUALITY.window;
  const back = SLOW_STRETCH.to + AUTO_QUALITY.window + AUTO_QUALITY.retry + 2 * trial + 2;
  const keptAt = Number.parseFloat(hitch.steps.findLast((said) => said.includes('high kept')) ?? 'Infinity');
  if (hitch.end !== 'high' || hitch.saved !== 'high') problems.push(`the slowed fast device ended at ${hitch.end}`);
  else if (keptAt > back) problems.push(`the slowed fast device came back at ${keptAt.toFixed(1)} s, over ${back}`);
  if (!canary) return lines;
  const main = fed('high', HITCH_FED_S, slowed, MAIN_PACE);
  const caught = main.saved !== 'high';
  lines.push(playedLine('canary, the slowed fast device as main judged', main));
  lines.push(`  canary: never tried again ${caught ? 'caught' : 'went unseen'}`);
  if (!caught) problems.push('canary: the slowed fast device as main judged went unseen');
  return lines;
}

/** Exercise quality reductions on a simulated slow device. */
export function autoQuality(options: AutoOptions): Report {
  // (the cases below are of Auto's steps and trials against a target of 50 frames a second, as they were written:
  // played with nothing read of the device's best; the target it reads has cases of its own, `autoBest.ts`)
  // These fixed-target cases include old recordings without a display rate. Don't inherit
  // the host's refresh estimate from boot. The room and jump cases supply their own rates.
  noteRefresh(0);
  const read = AUTO_QUALITY.learnBest;
  AUTO_QUALITY.learnBest = false;
  try {
    const report = stepsAndTrials(options);
    AUTO_QUALITY.learnBest = read;
    const lines = bestCases(options.canary, report.problems!);
    lines.push(...roomCases(options.canary, report.problems!));
    lines.push(...jumpCases(options.canary, report.problems!));
    lines.push(...backCases(options.canary, report.problems!));
    if (options.table) lines.push(...climbTable());
    return { ...report, text: `${report.text}\n${lines.join('\n')}` };
  } finally {
    AUTO_QUALITY.learnBest = read;
  }
}

/** Auto's steps down, its trials of the level above and the GPU's say, against a target of 50 frames a second. */
function stepsAndTrials(options: AutoOptions): Report {
  const lines = [`Auto quality's walk down from High on a slow device (${DEVICE.high} ms a Mpx at High):`];
  const problems: string[] = [];
  setQuality('auto');
  if (qualityLevel() !== 'low') problems.push(`fresh Auto started at ${qualityLevel()}, not Low`);
  lines.push(`fresh Auto starts at ${qualityLevel()} on desktop and touch devices`);
  const now = walkAt({});
  lines.push(...walkLines('Auto', now));
  if (!now.steps.length) problems.push("Auto never stepped down: the device wasn't slow, or Auto never ran");
  if (tookS(now) > MOST_S)
    problems.push(`Auto took ${tookS(now).toFixed(1)} s to step the device down, over ${MOST_S}`);
  const hitches = hitched();
  lines.push(`  a fast device (60 fps) with a ${HITCH_S * 1000} ms hitch every ${HITCH_EVERY / 60} s, for `
    + `${HITCHED_S} s: ${hitches.length ? hitches.join('; ') : 'no step'}`);
  if (hitches.length) problems.push(`Auto stepped a fast device down for its hitches: ${hitches.join('; ')}`);
  lines.push(...boots(options.canary, problems));
  lines.push(...gpuCases(options.canary, problems));
  lines.push(...tracesPlayed(options, problems));
  withPace({}, () => {
    setQuality('auto');
    const detail = heroDetail();
    try {
      for (let i = 0; i < 720; i++) {
        noteGpuFrame(1);
        sampleHallQuality(1 / 144);
      }
      if (qualityLevel() !== 'high' || autoSettled() !== 'low' || heroDetail() !== detail)
        problems.push('fast hall failed to raise rendering independently of gameplay and the ready spare');
    } finally { endHallQuality(); }
    if (qualityLevel() !== 'high' || !autoTrying() || autoSettled() !== 'low' || heroDetail() !== detail)
      problems.push('the hall must keep High as a trial through the pick, with the Low spare intact');
    // As in the desktop reports, a slow CPU can obscure the display rate long after the
    // GPU is ready. Verify *every* frame after the pick, including the old forced read.
    withPace({ learnBest: true }, () => {
      noteRefresh(144);
      try {
        for (let i = 0; i < 16 * 48; i++) {
          noteGpuFrame(2.5);
          sampleQuality(1 / 48, i < 48);
          if (qualityLevel() !== 'high') {
            problems.push('High dipped after the pick at frame ' + i);
            break;
          }
        }
        if (autoTrying() || autoSettled() !== 'high' || heroDetail() === detail)
          problems.push('the village failed to confirm the High trial and release the spare detail');
        if (autoTarget() < 120) problems.push('CPU-bound play taught Auto a slow display');
      } finally { noteRefresh(0); }
    });
    setQuality('auto');
    try {
      for (let i = 0; i < 100; i++) {
        noteGpuFrame(1);
        sampleHallQuality(1 / 144);
      }
    } finally { endHallQuality(); }
    // Allow both High and the intermediate Medium trial their settle + quick window.
    for (let i = 0; i < 7 * 24; i++) {
      noteGpuFrame(38);
      sampleQuality(1 / 24);
    }
    if (qualityLevel() !== 'low' || autoTrying() || autoSettled() !== 'low')
      problems.push('an expensive village failed to reject the High hall trial');
    for (const test of ['no timer', 'busy GPU', 'manual'] as const) {
      setQuality(test === 'manual' ? 'low' : 'auto');
      try {
        for (let i = 0; i < 480; i++) {
          if (test !== 'no timer') noteGpuFrame(test === 'manual' ? 1 : 15);
          sampleHallQuality(1 / 60);
          if (qualityLevel() !== 'low') {
            problems.push('hall changed quality with ' + test);
            break;
          }
        }
      } finally { endHallQuality(); }
    }
  });
  if (!options.canary) return { text: lines.join('\n'), problems };
  const old = walkAt(OLD_PACE);
  lines.push(...walkLines('canary, the old pace', old));
  const caught = tookS(old) > MOST_S;
  lines.push(`  canary: the old pace ${caught ? 'caught' : 'went unseen'}`);
  if (!caught) problems.push('canary: Auto\'s old pace went unseen');
  return { text: lines.join('\n'), problems };
}
