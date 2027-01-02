// Graphics quality: the player's setting (auto / high / medium / low / very low, cookie) and the
// level in effect. Auto learns the best frame rate from steady frames at the current level,
// with nine tenths of it the target (from the owner: "auto on any device should always try
// to reach max FPS on any screen", "but we should try to make it run in a higher quality setting, still.... if we
// can"). Held to 50 frames a second, a 120 Hz phone that ran 109 to 117 at its lower levels was raised to Medium
// and left at 62, then 28 as it warmed (trace YJ7A-A409). Auto steps down while frame rate stays under the target,
// judging play alone (no loading frame) and, where its
// GPU's time a frame is known, only a GPU too slow for the target. Each boot or fresh Auto choice,
// once the game is shown, it reads its level's GPU frame for a second and jumps to the highest level the levels'
// measured costs say holds the target (`jumpNow`, `LEVEL_COST`), or at least the level above, each kept once it holds
// its frame rate for a window, else left at its first quick window under the target, one step down (`belowMissed`)
// or back to the settled one, and put off for a few boots (`bootAuto`, `trialMissed`); with no GPU times, a level at a
// time. The level a step down left is tried again after 8 s of play, then after longer waits, and the levels above
// once the window is made smaller (`comeBackNow`, core/autoPace.ts: #1351, "takes too long to settle"). No level is switched while a wave is fought: a step decided then waits
// for the wave's end (`inFight`, `heldNow`), and a level is tried in the village alone. Each level draws its scene at
// a share of the screen's pixels (`sceneShare` in data/quality.ts: all of them at High, half each way at Low and
// Very low), so a step down to Low cuts the resolution with the other work. Every level drew the screen's own pixels (from
// play, "I want to run the game at full phone res, if we need to cut, we need to cut something else, not
// resolution") until a scaled scene read well enough: "autotoggle 100% on high, 75% on medium, 50% at low, and 25%
// at very low... this would solve performance problem on phones" (Very low's quarter then made a half: "25% is too
// much quality loss"). The pause menu's Resolution is that share's Auto by default, or a share the player fixes,
// held at every level and through Auto's steps (`resolutionSetting`): "lets bring back resolution slider we removed
// yesterday.... but have an Auto option, which will be the default, but they could tweak if they want".
import { Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { RUST } from '../engine';
import { G } from '../state';
import { on } from '../events';
import { QUALITY, QUALITY_ORDER, AUTO_QUALITY, LEVEL_COST, type QualityLevel, type QualityPreset, type QualitySetting } from '../data/quality';
import { screenPixels, setBloomShare, setRenderQuality, setShadowInTurns } from './renderer';
import { comeBackTo, freshDip, judgedOver, reached, retryWait, screenShrank } from './autoPace.ts';
import { setParticleShare } from '../fx/particles';
import { setMarksMost } from '../fx/marks';
import { setFlameSteps } from '../world/fire';
import { markBodyShadowsDirty } from '../entities/models/bodyAsOne';

import { readCookie, removeCookie, writeCookie } from './cookies';
import { seededFirstVisit } from '../game/pr1333Tour'; // PR 1333
import { framesUncapped } from './frameLoop';
import { setHeroDetail } from '../entities/models/armor';
import { setRubbleShadows } from '../fx/rubble';
import { setReliefSteps } from './parallax';
import { setGrassSpread, setGrassTufts } from '../world/meadow';
import { setDrapeRounds } from '../entities/models/armor';
import { setShapesPace } from '../engine/shapePictures';
import { setLampQuality } from './lamps';
import { setShadowsOnMove } from '../world/shadowsOnMove';
import { setHdrAllowed } from './hdr';
import { setSkullDetail } from '../world/skull';
import { setSunShadowStill } from '../world/props';
import { setClutterShare, setLeafShare, setFloorPlants } from '../world/culling';
import { setPlainSlipware } from '../world/slipware';
import { setSimpleTrees } from '../world/simpleTrees';
import { setGearGlowByLevel } from './materials';
import { setPartyOutlineByLevel } from '../ui/overlay/partyOutline';

/** how far the moon's shadows' edges blur on the floor (m): at its default a texel, 1.7 to 7 cm by the map's size,
 *  every shadow's edge was hard */
const PENUMBRA = 0.12;

const COOKIE = 'last-stand-quality';
// what Auto settled on, the next session starting there: its level (a budget of pixels after an `@`, which an
// older Auto wrote, `low@518400`, is let go)
const AUTO_COOKIE = 'last-stand-quality-auto';
// the trial of the level above, after one missed: the boots still to skip it and the gap it was given, `skip/gap`
// (trace 9JA7-BSSS: a phone settled on Medium ran High at 26 to 47 frames a second for 6 s every boot)
const TRIAL_COOKIE = 'last-stand-quality-trial';
const kept = (cookie: string): string | null => seededFirstVisit() ? null : readCookie(cookie); // PR 1333
/** the most boots a missed trial skips before the next (a gap doubled at each miss: 1, 2, 4, 8) */
const TRIAL_GAP_MOST = 8;

let setting: QualitySetting = 'auto';
let level: QualityLevel = 'high';
/** the level above the settled one still to be tried this session (`bootAuto`) */
let aboveNext = false;
/** the level Auto settled on while it tries the one above, null once it's kept or left */
let trialFrom: QualityLevel | null = null;
/** the most pixels the scene renders (Infinity: the screen's own); only a harness sets one (`useQuality`) */
let budget = Infinity;

/**
 * The player's advanced graphics settings (#747, "Add Advanced Settings for Greater User Customization", the pause
 * menu's Advanced graphics): each one of a level's settings held to the player's choice whatever the level (Auto's
 * too), or left to it. Only settings a level already switches live without a shader change (a share, a count, a
 * flag a uniform or a mesh's visibility reads), so a choice compiles nothing and shows at once. Kept in the cookie
 * `last-stand-advanced`.
 */
export type AdvancedKey = 'bloomShare' | 'grassSpread' | 'floorPlants' | 'simpleTrees' | 'particles' | 'lampShadows'
  | 'airCells';
const ADVANCED_KEYS: readonly AdvancedKey[] = [
  'bloomShare', 'grassSpread', 'floorPlants', 'simpleTrees', 'particles', 'lampShadows', 'airCells',
];
const ADVANCED_COOKIE = 'last-stand-advanced';
let advanced: Partial<Pick<QualityPreset, AdvancedKey>> = readAdvanced();

/** The advanced settings kept, each a value of its kind (anything else in the cookie passed over). */
function readAdvanced(): Partial<Pick<QualityPreset, AdvancedKey>> {
  try {
    const kept = JSON.parse(readCookie(ADVANCED_COOKIE) ?? '{}') as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of ADVANCED_KEYS) {
      const value = kept[key];
      if (typeof value === typeof QUALITY.high[key]) out[key] = value;
    }
    return out as Partial<Pick<QualityPreset, AdvancedKey>>;
  } catch {
    return {};
  }
}

/** The player's choice for advanced setting `key`, or undefined where it's the level's. */
export const advancedSetting = <K extends AdvancedKey>(key: K): QualityPreset[K] | undefined => advanced[key];

/** Advanced setting `key` held to `value` (undefined: the level's again), kept and put to use at once. */
export function setAdvanced<K extends AdvancedKey>(key: K, value: QualityPreset[K] | undefined): void {
  if (value === undefined) delete advanced[key];
  else advanced = { ...advanced, [key]: value };
  writeCookie(ADVANCED_COOKIE, JSON.stringify(advanced));
  apply(level, budget);
}
let frames = 0, time = 0, settle = 0, aheadTime = 0;
/** the window's frame times up to `longestFrame` (s), and their sum: the quick path's median reads them */
const quick: number[] = [];
let quickTime = 0;
/** the GPU's own times a frame (ms) come back over each path's window, where a timer query gives them
 *  (`noteGpuFrame`): a window under the target with these within the target's frame steps nothing */
const gpuQuick: number[] = [];
const gpuWindow: number[] = [];
/** the frames (s) and the GPU's times (ms) read at this level before the level above is tried (`roomAbove`), and
 *  the GPU's times over the windows at the bottom (`atBottomNow`) */
const aheadFrames: number[] = [];
const gpuAhead: number[] = [];
const gpuBottom: number[] = [];
/** the level a step decided in a fight goes to once the wave is won or the run left (`stepHeld`), null: none */
let held: QualityLevel | null = null;

/**
 * Whether a wave is being fought here: a run's countdown, its wave, a duel (a run's 'cleared' choice and its end are
 * between). Auto switches no level then: it decides, and the step waits for the wave's end (from the owner: "we
 * should never change quality mid-fight"). A switch is another set of pipelines for the engine, and from a
 * contributor's Forest test a level stepped mid-fight asked for some 52 of them at once. Each game's own: a guest's
 * run phase is the host's, as its reports give it. A dev build's harness lets Auto switch any time (its canary).
 */
function inFight(): boolean {
  if (anyTime) return false;
  const run = G.run;
  return G.mode === 'run' && run !== null && (run.phase === 'countdown' || run.phase === 'fighting');
}

/** Whether Auto may look at the hall of heroes' own level: in the village alone (`sampleHallQuality`). */
const inVillage = (): boolean => anyTime || G.mode === 'menu';

/** Whether Auto may try a higher level: in the village, and between a run's waves,
 *  while its choice is up (#1351, from the owner: Auto "may step back up between waves. It must never switch during an
 *  actual fight"). Tried in the village alone, a level stepped down in a wave stayed down till the run was left. A
 *  trial still under way as the next wave's countdown starts ends at the level it left (`autoWaveBegins`), as one
 *  under way as a run begins does (`autoRunBegins`): its frames never run on into the fight. A guest's phase is the
 *  host's, as its reports give it. */
const mayTry = (): boolean => inVillage() || (G.mode === 'run' && G.run?.phase === 'cleared');

/** a harness's canary: Auto switching mid-fight as it did before (`__autoAnyTime`, a dev build's alone) */
let anyTime = false;
if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  (window as unknown as { __autoAnyTime: (on: boolean) => void }).__autoAnyTime = (on) => { anyTime = on; };
}

/** the play (s) still to go before the level a step down left is tried again, Infinity: none to try */
let retryIn = Infinity;
/** the level a step down left, which Auto tries to come back to (`retryWait`), null: none */
let comeBack: QualityLevel | null = null;
/** each level's tries to come back to it this visit, the wait doubled at each (`retryWait` in core/autoPace.ts) */
const retries = new Map<QualityLevel, number>();
/** the play (s) at the level since it was put to use (`freshDip`), and the screen's pixels it was first judged on
 *  (0: none yet; `screenShrank`) */
let heldFor = 0, judgedPixels = 0;
/** the play (s) the screen has had `screenDrop` fewer pixels than the level was judged on */
let shrankFor = 0;
/** the screen's pixels as Auto reads them, a harness's own in its place (`autoScreen`) */
let screenNow: () => number = screenPixels;

/** What a jump measured at a level over a window: the GPU's middle frame (ms), the shown one's (ms), and why no level
 *  above is tried there (`roomAbove`), null: one may be. */
interface Measured {
  from: QualityLevel;
  gpu: number;
  shown: number;
  noRoom: string | null;
}
/** whether the level tried above is a jump's (a miss steps down once from it), and whether a jump missed this visit */
let jumpTrial = false, jumpMissed = false;
/** no GPU times came to measure a jump by this visit: a level at a time, as before the jump */
let noJump = false;

/** Auto's jump put back to none: a boot, Auto chosen again. */
function jumpReset(): void {
  hall = null;
  jumpTrial = jumpMissed = noJump = false;
}

/**
 * The highest level whose GPU frame, estimated from `measured`'s, fits the target's frame with room
 * (`gpuShare` of it, as a window held by its GPU is judged: `gpuHeld`): each level's frame as times Low's
 * (`LEVEL_COST`, at its own share of the screen's pixels where the Resolution is Auto, at the player's share held
 * otherwise). The bottom where none fits. From the owner: "right now it starts on low then takes like 10sec to step
 * up to medium, then 10sec to go high..... can we just calculate from low how much the machine can handle and jump
 * right there ?"
 */
export function jumpTarget(measured: QualityLevel, gpu: number, target = autoTarget()): QualityLevel {
  const ratios = resolution !== 'auto' ? LEVEL_COST.held : RUST.backend === 'webgl2' ? LEVEL_COST.webgl : LEVEL_COST.own;
  const room = AUTO_QUALITY.gpuShare * 1000 / target;
  for (const l of QUALITY_ORDER) if (gpu * ratios[l] / ratios[measured] <= room) return l;
  return QUALITY_ORDER[QUALITY_ORDER.length - 1];
}

/** Jump straight from the measured level, without changing presets to estimate the display rate. */
function jumpNow(): string {
  const measured: Measured = {
    from: level, gpu: median([...gpuAhead]), shown: median([...aheadFrames]) * 1000, noRoom: roomAbove(),
  };
  aboveNext = false;
  aheadFrames.length = gpuAhead.length = 0;
  aheadTime = 0;
  return jumpFrom(measured);
}

/**
 * The jump made: to the level `jumpTarget` picks, from the level measured. Above it, tried as the level above
 * always was (kept once a window holds the target; a miss steps down once, `step`), never where the GPU has no room
 * there (`roomAbove`); below it, only where its frames were under the target, kept as a step down is. What it did,
 * for the trace.
 */
function jumpFrom(m: Measured): string {
  let to = jumpTarget(m.from, m.gpu);
  const said = `the GPU ${m.gpu.toFixed(1)} ms at ${m.from}`;
  const at = QUALITY_ORDER.indexOf(m.from);
  // (down only where its frames were under the target; else up by the estimate, and always at least the level above
  // where there's room, as before the jump: the frames alone judge a level, and an estimate only skips levels. A GPU
  // barely loaded idles its clock and reads its frame dear, and WebGL's timer read a 4070 Ti's 6.9 ms frames at 7.6
  // to 12 where High held, trace P307-C0HE: an estimate that held back the level above would settle lower than the
  // frames would)
  const down = QUALITY_ORDER.indexOf(to) > at && m.shown > 1000 / autoTarget();
  if (!down) to = at === 0 || m.noRoom ? m.from : QUALITY_ORDER[Math.min(QUALITY_ORDER.indexOf(to), at - 1)];
  if (to === m.from) {
    return `${m.from} held (${said})`;
  }
  if (QUALITY_ORDER.indexOf(to) > at) {
    writeAuto(to);
    return `jumped down to ${switchOrHold(to)} (${said})`;
  }
  trialFrom = m.from;
  jumpTrial = true;
  apply(to);
  return `jumping to ${level} (${said}; trying ${level})`;
}

// Best sustained rate and the day observed (fps/day). Learn it where the game is already drawing.
const BEST_COOKIE = 'last-stand-quality-best';
let best = 0;
let bottomWindows = 0, bottomBest = 0;
/** how many windows at the bottom, all under the target, say the screen shows fewer frames than it did */
const BOTTOM_SAYS = 5;

const today = (): number => Math.floor(Date.now() / 86_400_000);

/** A saved rate, else the recorder's display estimate until play supplies a rate. */
export function autoTarget(): number {
  const rate = best || refreshHz;
  return rate > 0 && AUTO_QUALITY.learnBest && !framesUncapped()
    ? AUTO_QUALITY.holdBest * rate : AUTO_QUALITY.minFps;
}

function readBest(): void {
  const [fps, day] = (kept(BEST_COOKIE) ?? '').split('/').map(Number);
  best = fps > 0 && today() - day < AUTO_QUALITY.bestDays ? fps : 0;
}

function keepBest(fps: number): void {
  best = fps;
  writeCookie(BEST_COOKIE, `${fps.toFixed(1)}/${today()}`);
}

/** Only a steady window near the screen's pace sets the target away from the bottom.
 *  A faster display can supersede a saved rate. Never train on a CPU stall or a warm-up. */
function observeBest(fps: number): void {
  if (!AUTO_QUALITY.learnBest || framesUncapped() || !refreshHz) return;
  const rate = Math.min(fps, refreshHz);
  if (rate < refreshHz * AUTO_QUALITY.holdBest) return;
  // A different screen may cap a saved 120 Hz desktop at 60. Don't walk every preset down and
  // back up to rediscover the cap. A GPU doing most of the work cannot establish a lower cap.
  if (rate * AUTO_QUALITY.holdBest > best || (refreshHz < autoTarget() && !gpuBound(gpuQuick, fps))) {
    keepBest(rate);
  }
}

/** At the bottom we can also measure a slower device or a new screen cap. */
function atBottomNow(dt: number): void {
  if (!AUTO_QUALITY.learnBest || framesUncapped() || dt > HITCH) return;
  quick.push(dt);
  quickTime += dt;
  if (quickTime < AUTO_QUALITY.quickWindow) return;
  const fps = 1 / median(quick);
  quick.length = 0;
  quickTime = 0;
  bottomWindows++;
  bottomBest = Math.max(bottomBest, fps);
  if (fps > best) keepBest(fps);
  // (never lowered by frames that are the GPU's own work: a phone's GPU slowed to half its speed shows half the
  // frames at the bottom, and its best lowered to that, the levels above it held the target at 30 frames a second
  // and were kept)
  else if (bottomWindows >= BOTTOM_SAYS && bottomBest < autoTarget() && !gpuBound(gpuBottom, bottomBest)) {
    keepBest(bottomBest);
  }
  if (bottomWindows >= BOTTOM_SAYS) {
    bottomWindows = bottomBest = 0;
    gpuBottom.length = 0;
  }
}

/** The window started again, both paths. */
function restart(): void {
  frames = time = 0;
  quick.length = 0;
  quickTime = 0;
  gpuQuick.length = 0;
  gpuWindow.length = 0;
  aheadFrames.length = gpuAhead.length = 0;
  aheadTime = 0;
  hallAheadFrames.length = hallGpuAhead.length = 0;
  hallAheadTime = 0;
}

/** the most GPU frames a window keeps (its last ones) */
const GPU_KEPT = 600;

/** A frame's GPU time as its timer query gave it (ms), a few frames after it was drawn (ui/perfHud.ts). */
export function noteGpuFrame(ms: number): void {
  if (setting !== 'auto' || !(ms > 0)) return;
  if (tourGpu && performance.now() >= tourGpuFrom) tourGpu.push(ms);
  if (gpuQuick.push(ms) > GPU_KEPT) gpuQuick.shift();
  if (gpuWindow.push(ms) > GPU_KEPT) gpuWindow.shift();
  if (aboveNext && gpuAhead.push(ms) > GPU_KEPT) gpuAhead.shift();
  if (hall && hallGpuAhead.push(ms) > GPU_KEPT) hallGpuAhead.shift();
  if (atBottom() && !trialFrom && gpuBottom.push(ms) > GPU_KEPT) gpuBottom.shift();
}

/** Whether frames shown `fps` a second are the GPU's own work, by its times in `times` (ms): its middle frame over
 *  `gpuRoom` of the shown one. None known: no say. */
function gpuBound(times: number[], fps: number): boolean {
  if (times.length < AUTO_QUALITY.gpuFrames || !(fps > 0)) return false;
  return median([...times]) > AUTO_QUALITY.gpuRoom * 1000 / fps;
}

/** the screen's own frames a second as the game's frames show it (`noteRefresh`), 0: not known */
let refreshHz = 0;

/** The screen's refresh rate as the frames' intervals show it (perf/recorder.ts reads it each second). */
export function noteRefresh(hz: number): void {
  refreshHz = hz > 0 ? hz : 0;
}

/**
 * Why the level above isn't tried, or null where it is: read over `roomWindow` at this level, the device shows
 * fewer frames than its screen's and the GPU's middle frame is over `gpuRoom` of the frame shown, so the frames are
 * the GPU's work already and a level that asks more of it shows fewer. Tried all the same, a trial is a making of
 * that level's pipelines and seconds of its frames: a phone settled on Low tried Medium for 16 s at 20 to 37 ms of
 * GPU a frame, 21 to 34 frames a second, then Low again, then Very low (trace B2ZX-HRG2; from play, "it drops to
 * 25-30 FPS sometimes"). A device at its screen's own rate is tried whatever its GPU's share: a 4070 Ti's 4 ms of a
 * 144 Hz frame is as large a share as the phone's, and High holds there. With no GPU times or no screen's rate
 * known, tried as ever.
 */
function roomAbove(): string | null {
  if (gpuAhead.length < AUTO_QUALITY.gpuFrames || !aheadFrames.length || !(refreshHz > 0)) return null;
  const shown = median([...aheadFrames]) * 1000;
  const gpu = median([...gpuAhead]);
  if (gpu <= AUTO_QUALITY.gpuRoom * shown) return null;
  // At the screen's own rate, a GPU idling its clock (or WebGL2's timer, P307-C0HE) can read over `gpuRoom` and
  // still hold the level above. On WebGPU, once the GPU already fills `gpuShare` of the frame shown (Mac Metal
  // 14.0 ms of a 15.6 ms frame jumping into 30 ms Medium, VQ5X-ZYKW), there is no room above.
  const full = RUST.backend !== 'webgl2' && gpu > AUTO_QUALITY.gpuShare * shown;
  if (!full && shown <= 1000 / (refreshHz * AUTO_QUALITY.holdBest)) return null;
  return `no room above ${level}: the GPU ${gpu.toFixed(1)} ms of a ${shown.toFixed(1)} ms frame, the screen's `
    + `${(1000 / refreshHz).toFixed(1)}`;
}

/** Whether the GPU's frames of a window held the target (its middle frame within `gpuShare` of the target's frame):
 *  then a slow window was the CPU's or the loading's, and no lower level helps. None known: no say. */
function gpuHeld(times: number[]): boolean {
  if (times.length < AUTO_QUALITY.gpuFrames) return false;
  return median([...times]) <= AUTO_QUALITY.gpuShare * 1000 / autoTarget();
}

const isLevel = (v: string | null): v is QualityLevel => v !== null && v in QUALITY;

/**
 * The level Auto starts from where it has settled on none (a first visit, Auto chosen again): Low on every device.
 * High's boot work cannot wait for Auto's later frame samples: an integrated GPU took 27.6 s to reveal the lobby
 * (trace N8DN-CDRW). Low also avoids HDR, MSAA and the animated loading exit at first boot. It climbs as a settled level
 * does: each boot tries the level above and keeps it where it holds (`bootAuto`). A start, not a verdict: what the
 * device holds is still measured.
 */
function autoStart(): QualityLevel {
  return 'low';
}

/** Auto's level from its cookie, `autoStart`'s when there's none. */
function readAuto(): QualityLevel {
  const saved = (kept(AUTO_COOKIE) ?? '').split('@')[0];
  return isLevel(saved) ? saved : autoStart();
}

function writeAuto(l: QualityLevel = level): void {
  writeCookie(AUTO_COOKIE, l);
}

/** The level a boot starts at, read from the cookies alone: the player's setting, else the level Auto settled on. */
function bootLevel(): QualityLevel {
  const saved = kept(COOKIE);
  return isLevel(saved) ? saved : readAuto();
}

/** Whether the level the boot starts at lets HDR show, for a renderer made before `initQuality` (WebGPU's). */
export const hdrAllowedAtBoot = (): boolean => QUALITY[bootLevel()].hdr;
/** The heroes' detail at the level the boot starts at, for what's made before `initQuality` (the hands' sculpts). */
export const heroDetailAtBoot = (): number => QUALITY[bootLevel()].heroDetail;
/** The level the boot starts at, for what's decided before `initQuality` (the crest's blow, ui/crestBlow.ts). */
export const levelAtBoot = (): QualityLevel => bootLevel();

/** The player's Resolution: 'auto' (the level's own share, `sceneShare` in data/quality.ts), or a share of the
 *  screen's pixels each way held at every level. */
export type ResolutionSetting = 'auto' | number;
/** the shares the pause menu offers, as its Resolution had them before the levels took it over (#1256) */
export const RESOLUTIONS = [1, 0.75, 0.5, 0.25] as const;
/** the player's Resolution kept: 'auto' or a share. A cookie of its own: the old one's value (`OLD_RESOLUTION_COOKIE`)
 *  was a fixed share chosen before the levels had shares, and a player kept on it would not know */
const RESOLUTION_COOKIE = 'last-stand-scene-resolution';
/** the Resolution kept before #1256, always a share (1 unless the player had lowered it): let go, so every player
 *  starts at Auto, what the game has drawn since that PR */
const OLD_RESOLUTION_COOKIE = 'last-stand-resolution';
let resolution: ResolutionSetting = 'auto';

/** A Resolution read from text, 'auto' unless it's one of the shares offered. */
function resolutionFrom(text: string | null): ResolutionSetting {
  const share = Number(text);
  return (RESOLUTIONS as readonly number[]).includes(share) ? share : 'auto';
}

/** The player's Resolution: 'auto' or the share held at every level. */
export const resolutionSetting = (): ResolutionSetting => resolution;

/** The scene drawn at `choice` (a share of the screen's pixels each way, else 'auto': the level's), live and kept
 *  for the next visits. Only the scene's targets are sized again: no shader changes. */
export function setResolution(choice: ResolutionSetting): void {
  resolution = resolutionFrom(String(choice));
  writeCookie(RESOLUTION_COOKIE, String(resolution));
  apply(level, budget);
}

/** The share of the screen's pixels each way the scene renders at: the player's Resolution where fixed, else the
 *  level's own (`sceneShare` in data/quality.ts). */
export const sceneShareNow = (): number => shareFor(level, resolution);

const shareFor = (l: QualityLevel, choice: ResolutionSetting): number =>
  choice === 'auto' ? QUALITY[l].sceneShare : choice;

/** Use the same shader settings before the arena exists as when applying the full preset to it. */
function presetFor(l: QualityLevel, choice: ResolutionSetting): QualityPreset {
  return { ...QUALITY[l], ...advanced, sceneShare: shareFor(l, choice) };
}

export function prepareRenderQuality(): void {
  setRenderQuality(presetFor(bootLevel(), resolutionFrom(readCookie(RESOLUTION_COOKIE))));
}

export function initQuality(): void {
  resolution = resolutionFrom(readCookie(RESOLUTION_COOKIE));
  removeCookie(OLD_RESOLUTION_COOKIE);
  const saved = kept(COOKIE);
  setting = saved === 'auto' || isLevel(saved) ? saved : 'auto';
  if (setting === 'auto') bootAuto(readAuto());
  else apply(setting);
}

/**
 * Auto as a boot starts it, at the level it last `settled` on, the level above it tried once the game's frames are
 * the device's (the first frame sampled after the reveal and its warm-ups: the boot, its warm-ups and the loading
 * screen's exit stay the settled level's, Low's plain fade on a phone). A step down is kept for good, so a desktop
 * slowed once (a build, another program on the GPU) stayed a level down from then on: from play, a 4070 Ti on Medium
 * "somehow". Each higher level is kept (and saved) once a window's frames hold the target, then the next is tried
 * until High. A failed trial stops this visit's climb: Auto goes back to
 * the settled level at once and steps on from there as ever. A device that can't hold it spends a settle and a quick
 * window there a boot (about 3 s), the cookie never changed. Exported for a harness (`lab auto`), which can't boot
 * the page again.
 */
export function bootAuto(settled: QualityLevel): void {
  trialFrom = null;
  held = null;
  bottomWindows = bottomBest = 0;
  readBest();
  retryIn = Infinity;
  comeBack = null;
  retries.clear();
  jumpReset();
  aboveNext = settled !== QUALITY_ORDER[0] && trialDue();
  apply(settled);
}

/** The boots a missed trial still skips and the gap it was given (none: `0/0`). */
function readTrial(): { skip: number; gap: number } {
  const [skip, gap] = (kept(TRIAL_COOKIE) ?? '').split('/').map(Number);
  return { skip: skip > 0 ? skip : 0, gap: gap > 0 ? gap : 0 };
}

/** Whether this boot tries the level above: not while a missed trial's boots are being skipped, one counted off. */
function trialDue(): boolean {
  const { skip, gap } = readTrial();
  if (skip === 0) return true;
  writeCookie(TRIAL_COOKIE, `${skip - 1}/${gap}`);
  return false;
}

/** A trial missed: the next skips twice the boots the last did (one the first time), up to `TRIAL_GAP_MOST`. */
function trialMissed(): void {
  const gap = Math.min(Math.max(readTrial().gap * 2, 1), TRIAL_GAP_MOST);
  writeCookie(TRIAL_COOKIE, `${gap}/${gap}`);
}

/** The level above the settled one tried: what it went to, for the trace. */
function tryAbove(): string {
  aboveNext = false;
  trialFrom = level;
  apply(QUALITY_ORDER[QUALITY_ORDER.indexOf(level) - 1]);
  return `trying ${level}`;
}

export const qualitySetting = (): QualitySetting => setting;
export const qualityLevel = (): QualityLevel => level;
/** The most pixels the scene renders (Infinity: the screen's own). */
export const qualityBudget = (): number => budget;

export function setQuality(s: QualitySetting): void {
  setting = s;
  trialFrom = null;
  held = null;
  readBest();
  retryIn = Infinity;
  comeBack = null;
  retries.clear();
  jumpReset();
  aboveNext = false;
  writeCookie(COOKIE, s);
  apply(s === 'auto' ? autoStart() : s);
  // choosing Auto again starts over from Low on every device
  if (s === 'auto') writeAuto();
  aboveNext = s === 'auto' && level !== QUALITY_ORDER[0];
  writeCookie(TRIAL_COOKIE, '0/0');
}

/** Clears saved Auto quality settled level and missed-trial backoff (e.g. when switching WebGPU <-> WebGL2). */
export function resetAutoQualityCookies(): void {
  removeCookie(AUTO_COOKIE);
  removeCookie(TRIAL_COOKIE);
}

/** A level and a budget of pixels put to use for now, the setting and Auto's cookie left as they are: a harness's
 *  (tools/lab `perf` renders as a device Auto settled on does). Whatever applies the setting next undoes it. */
export const useQuality = (l: QualityLevel, most = Infinity): void => apply(l, most);

function apply(l: QualityLevel, most = Infinity): void {
  level = l;
  budget = most;
  // (the level's settings, with the player's advanced choices and Resolution over them)
  const p = presetFor(l, resolution);
  setRenderQuality(p, most);
  if (!hall) setHeroDetail(p.heroDetail);
  const shadow = G.arena.moon.shadow;
  // (the map's size the level's: the engine owns the map itself and sizes it from `mapSize`. three's WebGPU build
  // sized it once, as it was first made: resized, the lit materials kept the old map's binding, trace 4CP9-45EC)
  if (shadow.mapSize.x !== p.shadowMap) shadow.mapSize.set(p.shadowMap, p.shadowMap);
  // (a uniform: as wide on the floor at every map's size)
  shadow.radius = PENUMBRA * shadow.mapSize.x / (shadow.camera.right - shadow.camera.left);
  setRubbleShadows(p.minCasterRadius);
  setReliefSteps(p.relief);
  setGrassSpread(p.grassSpread);
  setGrassTufts(p.grassTufts);
  setLampQuality(p.lampReach, p.lampShadows);
  setShadowsOnMove(p.shadowsOnMove);
  setBloomShare(p.bloomShare);
  setDrapeRounds(p.drapeRounds);
  setHdrAllowed(p.hdr);
  setSkullDetail(p.coarseProps);
  setShadowInTurns(p.shadowInTurns);
  setSunShadowStill(p.stillSunShadow);
  setClutterShare(p.clutter);
  setLeafShare(p.leaves);
  setSimpleTrees(p.simpleTrees);
  setFloorPlants(p.floorPlants);
  setPlainSlipware(p.plainSlipware);
  // (its map made anew at another size, or its casters another set: drawn again)
  G.arena.sunShadowChanged();
  setParticleShare(p.particles);
  setMarksMost(p.marks);
  setShapesPace(p.mapPace);
  setGearGlowByLevel(p.gearGlow);
  setFlameSteps(p.flameSteps, p.flameLite);
  setPartyOutlineByLevel(p.partyOutline);
  for (const p of G.players) applyShadowDetail(p.obj);
  for (const e of G.enemies) if (e.hasRig) applyShadowDetail(e.obj);
  restart();
  settle = AUTO_QUALITY.settle;
  heldFor = judgedPixels = shrankFor = 0;
}

const _s = new Vec3();
/** Small character parts barely show in the shadow map, but each caster is a shadow draw call. */
export function applyShadowDetail(root: Node): void {
  const min = QUALITY[level].minCasterRadius;
  root.updateMatrixWorld(true);
  let changed = false;
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !(m.userData.casts ??= m.castShadow)) return;   // remember the model's own choice
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    m.getWorldScale(_s);
    const next = m.geometry.boundingSphere!.radius * Math.max(_s.x, _s.y, _s.z) >= min;
    if (m.castShadow !== next) {
      m.castShadow = next;
      changed = true;
    }
  });
  if (changed) markBodyShadowsDirty();
}

/**
 * Each frame a warm-up runs behind the lobby or under the fight's loading bar (game/warm.ts `isWarming`), in place of
 * `sampleQuality`: its frames are the warm-up's, not the device's (compiled cold behind the lobby, a return drew 3
 * frames a second, and Auto would have halved the pixels for good). Sampling starts again a settle after.
 */
export function holdQuality(): string | null {
  const stepped = heldNow();
  restart();
  settle = AUTO_QUALITY.settle;
  return stepped;
}

/** The step a fight held put to use, once the wave is won or the run left: what it went to, for the trace. */
function heldNow(): string | null {
  if (held === null || inFight() || setting !== 'auto') return null;
  const to = held;
  held = null;
  if (to !== level) apply(to);
  return `${level} (held from the wave)`;
}

/**
 * A run about to begin (main.ts `beginRun`, before its fight): a trial of the level above
 * still under way is ended at the level it left, which the village drew with, and tried again back in the village
 * (no miss counted). Judged in the fight, a trial missed there would hold the level above till the wave's end. What
 * it went to, for the trace.
 */
export function autoRunBegins(): string | null {
  if (setting !== 'auto' || anyTime) return null;
  const back = trialFrom;
  if (!back) return null;
  aboveNext = true;
  trialFrom = null;
  jumpTrial = jumpMissed = false;
  apply(back);
  return `${level} for the fight`;
}

/**
 * The party continued, the next wave's countdown beginning (`waveContinued`, from game/run.ts `startNextWave` on every
 * game: a guest's on the host's word): a trial of the level above begun between the waves
 * and still under way is ended at the level it left and tried again at the next wave's end or in the village (no miss
 * counted), as `autoRunBegins` ends one as a run begins. What it went to, or null.
 */
export function autoWaveBegins(): string | null {
  return autoRunBegins();
}
on('waveContinued', () => { autoWaveBegins(); });

// The selection room can remain on screen indefinitely on a first visit.
// Measure it separately. Its three staged heroes don't predict a village or a
// fight. Keep the prepared heroes' LOD until the village has judged the trial.
let hall: { base: QualityLevel; target: number; reduced: boolean } | null = null;
const hallAheadFrames: number[] = [];
const hallGpuAhead: number[] = [];
let hallAheadTime = 0;

/** Clear only the step-down accumulators and hold `settle`, keeping the upward startup GPU window intact. */
function holdStepDown(): void {
  frames = time = 0;
  quick.length = 0;
  quickTime = 0;
  gpuQuick.length = 0;
  gpuWindow.length = 0;
  settle = AUTO_QUALITY.settle;
}

export function sampleHallQuality(dt: number, warming = false): string | null {
  if (setting !== 'auto' || !inVillage()) return null;
  if (!hall) {
    hall = { base: level, target: 0, reduced: false };
    return holdQuality();
  }
  // (the tour's level read and its scenes being built at it: `keepHallLevel`)
  if (keptForTour) return holdQuality();
  if (dt > AUTO_QUALITY.longestFrame) return holdQuality();
  // Fast GPU-timed upward preview in the hall (runs even during `settle` or background `warming` so fast GPUs show
  // High heroes within `< 1 s` instead of waiting 3-6 s; never steps down here).
  if (!hall.reduced && level !== QUALITY_ORDER[0] && AUTO_QUALITY.fastJumpWindow > 0) {
    hallAheadFrames.push(dt);
    hallAheadTime += dt;
    if (hallAheadTime >= AUTO_QUALITY.fastJumpWindow && hallGpuAhead.length >= AUTO_QUALITY.gpuFrames) {
      const fps = 1 / median([...hallAheadFrames]);
      const gpu = median([...hallGpuAhead]);
      const rate = Math.max(autoTarget(), refreshHz > 0 ? refreshHz * AUTO_QUALITY.holdBest : 0,
        warming ? 0 : fps * AUTO_QUALITY.holdBest);
      const to = jumpTarget(level, gpu, rate);
      const up = QUALITY_ORDER.indexOf(to) < QUALITY_ORDER.indexOf(level);
      const atScreen = refreshHz > 0 && 1000 / fps <= 1000 / (refreshHz * AUTO_QUALITY.holdBest);
      const hasRoom = gpu <= AUTO_QUALITY.gpuShare * 1000 / rate
        && (warming || atScreen || gpu <= AUTO_QUALITY.gpuRoom * 1000 / fps);
      if (up && hasRoom) {
        if (!hall.target) hall.target = rate;
        const from = level;
        apply(to, budget);
        return `hall preview ${level} from ${from} (GPU ${gpu.toFixed(2)} ms)`;
      }
      hallAheadFrames.length = hallGpuAhead.length = 0;
      hallAheadTime = 0;
    }
  }
  if (warming) {
    holdStepDown();
    return null;
  }
  if (settle > 0) {
    settle -= dt;
    frames = time = 0;
    quick.length = 0;
    quickTime = 0;
    gpuQuick.length = 0;
    gpuWindow.length = 0;
    return null;
  }
  quick.push(dt);
  quickTime += dt;
  if (quickTime < AUTO_QUALITY.roomWindow) return null;
  const fps = 1 / median(quick);
  const gpu = gpuQuick.length >= AUTO_QUALITY.gpuFrames ? median(gpuQuick) : 0;
  restart();
  // No timer, no speculative upgrade. A slow CPU frame or worker reply
  // alone mustn't demote a hero or teach Auto a lower refresh rate.
  if (!gpu) return null;
  if (!hall.target) hall.target = Math.max(autoTarget(), fps * AUTO_QUALITY.holdBest);
  const to = jumpTarget(level, gpu, hall.target);
  const up = QUALITY_ORDER.indexOf(to) < QUALITY_ORDER.indexOf(level);
  if (up) {
    if (hall.reduced || fps < hall.target || gpu > AUTO_QUALITY.gpuRoom * 1000 / fps) return null;
  } else {
    if (to === level || fps >= hall.target) return null;
    hall.reduced = true;
  }
  const from = level;
  apply(to, budget);
  return `hall preview ${level} from ${from} (GPU ${gpu.toFixed(2)} ms)`;
}

/** whether the hall's level is kept as it closes: the village tour is being readied at it */
let keptForTour = false;

/** What's built from here in the hall is for the tour that follows: the hall's own steps held, and the level the tour
 *  reads there (`levelForTour`) kept past the hall (a switch then would compile it all again), on trial once landed. */
export function keepHallLevel(): void { keptForTour = hall !== null; }

/** Resume the village's level and its unfinished Auto measurement with fresh frames. */
export function endHallQuality(): void {
  if (!hall) return;
  const { base, reduced } = hall;
  hall = null;
  if (keptForTour) {
    keptForTour = false;
    if (setting === 'auto' && QUALITY_ORDER.indexOf(level) < QUALITY_ORDER.indexOf(base)) {
      aboveNext = false;
      trialFrom = base;
      jumpTrial = true;
    }
    holdQuality();
    return;
  }
  if (setting === 'auto' && aboveNext && !trialFrom && !comeBack && !jumpMissed && !reduced
    && held === null && inVillage() && QUALITY_ORDER.indexOf(level) < QUALITY_ORDER.indexOf(base)) {
    // closeHall runs before the chosen spare is taken. A different heroDetail would miss its key.
    trialFrom = base;
    jumpTrial = true;
    aboveNext = false;
    holdQuality();
    return;
  }
  if (setting === 'auto' && level !== base) apply(base, budget);
  else holdQuality();
}

/** Whether a frame is the game's loading, not its play, and Auto leaves it out (`holdQuality`): a warm-up behind the
 *  lobby or under the fight's loading bar, anything else under that bar, or a
 *  program compiled at a draw in the frame before (its time three's link, not the device's pace). From play, a 4070
 *  Ti's trial of High was judged on the frames round its fight's loading bar and left (trace P307-C0HE). */
export const loadingFrame = (s: { warming: boolean; readying: boolean; compiled: boolean }): boolean =>
  s.warming || s.readying || s.compiled;

/** Sub-second GPU-timed upward startup jump from Low: lets fast GPUs reach High/Medium in `< 1 s` even during the
 *  initial `settle` or background `warming` (GPU timestamps measure actual GPU render time and never look faster
 *  under CPU warming). Never steps down. */
function fastJumpUp(dt: number, warming: boolean): string | null {
  if (!AUTO_QUALITY.jump || !(AUTO_QUALITY.fastJumpWindow > 0) || !aboveNext || noJump || trialFrom
    || comeBack || jumpMissed || !mayTry()) return null;
  aheadFrames.push(dt);
  aheadTime += dt;
  if (aheadTime < AUTO_QUALITY.fastJumpWindow || gpuAhead.length < AUTO_QUALITY.gpuFrames) return null;
  const gpu = median([...gpuAhead]);
  const rate = Math.max(autoTarget(), refreshHz > 0 ? refreshHz * AUTO_QUALITY.holdBest : 0);
  const to = jumpTarget(level, gpu, rate);
  if (QUALITY_ORDER.indexOf(to) >= QUALITY_ORDER.indexOf(level) || (!warming && roomAbove())) {
    if (warming) {
      aheadFrames.length = gpuAhead.length = 0;
      aheadTime = 0;
    }
    return null;
  }
  aboveNext = false;
  aheadFrames.length = gpuAhead.length = 0;
  aheadTime = 0;
  const from = level;
  trialFrom = from;
  jumpTrial = true;
  apply(to);
  return `jumping to ${level} (the GPU ${gpu.toFixed(1)} ms at ${from}; trying ${level})`;
}

/** Feed the real (unclamped) frame delta each frame while the game is running. Returns Auto's step, if it took one
 *  (`low`), for the performance trace to mark. */
export function sampleQuality(dt: number, warming = false): string | null {
  if (setting !== 'auto') return null;
  // (a step decided in this fight waits for its end, nothing judged meanwhile)
  if (held !== null) return heldNow();
  if (dt > AUTO_QUALITY.longestFrame) return null;   // tab switch, breakpoint: not a performance signal
  if (warming) {
    holdStepDown();
    return fastJumpUp(dt, true);
  }
  if (settle > 0) {
    // let a level change take effect first (the GPU's frames still coming back drawn at the level before), while
    // allowing an initial GPU-timed upward jump from Low within `fastJumpWindow`
    settle -= dt;
    gpuQuick.length = gpuWindow.length = 0;
    const jumped = fastJumpUp(dt, false);
    if (jumped) return jumped;
    // If settle ended without a fast upward jump, clear the settle-period window so normal `roomWindow` reads fresh frames.
    if (settle <= 0) {
      aheadFrames.length = gpuAhead.length = 0;
      aheadTime = 0;
    }
    return null;
  }
  heldFor += dt;
  comeBackNow(dt);
  // A weak device already at the bottom needs its actual rate before judging the first trial.
  if (aboveNext && atBottom() && !best && AUTO_QUALITY.learnBest && !framesUncapped()) {
    atBottomNow(dt);
    return null;
  }
  // (a level tried in the village and between waves: in a wave it waits for the wave's end)
  if (aboveNext && mayTry()) {
    // (a quick window read at this level first: the level above tried only where the GPU has room, `roomAbove`)
    aheadFrames.push(dt);
    aheadTime += dt;
    // (read no longer where no GPU time has come by then: nothing to judge it by)
    const unknown = aheadFrames.length >= 2 * AUTO_QUALITY.gpuFrames && !gpuAhead.length;
    if (unknown || aheadTime >= AUTO_QUALITY.roomWindow) {
      if (AUTO_QUALITY.jump && !noJump) {
        if (gpuAhead.length >= AUTO_QUALITY.gpuFrames) return jumpNow();
        // (no GPU times: no jump this visit, a level at a time as ever)
        noJump = true;
        aheadFrames.length = gpuAhead.length = 0;
        aheadTime = 0;
      }
      const none = roomAbove();
      if (!none) return tryAbove();
      aboveNext = false;
      aheadFrames.length = gpuAhead.length = 0;
      aheadTime = 0;
      return none;
    }
  }
  // (at the bottom: nothing lower to judge; its frame rate is the best there is)
  if (atBottom() && !trialFrom) {
    atBottomNow(dt);
    return null;
  }
  bottomWindows = bottomBest = 0;
  quick.push(dt);
  quickTime += dt;
  // (far below the target, judged by the window's middle frame, which a hitch doesn't move: to Low at once; a device
  // too slow for the 4 s path's frames, over `HITCH` each, stepped never)
  if (quickTime >= AUTO_QUALITY.quickWindow) {
    const fps = 1 / median(quick);
    // (the GPU within its frame: whatever held the frames up, a lower level wouldn't help)
    observeBest(fps);
    const gpuFine = gpuHeld(gpuQuick);
    // (the level above, tried, is left at the first window under the target: judged by the 4 s path, a phone at 26
    // to 47 frames a second there stayed 6 s a boot, trace 9JA7-BSSS)
    if (trialFrom && fps < autoTarget() && !gpuFine) return step(false);
    if (fps < autoTarget() * AUTO_QUALITY.farBelow && !gpuFine) return step(true);
    quick.length = 0;
    quickTime = 0;
    gpuQuick.length = 0;
  }
  // (the 4 s path as it always was: the mean of frames up to `HITCH`, a level a step)
  if (dt > HITCH) return null;
  frames++; time += dt;
  if (time < judgedOver(trialFrom !== null)) return null;
  const fps = frames / time;
  const gpuFine = gpuHeld(gpuWindow);
  restart();
  if (fps < autoTarget() && !gpuFine) return step(false);
  return trialFrom ? keepTrial() : null;
}

/**
 * The way back up, each frame sampled: the level a step down left (`comeBack`) tried again once `retryIn` s of play
 * have passed with nothing tried, each try's wait twice the last's (`retryWait`), till Auto is at it or above it; and
 * the levels above tried where the screen has had `screenDrop` fewer pixels than the level was judged on for
 * `screenHold` s (a window made smaller, moved to a smaller screen).
 */
function comeBackNow(dt: number): void {
  const trying = trialFrom !== null || aboveNext;
  if (comeBack && !trying && reached(level, comeBack)) {
    comeBack = null;
    retryIn = Infinity;
  }
  // (a smaller screen held `screenHold` s, not one a phone's keyboard opened and shut on: the levels above tried)
  const pixels = screenNow();
  if (!judgedPixels) judgedPixels = pixels;
  shrankFor = screenShrank(judgedPixels, pixels) ? shrankFor + dt : 0;
  if (shrankFor >= AUTO_QUALITY.screenHold) {
    judgedPixels = pixels;
    shrankFor = 0;
    if (!trying && level !== QUALITY_ORDER[0]) aboveNext = true;
  }
  if (!comeBack || trying || (retryIn -= dt) > 0) return;
  const tries = (retries.get(comeBack) ?? 0) + 1;
  retries.set(comeBack, tries);
  // (the next try's wait, counted once this one has ended short of the level)
  retryIn = retryWait(tries);
  aboveNext = true;
}

/** The level tried above the settled one kept: it held the target for a window. What it kept, for the trace. */
function keepTrial(): string {
  setHeroDetail(presetFor(level, resolution).heroDetail);
  trialFrom = null;
  writeAuto();
  writeCookie(TRIAL_COOKIE, '0/0');
  // (a level kept a step down from a missed jump: nothing above it is tried again this visit)
  aboveNext = level !== QUALITY_ORDER[0] && !jumpMissed;
  jumpTrial = jumpMissed = false;
  return `${level} kept`;
}

/** a frame the 4 s path leaves out of its mean (s): a hitch, not the device's pace */
const HITCH = 0.25;

/** A step down, every level at once when `far` below the target, kept for the next session; what it went to. */
function step(far: boolean): string {
  // (the GPU's frames at the level that missed: loaded, so its clock is up and the estimate from them holds)
  const missedGpu = gpuQuick.length >= AUTO_QUALITY.gpuFrames ? median([...gpuQuick]) : 0;
  restart();
  if (trialFrom) {
    // (a jump missed: one step down from it, to the highest level below it its own GPU frames say fits, tried as it
    // was where that is still above the level it jumped from; the next trial put off once, nothing above tried
    // again this visit, so it never goes back up)
    const once = jumpTrial ? belowMissed(missedGpu) : trialFrom;
    if (QUALITY_ORDER.indexOf(once) < QUALITY_ORDER.indexOf(trialFrom)) {
      jumpTrial = false;
      jumpMissed = true;
      trialMissed();
      return `${switchOrHold(once)} (a step down from the jump)`;
    }
    // (the level tried above missed: back to the settled one alone, the cookie as it was, the next trial put off)
    const back = trialFrom;
    trialFrom = null;
    if (!jumpMissed) trialMissed();
    jumpTrial = jumpMissed = false;
    aboveNext = false;
    return switchOrHold(back);
  }
  const steps = far ? QUALITY_ORDER.length : 1;
  let to = level;
  for (let i = 0; i < steps && to !== QUALITY_ORDER[QUALITY_ORDER.length - 1]; i++) to = below(to);
  // (decided now, kept for the next session whether or not the fight holds it)
  writeAuto(to);
  // (the level left tried again after a while, and again after twice that each time it's missed or left again: a
  // dip's step comes back within seconds, a device that can't hold it spends a trial's settle and quick window there
  // fewer and fewer times; a level held long before its drop starts its count again)
  if (freshDip(heldFor)) retries.delete(level);
  comeBack = comeBackTo(level, comeBack);
  retryIn = retryWait(retries.get(comeBack) ?? 0);
  return switchOrHold(to);
}

/** The level a missed jump steps down to: the highest below the level missed that its GPU frames (`gpu` ms, 0: none
 *  came) estimate fits, the one just below where none came. */
function belowMissed(gpu: number): QualityLevel {
  const next = below(level);
  if (!(gpu > 0)) return next;
  const fits = jumpTarget(level, gpu);
  return QUALITY_ORDER.indexOf(fits) > QUALITY_ORDER.indexOf(next) ? fits : next;
}

/** Auto's step to `to` put to use now, or in a fight held till its end (`heldNow`): what it went to, for the trace. */
function switchOrHold(to: QualityLevel): string {
  if (!inFight()) {
    apply(to);
    return level;
  }
  held = to;
  return `${to}, held till the wave's end`;
}

/** The middle of `values` (sorted in place). */
function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)];
}

/** Whether Auto has nothing left to lower: the last level (Very low). */
const atBottom = (): boolean => level === QUALITY_ORDER[QUALITY_ORDER.length - 1];

/** The level a step down from `l` goes to (its scene at a smaller share of the screen's pixels: `sceneShare`). */
const below = (l: QualityLevel): QualityLevel => QUALITY_ORDER[QUALITY_ORDER.indexOf(l) + 1];

// The village tour's level. Auto's steps are held while it flies (main.ts): a level switched under the camera showed
// (from a review), and a first visit's Low flew the whole tour. So it is chosen before anything is built for the tour,
// the highest that may hold, and judged by its own frames before the camera leaves.
/** the most frames a second the tour's level must hold, whatever the screen shows: a flight, not a fight, and held to
 *  a 144 Hz screen's 130 a 4070 Ti flew it at Medium */
const TOUR_FPS = 60;
/** how much dearer the flight's dearest views draw than the still view its level is read from (a 4070 Ti at High: 5.2 ms
 *  standing in the square, 5.7 in the flight, 6.4 at its dearest) */
const TOUR_DEARER = 1.25;
/** the share of the tour's room a level read in the hall must keep to for the village not to be read as well: three
 *  heroes in a room don't predict a village, unless the GPU has this much to spare (3.0 ms there where the square is
 *  5.2, the same card) */
const TOUR_SPARE = 0.5;
/** how long a level's frames, or a view just shown, are left to settle before they're read (ms: the first after the
 *  hall or the loading screen read 6.5 ms where the same view reads 1.4) */
const TOUR_SETTLE_MS = 500;
/** the GPU's frames read for the tour (ms; null: none being read), and when they begin to count (the page's clock) */
let tourGpu: number[] | null = null;
let tourGpuFrom = 0;
/** whether the level read left room to spare (`TOUR_SPARE`) */
let tourSure = false;

/** The frames shown from here on read for the tour's level, under the loading bar or in the hall, where Auto's own
 *  windows are held. */
export function watchForTour(): void {
  tourGpu = setting === 'auto' ? [] : null;
  tourGpuFrom = performance.now() + TOUR_SETTLE_MS;
}

/** Whether enough of them have come to judge by (none ever do where the device doesn't time its GPU). */
export const tourRead = (): boolean => (tourGpu?.length ?? 0) >= 3 * AUTO_QUALITY.gpuFrames;

/** Whether the tour's level is to be read where he stands: not where the player chose his own, High has held here
 *  before, or the hall's reading left no doubt of it (one raised in the hall is still on trial). */
export const tourReads = (): boolean =>
  setting === 'auto' && (level !== QUALITY_ORDER[0] || (trialFrom !== null && !tourSure));

/** The frames' lower quartile (ms): warm-ups drawn between the view's own frames read them dear, 4.3 ms where 1.4 to 2.1. */
const lowerQuartile = (times: number[]): number => [...times].sort((a, b) => a - b)[Math.floor(times.length / 4)];

/** The level tour frames of `gpu` ms at `from` say: the highest whose estimate fits, `dearer` its views' share more. */
const tourTarget = (from: QualityLevel, gpu: number, dearer: number): QualityLevel =>
  jumpTarget(from, gpu * dearer, Math.min(autoTarget(), TOUR_FPS));

/**
 * The tour's level by the frames read since `watchForTour`, put to use: the highest that may hold, its own frames read
 * next (`tourLevelHeld`), or the one they were read at or below where that is too dear. Above the settled one it's on
 * trial once the tour has landed, as a jump is. With no GPU times, the settled one. What it did, for the trace.
 */
export function levelForTour(): string | null {
  const times = tourGpu;
  tourGpu = null;
  if (setting !== 'auto' || inFight() || !times) return null;
  if (times.length < AUTO_QUALITY.gpuFrames) return autoRunBegins();
  // (the level they were read at, a trial's too: the trial ended first, High's frames were taken for Low's and a tour
  // raised in the hall flew at Medium)
  const from = level, settled = trialFrom ?? hall?.base ?? level;
  const gpu = lowerQuartile(times);
  // (a level above is an estimate, which errs dear, and is read for itself once it's up; this one is a reading)
  const above = tourTarget(from, gpu, 1), up = QUALITY_ORDER.indexOf(above) < QUALITY_ORDER.indexOf(from);
  const to = up ? above : tourTarget(from, gpu, TOUR_DEARER);
  tourSure = !up && to === from && tourTarget(from, gpu, TOUR_DEARER / TOUR_SPARE) === to;
  trialFrom = held = null;
  aboveNext = jumpTrial = jumpMissed = false;
  if (QUALITY_ORDER.indexOf(to) >= QUALITY_ORDER.indexOf(settled)) {
    if (to !== settled) writeAuto(to);
  } else if (!hall) {
    // (in the hall, its closing puts the level on trial: `endHallQuality`)
    trialFrom = settled;
    jumpTrial = true;
  }
  if (to !== from) apply(to);
  if (up) watchForTour();
  return `tour at ${to}${to === from ? '' : ` from ${from}`} (the GPU ${gpu.toFixed(1)} ms at ${from})`;
}

/** Whether the level raised for the tour holds by its own frames, read while the tour was built at it, or nothing was
 *  raised; false once it's put to another that they say does, for what's built to be made ready at it. */
export function tourLevelHeld(): boolean {
  if (!tourGpu) return true;
  const raised = level;
  if (tourGpu.length >= AUTO_QUALITY.gpuFrames) levelForTour();
  else tourGpu = null;
  return level === raised;
}

/** Whether `tourLevelHeld` would say so now, nothing changed: false while its own frames are still too few. */
export function tourLevelHolds(): boolean {
  if (!tourGpu) return true;
  if (tourGpu.length < AUTO_QUALITY.gpuFrames) return false;
  const gpu = lowerQuartile(tourGpu);
  return tourTarget(level, gpu, 1) === level && tourTarget(level, gpu, TOUR_DEARER) === level;
}

/** The heroes' detail at the level in effect. */
export const levelDetail = (): number => presetFor(level, resolution).heroDetail;

/** The tour over: the heroes built from here at the level's own detail. The hall keeps the one its heroes were built
 *  at (`apply`), and the tour's row with it. */
export function tourLanded(): void {
  if (!hall) setHeroDetail(levelDetail());
}

/** Whether Auto is trying the level above the settled one: its frames are Auto's trial, not the device's pace at its
 *  level, and the performance recorder leaves them out of play (src/perf/recorder.ts). */
export const autoTrying = (): boolean => trialFrom !== null;

/** Whether Auto has stepped as far down as it goes (a harness's: `lab auto`). */
export const autoAtBottom = (): boolean => atBottom();

/** The level Auto would start from at the next boot, as its cookie keeps it (a harness's: `lab auto`). */
export const autoSettled = (): QualityLevel => readAuto();

/** The screen's pixels Auto reads from `pixels`, null: the page's own (a harness's: `lab auto`'s smaller window). */
export function autoScreen(pixels: (() => number) | null): void {
  screenNow = pixels ?? screenPixels;
}

/** The level a step decided in a fight waits to go to, null: none (a harness's: `lab autowave`). */
export const autoHeld = (): QualityLevel | null => held;
