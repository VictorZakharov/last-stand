// `lab perf`: skills cast in turn as the player casts them, the biome's foes coming at the hero, and every frame timed
// as the game's performance report times it (ui/perfHud.ts, on the browser's clock here: the page's stands still
// within a frame). Each frame is timed whole by the browser's clock, the game drawn and waited out on the GPU. Its
// update is split by stage, its render timed on the CPU, and the GPU timed by pass where the browser times it
// (EXT_disjoint_timer_query_webgl2). Its draws, triangles and particles are counted. Each phase is summed apart:
// standing before the first press, then from each press to the next, the last one to the effects' end. Run it on a
// phone's screen, quality and CPU with `--screen 832x384@3.75 --quality low@518400 --throttle 4`. (The owner's report
// from a phone, #243: frames of 42 to 67 ms after Maelstrom and Glacial Nova, on a canvas of 3120x1440 with the scene
// drawn at 0.52 Mpx.) With `--village`, the lobby's village instead, at an hour (`--hour`): the hero standing on its
// square, then walking, no skill cast (the owner's report, 2026-10-30: 10 to 13 ms of GPU a frame on an RTX 4070 Ti,
// the shadows half of it, where the goal is a steady 144 frames a second).
import { reportHeroWork } from './heroWork';
import { Camera, Geometry, Maths, Mesh, Node, Vec2, Vec3 } from './sceneApi.ts';
import type { Frame, Lab, Report } from './lab';
import type { BiomeId } from '../../../src/data/biomes';
import type { QualityLevel } from '../../../src/data/quality';
import type { WeaponStyle } from '../../../src/loot/loadout';
import type { GpuFrame } from '../../../src/ui/perfHud';
import * as perfHud from '../../../src/ui/perfHud';
import * as quality from '../../../src/core/quality';
import * as renderer from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { delivery } from '../../../src/engine/pkg/bulwark.js';
import { Player } from '../../../src/entities/player';
import { heroDetail } from '../../../src/entities/models/armor';
import { particles, type ParticleSpawn } from '../../../src/fx/particles';
import { PIPELINES, PIPELINES_ASKED } from '../../../src/engine/pipelinesAside';
import { threadMark } from './callbacks';
import { frameForCpu, watchTurnCpu } from './turnCpu';
import { meshesAddedLine } from './meshesAdded';
import { behindFrame, priorityWork } from '../../../src/game/behind';
import { MESHES_ADDED } from '../../../src/engine/slowMeshes';
import { askerOf } from './askers';
import { lateCompiles, programsCompiledInGame } from '../../../src/core/shaders';
import { bindKnown, foesAhead, holdFor, pressing, skillNamed } from './cast';
import { standIn } from './light';
import { on } from '../../../src/events';
import { quantile } from './timing';
import { particleFill } from './particleFill';
import { matrixWalks } from './matrixWalks';
import { programSwitches } from './programSwitches';
import {
  AT_ONCE, FIRST_SET, bufferWritesSoFar, buffersChanged, builtSoFar, uploadsBetween, uploadsSoFar, writesOver,
  type UploadCount,
} from './uploads';
import { materialSwitches } from './materialSwitches';
import { reportRead } from './perfReport';
import { gpuDone } from '../../../src/core/webgpu';
import { inVillage, VILLAGE_SPOT } from './draws';
import { heldHour, holdHour } from '../../../src/game/clock';
import { goTo, villageObject } from '../../../src/game/village';
import { HALL, TERRACE, YARD_DUMMIES, inHall, inYard } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { viewBy } from './villageHallCull';
import { endFlight, flewFrom, flightLegs, flyTo, takeFlight, whereFlown, type Flown, type Leg } from './perfFly';
import { PLANTED, plantOverVillage } from './perfFly';
import { waveCome, waveLine, type WaveCome } from './perfWave';
import { bodyCensus, censusLines } from './bodyRecords';
import type { EnemyId } from '../../../src/data/enemies';
import {
  crowdClosedIn,
  crowdComing,
  crowdPictures,
  foesSeen,
  wholeAndCopy,
  type Coming,
  type Seen,
} from './perfComing';
import { isSwarmCoreFrameActive, SC_OUT_PACKED } from '../../../src/entities/swarmCoreBridge';
import { watchSwaps } from './perfSwaps';
import { watchJitter } from './perfJitter';
import { workerIfAsked } from './workerAsked';
import { countHeroes, heroCensusLines } from './heroCensus';
import { trianglesLines, trianglesSpent } from './trianglesSpent';
import { filmRoundHero } from './perfFilm';
import { hitCanary, hitLines, hitPicture, madeInPlay, madeSince, madeSoFar } from './perfFirstHit';
import { firstShown, shownMaterials, watchAdds, type ShownMaterials } from './shownMaterials';
import { partsSaid } from './rustParts';
import { medianOf, timedRenders } from './gpuTurns';
import { homePhases } from './perfHome';
import { tavernPhases } from './perfTavern';
import { keysRead, readingProblem, storageReadsBetween, storageReadsSoFar, type StorageCount } from './storageReads';

/** three's renderer as a tree before #973 has it (an A/B's other commit): its render, which this tree hasn't got */
type ThreesRender = { render?: (scene: Node, camera: Camera) => unknown };

/** Workload and recording settings for a performance run. */
export interface PerfOptions {
  /** `--foes` of this one kind risen in a block ahead and walking at the hero, timed as they come (`perfComing.ts`) */
  coming?: EnemyId;
  /** with `coming`, the crowd pictured before it walks (`crowdPictures`) */
  pictures?: boolean;
  /** with `pictures`, the foe nearest the hero drawn whole and the nearest crowd copy, each pictured and its
   *  colour read, and nothing timed (`perf --one-foe`) */
  oneFoe?: boolean;
  /** with `coming`: frames round the hero pictured after the timed phase */
  film?: number;
  /** partners walking round the hero (`perfPartners.ts`), a party's or a room's others: 0 to 7 */
  partners?: number;
  /** every partner of this class (`--partners-class`), else the other classes first */
  partnersClass?: string;
  partnersUnseen?: boolean;
  /** the grown heroes in the detail a player's page draws them in, not the coarsest alone (`grownAsPlayed`) */
  finest?: boolean;
  /** the heroes' fewer triangles made by the game's worker before the phases, as in play, and timed */
  detailWorker?: boolean;
  /** with `--partners`, this many frames in a row of them filmed before the phases (`--partners-film`) */
  partnersFilm?: number;
  /** with `--partners`, the whole screen pictured with them drawn whole and on the ladder (`--partners-pictures`) */
  partnersPictures?: boolean;
  /** the engine's pool held to this many bytes a buffer, as a smaller device's limit holds it (`--pool-most`) */
  poolMost?: number;
  biome: BiomeId;
  view: renderer.ViewMode;
  /** the way the hero faces and casts, degrees (0 is +z) */
  facing: number;
  /** where he stands (x, z; the set-up's spot off the dais when not given) */
  at?: [number, number];
  /** the way the hero holds his weapons (as rolled when not given) */
  gear?: WeaponStyle;
  /** `--tune`'s values, set before the set-up (`bodyAsOne.on=0`: each foe drawn piece by piece) */
  tune?: Record<string, number[]>;
  /** the casts made in the lobby, the run abandoned for it: its camera is lower and nearer than a run's */
  lobby?: boolean;
  /** A replay of a hit must actually reach a training dummy. */
  requireHit?: boolean;
  /** after the phases, the biggest draws timed on the GPU, drawn and hidden in turns (`perfParts.ts`) */
  parts?: boolean;
  /** the skills cast in turn: each one's key, behaviour or name */
  casts: string[];
  /** s from one press to the next, and from the last one to the end */
  apart: number;
  after: number;
  /** how many of the biome's commonest foes come at the hero */
  foes: number;
  /** a wave set off and let fill the arena instead, as the run sends it (`perfWave.ts`) */
  wave?: number;
  /** the quality level, and the most pixels the scene renders (none: no budget; no quality: as the page has it) */
  quality?: { level: QualityLevel; pixels?: number };
  /** how many times slower the CPU runs (1: as it is) */
  throttle: number;
  /** each particle spawned this many times (1: as the game spawns them; `particlesTimes.ts`) */
  particles?: number;
  /** the engine's fill budget, times the scene's pixels (none: the game's own) */
  budget?: number;
  /** with `wave`, each of its foes this many times, as many more let stand (`crowdTimes.ts`) */
  crowd?: number;
  /** list every frame */
  frames: boolean;
  /** plant a cost the measure must see */
  canary: boolean;
  /** in the lobby's village instead: standing and walking, no foes, no casts */
  village?: boolean;
  /** Stop after the first two outdoor phases when profiling villagers. */
  square?: boolean;
  threads?: boolean;
  /** with `village`, the hero in his Homestead instead (`perfHome.ts`) */
  home?: boolean;
  tavern?: boolean;
  /** with `village`, each phase's last frame on the GPU by its parts, as the engine times them */
  breakdown?: boolean;
  /** with `village`, the hour it's lit for (the page's own when not given) */
  hour?: number;
  /** with `village`, the view turned right round on the spot three times instead */
  spin?: boolean;
  /** with `village`, the dev tool's free camera flown over it instead (`perfFly.ts`) */
  fly?: boolean;
  /** the device played (lab/node/devices.mjs): its screen drawn here at `gpu` times its pixels */
  device?: Device;
}

/** A device played: its name, what it is, how many times this GPU's work it does a frame, its own screen, and the
 *  page's work a frame its reports read. */
interface Device {
  name: string;
  what: string;
  gpu: number;
  /** how many times its pixels it's drawn here at, where that isn't all of its work, and how many times the GPU's
   *  time read here its frame takes then (node/devices.mjs) */
  drawn?: number;
  readTimes: number;
  screen: { width: number; height: number; ratio: number };
  pageWork: string;
}

/** how far ahead of the hero the aim is (m): Maelstrom roams to it, into the foes coming */
const AIM_AHEAD = 8;
/** the frames timed before the first press, the foes coming, and the canary's frames each way */
const BEFORE_FRAMES = 60;
/** the frames timed as a `--coming` crowd walks at the hero and closes round him */
const COMING_FRAMES = 240;
/** the least share of a `--coming` crowd the median frame must see: of thousands closing round the hero, a few
 *  pushed out past an edge (28 of 2000 on #1149's base) aren't a scene of foes out of view */
const COMING_SEEN = 0.99;
const CANARY_FRAMES = 60;
/** the canary's costs: the hero's update made this much slower a frame (ms), and the scene drawn twice */
const CANARY_MS = 2;
/** the canary is seen when the hero's stage rises by this share of its planted ms at least, and the scene's GPU part
 *  by this many times its own (drawn twice, it read 1.56 times on a desktop: a pass that waits on the page's commands
 *  grows by less than its draws) */
const CANARY_SEEN = 0.8;
const CANARY_GPU = 1.3;
/** the canary's particles this many times as wide, and the least their fill must rise by (4 times, less the points
 *  held at the GPU's largest and those come or gone between the rounds) */
const CANARY_WIDER = 2;
const CANARY_FILL = 2.5;
/** the frames each canary round lets its pools fill again for, from none: a particle is as wide as when it was born,
 *  so the planted round began with a second's smoke spawned unwidened, and its fill read 1.27 times */
const CANARY_REFILL = 60;
/** the update's stages listed for a phase, the slowest first */
const STAGES_LISTED = 5;
/** the village's frames timed standing, and walking (half of them ahead, half to the side) */
const VILLAGE_FRAMES = 120;
/** the frames the hero is given to walk from the square into the hall of heroes, to its dais (from play: "lag when
 *  entering hall of heroes", frames of 875 and 472 ms as he walked in) */
const HALL_FRAMES = 900;
/** the frames a turn right round takes, and the turns timed (from play: "initial spin around in 3rd person causes a
 *  drop to 100 fps or below": what the first turn does that the later ones don't) */
const SPIN_FRAMES = 240;
const SPIN_TURNS = 3;
/** the ways round each read on its own, and the frames the view is left to settle on one */
const SPIN_WAYS = 8;
const SPIN_SETTLE = 15;
const UPLOADERS_SAID = 6;
/** where the hero stands in the hall to look out of its door at the square, how far in from the door (m) (from play,
 *  a perf report "looking at plaza from hall": the render 15 ms of the CPU, 522 draws) */
const OUT_FROM = 7;
/** the slowest frames of a phase listed, each with what it spent */
const SLOWEST_LISTED = 4;

/** A frame timed: the frame by the browser's clock (the page's work and the GPU's in turn), the page's work, its
 *  update and render (ms), each update stage's, and what it drew and held. */
interface Timed {
  frame: number;
  cpu: number;
  update: number;
  render: number;
  stages: Record<string, number>;
  draws: number;
  /** the programs the frame switched between (`programSwitches.ts`) */
  switches: number;
  /** the materials the frame's draws switched between (`materialSwitches.ts`) */
  materials: number;
  /** the objects whose world matrices the frame walked (`matrixWalks.ts`) */
  walked: number;
  /** what the frame sent to the GPU, by the call (`uploads.ts`) */
  uploads: Map<string, UploadCount>;
  /** what the frame's `writeBuffer` calls wrote, by the engine's buffer (`uploads.ts`) */
  buffers: Map<string, UploadCount>;
  /** the buffers and textures the device was asked to make since the frame before ended, by name (`uploads.ts`) */
  built: Map<string, UploadCount>;
  /** the engine's pipelines the frame asked for, and how many were still compiling at its end */
  asked: string[];
  compiling: number;
  /** the scene's buffers changed for the frame, each sent again (`uploads.ts`) */
  changed: { name: string; bytes: number }[];
  triangles: number;
  particles: number;
  work: string;
  /** the slots the engine's rings moved and drew for them, the dead among them (Bulwark's bands of life) */
  moved: number;
  /** the pixels the particles cover, every layer, and the scene's pixels (`particleFill.ts`) */
  fill: number;
  /** the fill had every particle been drawn, and the share drawn to fit the engine's budget */
  whole: number;
  kept: number;
  pixels: number;
  foes: number;
  /** the render's parts by the bridge's clock (ms): the scene placed, the records written, the engine's own */
  renderParts: { place: number; walk: number; engine: number };
  /** what the frame read of the page's storage (`storageReads.ts`) */
  storage: StorageCount;
  /** what the frame made at its first use (`perfFirstHit.ts`) */
  made: string[];
  /** the pipelines first asked for in the frame, each described (`lateCompiles`) */
  late: string[];
  /** where one was: the materials first shown since its phase began (`shownMaterials.ts`), none without one */
  lateShown: string[];
}

/** A phase's frames, and the GPU's frames that came back over it. */
interface Phase {
  name: string;
  frames: Timed[];
  gpu: GpuFrame[];
  /** Frame indices of actual damage events, including separate strikes in the same frame. */
  hits?: number[];
  /** what the foes did meanwhile: each action's name and how many times it began */
  did: Map<string, number>;
  /** with `--partners`: their copies' update, a frame's mean (ms), each copy's and all of theirs */
  partners?: { each: number; all: number; own: number; posed: number };
  /** the pose worker's line for the phase (`poseApartLine`), while it poses the partners */
  apart?: string[];
  /** with `--partners`: the heroes' census of the phase's last frame (`heroCensus.ts`) */
  census?: string[];
  /** with `--partners`: the last frame's triangles by what drew them (`trianglesSpent.ts`) */
  spent?: string[];
  /** with `--breakdown`: the phase's last frame on the GPU by its parts, as the engine times them (`rustParts.ts`) */
  breakdown?: string[];
}

/** the partners walking round the hero while a phase is timed (`--partners`), none solo */
let party: import('./perfPartners').Partners | null = null;

/** A value's median, 90th percentile and most over frames. */
interface Spread {
  median: number;
  p90: number;
  most: number;
}

function spreadOf(values: number[]): Spread {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: quantile(sorted, 0.5), p90: quantile(sorted, 0.9), most: sorted[sorted.length - 1] ?? 0 };
}

const ms = (value: number) => value.toFixed(1);
const spreadWords = (spread: Spread) => `${ms(spread.median)} (90th ${ms(spread.p90)}, most ${ms(spread.most)})`;
const megapixels = (size: Vec2) => ((size.x * size.y) / 1e6).toFixed(2);
const millions = (count: number) => (count >= 1e6 ? `${(count / 1e6).toFixed(2)}M` : `${Math.round(count / 1e3)}k`);

/** Whether this game's perf overlay can be timed by another clock and read frame by frame (a game older than it
 *  can't: an A/B against one says so). */
const timeable = () => ['perfClock', 'lastPerfFrame', 'takeGpuFrames'].every((name) => name in perfHud)
  && 'useQuality' in quality;

/** The browser's next task: a WebGL query's time comes back only once the task that ended it is over (the lab's
 *  frames run in one task, and the GPU read as untimed). */
const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Waits for the GPU to draw what the page sent it: what it draws runs behind the page, and the page's own time leaves
 * it out: its queue's work done (`gpuDone`).
 */
async function waitForGpu(): Promise<void> {
  await gpuDone(G.renderer);
}

/** What the engine's last frame drew: its draws and triangles, the sun's map's with the scene's. three's counts
 *  (`info.render`) are its own, none under the engine. */
function engineDrawn(): { draws: number; triangles: number } {
  const stats = RUST.bridge?.stats;
  if (!stats) return { draws: 0, triangles: 0 };
  return { draws: stats.draws + stats.shadowDraws, triangles: stats.triangles + stats.shadowTriangles };
}

/** The last render's parts by the bridge's clock (`Bridge.stats`: placed, walked, the engine's), none without it. */
function renderPartsNow(): { place: number; walk: number; engine: number } {
  const stats = RUST.bridge?.stats as { placeMs?: number; walkMs?: number; engineMs?: number } | undefined;
  return { place: stats?.placeMs ?? 0, walk: stats?.walkMs ?? 0, engine: stats?.engineMs ?? 0 };
}

let builtBefore: Map<string, UploadCount> | null = null;
/** What the device was asked to make since this was last asked, between two frames too: a worker's reply laid out
 *  there. */
function builtMeanwhile(): Map<string, UploadCount> {
  const before = builtBefore ?? new Map<string, UploadCount>();
  builtBefore = builtSoFar();
  return uploadsBetween(before, builtBefore);
}

/** One frame run and timed by the browser's clock, waited out on the GPU, and what the perf overlay timed of it. */
async function timedFrame(lab: Lab, input: () => Frame, phaseShown: ShownMaterials, label?: string): Promise<Timed> {
  const now = window.__labClock.realNow;
  // (the scene's buffers read before the frame's clock starts, and the read after it taken off the frame: each walks
  // the whole scene, and timed with the frame they were a third of it with the CPU slowed 4 times)
  // A CPU trace needs the work of the game alone. Avoid two full scene traversals per measured frame.
  if (!label) buffersChanged();
  const start = now();
  const switchesBefore = programSwitches();
  const materialsBefore = materialSwitches();
  const walksBefore = matrixWalks();
  const uploadsBefore = uploadsSoFar();
  const buffersBefore = bufferWritesSoFar();
  const storageBefore = storageReadsSoFar();
  const lateFrom = lateCompiles.length, askedFrom = PIPELINES_ASKED.length;
  const madeFrom = madeSoFar();
  // Finish synchronously, before lab.step can yield to Chrome. Leave the lab's scene scans outside.
  let priority = '', longest = 0;
  const previous = priorityWork.read;
  if (label) {
    priorityWork.read = (key, piece, elapsed) => {
      previous?.(key, piece, elapsed);
      if (elapsed <= longest) return;
      priority = `${key}'s priority piece ${piece}`;
      longest = elapsed;
    };
    MESHES_ADDED.clear();
    if (delivery.active) delivery.trace = label;
    threadMark(label, 'start');
    frameForCpu(label);
  }
  try {
    await lab.step(1, input, label ? () => {
      frameForCpu();
      delivery.trace = '';
      threadMark(label, 'end');
    } : undefined);
  } finally {
    if (label) priorityWork.read = previous;
  }
  const work = label ? [
    priority ? `${priority} ${ms(longest)} ms elapsed` : '',
    behindFrame.pieces ? `${behindFrame.slowest} ${ms(behindFrame.longest)} ms elapsed` : '',
    meshesAddedLine(MESHES_ADDED),
  ].filter(Boolean).join(', ') : '';
  const made = madeSince(madeFrom);
  const late = lateCompiles.slice(lateFrom);
  const storage = storageReadsBetween(storageBefore, storageReadsSoFar());
  const readFrom = now();
  const changed = label ? [] : buffersChanged();
  const readFor = now() - readFrom;
  const uploads = uploadsBetween(uploadsBefore, uploadsSoFar());
  const buffers = uploadsBetween(buffersBefore, bufferWritesSoFar());
  const switches = programSwitches() - switchesBefore;
  const materials = materialSwitches() - materialsBefore;
  const walked = matrixWalks() - walksBefore;
  await waitForGpu();
  const frame = now() - start - readFor;
  const built = builtMeanwhile();
  await nextTask();
  await poseApartCaughtUp();
  const timed = perfHud.lastPerfFrame();
  const drawn = engineDrawn();
  const { fill, whole, kept, pixels } = particleFill();
  return {
    frame,
    cpu: timed?.cpu ?? 0,
    update: timed?.upd ?? 0,
    render: timed?.rnd ?? 0,
    stages: { ...(timed?.stages ?? {}) },
    draws: drawn.draws,
    switches,
    materials,
    walked,
    uploads,
    built,
    asked: PIPELINES_ASKED.slice(askedFrom).map(({ kind, what }) => `${kind} ${what}`),
    compiling: PIPELINES.compiling,
    buffers,
    changed,
    triangles: drawn.triangles,
    work,
    particles: particles.glow.count + particles.smoke.count,
    moved: slotsMoved(),
    fill,
    whole,
    kept,
    pixels,
    foes: G.enemies.filter((foe) => foe.alive).length,
    renderParts: renderPartsNow(),
    storage,
    made,
    late,
    // (read after the frame's clock, and only where it asked for one: it walks the whole scene)
    lateShown: late.length ? firstShown(phaseShown, shownMaterials(G.scene)) : [],
  };
}

/** Index the marked game steps independently of how the lab combines or names phases. */
let threadPhases: string[] | undefined;

/** Where in `phase` a pipeline was first asked for, a line each: its frame and what it was (none, none). */
function lateLines(phase: Phase): string[] {
  return phase.frames.flatMap((frame, index) => [
    ...frame.late.map((pipeline) => `${phase.name}: frame ${index} asked for a pipeline first: ${pipeline}`),
    ...frame.lateShown.map((material) => `  first shown since the phase began: ${material}`),
  ]);
}

/** Every foe's action begun since the last frame, counted into `did` by its name (`doing`: what each was at). */
function noteFoeActions(did: Map<string, number>, doing: Map<number, string>): void {
  for (const foe of G.enemies) {
    const name = foe.action?.name ?? '';
    if (name && name !== doing.get(foe.id)) did.set(name, (did.get(name) ?? 0) + 1);
    doing.set(foe.id, name);
  }
}

/** `count` frames timed as a phase, each frame's input from `input`. */
async function timePhase(lab: Lab, name: string, count: number, input: (f: number) => Frame,
  watchHits = false): Promise<Phase> {
  const hits: number[] | undefined = watchHits ? [] : undefined;
  const phase: Phase = { name, frames: [], gpu: [], hits, did: new Map() };
  party?.reset();
  poseApartLine();
  const shown = shownMaterials(G.scene);
  const off = hits && on('dummyHit', () => hits.push(phase.frames.length));
  const doing = new Map<number, string>();
  try {
    for (let f = 0; f < count; f++) {
      const label = threadPhases ? String(threadPhases.push(name) - 1) : undefined;
      phase.frames.push(await timedFrame(lab, () => input(f), shown, label));
      phase.gpu.push(...perfHud.takeGpuFrames());
      noteFoeActions(phase.did, doing);
    }
  } finally {
    off?.();
  }
  if (party) phase.partners = party.spent();
  if (party) phase.apart = poseApartLine();
  if (party) phase.census = heroCensusLines(countHeroes(RUST.bridge?.stats.triangles ?? 0));
  if (party) phase.spent = trianglesLines(trianglesSpent());
  return phase;
}

/** What the foes did while a phase was timed: each action and how many times it began (a boss's attack in the frames,
 *  or not). */
function foesDidLine(phase: Phase): string {
  const did = [...phase.did].map(([name, times]) => `${name} ${times}`).join(', ');
  return `  the foes did: ${did || 'nothing'}`;
}

/** The GPU's frames timed whole (ms), and each part's median over the frames timed in parts, the most first. */
function gpuOf(phase: Phase): { whole: number[]; parts: [string, number][] } {
  const whole = phase.gpu.filter((frame) => !frame.parts || frame.whole).map((frame) => frame.ms);
  const byPart = new Map<string, number[]>();
  for (const frame of phase.gpu) {
    for (const [part, took] of Object.entries(frame.parts ?? {})) {
      if (!byPart.has(part)) byPart.set(part, []);
      byPart.get(part)!.push(took);
    }
  }
  const parts = [...byPart].map(([part, took]): [string, number] => [part, spreadOf(took).median]);
  return { whole, parts: parts.sort((a, b) => b[1] - a[1]) };
}

/** Each update stage's spread over the phase's frames, the slowest (by median) first. */
function stagesOf(phase: Phase): [string, Spread][] {
  const byStage = new Map<string, number[]>();
  for (const frame of phase.frames) {
    for (const [stage, took] of Object.entries(frame.stages)) {
      if (!byStage.has(stage)) byStage.set(stage, []);
      byStage.get(stage)!.push(took);
    }
  }
  const stages = [...byStage].map(([stage, took]): [string, Spread] => [stage, spreadOf(took)]);
  return stages.sort((a, b) => b[1].median - a[1].median || b[1].most - a[1].most);
}

/**
 * What the frame takes beyond the page's work and the GPU's passes, by their medians: the browser's own, as it takes
 * the page's commands to the GPU (each draw and each buffer written checked and passed on by its GPU process). On
 * the 4070 Ti at 10 times wave 36 main's was 8 to 17 ms with 2,366 to 3,887 draws and 585 to 665 buffers written,
 * none with this tree's 929 to 1,032 and 169 to 186: a laptop's 12 fps report left 30 ms of its 83 unaccounted.
 */
function browserLine(phase: Phase, gpuWhole: number[]): string {
  const frame = spreadOf(phase.frames.map((timed) => timed.frame)).median;
  const page = spreadOf(phase.frames.map((timed) => timed.cpu)).median;
  const gpu = spreadOf(gpuWhole).median;
  const rest = frame - page - gpu;
  const words = rest > 0 ? `${ms(rest)} ms` : 'none (the two overlapped)';
  return `  the browser's own, the frame less the page's work and the GPU (medians): ${words}`;
}

/** What a phase's frames read of the page's storage, as words: how many frames read it, and the keys. */
function storageWords(phase: Phase): string {
  const frames = phase.frames.map((frame) => frame.storage);
  const reading = frames.filter((frame) => frame.reads > 0).length;
  return reading ? `in ${reading} of ${frames.length} frames (${keysRead(frames)})` : 'none';
}

/** The storage the canary reads each frame: a hero's save, as the curio spots read every other hero's (#1203). */
const CANARY_STORAGE_KEY = 'last-stand.profile.mage.v1';

/** The canary's storage reads: a phase with a read planted in each frame's input must fail the check. */
async function storageCanary(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  const planted = await timePhase(lab, 'the canary, storage read each frame', CANARY_FRAMES, () => {
    localStorage.getItem(CANARY_STORAGE_KEY);
    return {};
  });
  const caught = readingProblem(planted.name, planted.frames.map((frame) => frame.storage));
  const lines = [`the canary: storage read each frame, ${caught ? 'caught' : 'unseen'}`];
  return { lines, problems: caught ? [] : ['the canary\'s storage read each frame went unseen'] };
}

/** A phase as lines: its frame, the page's work and the GPU's, what it drew, the GPU by pass and the update by
 *  stage. */
/** the pose worker's module where the tree has it (`src/entities/poseApart.ts`: an A/B's other side may not) */
const POSE_APART_MODULE = Object.values(import.meta.glob<typeof import('../../../src/entities/poseApart')>(
  '../../../src/entities/poseApart.ts', { eager: true },
))[0];

/** the frames the pose worker's poses weren't all back by the next (`poseApartCaughtUp`) */
let poseApartLate = 0;

/**
 * The pose worker's poses waited for after a frame is timed, outside it, while it poses the partners: the lab steps
 * the next frame as soon as the GPU is done, and a player's screen waits for its next refresh, which the worker's
 * replies come in. Without the wait the copies were posed in 29% of the frames, each waiting for its last pose. A
 * frame they missed by a 100 waits is counted (`poseApartLate`): the worker slower than the frames.
 */
async function poseApartCaughtUp(): Promise<void> {
  if (!POSE_APART_MODULE?.POSE_APART.on && !POSE_APART_MODULE?.POSE_APART.check) return;
  if (!await POSE_APART_MODULE.poseApartSettled(100)) poseApartLate++;
}

/** What the pose worker did since the count was last read, as a line, while it poses the partners
 *  (on by default, `--tune poseApart.on=0` off): the poses sent, laid on the copies and
 * not fitting, the worker's time a pose, its errors. */
function poseApartLine(): string[] {
  const tuned = POSE_APART_MODULE?.POSE_APART;
  if (!tuned || (!tuned.on && !tuned.check)) return [];
  const count = POSE_APART_MODULE.POSE_APART_CHECK;
  if (tuned.check) {
    const apart =
      count.worst > 0 ? `apart by ${count.worst.toExponential(2)} in ${count.where}` : 'the same to the bit';
    const line = `  the pose worker held to the page: ${count.compared} poses, ${apart}`;
    Object.assign(count, { compared: 0, worst: 0, where: '', firstApart: -1 });
    return [line];
  }
  const line =
    `  the pose worker: ${count.sent} poses sent, ${count.laid} laid on the copies (${ms(count.pageMs)} in all), ` +
    `${count.unfit} not fitting, ${poseApartLate} frames late, ` +
    `${count.misnamed ? `the nodes apart (${count.misnamed}), ` : ''}${count.errors.length} errors` +
    `${count.errors.length ? `: ${count.errors[0].split('\n')[0]}` : ''}`;
  Object.assign(count, { sent: 0, laid: 0, unfit: 0, pageMs: 0, errors: [] });
  poseApartLate = 0;
  return [line];
}

/** With `--partners`: what the partners cost, posed apart, the heroes' census and the triangles by owner. */
function partyLines(phase: Phase): string[] {
  const census = [...phase.apart ?? [], ...phase.census ?? [], ...phase.spent ?? []];
  return phase.partners ? [partnersLine(phase.partners), ...census] : census;
}

/** What the partners' copies took of the update, a frame's mean. */
function partnersLine(spent: { each: number; all: number; own: number; posed: number }): string {
  const posed = `each posed in ${Math.round(spent.posed * 100)}% of the frames`;
  return `  the partners' copies' update: ${ms(spent.all)} a frame, ${ms(spent.each)} each (${posed}); `
    + `the hero's own ${ms(spent.own)}`;
}

function phaseLines(phase: Phase, device?: Device): string[] {
  const of = (pick: (frame: Timed) => number) => spreadOf(phase.frames.map(pick));
  const most = (pick: (frame: Timed) => number) => Math.max(...phase.frames.map(pick));
  const gpu = gpuOf(phase);
  const gpuWords = gpu.whole.length ? `the GPU ${spreadWords(spreadOf(gpu.whole))}` : 'the GPU untimed';
  const lines = [
    `${phase.name}: ${phase.frames.length} frames, up to ${most((frame) => frame.foes)} foes and `
      + `${most((frame) => frame.particles)} particles (most ${most((frame) => frame.moved)} slots moved)`,
    `  the frame ${spreadWords(of((frame) => frame.frame))} ms, the page's work and the GPU's in turn`,
    `  the page's work ${spreadWords(of((frame) => frame.cpu))}: the update ${ms(of((frame) => frame.update).median)},`
      + ` the render ${ms(of((frame) => frame.render).median)}; ${gpuWords}`,
    ...(gpu.whole.length ? [browserLine(phase, gpu.whole)] : []),
    `  the render's parts (medians): the scene placed ${ms(of((frame) => frame.renderParts.place).median)}, `
      + `its records written ${ms(of((frame) => frame.renderParts.walk).median)}, `
      + `the engine's own ${ms(of((frame) => frame.renderParts.engine).median)}`,
    ...(device ? [deviceLine(device, gpu.whole)] : []),
    ...(phase.partners ? partyLines(phase) : []),
    `  draws ${Math.round(of(frame => frame.draws).median)} (most ${most(frame => frame.draws)}), programs ` +
      `switched ${Math.round(of(frame => frame.switches).median)} (most ${most(frame => frame.switches)}), ` +
      `materials switched ${Math.round(of(frame => frame.materials).median)}, ` +
      `objects walked ${Math.round(of(frame => frame.walked).median)}, ` +
      `triangles ${millions(of(frame => frame.triangles).median)} (most ${millions(most(frame => frame.triangles))})`,
  ];
  lines.push(`  sent to the GPU a frame (mean): ${uploadsWords(phase)}`);
  lines.push(`  the engine's buffers written most a frame (mean): ${bufferWords(phase)}`);
  if (!threadPhases) lines.push(`  the buffers changed most often: ${changedWords(phase)}`);
  lines.push(`  storage read: ${storageWords(phase)}`);
  lines.push(...(phase.breakdown ?? []));
  const fill = of((frame) => frame.fill);
  const pixels = phase.frames[0]?.pixels ?? 1;
  const times = (value: number) => (value / pixels).toFixed(1);
  lines.push(`  the particles' fill ${millions(fill.median)} pixels a frame (90th ${millions(fill.p90)}, most `
    + `${millions(fill.most)}): ${times(fill.median)} times the scene's (most ${times(fill.most)})`);
  const kept = of((frame) => frame.kept);
  if (kept.median < 1 || phase.frames.some((frame) => frame.kept < 1)) {
    const whole = of((frame) => frame.whole);
    lines.push(`  past the fill's budget: ${Math.round(kept.median * 100)}% of them drawn (least `
      + `${Math.round(Math.min(...phase.frames.map((frame) => frame.kept)) * 100)}%), every one drawn would fill `
      + `${times(whole.median)} times the scene's (most ${times(whole.most)})`);
  }
  if (gpu.parts.length) {
    const parts = gpu.parts.map(([part, took]) => `${part} ${took.toFixed(2)}`);
    lines.push(`  the GPU by part (median ms): ${parts.join(', ')}`);
  }
  const stages = stagesOf(phase).slice(0, STAGES_LISTED).map(([stage, spread]) => `${stage} ${spreadWords(spread)}`);
  lines.push(`  the update by stage: ${stages.join(', ')}`);
  if (phase.name.startsWith('same view, ')) {
    lines.push(`  effects stage ${spreadWords(of(frame => frame.stages.effects ?? 0))} ms, `
      + `first frame ${ms(phase.frames[0].frame)} ms`);
  }
  lines.push(`  the slowest frames: ${slowestFrames(phase).join('; ')}`);
  return lines;
}

/** What a phase's frames sent to the GPU, a frame's mean by call, the most bytes first: `bufferSubData 41 KB in 12
 *  calls; ...`, and the share of its frames that sent anything. */
function uploadsWords(phase: Phase): string {
  const sums = new Map<string, UploadCount>();
  let sending = 0;
  for (const frame of phase.frames) {
    if (frame.uploads.size > 0) sending++;
    for (const [name, { calls, bytes }] of frame.uploads) {
      const sum = sums.get(name) ?? { calls: 0, bytes: 0 };
      sum.calls += calls;
      sum.bytes += bytes;
      sums.set(name, sum);
    }
  }
  const frames = Math.max(1, phase.frames.length);
  const sorted = [...sums].sort((a, b) => b[1].bytes - a[1].bytes);
  const each = sorted.map(([name, { calls, bytes }]) => {
    const kilobytes = (bytes / frames / 1024).toFixed(1);
    return `${name} ${kilobytes} KB in ${(calls / frames).toFixed(1)} calls`;
  });
  const share = `${Math.round((sending / frames) * 100)}% of its frames sent any`;
  return each.length ? `${each.join('; ')} (${share})` : 'nothing';
}

/** the engine's buffers listed by what's written to them */
const BUFFERS_LISTED = 8;

/** The engine's buffers a phase's frames wrote most, each its mean bytes and calls a frame: `skins 2400.0 KB in
 *  63.0 calls; ...`. */
function bufferWords(phase: Phase): string {
  const sums = new Map<string, UploadCount>();
  for (const frame of phase.frames) {
    for (const [name, { calls, bytes }] of frame.buffers) {
      const sum = sums.get(name) ?? { calls: 0, bytes: 0 };
      sum.calls += calls;
      sum.bytes += bytes;
      sums.set(name, sum);
    }
  }
  const frames = Math.max(1, phase.frames.length);
  const sorted = [...sums].sort((a, b) => b[1].bytes - a[1].bytes);
  const each = sorted.slice(0, BUFFERS_LISTED).map(([name, { calls, bytes }]) => {
    const kilobytes = (bytes / frames / 1024).toFixed(1);
    return `${name} ${kilobytes} KB in ${(calls / frames).toFixed(1)} calls`;
  });
  return each.length ? each.join('; ') : 'nothing';
}

/** the buffers changed listed */
const CHANGED_LISTED = 8;

/** The buffers a phase's frames changed, by how many frames changed each and its bytes: `crowd imp instanceMatrix
 *  (12 KB) in 100% of the frames; ...`. */
function changedWords(phase: Phase): string {
  const byName = new Map<string, { frames: number; bytes: number }>();
  for (const frame of phase.frames) {
    for (const { name, bytes } of frame.changed) {
      const seen = byName.get(name) ?? { frames: 0, bytes };
      seen.frames++;
      byName.set(name, seen);
    }
  }
  const frames = Math.max(1, phase.frames.length);
  const sorted = [...byName].sort((a, b) => b[1].frames * b[1].bytes - a[1].frames * a[1].bytes);
  const listed = sorted.slice(0, CHANGED_LISTED).map(([name, { frames: changedIn, bytes }]) => {
    return `${name} (${(bytes / 1024).toFixed(1)} KB) in ${Math.round((changedIn / frames) * 100)}% of the frames`;
  });
  return listed.length ? listed.join('; ') : 'none';
}

/** A phase's slowest frames by the browser's clock, each with its page's work and its slowest stages. */
function slowestFrames(phase: Phase): string[] {
  const indexed = phase.frames.map((frame, f) => ({ frame, f }));
  indexed.sort((a, b) => b.frame.frame - a.frame.frame);
  return indexed.slice(0, SLOWEST_LISTED).map(({ frame, f }) => {
    const stages = Object.entries(frame.stages).sort((a, b) => b[1] - a[1]).slice(0, 2);
    const top = stages.map(([stage, took]) => `${stage} ${ms(took)}`).join(', ');
    const heavy = heavyWords(frame);
    return `${f}: ${ms(frame.frame)} (the page's ${ms(frame.cpu)}: ${ms(frame.update)} + ${ms(frame.render)}, ${
      top}${heavy})`;
  });
}

/** the least a frame made or sent for it to be said among the slowest (bytes) */
const HEAVY = 1 << 20;

/** What a frame had the device make and sent it, where it's much: what stalls it on the GPU, not the page. */
function heavyWords(frame: Timed): string {
  const heavy = [...frame.built, ...frame.uploads].filter(([name, { bytes }]) => bytes >= HEAVY
    || name.startsWith(AT_ONCE) || name.startsWith(FIRST_SET));
  heavy.sort((a, b) => b[1].bytes - a[1].bytes);
  const words = heavy.slice(0, 5)
    .map(([name, { calls, bytes }]) => `${name} ${(bytes / HEAVY).toFixed(1)} MB in ${calls}`);
  if (frame.compiling) words.push(`${frame.compiling} pipelines compiling`);
  words.push(...frame.asked.slice(0, 3).map((what) => `asked for ${what.slice(0, 160)}`));
  return words.map((word) => `; ${word}`).join('');
}

/**
 * The frame a device would take: the GPU's (`gpuWhole`, its frames timed here at the device's work), as its page's
 * work runs beside it there and its reports read it shorter (lab/node/devices.mjs).
 */
function deviceLine(device: Device, gpuWhole: number[]): string {
  if (!gpuWhole.length) return `  as the ${device.name}: unknown, the GPU untimed`;
  const gpu = spreadOf(gpuWhole.map((time) => time * device.readTimes));
  const fps = Math.round(1000 / gpu.median);
  return `  as the ${device.name}: the frame ${ms(gpu.median)} ms (90th ${ms(gpu.p90)}), ${fps} fps, its GPU's (the `
    + `page's work beside it, ${device.pageWork} in its reports)`;
}

/** The device a command plays, as a line. */
function deviceTitle(device: Device): string {
  const { width, height, ratio } = device.screen;
  const rest = device.drawn ? `, the time read taken ${device.readTimes.toFixed(1)} times for the rest of it` : '';
  return (
    `played as the ${device.name}, ${device.what}: its screen ${width}x${height} at ${ratio}, drawn here at ` +
    `${device.drawn ?? device.gpu} times its pixels as its GPU does ${device.gpu} times this one's work a frame${rest}`
  );
}

/** Every frame of a phase as a line. */
function frameLines(phase: Phase): string[] {
  return phase.frames.map((frame, f) => {
    const { place, walk, engine } = frame.renderParts;
    const stages = Object.entries(frame.stages).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const top = stages.map(([stage, took]) => `${stage} ${ms(took)}`).join(', ');
    return `    ${phase.name} ${f}: ${ms(frame.frame)} ms, the page's ${ms(frame.cpu)} (${ms(frame.update)} + `
      + `${ms(frame.render)}: ${top}), ${frame.draws} draws, ${millions(frame.triangles)} triangles, `
      + `${frame.particles} particles, place ${ms(place)}, records ${ms(walk)}, engine ${ms(engine)}`
      + (frame.work ? ', ' + frame.work : '');
  });
}

/** What the screen and the quality draw: the canvas's pixels, the scene's, the level, its budget and the hero's
 *  detail. */
function screenLine(): string {
  const canvas = G.renderer.getDrawingBufferSize(new Vec2());
  const scene = renderer.sceneSize(new Vec2());
  const budget = Number.isFinite(quality.qualityBudget()) ? ` at most ${megapixels(new Vec2(
    quality.qualityBudget(), 1))} Mpx` : '';
  return `the canvas ${canvas.x}x${canvas.y} (${megapixels(canvas)} Mpx) at ${G.renderer.getPixelRatio()}, the scene `
    + `${scene.x}x${scene.y} (${megapixels(scene)} Mpx) at ${renderer.sceneRatio().toFixed(2)}; quality `
    + `${quality.qualityLevel()}${budget}, the hero built at ${heroDetail()} of his detail`;
}

/** Each hero's update made `CANARY_MS` slower, the scene drawn twice and the particles `CANARY_WIDER` times as wide;
 *  returns what puts them back. */
function plantCost(): () => void {
  const update = Player.prototype.update;
  const now = window.__labClock.realNow;
  Player.prototype.update = function slowed(this: Player, dt: number): void {
    const until = now() + CANARY_MS;
    while (now() < until) {
      // (the planted cost: the measure must see it)
    }
    update.call(this, dt);
  };
  // (three's render drawn twice, where the tree has a renderer of three's: an A/B's older commit)
  const gl = G.renderer as unknown as ThreesRender;
  const render = gl.render;
  if (render) {
    gl.render = (scene, camera) => {
      if (scene === G.scene) render.call(gl, scene, camera);
      render.call(gl, scene, camera);
    };
  }
  // (each particle spawned `CANARY_WIDER` times as wide: the engine moves and sizes them on the GPU)
  const pools = [particles.glow, particles.smoke];
  const spawns = pools.map((pool) => pool.spawn);
  for (const pool of pools) {
    const own = pool.spawn.bind(pool);
    pool.spawn = (spawn: ParticleSpawn) => {
      const size = (spawn.size ?? 0.3) * CANARY_WIDER;
      own({ ...spawn, size, sizeEnd: (spawn.sizeEnd ?? spawn.size ?? 0.3) * CANARY_WIDER });
    };
  }
  return () => {
    Player.prototype.update = update;
    if (render) gl.render = render;
    pools.forEach((pool, i) => {
      pool.spawn = spawns[i];
    });
  };
}

/** The slots the engine's rings moved for both pools (none on an A/B's older side, its pools moved on the page). */
function slotsMoved(): number {
  return [particles.glow, particles.smoke].reduce((sum, pool) => sum + (pool.moved ?? 0), 0);
}

/** The particle pools let go and `CANARY_REFILL` frames stepped, aimed at `aim`: each canary round's particles all
 *  born in it, alike. */
async function refilled(lab: Lab, aim: Vec3): Promise<void> {
  particles.glow.clear();
  particles.smoke.clear();
  await lab.step(CANARY_REFILL, () => ({ aim }));
}

/** The canary: frames as they are, then with the costs planted; its lines, and a problem for a cost unseen. */
async function canaryRound(lab: Lab, aim: Vec3): Promise<{ lines: string[]; problems: string[] }> {
  await refilled(lab, aim);
  const plain = await timePhase(lab, 'the canary, as it is', CANARY_FRAMES, () => ({ aim }));
  const unplant = plantCost();
  let planted: Phase;
  try {
    await refilled(lab, aim);
    planted = await timePhase(lab, 'the canary, planted', CANARY_FRAMES, () => ({ aim }));
  } finally {
    unplant();
  }
  const heroStage = (phase: Phase) => stagesOf(phase).find(([stage]) => stage === 'player')?.[1].median ?? 0;
  const scenePart = (phase: Phase) => gpuOf(phase).parts.find(([part]) => part === 'scene')?.[1] ?? 0;
  const rose = heroStage(planted) - heroStage(plain);
  const lines = [
    `the canary: the hero's update ${ms(CANARY_MS)} ms slower, the hero's stage up ${ms(rose)} ms`,
  ];
  const problems: string[] = [];
  if (rose < CANARY_MS * CANARY_SEEN) {
    problems.push(`the canary's ${ms(CANARY_MS)} ms in the hero's update read as ${ms(rose)}`);
  }
  const fillOf = (phase: Phase) => spreadOf(phase.frames.map((frame) => frame.fill)).median;
  const wider = fillOf(plain) > 0 ? fillOf(planted) / fillOf(plain) : 0;
  const aliveOf = (phase: Phase) => spreadOf(phase.frames.map((frame) => frame.particles)).median;
  lines.push(
    `the canary: the particles ${CANARY_WIDER} times as wide, their fill ${wider.toFixed(2)} times its own`
      + ` (${millions(fillOf(plain))} of ${aliveOf(plain)} particles, then ${millions(fillOf(planted))}`
      + ` of ${aliveOf(planted)})`,
  );
  if (wider < CANARY_FILL) {
    problems.push(`the canary's particles ${CANARY_WIDER} times as wide filled ${wider.toFixed(2)} times as much`);
  }
  if (scenePart(plain) > 0) {
    const times = scenePart(planted) / scenePart(plain);
    lines.push(`the canary: the scene drawn twice, its GPU part ${times.toFixed(2)} times its own`);
    if (times < CANARY_GPU) problems.push(`the canary's scene drawn twice read as ${times.toFixed(2)} times its own`);
  }
  return { lines, problems };
}

/** The casts in turn, each a phase from its press, after a phase standing; with whether each cast. */
async function castPhases(lab: Lab, options: PerfOptions, aim: Vec3): Promise<{ phases: Phase[];
  uncast: string[]; }> {
  const hero = G.player;
  const frameTime = window.__labClock.frame / 1000;
  const phases = [await timePhase(lab, 'standing', BEFORE_FRAMES, () => ({ aim }))];
  const uncast: string[] = [];
  for (const [i, wanted] of options.casts.entries()) {
    const { key, def } = skillNamed(wanted);
    const held = Math.max(1, Math.round(holdFor(def) / frameTime));
    const span = i === options.casts.length - 1 ? options.after : options.apart;
    hero.energy = hero.stats.maxEnergy;
    const at = (i * options.apart).toFixed(1);
    // (a channel leaves no cooldown: it was cast if it was ever channelled, as `cast` judges it; by the cooldown
    // alone, Void Lance held for its 3 s read "pressed and never cast")
    let cast = false;
    const phase = await timePhase(lab, `${def.name}, from its press at ${at} s`, Math.round(span / frameTime),
      (f) => {
        cast ||= Boolean(hero.channel) || Boolean(hero.casting);
        return pressing(key, aim, f < held);
      }, options.lobby);
    if (!cast && !hero.cooldowns.has(def.impl)) uncast.push(def.name);
    phases.push(phase);
  }
  return { phases, uncast };
}

/** A `--coming` crowd timed as it walks at the hero, with how many of it the camera saw: the least in a frame and the
 *  median. Under `COMING_SEEN` of it seen in the median frame is a problem: not the crowd in view it says it is. */
async function comingPhase(lab: Lab, crowd: Coming, kind: EnemyId, lines: string[],
  problems: string[]): Promise<Phase> {
  const seen: number[] = [];
  const alive: number[] = [];
  const packed: number[] = [];
  let kept = 0;
  const swaps = watchSwaps(crowd.foes);
  const jitter = watchJitter(crowd.foes);
  let first: Seen | null = null;
  const phase = await timePhase(lab, `${crowd.foes.length} ${kind}s coming`, COMING_FRAMES, () => {
    const count = foesSeen(crowd.foes);
    first ??= count;
    seen.push(count.seen);
    alive.push(count.alive);
    if (isSwarmCoreFrameActive()) kept++;
    swaps.frame();
    jitter.frame();
    packed.push(crowd.foes.filter((foe) => (foe.swarmOutFlags & SC_OUT_PACKED) !== 0).length);
    return {};
  });
  const seenMedian = quantile(seen.toSorted((a, b) => a - b), 0.5);
  const aliveMedian = quantile(alive.toSorted((a, b) => a - b), 0.5);
  lines.push(`in the camera's view: ${Math.min(...seen)} at least, ${seenMedian} in the median frame, of `
    + `${aliveMedian} alive, the top view's zoom ${crowd.zoom.toFixed(2)} (1: the game's own)`);
  if (first) lines.push(`  the first frame's unseen, past each edge: ${edgesPast(first)}`);
  // which code stepped the crowd: the kept swarm (#1154's SwarmCore, Bulwark's SwarmKept since) or the page's
  const packedMedian = quantile(packed.toSorted((a, b) => a - b), 0.5);
  lines.push(`the kept swarm stepped the crowd in ${kept} of ${seen.length} frames, ${packedMedian} foes packed `
    + 'by it in the median frame');
  lines.push(...swaps.lines(), ...jitter.lines());
  if (seenMedian < aliveMedian * COMING_SEEN)
    problems.push(`the crowd was not all in view: ${seenMedian} of ${aliveMedian}`);
  return phase;
}

/** How many foes a frame left past each of the view's edges. */
function edgesPast(seen: Seen): string {
  const { left, right, top, bottom } = seen.past;
  return `left ${left}, right ${right}, top ${top}, bottom ${bottom}`;
}

/** The hero standing in the village, then walking ahead and to his side, each a phase; with `breakdown`, each
 *  phase's last frame broken down on the GPU after it. */
async function villagePhases(lab: Lab, breakdown: boolean, square = false): Promise<Phase[]> {
  const half = VILLAGE_FRAMES / 2;
  const phases = [
    await brokenDown(await timePhase(lab, 'standing', VILLAGE_FRAMES, () => ({})), breakdown),
    await brokenDown(await timePhase(lab, 'walking', VILLAGE_FRAMES, (f) => ({ keys: f < half ? ['w'] : ['a'] })),
      breakdown),
  ];
  if (square) return phases;
  return [
    ...phases,
    await brokenDown(await intoTheHall(lab), breakdown),
    // (stood at the dais, the other heroes before him: the hall's own frame, the walk's frames left out)
    await brokenDown(await timePhase(lab, 'in the hall', VILLAGE_FRAMES, () => ({})), breakdown),
    await brokenDown(await lookingOut(lab), breakdown),
  ];
}

/** how many times the phase's last frame is drawn again, nothing stepped, each timed whole by the engine's clock */
const REDRAWN = 16;

/** A phase with its last frame broken down on the GPU (`--breakdown`), against the phase's median GPU frame, and
 *  that frame drawn again whole with nothing stepped: what the GPU's frame takes in play beyond it is the game's
 *  steps' (a cut made again as the camera moves, a buffer the step changed), not the frame's draws. */
async function brokenDown(phase: Phase, breakdown: boolean): Promise<Phase> {
  if (!breakdown) return phase;
  const whole = spreadOf(gpuOf(phase).whole).median;
  const redrawn = await timedRenders(renderer.render, REDRAWN);
  const again = redrawn.length
    ? `  the phase's last frame drawn again whole, nothing stepped: ${medianOf(redrawn).toFixed(1)} ms on the GPU `
      + `(the median of ${redrawn.length}), against ${whole.toFixed(1)} in play`
    : '  the phase\'s last frame drawn again: not timed';
  return { ...phase, breakdown: [again, ...await partsSaid(whole)] };
}

/** Whether three has made a geometry's buffers: it listens for its disposal from then on (its `_listeners` are private,
 *  so this is checked to read something: a frame's drawn meshes must have them). */
function onTheGpu(geometry: Geometry): boolean {
  return Boolean(listenersOf(geometry)?.dispose?.length);
}

/** Three's listeners on a geometry, as `EventDispatcher` keeps them. */
function listenersOf(geometry: Geometry): Record<string, unknown[]> | undefined {
  return (geometry as unknown as { _listeners?: Record<string, unknown[]> })._listeners;
}

/** Each geometry in the scene three hasn't made buffers for, by the name of the nearest named thing over it. */
function notYetOnTheGpu(): Map<Geometry, string> {
  const waiting = new Map<Geometry, string>();
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || onTheGpu(mesh.geometry)) return;
    let named: Node | null = mesh;
    while (named && !named.name) named = named.parent;
    waiting.set(mesh.geometry, named?.name ?? mesh.type);
  });
  return waiting;
}

/** What of `waiting` a turn put on the GPU: how many, their vertices, and the names they came under. */
function cameOnTheGpu(waiting: Map<Geometry, string>): string {
  const byName = new Map<string, number>();
  let vertices = 0;
  let count = 0;
  for (const [geometry, name] of waiting) {
    if (!onTheGpu(geometry)) continue;
    count++;
    vertices += geometry.attributes.position?.count ?? 0;
    byName.set(name, (byName.get(name) ?? 0) + 1);
  }
  const names = [...byName].sort((a, b) => b[1] - a[1]).map(([name, many]) => `${name} ${many}`).join(', ');
  return `${count} of the scene's, ${vertices} vertices: ${names || 'none'}`;
}

/** A phase's median on the GPU, whole frames only (ms). */
const gpuMedian = (phase: Phase): number => spreadOf(gpuOf(phase).whole).median;
/** A phase's median of what its frames drew. */
const drawnMedian = (phase: Phase, pick: (frame: Timed) => number): number => spreadOf(phase.frames.map(pick)).median;

/** What's sent to the GPU meanwhile (the engine's queue's writes, `uploads.ts`): the bytes, by who sent them, the
 *  most first, while `run` runs. */
async function uploadsOver(run: () => Promise<unknown>): Promise<[string, number][]> {
  const byWho = new Map<string, number>();
  await writesOver(run, (bytes) => {
    const who = uploader();
    byWho.set(who, (byWho.get(who) ?? 0) + bytes);
  });
  return [...byWho].sort((a, b) => b[1] - a[1]);
}

/** Whether a stack's line is the game's own: three's and the engine's (its bridge, its module) left out. */
const isGame = (line: string): boolean => line.includes('/src/') && !line.includes('three')
  && !line.includes('/src/engine/');

/** The game's function nearest this upload, from its stack. */
function uploader(): string {
  const stack = new Error().stack?.split('\n') ?? [];
  const game = stack.find(isGame);
  return game?.trim().replace(/\(?http[^ ]*\/src\//, '').replace(/[?:].*$/, '') ?? 'the engine alone';
}

const uploadWords = (sent: [string, number][], frames: number) => sent
  .slice(0, UPLOADERS_SAID)
  .map(([who, bytes]) => `${who} ${(bytes / frames / 1024).toFixed(0)} kB`)
  .join(', ') || 'none';

/** Each way round, the GPU's frame turning through it against held still on it: what the turning itself costs, and
 *  which way is the dear one (from play, "spin still drops": 7 ms one way, 12 to 13 turning through another). */
async function spinWays(lab: Lab, facing: number): Promise<string[]> {
  const lines = ['the GPU each way (degrees: turning through it, held still on it, ms; draws; triangles):'];
  const framesAWay = SPIN_FRAMES / SPIN_WAYS;
  for (let way = 0; way < SPIN_WAYS; way++) {
    const start = facing + (way / SPIN_WAYS) * Math.PI * 2;
    const step = (Math.PI * 2) / SPIN_FRAMES;
    const turning = await timePhase(lab, 'turning', framesAWay, (f) => {
      renderer.faceCamera(start + f * step);
      return {};
    });
    renderer.faceCamera(start + (framesAWay / 2) * step);
    await lab.step(SPIN_SETTLE);
    const held = await timePhase(lab, 'held', framesAWay, () => ({}));
    const degrees = ((way + 0.5) * 360) / SPIN_WAYS;
    const draws = drawnMedian(held, (frame) => frame.draws);
    const triangles = drawnMedian(held, (frame) => frame.triangles);
    lines.push(`  ${degrees.toFixed(0)}: ${ms(gpuMedian(turning))}, ${ms(gpuMedian(held))}; ${draws.toFixed(0)}; `
      + millions(triangles));
  }
  const quarter = SPIN_FRAMES / 4;
  const turned = await uploadsOver(() => lab.step(quarter, (f) => {
    renderer.faceCamera(facing + (f / SPIN_FRAMES) * Math.PI * 2);
    return {};
  }));
  const held = await uploadsOver(() => lab.step(quarter));
  lines.push(`sent to the GPU's buffers a frame, turning: ${uploadWords(turned, quarter)}`);
  lines.push(`sent to the GPU's buffers a frame, held still: ${uploadWords(held, quarter)}`);
  return lines;
}

/** The view turned right round where he stands, turn after turn, each a phase, with what each turn made for the GPU. */
async function spinPhases(lab: Lab, facing: number, walk: boolean): Promise<{ phases: Phase[]; lines: string[] }> {
  const phases: Phase[] = [];
  const lines: string[] = [];
  for (let turn = 0; turn < SPIN_TURNS; turn++) {
    const before = { ...G.renderer.info.memory };
    const waiting = notYetOnTheGpu();
    const phase = await timePhase(lab, `turn ${turn + 1}`, SPIN_FRAMES, (f) => {
      renderer.faceCamera(facing + (f / SPIN_FRAMES) * Math.PI * 2);
      return {};
    });
    phases.push(phase);
    const { geometries, textures } = G.renderer.info.memory;
    lines.push(`turn ${turn + 1} made ${geometries - before.geometries} geometries and `
      + `${textures - before.textures} textures for the GPU; ${cameOnTheGpu(waiting)}`);
  }
  lines.push(...await spinWays(lab, facing));
  if (walk) {
    renderer.faceCamera(facing);
    await lab.step(SPIN_SETTLE);
    const start = G.player.pos.clone();
    const yaw = renderer.cameraYaw();
    let moved = 0;
    let turned = false;
    phases.push(await timePhase(lab, 'walking and turning', SPIN_FRAMES, (f) => {
      if (Math.cos(renderer.cameraYaw() - yaw) < -0.99) turned = true;
      moved = Math.max(moved, G.player.pos.distanceTo(start));
      renderer.faceCamera(facing + (f / SPIN_FRAMES) * Math.PI * 2);
      return { keys: ['w'] };
    }));
    if (!turned) throw new Error('lab: perf: the camera never faced back during the walk');
    if (moved < 1) throw new Error('lab: perf: the hero did not walk a metre from the start during the turn');
    lines.push(`walking and turning took him up to ${moved.toFixed(2)} m from his start`);
  }
  return { phases, lines };
}

/** how many of a leg's dearest frames are said, by the page's render and by the triangles drawn */
const DEAREST = 3;
/** the flights flown, one after the other */
const FLIGHTS = ['first flight', 'second flight'];

/** A leg's frames at their dearest by `pick`, each with where the camera was. */
function dearest(phase: Phase, flown: Flown[], pick: (frame: Timed) => number, said: (v: number) => string): string {
  const order = phase.frames.map((_, at) => at).sort((a, b) => pick(phase.frames[b]) - pick(phase.frames[a]));
  return order.slice(0, DEAREST).map((at) => `${said(pick(phase.frames[at]))} at ${whereFlown(flown[at])}`)
    .join('; ');
}

/** A flight's phases, its own lines and what it found wrong. */
interface Flight { phases: Phase[]; lines: string[]; problems: string[] }

/**
 * The dev tool's free camera flown over the village from the top view, as F9 takes it, each leg a phase: with
 * where each leg's dearest frames were. Throws if a frame wasn't drawn from where the flight put the camera.
 */
async function flyPhases(lab: Lab, canary: boolean): Promise<Flight> {
  const phases: Phase[] = [];
  const lines: string[] = [];
  const problems: string[] = [];
  /** a leg flown and timed, each frame checked to have been drawn from where the flight put the camera */
  const fly = async (leg: Leg): Promise<{ phase: Phase; flown: Flown[] }> => {
    const flown: Flown[] = [];
    const phase = await timePhase(lab, leg.name, leg.frames, (f) => {
      if (f > 0 && !flewFrom(flown[f - 1])) throw new Error(`lab: perf: ${leg.name}: frame ${f - 1} wasn't flown`);
      flown.push(leg.at(f));
      flyTo(flown[f]);
      return {};
    });
    return { phase, flown };
  };
  const drawsOf = (phase: Phase): number => spreadOf(phase.frames.map((frame) => frame.draws)).median;
  await viewBy(lab, 'top');
  takeFlight();
  try {
    // (flown twice: the first flight meets what no frame has drawn yet, the second is the village as it stays)
    const legs = FLIGHTS.flatMap((flight) => flightLegs().map((leg) => ({ ...leg, name: `${flight}: ${leg.name}` })));
    for (const leg of legs) {
      const before = { ...G.renderer.info.memory };
      const waiting = notYetOnTheGpu();
      const { phase, flown } = await fly(leg);
      phases.push(phase);
      const { geometries, textures } = G.renderer.info.memory;
      lines.push(`${leg.name} made ${geometries - before.geometries} geometries and `
        + `${textures - before.textures} textures for the GPU; ${cameOnTheGpu(waiting)}; its dearest frames:`);
      lines.push(`  by the render: ${dearest(phase, flown, (frame) => frame.render, (v) => `${v.toFixed(1)} ms`)}`);
      const millions = (v: number): string => `${(v / 1e6).toFixed(2)}M triangles`;
      lines.push(`  by the triangles: ${dearest(phase, flown, (frame) => frame.triangles, millions)}`);
      lines.push(`  by the draws: ${dearest(phase, flown, (frame) => frame.draws, (v) => `${v} draws`)}`);
    }
    if (canary) {
      // (boxes planted over the middle, a draw each, in view all the way round from high up)
      const high = flightLegs()[0];
      const clean = drawsOf(phases[phases.length - flightLegs().length]);
      const unplant = plantOverVillage();
      try {
        const planted = drawsOf((await fly({ ...high, name: `canary: ${high.name}` })).phase);
        lines.push(`canary: ${PLANTED} boxes planted over the village: ${planted} draws a frame, ${clean} without`);
        if (planted - clean < PLANTED) problems.push(`canary missed: ${PLANTED} planted boxes went uncounted`);
      } finally {
        unplant();
      }
    }
  } finally {
    endFlight();
  }
  return { phases, lines, problems };
}

/** The hero stood in the hall of heroes turned to its door, the square beyond it in view over his shoulder (from
 *  above its roof is cut away, and all of the village shows). */
async function lookingOut(lab: Lab): Promise<Phase> {
  const at = new Vec3(TERRACE.x, 0, HALL.door - OUT_FROM);
  at.y = groundHeight(at.x, at.z);
  G.player.walkTo = null;
  // (facing 0 is along +z, out of the door)
  G.player.place(at, 0);
  await viewBy(lab, 'third');
  renderer.faceCamera(0);
  await lab.step(15);
  if (!inHall(G.player.pos.x, G.player.pos.z)) throw new Error('lab: perf: the hero isn\'t inside the hall');
  return timePhase(lab, 'looking out of the hall', VILLAGE_FRAMES, () => ({}));
}

/** The hero walked of himself from the square into the hall of heroes, to its dais's stand. */
async function intoTheHall(lab: Lab): Promise<Phase> {
  const hall = villageObject('hall');
  if (!hall) throw new Error('lab: perf: the village has no hall of heroes');
  const square = new Vec3(VILLAGE_SPOT[0], 0, VILLAGE_SPOT[1]);
  G.player.place(square, G.player.facing);
  await lab.step(15);
  goTo(hall.stand[0], hall.stand[1]);
  const phase = await timePhase(lab, 'into the hall', HALL_FRAMES, () => ({}));
  G.player.walkTo = null;
  const left = Math.hypot(G.player.pos.x - hall.stand[0], G.player.pos.z - hall.stand[1]);
  if (left > 1.5) throw new Error(`lab: perf: the hero stopped ${left.toFixed(1)} m short of the hall's dais`);
  return phase;
}

/** The run the set-up starts left for the village, at the hour `options` asks for, the hero where it says. */
async function setUpVillage(lab: Lab, options: PerfOptions): Promise<void> {
  const facing = options.facing * Math.PI / 180;
  // (its `--tune` too: left out here, every `perf --village --tune` measured the game untuned, the posePace tune's
  // and the pose worker's among them)
  await lab.setup({
    view: options.view,
    facing,
    gear: options.gear,
    fresh: Boolean(options.quality),
    tune: options.tune,
  });
  if (options.hour !== undefined) holdHour(options.hour);
  await inVillage(lab, options.at ?? VILLAGE_SPOT, facing);
}

/**
 * The quality `options` asks for put to use before the hero is set up, so he's built at its level's detail
 * (`heroDetail`) as a device whose Auto settled on it builds him at boot; returns what puts the page's level back,
 * the hero built again at its detail for the commands after.
 */
function atQuality(options: PerfOptions): (lab: Lab) => Promise<void> {
  const level = quality.qualityLevel();
  const budget = quality.qualityBudget();
  if (options.quality) quality.useQuality(options.quality.level, options.quality.pixels ?? Infinity);
  return async (lab) => {
    if (!options.quality) return;
    quality.useQuality(level, budget);
    await lab.setup({ fresh: true });
  };
}

/**
 * The performance report read with the overlay shown, as a player copies it: the overlay keeps the browser's long
 * frames only while shown, and shown afresh its window starts empty, so the planted task isn't crowded out of the
 * six longest it lists by the measured frames (with the CPU slowed 4 times, every one of them 120 ms or more).
 */
async function reportWithOverlay(canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  if (!('observePerfHud' in perfHud)) return reportRead(canary);
  const wasOn = perfHud.perfHudEnabled();
  perfHud.observePerfHud(false);
  perfHud.setPerfHud(false, false);
  perfHud.setPerfHud(true, false);
  try {
    return await reportRead(canary);
  } finally {
    perfHud.setPerfHud(wasOn, false);
    perfHud.observePerfHud(true);
  }
}

/** Sets the page up as `options` asks for the measure; returns what puts it back. */
async function measuring(lab: Lab, options: PerfOptions): Promise<() => Promise<void>> {
  const clock = perfHud.perfClock.now;
  const wasOn = perfHud.perfHudEnabled();
  const drawing = lab.drawing;
  perfHud.perfClock.now = window.__labClock.realNow;
  // (its timings taken with the overlay hidden, as a player plays: shown, the kit's drawing of it each frame was a
  // third of the panels' time a frame, which a commit with the overlay on the page paid otherwise)
  const observes = 'observePerfHud' in perfHud;
  if (observes) perfHud.observePerfHud(true);
  else perfHud.setPerfHud(true, false);
  lab.drawing = true;
  if (options.throttle !== 1) await lab.throttle(options.throttle);
  return async () => {
    if (options.throttle !== 1) await lab.throttle(1);
    lab.drawing = drawing;
    if (observes) perfHud.observePerfHud(false);
    else perfHud.setPerfHud(wasOn, false);
    perfHud.perfClock.now = clock;
  };
}

/** The engine's pool held to `bytes` a buffer (`--pool-most`), where the commit's bridge has it. */
function holdPoolTo(bytes: number): void {
  const bridge = RUST.bridge as { setPoolMost?: (most: number) => void } | null;
  bridge?.setPoolMost?.(bytes);
}

/** Measure frame performance while the selected workload runs. */
export async function perf(lab: Lab, options: PerfOptions): Promise<Report> {
  if (!timeable()) throw new Error('lab: perf: this game\'s perf overlay can\'t be timed by the browser\'s clock');
  workerIfAsked();
  const backToQuality = atQuality(options);
  const previousHour = heldHour();
  let failed = false;
  try {
    threadPhases = options.threads ? [] : undefined;
    const report = await perfAtQuality(lab, options);
    if (options.spin) reportHeroWork(report, false);
    return threadPhases ? Object.assign(report, { threadPhases }) : report;
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    delivery.trace = '';
    threadPhases = undefined;
    if (options.hour !== undefined) holdHour(previousHour);
    // (the measure's own error said, not the set-up's after it: `--parts` over the shoulder threw, and the hero's
    // set-up again, which found the view it had left, was all the run said)
    await backToQuality(lab).catch((error: unknown) => {
      if (!failed) throw error;
    });
  }
}

/** `perf` at the quality it asks for, put to use. */
async function perfAtQuality(lab: Lab, options: PerfOptions): Promise<Report> {
  G.arena.restoreProps();
  const scenario = { biome: options.biome, view: options.view, facing: options.facing, gear: options.gear };
  if (options.village) await setUpVillage(lab, options);
  else await standIn(lab, { ...scenario, at: options.lobby ? undefined : options.at,
    fresh: Boolean(options.quality), tune: options.tune });
  const hero = G.player;
  for (const wanted of options.casts) bindKnown(wanted);
  hero.cooldowns.clear();
  const way = Maths.degToRad(options.facing);
  if (options.lobby) {
    // Returning from a run leaves him in the square, where skills are disabled. Aim down +z at the middle dummy.
    const [x, z] = YARD_DUMMIES[1];
    const at: [number, number] = options.at ?? [x, z - 6];
    if (!inYard(at[0], at[1])) throw new Error('lab: perf --lobby: --at must be in the training yard');
    if (options.hour !== undefined) holdHour(options.hour);
    await inVillage(lab, at, way);
    await lab.step(BEFORE_FRAMES);
  }
  const aim = hero.pos.clone().add(new Vec3(Math.sin(way), 0, Math.cos(way)).multiplyScalar(AIM_AHEAD));
  let come: WaveCome | null = null;
  const crowd = options.crowd ?? 1;
  const crowdBack = crowd > 1 ? (await import('./crowdTimes')).moreMayStand(crowd) : () => {};
  if (!options.lobby && !options.village && options.wave) come = await waveCome(lab, options.wave, crowd);
  let crowdOf: Coming | null = null;
  if (options.coming) {
    crowdOf = await (options.casts.length ? crowdClosedIn : crowdComing)(lab, options.coming, options.foes);
  }
  else if (!options.lobby && !options.village && options.foes) await foesAhead(lab, options.biome, options.foes);
  if (crowdOf && options.oneFoe) {
    const each = await wholeAndCopy(lab, crowdOf, options.coming!);
    crowdOf.back();
    const title = `${options.foes} ${options.coming}s in the ${options.biome}, one drawn whole and one a crowd copy`;
    return { text: [title, ...each.lines].join('\n'), problems: [], moments: each.moments };
  }
  const moments = crowdOf && options.pictures ? await crowdPictures(lab, crowdOf, options.coming!) : [];
  if (options.poolMost) holdPoolTo(options.poolMost);
  party = options.partners
    ? (await import('./perfPartners')).addPartners(options.partners, options.partnersClass, options.partnersUnseen)
    : null;
  const grownBack = options.finest ? await (await import('./heroHeads')).grownAsPlayed(lab) : () => {};
  const times = options.particles ?? 1;
  const unmultiplied = times > 1 ? (await import('./particlesTimes')).particlesTimes(times) : () => {};
  const budget = options.budget;
  const unbudgeted = budget === undefined ? () => {} : (await import('./particleBudget')).budgeted(budget);
  const restore = await measuring(lab, options);
  const settling = await import('./perfSettled');
  const settledFirst = await settling.settleBeforeTiming(lab, options.detailWorker);
  const detailBack = settling.detailInWorkerWhileTimed();
  // (what's added to the scene from here on, said with its stack where it asks for a pipeline first: `lateLines`)
  const stopCpu = options.frames && options.threads ? watchTurnCpu() : undefined;
  const unwatched = watchAdds(G.scene);
  const compiled = programsCompiledInGame();
  const lateBefore = lateCompiles.length;
  const requestedBefore = PIPELINES_ASKED.length;
  /** what the parts' switches ask for themselves (the depth in one pass, other samples): theirs, not play's */
  let partsAsked = 0;
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    if (options.device) lines.push(deviceTitle(options.device));
    lines.push(screenLine());
    const cpu = options.throttle === 1 ? 'the CPU as it is' : `the CPU ${options.throttle} times slower`;
    const hour = options.hour === undefined ? '' : ` at ${options.hour}:00`;
    const where = options.village ? `the village${hour}` : options.lobby ? `the training yard${hour}` : options.biome;
    lines.push(`${where}, the ${options.view} view, ${cpu}`);
    if (times > 1) lines.push(`every particle spawned ${times} times (perf --particles)`);
    if (crowd > 1) lines.push(`the wave's foes ${crowd} times as many, as many more let stand (perf --crowd)`);
    if (party) lines.push(`${options.partners} partners walking round the hero (perf --partners)`);
    if (options.finest) lines.push('the grown heroes in the detail a player sees (perf --finest)');
    lines.push(settledFirst.line);
    problems.push(...settledFirst.problems);
    if (party && options.partnersFilm) {
      const film = await (await import('./perfPartners')).filmPartners(lab, options.partnersFilm);
      moments.push(...film);
      lines.push(`the partners filmed: ${film.length} frames in a row`);
    }
    if (party && options.partnersPictures) {
      const pictures = await import('./perfPartnersPictures');
      const pictured = await pictures.picturePartners(lab, () => RUST.bridge?.stats.triangles ?? 0);
      moments.push(...pictured);
      lines.push(...pictured.map((moment) => `  pictured, ${moment.label}`));
      const alike = await (await import('./perfPoolAlike')).poolAlike(lab);
      moments.push(...alike.pictured);
      problems.push(...alike.problems);
      const apart = `${(alike.share * 100).toFixed(3)}% apart`;
      const itself = `${(alike.floor * 100).toFixed(3)}% drawn whole twice, ${
        (alike.poolFloor * 100).toFixed(3)
      }% by the pool twice`;
      lines.push(`  the pool at its finest against the heroes drawn whole, one moment: ${apart} (${itself})`);
      const strays = pictures.straysSaid?.() ?? { lines: [], problems: [] };
      lines.push(...strays.lines);
      problems.push(...strays.problems);
    }
    if (budget !== undefined) lines.push(`the particles' fill held to ${budget} times the scene's (perf --budget)`);
    if (come) lines.push(waveLine(come), ...censusLines(await bodyCensus(lab)));
    // The standing village's material checks, counted outside the timed frames as for a wave.
    if (options.village && !options.spin && !options.fly && !options.parts) {
      lines.push(...censusLines(await bodyCensus(lab)));
    }
    const spun: { phases: Phase[]; lines: string[]; problems?: string[] } | null = options.village && options.spin
      ? await spinPhases(lab, options.facing * Math.PI / 180, options.view === 'third')
      : options.village && options.fly ? await flyPhases(lab, options.canary)
      : null;
    if (spun) lines.push(...spun.lines);
    problems.push(...(spun?.problems ?? []));
    const { phases, uncast } = options.parts
      ? { phases: [], uncast: [] }
      : spun
        ? { phases: spun.phases, uncast: [] }
        : options.home
          ? {
              phases: await homePhases(
                lab,
                async (name, input, count = VILLAGE_FRAMES) => {
                  // The untimed settling steps can leave dozens of frames queued. Don't
                  // charge that backlog to the press or include its GPU samples.
                  await waitForGpu();
                  perfHud.takeGpuFrames();
                  return timePhase(lab, name, count, input);
                },
                lines
              ),
              uncast: [],
            }
          : options.tavern
            ? {
                phases: await tavernPhases(
                  lab,
                  (name, input) => timePhase(lab, name, VILLAGE_FRAMES, input),
                  lines
                ),
                uncast: [],
              }
            : options.village
              ? { phases: await villagePhases(lab, Boolean(options.breakdown), options.square), uncast: [] }
              : crowdOf && !options.casts.length
                ? { phases: [await comingPhase(lab, crowdOf, options.coming!, lines, problems)], uncast: [] }
                : await castPhases(lab, options, aim);
    for (const phase of phases) {
      lines.push(...phaseLines(phase, options.device), ...(options.frames ? frameLines(phase) : []));
      lines.push(...hitLines(phase));
      if (options.coming) lines.push(foesDidLine(phase));
      const reading = readingProblem(phase.name, phase.frames.map((frame) => frame.storage));
      if (reading) problems.push(reading);
      lines.push(...lateLines(phase));
    }
    for (const name of uncast) problems.push(`${name} was pressed and never cast`);
    if (options.requireHit && !phases.some((phase) => phase.hits?.length)) {
      problems.push('No training dummy was hit during the timed casts');
    }
    if (options.requireHit) {
      problems.push(...madeInPlay(phases));
      moments.push(await hitPicture(lab));
    }
    if (crowdOf && options.film) {
      const film = await filmRoundHero(lab, options.film, crowdOf.zoom);
      moments.push(...film.moments);
      lines.push(...film.lines);
    }
    if (phases.length && phases.every((phase) => phase.frames.every((frame) => frame.cpu === 0))) {
      problems.push('the perf overlay timed nothing: its frames read 0 ms');
    }
    // (read before the parts: their renders back to back filled its window with long frames, and the task it plants
    // to find among them wasn't listed)
    const read = await reportWithOverlay(options.canary);
    lines.push(...read.lines);
    problems.push(...read.problems);
    if (options.parts) {
      const { partCosts } = await import('./perfParts');
      // (in the village already, by the set-up: left for it again, Esc over the shoulder put the view back on top)
      const askedBefore = programsCompiledInGame();
      const parts = await partCosts(lab, true);
      partsAsked = programsCompiledInGame() - askedBefore;
      lines.push(`the parts' switches asked for ${partsAsked} pipelines of their own`);
      lines.push(...parts.lines);
      problems.push(...parts.problems);
    }
    if (options.canary && !options.fly) {
      const canary = await canaryRound(lab, aim);
      lines.push(...canary.lines);
      problems.push(...canary.problems);
    }
    if (options.canary && options.requireHit) {
      const last = options.casts.slice(-1);
      const canary = await hitCanary(async () => (await castPhases(lab, { ...options, casts: last }, aim)).phases);
      lines.push(...canary.lines);
      problems.push(...canary.problems);
    }
    if (options.canary) {
      const canary = await storageCanary(lab);
      lines.push(...canary.lines);
      problems.push(...canary.problems);
    }
  } finally {
    stopCpu?.();
    detailBack();
    await restore();
    unmultiplied();
    unbudgeted();
    unwatched();
    crowdBack();
    crowdOf?.back();
    party?.remove();
    party = null;
    grownBack();
  }
  const late = programsCompiledInGame() - compiled - partsAsked;
  if (late > 0) {
    // (a phase's own are said with it, its frame named; the rest came between the phases' frames)
    const where = lines.some((line) => line.includes('asked for a pipeline first')) ? '' : ', none in a timed frame';
    const requests = new Set(lateCompiles.slice(lateBefore));
    for (const p of PIPELINES_ASKED.slice(requestedBefore)) {
      if (!requests.has(`a ${p.kind} pipeline: ${p.what}`)) continue;
      lines.push(`  late pipeline for ${p.mesh ?? p.kind}, requested by ${p.stack ? askerOf(p.stack) : 'unknown'}`);
    }
    lines.push(...(await import('./pipelines')).meshesAskedLate());
    problems.push(`${late} shaders compiled as it was timed${where}: ${lateCompiles.slice(lateBefore).join('; ')}`);
  }
  return { text: lines.join('\n'), problems, moments };
}
