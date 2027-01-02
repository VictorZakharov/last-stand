// `lab auto`'s part on the GPU's room (src/core/quality.ts `roomAbove`, `gpuBound`): a device whose frames are its
// GPU's own work never tries the level above, and its best frame rate isn't lowered while its GPU is slowed. From
// the owner's S25 (trace B2ZX-HRG2): settled on Low, it tried Medium for 16 s at 20 to 37 ms of GPU a frame, went
// back to Low and then to Very low, 25 to 33 frames a second for the first half minute of the visit ("it drops to
// 25-30 FPS sometimes"); with the level fixed at Very low the same yard held 62 to 74. Devices are played by their
// GPU's time at each level and what else a shown frame takes; the canary is Auto with no say of the GPU's room.
import type { QualityLevel } from '../../../src/data/quality';
import { AUTO_QUALITY } from '../../../src/data/quality';
import {
  autoSettled, autoTarget, bootAuto, noteGpuFrame, noteRefresh, qualityLevel, qualitySetting, sampleQuality,
  setQuality,
} from '../../../src/core/quality';
import { removeCookie, writeCookie } from '../../../src/core/cookies';

/** Auto's cookies (src/core/quality.ts): the level it settled on, a missed trial's boots, the best frame rate read */
const AUTO_COOKIE = 'last-stand-quality-auto';
const TRIAL_COOKIE = 'last-stand-quality-trial';
const BEST_COOKIE = 'last-stand-quality-best';

/** A device: its GPU's time a frame at each level (ms), what else a shown frame takes (ms), and how often its
 *  screen shows one (Hz). */
interface Device {
  gpu: Record<QualityLevel, number>;
  rest: number;
  screen: number;
}

/** The S25 as its reports have it: 9.4 ms of GPU at Very low and 22 at Low in the yard, about 6 ms more to a shown
 *  frame, a 120 Hz screen: 65 frames a second at Very low, 36 at Low. */
const PHONE: Device = { gpu: { verylow: 9.4, low: 22, medium: 28, high: 36 }, rest: 6, screen: 120 };
/** A desktop on a 144 Hz screen whose GPU takes over half the screen's frame from Low up and still shows every
 *  one (a 4070 Ti with a heavy village: 4 ms of 6.9): at its screen's rate, so the level above is tried. */
const DESKTOP: Device = { gpu: { verylow: 3, low: 3.6, medium: 4, high: 4.6 }, rest: 2, screen: 144 };
/** A Mac on a 64 Hz screen holding its screen's rate at Low with the GPU already filling 90% of the frame (trace
 *  VQ5X-ZYKW: 14.0 ms of 15.6 ms at Low, 30-33 ms at Medium): no room above, so Medium must not be tried. */
const MAC_FULL: Device = { gpu: { verylow: 10, low: 14, medium: 30, high: 65 }, rest: 1.5, screen: 64 };

/** how far a slowed GPU's times are multiplied (the S25's, 9.4 ms to 20 after a burst) */
const SLOWED = 2.1;

/** A stretch of a case: how long it's played (s), how far the GPU is slowed, the frames a second the screen is
 *  capped to (a battery saver's; 0: its own), and whether it begins with a boot from the level Auto kept. */
interface Stretch {
  seconds: number;
  slowed?: number;
  cap?: number;
  boots?: boolean;
  warming?: boolean;
}

/** A case: a device booted settled on a level with a best frame rate kept, its stretches, and where Auto must be
 *  once played: its level, whether it may have tried a level above, and the target it must hold at least. */
interface Case {
  label: string;
  device: Device;
  settled: QualityLevel;
  kept: number;
  stretches: Stretch[];
  end: QualityLevel;
  saved?: QualityLevel;
  tries: boolean;
  targetLeast: number;
  targetMost?: number;
}

const PREPARING: Case = {
  label: 'village preparation at 14 fps, 59 ms of GPU, without keeping the drop',
  device: { gpu: { verylow: 32.8, low: 38, medium: 59.1, high: 120 }, rest: 12.5, screen: 60 }, settled: 'medium',
  kept: 60, stretches: [{ seconds: 1.4, warming: true }], end: 'verylow', saved: 'medium', tries: false,
  targetLeast: 50,
};

const CASES: Case[] = [
  {
    label: 'the phone settled on Very low, its GPU 9.4 ms of a 15.4 ms frame',
    device: PHONE,
    settled: 'verylow',
    kept: 65,
    stretches: [{ seconds: 40 }],
    end: 'verylow',
    tries: false,
    targetLeast: 55,
  },
  {
    label: 'the phone, its GPU slowed to half its speed for 40 s, then booted again',
    device: PHONE,
    settled: 'verylow',
    kept: 65,
    stretches: [
      { seconds: 40, slowed: SLOWED },
      { seconds: 40, boots: true },
    ],
    end: 'verylow',
    tries: false,
    targetLeast: 55,
  },
  {
    label: 'the phone with its screen capped to 30 frames a second (a battery saver)',
    device: PHONE,
    settled: 'verylow',
    kept: 65,
    stretches: [{ seconds: 40, cap: 30 }],
    end: 'verylow',
    tries: true,
    targetLeast: 0,
    targetMost: 30,
  },
  {
    label: "a desktop settled on Low, its GPU 3.6 ms of its screen's 6.9 ms frame",
    device: DESKTOP,
    settled: 'low',
    kept: 144,
    stretches: [{ seconds: 60 }],
    end: 'high',
    tries: true,
    targetLeast: 120,
  },
  {
    label: "a Mac settled on Low, its GPU 14.0 ms of its screen's 15.6 ms frame",
    device: MAC_FULL,
    settled: 'low',
    kept: 64,
    stretches: [{ seconds: 40 }],
    end: 'low',
    tries: false,
    targetLeast: 55,
  },
  // At five frames a second the first window cannot contain the usual eight GPU timestamps.
  { label: 'a village at 5 fps must not try High before it steps down',
    device: { gpu: { verylow: 38, low: 92, medium: 196, high: 340 }, rest: 4, screen: 60 }, settled: 'medium',
    kept: 60, stretches: [{ seconds: 7 }], end: 'verylow', tries: false, targetLeast: 50 },
  PREPARING,
  { ...PREPARING, label: 'short burst of GPU pressure', stretches: [{ seconds: 0.7, warming: true }], end: 'medium' },
  { label: 'village preparation at 14 fps with only 7 ms of GPU',
    device: { gpu: { verylow: 3, low: 4, medium: 6, high: 7 }, rest: 65, screen: 60 }, settled: 'high',
    kept: 60, stretches: [{ seconds: 4, warming: true }], end: 'high', tries: false, targetLeast: 50 },
];

/** What a case came to: where Auto ended, what it kept for the next boot, its target then, and what it said. */
interface Played {
  end: QualityLevel;
  saved: QualityLevel;
  target: number;
  said: string[];
}

/** A stretch played through Auto: each frame's GPU time told, then the frame shown. */
function playStretch(device: Device, stretch: Stretch, from: number, said: string[]): number {
  let at = from;
  const until = from + stretch.seconds;
  while (at < until) {
    const gpu = device.gpu[qualityLevel()] * (stretch.slowed ?? 1);
    const least = 1000 / (stretch.cap || device.screen);
    const dt = Math.max(gpu + device.rest, least) / 1000;
    at += dt;
    noteGpuFrame(gpu);
    const step = sampleQuality(dt, stretch.warming);
    if (step) said.push(`${at.toFixed(1)} s: ${step}`);
  }
  return at;
}

/** A case played through Auto, with `pace` over Auto's own; Auto's setting and cookies put back. */
function played(one: Case, pace: Partial<typeof AUTO_QUALITY> = {}): Played {
  const own = { ...AUTO_QUALITY };
  const setting = qualitySetting();
  Object.assign(AUTO_QUALITY, pace);
  try {
    setQuality('auto');
    removeCookie(TRIAL_COOKIE);
    writeCookie(AUTO_COOKIE, one.settled);
    writeCookie(BEST_COOKIE, `${one.kept}/${Math.floor(Date.now() / 86_400_000)}`);
    noteRefresh(one.device.screen);
    bootAuto(one.settled);
    const said: string[] = [];
    let at = 0;
    for (const stretch of one.stretches) {
      if (stretch.boots) {
        removeCookie(TRIAL_COOKIE);
        bootAuto(autoSettled());
        said.push(`${at.toFixed(1)} s: booted at ${qualityLevel()}`);
      }
      at = playStretch(one.device, stretch, at, said);
    }
    return { end: qualityLevel(), saved: autoSettled(), target: autoTarget(), said };
  } finally {
    Object.assign(AUTO_QUALITY, own);
    noteRefresh(0);
    removeCookie(BEST_COOKIE);
    removeCookie(TRIAL_COOKIE);
    setQuality(setting);
  }
}

const line = (label: string, p: Played): string =>
  `  ${label}: at ${p.end}, ${p.saved} kept, holding ${p.target.toFixed(0)} fps (${p.said.join('; ') || 'no step'})`;

/** The problems of a case as it was played. */
function problemsOf(one: Case, p: Played): string[] {
  const problems: string[] = [];
  const tried = p.said.filter((step) => step.includes('trying'));
  if (p.end !== one.end) problems.push(`${one.label}: Auto ended at ${p.end}, not ${one.end}`);
  const saved = one.saved ?? one.end;
  if (p.saved !== saved) problems.push(`${one.label}: Auto kept ${p.saved} for the next boot, not ${saved}`);
  if (!one.tries && tried.length) problems.push(`${one.label}: ${TRIED} (${tried.join('; ')})`);
  if (p.target < one.targetLeast) {
    problems.push(`${one.label}: ${HOLDS_LESS} ${p.target.toFixed(0)} fps, under ${one.targetLeast}`);
  }
  if (one.targetMost !== undefined && p.target > one.targetMost) {
    problems.push(`${one.label}: Auto holds ${p.target.toFixed(0)} fps on a screen that shows ${one.targetMost}`);
  }
  return problems;
}

/** what a level tried with no room for it, and a target lowered by a slowed GPU, are called (the canaries look) */
const TRIED = 'Auto tried a level above with the GPU the frame already';
const HOLDS_LESS = 'Auto holds';

/** The GPU's room, as lines; its problems added to `problems`. */
export function roomCases(canary: boolean, problems: string[]): string[] {
  const lines = ['The GPU\'s room: no level above tried where the GPU is over half the frame shown and the '
    + 'device under its screen\'s rate:'];
  for (const one of CASES) {
    const p = played(one);
    lines.push(line(one.label, p));
    problems.push(...problemsOf(one, p));
  }
  if (!canary) return lines;
  // (no say of the GPU's room: the level above tried at every boot, the best lowered by a slowed GPU's frames)
  const blind = { gpuRoom: Infinity };
  const stuck = played(PREPARING, blind);
  if (stuck.end !== 'medium') problems.push('canary: failed to reproduce a village stuck on Medium');
  const triedAsEver = played(CASES[0], blind);
  const caughtTrial = problemsOf(CASES[0], triedAsEver).some((problem) => problem.includes(TRIED));
  lines.push(line('canary, the phone with no say of the GPU\'s room', triedAsEver));
  lines.push(`  canary: the level above tried with no room ${caughtTrial ? 'caught' : 'went unseen'}`);
  if (!caughtTrial) problems.push('canary: the level above tried with no room went unseen');
  const lowered = played(CASES[1], blind);
  const caughtBest = problemsOf(CASES[1], lowered).some((problem) => problem.includes(HOLDS_LESS));
  lines.push(line('canary, the slowed phone with no say of the GPU\'s room', lowered));
  lines.push(`  canary: the best lowered by a slowed GPU ${caughtBest ? 'caught' : 'went unseen'}`);
  if (!caughtBest) problems.push('canary: the best lowered by a slowed GPU went unseen');
  return lines;
}
