// `lab crest`: the village's crest blown away as the lobby shows it (src/ui/crestBlow.ts), and the loading screen's
// exit made ready as the boot makes it (`prepareExit` in loading.ts). Both are drawn by the engine on a canvas of their
// own (Bulwark's wind.rs, `windFieldOn`): no WebGL2 context, whose making and links waited behind the game's compiles
// on the GPU's process (3.7 s on a CPU slowed four times, a laptop's Radeon 3.8, an Adreno 810 7.4: traces EP2G-9M10,
// 4NA2-KWVF), so both blow at High, Medium and Low. At Very low they fade, and the exit makes no canvas (`titleFade` in
// data/quality.ts, #758: "Animation lags on lower end devices"); with reduced motion they fade too. Each blow by the
// wind must be drawn by the engine, frame by frame (`WIND_WATCH.drawn`). The first blow is on the canvas the boot made
// at its start (`prepareCrest`). `--canary` marks the device too slow for the wind before the Low blow and the Low
// exit, which must be caught as a fade and no canvas made.
//
// The lab's pages have the wind off (reduced motion, and the device marked slow: `freshStorage` in node/browser.mjs),
// so its boot faded the crest and made no canvas for it: the wind is let back on here, the boot's canvas made and the
// crest found as the boot does them, and both put back after.
import * as crestBlow from '../../../src/ui/crestBlow';
import * as loading from '../../../src/ui/loading';
import * as logoWind from '../../../src/ui/logoWind';
import { qualityLevel, qualitySetting, setQuality } from '../../../src/core/quality';
import type { QualitySetting } from '../../../src/data/quality';
import type { Lab, Report } from './lab';

/** The options `lab crest` takes. */
export interface CrestOptions {
  canary: boolean;
}

/** How the crest stands (`crestNow` in crestBlow.ts). */
interface CrestNow {
  state: 'up' | 'blowing' | 'gone';
  went: 'wind' | 'fade' | null;
  waiting: boolean;
  fromBoot: boolean;
  linked?: boolean;
}

/** The crest's functions a tree from before `crestNow` lacks. */
interface CrestReads {
  crestNow?: () => CrestNow;
  prepareCrest?: () => void;
}

/** frames the crest is watched for its blow: its 8 s and the blow itself (4.3 s), at the lab's 60 a second (at 12 s
 *  each blow was still running as the next was put back, and its frames were counted as the next one's) */
const WATCHED_FRAMES = 60 * 14;
/** frames between reads of whether it has gone */
const READ_EVERY = 30;
/** the browser's own ms let pass at each read, for what the browser does on its own time */
const PAUSE_MS = 20;
/** the key that marks the device too slow for the wind (`SLOW_KEY` in logoWind.ts), and the lab's mark in it */
const SLOW_KEY = 'last-stand.logo-wind-slow';
const LAB_SLOW = '2';

const reads = crestBlow as CrestReads;

/** The exit's functions a tree from before `prepareExit` lacks. */
interface ExitReads {
  prepareExit?: () => void;
  exitWindAhead?: () => boolean;
}
const exitReads = { ...loading, ...logoWind } as ExitReads;

/** The engine's field's watch, in a tree whose wind the engine draws. */
type Watch = { homes: number; drawn: ((canvas: HTMLCanvasElement) => void) | null };
const watch = (logoWind as { WIND_WATCH?: Watch }).WIND_WATCH;

/** The frames the engine has drawn a wind's field on since the check began. */
let drawnFrames = 0;

/** The loading screen's exit's canvas made as the boot makes it at `level` (the device marked slow: `slow`), then let
 *  go; a problem where it isn't made where it blows (`blows`), or is made where it fades. */
function exitAt(level: QualitySetting, lines: string[], problems: string[], slow: boolean, blows: boolean): void {
  if (!exitReads.prepareExit || !exitReads.exitWindAhead) {
    lines.push('the exit: a tree before prepareExit');
    return;
  }
  setQuality(level);
  if (slow) localStorage.setItem(SLOW_KEY, LAB_SLOW);
  exitReads.prepareExit();
  localStorage.removeItem(SLOW_KEY);
  const made = exitReads.exitWindAhead();
  logoWind.dropWind();
  const marked = slow ? ', the device marked slow (the canary)' : '';
  lines.push(`the exit at ${level}${marked}: ${made ? 'its canvas made' : 'no canvas made'}`);
  if (blows && !made) problems.push(`no canvas made for the exit at ${level}, where it blows`);
  if (!blows && made) problems.push(`a canvas made for the exit at ${level}, where it fades`);
}

/** How the crest stands now, or null in a tree whose crest says nothing of it (main's, before `crestNow`). */
const crestNow = (): CrestNow | null => reads.crestNow?.() ?? null;

/** A moment of the browser's own clock. */
const pause = (): Promise<void> => new Promise((done) => setTimeout(done, PAUSE_MS));

/** The crest shown until it has gone, or for `WATCHED_FRAMES`. */
async function watchBlow(lab: Lab): Promise<CrestNow | null> {
  for (let frame = 0; frame < WATCHED_FRAMES; frame += READ_EVERY) {
    await pause();
    await lab.step(READ_EVERY);
    if (crestNow()?.state === 'gone') break;
  }
  return crestNow();
}

/** A line saying how the crest stood. */
function lineOf(name: string, now: CrestNow | null): string {
  if (!now) return `${name}: the crest says nothing of how it stands (a tree before crestNow)`;
  const how = now.fromBoot ? ' (the boot\'s)' : '';
  const canvas = now.waiting ? `a canvas waiting${how}` : 'no canvas waiting';
  return `${name}: ${now.state}, its last blow ${now.went ?? 'none yet'}, ${canvas}`;
}

/** How a blow should go and how it's set up: at `level`, with reduced motion (`still`) or the device marked slow. */
interface Blow {
  level: QualitySetting;
  name: string;
  still?: boolean;
  slow?: boolean;
  boot?: boolean;
}

/** The crest put back up as `blow` says (the lobby left and entered again; at the boot, found as it finds it), then
 *  blown; its lines added, with the frames the engine drew it in. */
async function blowAs(lab: Lab, blow: Blow, lines: string[]): Promise<{ now: CrestNow | null; frames: number }> {
  setQuality(blow.level);
  await lab.reduceMotion(blow.still === true);
  if (blow.slow) localStorage.setItem(SLOW_KEY, LAB_SLOW);
  if (blow.boot) crestBlow.initCrestBlow();
  else crestBlow.updateCrestBlow(0, false);
  lines.push(lineOf(`${blow.name}, put back`, crestNow()));
  const before = drawnFrames;
  const now = await watchBlow(lab);
  localStorage.removeItem(SLOW_KEY);
  await lab.reduceMotion(false);
  const frames = drawnFrames - before;
  lines.push(`${lineOf(`${blow.name}, blown`, now)}${watch ? `, drawn by the engine in ${frames} frames` : ''}`);
  return { now, frames };
}

/** A blow's problems: gone by `went`, and by the wind drawn by the engine. */
function judgeBlow(name: string, blown: { now: CrestNow | null; frames: number }, went: 'wind' | 'fade',
  problems: string[]): void {
  const { now, frames } = blown;
  if (now && now.went !== went) problems.push(`the crest blown ${name} went by ${now.went ?? 'nothing'}, not ${went}`);
  if (watch && went === 'wind' && now?.went === 'wind' && frames === 0) {
    problems.push(`the crest blown ${name} by the wind drew no frame by the engine`);
  }
}

/** The wind let on (`on`) or off as the lab has it. */
async function windOn(lab: Lab, on: boolean): Promise<void> {
  await lab.reduceMotion(!on);
  if (on) localStorage.removeItem(SLOW_KEY);
  else localStorage.setItem(SLOW_KEY, LAB_SLOW);
}

/** `lab crest`: the exit's canvas made at High and Low and none at Very low, the crest's first blow on the boot's
 *  canvas, blows at High and Low by the wind, drawn by the engine, the one at Very low and one with reduced motion
 *  faded. */
export async function crestBlows(lab: Lab, options: CrestOptions): Promise<Report> {
  const problems: string[] = [];
  const lines: string[] = [`booted at ${qualityLevel()}`];
  const setting = qualitySetting();
  if (watch) watch.drawn = () => { drawnFrames++; };
  await windOn(lab, true);
  try {
    exitAt('high', lines, problems, false, true);
    exitAt('low', lines, problems, options.canary, true);
    exitAt('verylow', lines, problems, false, false);
    // (the boot's canvas made as the boot makes it, and the crest found as it finds it)
    setQuality('high');
    reads.prepareCrest?.();
    const high = await blowAs(lab, { level: 'high', name: 'at High', boot: true }, lines);
    judgeBlow('at High', high, 'wind', problems);
    const firstTook = lines.find((line) => line.startsWith('at High, put back')) ?? '';
    if (reads.prepareCrest && !firstTook.includes('the boot\'s')) {
      problems.push('the first blow\'s canvas isn\'t the one the boot made at its start (prepareCrest)');
    }
    const again = await blowAs(lab, { level: 'high', name: 'at High again' }, lines);
    judgeBlow('again', again, 'wind', problems);
    const low = await blowAs(lab, { level: 'low', name: 'at Low', slow: options.canary }, lines);
    if (options.canary) lines.push('(the canary: the device marked slow for the Low blow)');
    judgeBlow('at Low', low, 'wind', problems);
    const veryLow = await blowAs(lab, { level: 'verylow', name: 'at Very low' }, lines);
    judgeBlow('at Very low', veryLow, 'fade', problems);
    const still = await blowAs(lab, { level: 'high', name: 'with reduced motion', still: true }, lines);
    judgeBlow('with reduced motion', still, 'fade', problems);
  } finally {
    if (watch) watch.drawn = null;
    setQuality(setting);
    await windOn(lab, false);
  }
  return { text: lines.join('\n'), problems };
}
