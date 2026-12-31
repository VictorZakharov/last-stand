// `lab levelswitch`: a quality level (and its share of the screen's pixels) switched in play leaves nothing out of
// a frame. From the owner, at the village: "changing from 25% very low to 100% high gives this view for a few
// seconds, starting with plain white, then slowly showing things": the switch's pipelines were compiled aside with
// their draws left out meanwhile, the sky's colour in their place. Each step switches the page from where it stands
// to a level (the scene at its share, `sceneShare` in data/quality.ts: the player's own Resolution is gone), and
// counts, frame by frame, the passes that set a pipeline still compiling (`PIPELINES.unready`: each a draw left
// out) and the pipelines first asked for in play (`PIPELINES.late`), until nothing is compiling and no switch waits.
// The page is booted at the first step's level (`--boot`), so the steps after meet a level cold. `--biome` switches
// in a run on that battleground instead of the village, its first wave's foes come (a contributor's Forest test saw
// Auto's steps mid-fight ask for some 52 pipelines at once).
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import type { BiomeId } from '../../../src/data/biomes';
import { PIPELINES, releaseHeld } from '../../../src/engine/pipelinesAside';
import { RUST, rustSwitching } from '../../../src/engine';
import { type QualityLevel, QUALITY, QUALITY_ORDER } from '../../../src/data/quality';
import { qualityLevel, setQuality } from '../../../src/core/quality';

/** A level the page is switched to, said with the share of the screen's pixels it draws at, as `verylow@25`. */
export interface Stop {
  level: QualityLevel;
}

/** Whether the page is on a dense screen (more than a pixel per css px, a phone's), where a level whose scene is the
 *  screen's size draws one sample a pixel (`samplesOn` in core/renderer.ts): the only screens the engine's drawing
 *  straight onto the screen can be asked on, so the canary's. */
const onDenseScreen = (): boolean => window.devicePixelRatio > 1;

/** said where the canary can't be caught: on a screen of one pixel per css px every level draws four samples a pixel,
 *  and nothing is ever fitted straight onto the screen */
const CANARY_NEEDS_DENSE = 'the canary needs a dense screen, where a level draws one sample a pixel '
  + '(--screen 1280x720@3): on this one nothing is drawn straight onto the screen, fitted at once or not';

/** Quality levels and resolution settings to switch between. */
export interface LevelSwitchOptions {
  /** the stops in turn, the first where the page starts (it was booted at its level) */
  stops?: string[];
  /** Force a shader swap on desktop WebGPU or a premature direct switch on a dense screen. */
  canary?: boolean;
  /** switched in a run on this battleground, its first wave's foes come, not in the village */
  biome?: BiomeId;
  /** each switch also timed by the browser's clock: how long its pipelines took aside, its longest frame (these vary
   *  run to run, so they're said only when asked) */
  timed?: boolean;
  /** Test the fallback backend, where linking a program can block the frame. */
  webgl2?: boolean;
}

/** the most frames a run's step may take (its countdown, its first foes) */
const RUN_WAIT = 600;

/** A run on `biome` set up and its first wave let come, its foes up: where the stops are switched. */
async function inAFight(lab: Lab, biome: BiomeId): Promise<string> {
  if (G.arena.biome !== biome) G.arena.setBiome(biome);
  await lab.setup({});
  lab.letWavesCome();
  const run = G.run!;
  run.timer = 0;
  await lab.until(() => run.phase === 'fighting', RUN_WAIT, 'levelswitch: the countdown never ended');
  const up = (): number => G.enemies.filter((foe) => foe.alive && !foe.ally).length;
  await lab.until(() => up() > 0, RUN_WAIT, 'levelswitch: no foe of the wave came');
  return `in a run on ${biome}, wave ${run.wave} fought, ${up()} foes up`;
}

/** the most frames a switch is given to settle: what it asked for compiled and the switch made */
const SETTLE_MOST = 900;
/** the frames drawn after a switch settles, for the frame's own late asks (a shadow drawn in turns) */
const AFTER_FRAMES = 6;
/** the frames pictured after each switch: the first ones, where the owner saw white */
const PICTURED_FRAMES = [1, 4];

/** What a switch did, frame by frame. */
interface Switched {
  stop: Stop;
  /** the frames until nothing compiled nor waited */
  frames: number;
  /** draws left out, all frames together, and the frames with any */
  leftOut: number;
  framesLeftOut: number;
  /** pipelines first asked for in play */
  late: number;
  /** still waiting after `SETTLE_MOST` frames */
  hung: boolean;
  /** by the browser's clock (ms): from the switch until it drew whole, and its longest frame (the game's step, its
   *  draw and the wait for the browser's next frame) */
  realMs: number;
  longestMs: number;
}

/** The share of the screen's pixels each way `level` draws the scene at (all of them on a commit from before the
 *  levels carried one, as an A/B's other side may be). */
const shareOf = (level: QualityLevel): number => (QUALITY[level] as { sceneShare?: number }).sceneShare ?? 1;

const nameOf = (stop: Stop): string => `${stop.level}@${Math.round(shareOf(stop.level) * 100)}`;

/** `verylow` as a stop. */
function stopOf(text: string): Stop {
  if (text.includes('@')) throw new Error(`a stop is a level alone, its share of the screen the level's (${text})`);
  if (!(QUALITY_ORDER as readonly string[]).includes(text)) throw new Error(`no level "${text}"`);
  return { level: text as QualityLevel };
}

/** whether the engine still compiles a pipeline asked for, or a switch waits on its own */
const waiting = (): boolean => PIPELINES.compiling > 0 || rustSwitching();

/** The page put at `stop` and stepped until it draws whole; what each frame left out on the way. */
async function switchTo(lab: Lab, stop: Stop, pictures: Pictured[] | null, premature = false): Promise<Switched> {
  const late = PIPELINES.late;
  const done: Switched = {
    stop, frames: 0, leftOut: 0, framesLeftOut: 0, late: 0, hung: false, realMs: 0, longestMs: 0,
  };
  const clock = window.__labClock;
  const began = clock.realNow();
  let picturesMs = 0;
  // The dense canary needs a real premature switch. Even with directAside off, PlainSet can
  // prepare the new pipelines safely. Use its immediate boot path only during the setter and
  // keep newly requested pipelines unavailable until the first draw, even on a warm GPU.
  const booting = PIPELINES.booting;
  if (premature) {
    PIPELINES.hold = true;
    PIPELINES.booting = true;
  }
  try {
    if (qualityLevel() !== stop.level) setQuality(stop.level);
  } finally {
    PIPELINES.booting = booting;
  }
  let settled = 0;
  while (settled < AFTER_FRAMES && done.frames < SETTLE_MOST) {
    PIPELINES.unready = 0;
    const frameBegan = done.frames === 0 ? began : clock.realNow();
    await clock.realFrame();
    await lab.step(1);
    done.longestMs = Math.max(done.longestMs, clock.realNow() - frameBegan);
    done.frames++;
    if (PIPELINES.unready > 0) done.framesLeftOut++;
    done.leftOut += PIPELINES.unready;
    if (premature && done.frames === 1) releaseHeld();
    if (pictures && PICTURED_FRAMES.includes(done.frames)) {
      const pictureBegan = clock.realNow();
      pictures.push(await lab.screen(`${nameOf(stop)}: frame ${done.frames} after the switch`,
        [`${PIPELINES.unready} draws left out on it, ${PIPELINES.compiling} pipelines compiling`]));
      // (the picture's own time left out of the switch's)
      picturesMs += clock.realNow() - pictureBegan;
    }
    settled = waiting() ? 0 : settled + 1;
  }
  done.hung = waiting();
  done.late = PIPELINES.late - late;
  done.realMs = clock.realNow() - began - picturesMs;
  return done;
}

const lineOf = (from: Stop, done: Switched, timed: boolean): string =>
  `${nameOf(from)} -> ` +
  `${nameOf(done.stop)}: ${done.leftOut} draws left out over ${done.framesLeftOut} of ${done.frames} frames, ` +
  `${done.late} pipelines ` +
  'first asked for in play' +
  (timed
    ? `; drawn whole after ${Math.round(done.realMs)} ms, its longest frame ${Math.round(done.longestMs)} ms`
    : '');

/** Observe a change of quality level and its effect on rendering. */
export async function measureLevelSwitch(lab: Lab, options: LevelSwitchOptions): Promise<Report> {
  const stops = (options.stops?.length ? options.stops : ['verylow', 'high']).map(stopOf);
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const counts: Record<string, number> = {};
  const drawing = lab.drawing;
  const aside = RUST.tune.directAside;
  const plain = RUST.tune.plainShader;
  // At 1x all levels have the same sample count. A new shader set here is work on the first
  // switch that a repeat won't show. Counting requests is reliable even with a warm driver cache.
  const desktop = !onDenseScreen() && RUST.backend === 'webgpu' && matchMedia('(pointer: fine)').matches;
  let coldSwitch = false;
  lab.drawing = true;
  try {
    if (PIPELINES.waitLeft !== Infinity) return { text: '', problems: ['not in play: the loading screens wait'] };
    if (options.webgl2 && RUST.backend !== 'webgl2') problems.push('expected WebGL2, got ' + RUST.backend);
    if (options.biome) lines.push(await inAFight(lab, options.biome));
    if (stops[0].level !== qualityLevel()) {
      problems.push(`booted at ${qualityLevel()}, not ${stops[0].level}: boot with --boot ${stops[0].level}`);
    }
    // (planted before the first stop is drawn: the engine is left asking for the barest level's making wherever it
    // stands, as before the fix, and fits it at once where a later stop makes the scene the screen's size)
    if (options.canary && !desktop) RUST.tune.directAside = 0;
    // (the first stop is where the page starts: drawn whole, its own switch not judged)
    const start = await switchTo(lab, stops[0], null);
    lines.push(`started at ${nameOf(stops[0])} (${start.frames} frames to draw whole)`);
    let from = stops[0];
    const pictured = options.timed ? null : moments;
    if (!pictured) lines.push('no frame pictured during timing');
    if (options.canary && !desktop && !onDenseScreen()) problems.push(CANARY_NEEDS_DENSE);
    for (const stop of stops.slice(1)) {
      // Force a different set after warm-up so even a boot at Low encounters a cold switch.
      if (options.canary && (desktop || plain === 0)) RUST.tune.plainShader = 2;
      const done = await switchTo(lab, stop, pictured, !!options.canary && !desktop);
      if (qualityLevel() !== stop.level) problems.push(`requested ${stop.level}, got ${qualityLevel()}`);
      if (desktop && done.late > 0) {
        coldSwitch = true;
        if (!options.canary) problems.push(`${from.level} to ${stop.level} requested ${done.late} new pipelines`);
      }
      lines.push(lineOf(from, done, Boolean(options.timed)));
      counts[`${nameOf(from)}->${nameOf(stop)} left out`] = done.leftOut;
      if (done.hung) problems.push(`${nameOf(from)} -> ${nameOf(stop)} still waited after ${done.frames} frames`);
      if (done.leftOut > 0 && (!options.canary || desktop)) {
        problems.push(`${nameOf(from)} -> ${nameOf(stop)} left ${done.leftOut} draws out over ${done.framesLeftOut} `
          + 'frames: a frame was shown with parts of the scene missing');
      }
      from = stop;
    }
    if (options.canary && desktop) {
      if (coldSwitch) lines.push('caught the cold shader switch on desktop');
      else problems.push('missed the cold shader switch on desktop');
    } else if (options.canary) {
      const caught = Object.values(counts).some((leftOut) => leftOut > 0);
      const said = caught ? 'left draws out, as before the fix' : 'and nothing was left out';
      lines.push(`the canary: switching before the first frame's pipelines were ready ${said}`);
      const missed = 'the canary was missed: a premature switch left no draws out';
      if (!caught) problems.push(missed);
    }
  } finally {
    if (options.canary && !desktop && PIPELINES.hold) releaseHeld();
    RUST.tune.directAside = aside;
    RUST.tune.plainShader = plain;
    lab.drawing = drawing;
  }
  return { text: lines.join('\n'), problems, moments, counts };
}
