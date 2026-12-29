// `lab rust`: the Rust engine's frame (`src/engine`, Bulwark) where the hero stands, pictured and timed: the walk of
// the scene and the engine's own work by the browser's clock, the GPU's time by the engine's timestamps, its draw
// calls, objects and triangles, what it couldn't draw by its kind, and its boot.
import { detailOnPage, type Fixture, type Lab, type Report } from './lab';
import { exitPlace } from '../../../src/data/village';
import { readyBiome } from '../../../src/game/biomeReady';
import { BIOMES, type BiomeId } from '../../../src/data/biomes';
import { faceCamera, type ViewMode } from '../../../src/core/renderer';
import { outlinedLook } from '../../../src/ui/overlay/outline';
import { drawnLabels } from '../../../src/ui/overlay/layer';
import { G } from '../../../src/state';
import { perfClock } from '../../../src/core/perfClock';
import { RUST } from '../../../src/engine';
import type { FrameStats } from '../../../src/engine/bridge';
import { inAndOut } from './changeOfPlace';
import { canvasSaid, plainCanvasSaid } from './rustCanvas';
import { settleBeforeTiming } from './perfSettled';
import { partsSaid } from './rustParts';
import { instanceParity } from './rustStill';
import { threadMark } from './callbacks';
import { meshletUploads } from './rustMeshlets';
import { MotionCounts } from './rustMotion';
import { RustSamples, timingRange } from './rustSamples';
import { blendedSaid } from './rustBlended';
import { bodiesSaid, hideBodies } from './rustBodies';
import { byPlace, census, heaviest } from './rustCensus';
import { standAt } from './draws';
import { heroSelectionSaid } from './heroSelection';
import { skyLightLines, turnToSkyLight } from './skyLight';
import { foeKind, foesAt } from './death';
import { crowdClosedIn } from './perfComing';
import { observePerfHud } from '../../../src/ui/perfHud';
import { crowdPlaces } from './crowd';
import { Vec3 } from './sceneApi.ts';
import { aloftAt, groundHeight, setAloft } from '../../../src/world/ground';
import { setQuality } from '../../../src/core/quality';
import type { QualityLevel } from '../../../src/data/quality';
import { bindKnown, pressing, skillNamed } from './cast';
import type { Frame } from './lab';
import { TAPE } from '../../../src/engine/tape';
import { tapeReplayed, type TapeReplayed } from './tapeReplayed';
import type { RoomId } from '../../../src/data/houses';

/** Options passed to the engine measurement on the page. */
export interface RustCommand {
  biome: BiomeId;
  view: ViewMode;
  at?: [number, number];
  /** how high the floor he stands on is, where the room has one over another (m) */
  floor?: number;
  frames: number;
  motion?: boolean;
  work?: boolean;
  meshlets?: 'raw' | 'packed';
  approach?: boolean;
  fight?: boolean;
  surrounded?: boolean;
  replay?: boolean;
  fixed?: boolean;
  instances?: 'expanded' | 'resident' | 'direct' | 'shared' | 'separate';
  /** foes stood before the hero (not in the village) */
  foes: number;
  village: boolean;
  /** on the hero selection screen, opened from the village once he stands there */
  heroes?: boolean;
  /** a house's room he's stood in (the village's) */
  room?: string;
  /** a skill of his held through the frames timed and pictured */
  cast?: string;
  /** the quality levels switched to once he stands there, each in turn (Auto's steps, in play) */
  levels: QualityLevel[];
  /** the biome's boss stood before him */
  boss?: boolean;
  /** the foes killed, and the frames stepped after it (0: left standing) */
  dying?: number;
  hour?: number;
  zoom?: number;
  /** the camera's turn, in degrees as a report's Scene line has it */
  turned?: number;
  /** the camera turned to the sky's key light, the picture what's round it */
  skylight: boolean;
  /** the scene's materials listed by their kind and what they ask of a renderer */
  census: boolean;
  /** with `room`, what's thinned for where he stands made by the game's worker first, and timed */
  detailWorker?: boolean;
  /** the frame's GPU time by its parts, as the engine times them within one frame */
  parts?: boolean;
  /** the blended meshes shown listed by how they're drawn and what they are */
  blended?: boolean;
  /** every body on a skeleton hidden before the frames timed: what they cost is the difference */
  nobody?: boolean;
  /** the game's tunable values set before the stand, by their paths (`rust.shadows`: src/engine/bridge.ts `TUNE`) */
  tune: Record<string, number[]>;
  /** the frame written down as a tape for the engine's own harness, its maps no larger than this a side (0: none) */
  capture: number;
  /** with `capture`, the tape written as it was, the page's own records alone: its replay must be caught short */
  canary?: boolean;
  /** the armour he wears, and the rarity of every item on him (Rare and up glow), as `Fixture` has them */
  wear?: Fixture['wear'];
  rarity?: Fixture['rarity'];
}


/** what's read of each frame, and averaged */
const TIMED: (keyof FrameStats)[] = [
  'placeMs', 'walkMs', 'engineMs', 'records', 'draws', 'shadowDraws', 'shadowTriangles', 'shadowsKept',
  'lowDraws', 'lightsLeftOut', 'objects', 'culled', 'triangles',
  'fieldKept', 'fieldCounted',
];

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** how far before him the boss stands (m), and the most frames it may take to rise */
const BOSS_AHEAD = 7;
const BOSS_RISE_FRAMES = 300;
/** the frames a level switched to is given to settle in */
const LEVEL_FRAMES = 30;

/** What the engine draws over its frame (the world's labels, the outline: core/renderer.ts `overFrame`): how many
 *  labels and what's outlined, on the page's one canvas. */
function overLine(): string {
  const outlined = outlinedLook();
  const what = outlined ? `an outline round ${outlined.root.name || outlined.root.type}` : 'no outline';
  return `  over the frame, drawn by the engine: ${drawnLabels().length} labels, ${what}`;
}

/** the GPU's time for a frame before the command's levels were stepped through (ms; none with no level asked): the
 *  frame after a trip through other levels is held to it */
let levelsBefore: string | undefined;

/** The GPU's median time for a frame over `frames` frames drawn (ms), the browser let go after each: its
 *  timestamps come back on its own time. */
async function gpuOver(lab: Lab, frames: number): Promise<string> {
  const bridge = RUST.bridge!;
  const drawing = lab.drawing;
  lab.drawing = true;
  const samples = new RustSamples();
  try {
    for (let frame = 0; frame < frames; frame++) {
      const before = bridge.levels.gpuClock().frame;
      await lab.step(1);
      samples.drew(before, bridge.levels.gpuClock().frame, bridge.stats);
      await window.__labClock.realFrame();
      samples.collect(bridge.levels);
    }
    await samples.finish(bridge.levels, () => window.__labClock.realFrame());
    return timingRange(samples.times);
  } finally {
    lab.drawing = drawing;
  }
}

/** the frames the view is given to settle after the camera is turned */
const TURN_FRAMES = 30;

/** The camera turned as the command asks, and the view given time to settle. */
async function turnedAs(lab: Lab, { turned }: RustCommand): Promise<void> {
  if (turned === undefined) return;
  faceCamera((turned * Math.PI) / 180 - Math.PI);
  await lab.step(TURN_FRAMES);
}

/** The hero in a room, where the command stands him in it: at its door unless it says. */
async function standInRoom(lab: Lab, command: RustCommand, problems: string[]): Promise<string> {
  const said = await inAndOut(lab, command.room as RoomId, problems);
  if (command.at) {
    const [x, z] = command.at;
    setAloft(aloftAt(command.floor ?? 0));
    G.player.place(new Vec3(x, groundHeight(x, z), z), G.player.facing);
    await lab.step(TURN_FRAMES);
    const { pos } = G.player;
    const off = Math.hypot(pos.x - x, pos.z - z);
    if (off > 0.5) problems.push(`he was stood at ${x},${z} and is ${off.toFixed(
      1)} m from it: something's in the way`);
  }
  await turnedAs(lab, command);
  return `the ${command.room}'s room${command.at ? ` at ${command.at.join(',')}` : ''} (${said})`;
}

/** The hero stood where the command asks, its foes before him. */

async function stand(lab: Lab, command: RustCommand, problems: string[]): Promise<string> {
  for (const [path, values] of Object.entries(command.tune)) window.__tune?.(path, values);
  // A cold route can reach the forest before the background build. Give the
  // normal portal preparation both game and browser frames, outside timing.
  if (command.motion && !command.village && !G.arena.biomeBuilt(command.biome)) {
    let done = false;
    const ready = readyBiome(command.biome);
    ready.then(() => { done = true; }, () => { done = true; });
    const start = window.__labClock.realNow();
    while (!done) {
      if (window.__labClock.realNow() - start > 90_000) throw new Error(`lab rust: waiting for ${command.biome}`);
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    await ready;
  }
  // (with a room, where he stands and how he's turned are the room's)
  if (command.approach) {
    const gate = exitPlace('crypt');
    await standAt(lab, { ...command, at: [gate.x, gate.z] });
    faceCamera(gate.facing + Math.PI);
  } else await standAt(lab, command.room ? { ...command, at: undefined } : command);
  if (!command.room) await turnedAs(lab, command);
  lab.wield({ wear: command.wear, rarity: command.rarity });
  levelsBefore = command.levels.length && RUST.bridge ? await gpuOver(lab, LEVEL_FRAMES) : undefined;
  for (const level of command.levels) {
    setQuality(level);
    await lab.step(LEVEL_FRAMES);
  }
  if (command.surrounded) {
    // The same rings as perf's close-range fight. Restore damage before the measured attack.
    const crowd = await crowdClosedIn(lab, foeKind(), command.foes);
    crowd.back();
    for (const foe of crowd.foes) foe.dazed = 999;
  } else if (command.foes > 0 && !command.village) {
    const spots: Vec3[] = crowdPlaces(command.foes, G.player.pos, G.player.facing);
    const foes = await foesAt(lab, spots, spots.map(() => 1));
    if (command.fight) for (const foe of foes) foe.life = foe.maxLife;
    if (command.dying) {
      for (const foe of foes) foe.takeDamage(1e6, { by: G.player });
      await lab.step(command.dying);
    }
  }
  if (command.boss && !command.village) {
    const ahead = new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing)).multiplyScalar(BOSS_AHEAD);
    const boss = lab.spawnFoe(BIOMES[G.arena.biome].bosses[0].id, G.player.pos.clone().add(ahead).setY(0));
    await lab.until(() => boss.spawning <= 0, BOSS_RISE_FRAMES, 'the boss never rose');
    boss.dazed = 999;
  }
  if (command.heroes) return heroSelectionSaid();
  if (command.room) return standInRoom(lab, command, problems);
  return command.village ? 'the village' : `${G.arena.biome}${command.foes ? `, ${command.foes} foes` : ''}`;
}

/** how far ahead of the hero a held skill is aimed (m), and how long it's held before the frames are timed (frames) */
const CAST_AHEAD = 8;
const CAST_LEAD = 45;

/** The frame's input holding the command's skill over a point ahead of the hero, his Energy and its cooldown kept
 *  full; none with no skill asked. */
function castHeld(command: RustCommand): ((frame: number) => Frame) | undefined {
  if (!command.cast) return undefined;
  const hero = G.player;
  bindKnown(command.cast);
  const { key } = skillNamed(command.cast);
  const ahead = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing)).multiplyScalar(CAST_AHEAD);
  const aim = hero.pos.clone().add(ahead);
  return () => {
    hero.cooldowns.clear();
    hero.energy = hero.stats.maxEnergy;
    return pressing(key, aim, true);
  };
}

/** How many of `kept` (each frame's count of frames in a row that kept the sun's shadow map) drew it. */
function shadowFrames(kept: number[]): string {
  return `${kept.filter((frames) => frames === 0).length} of ${kept.length}`;
}

/** A distinct sampling scope for --profile=routeStep. Omit setup, readback and browser refresh waits. */
function routeStep(lab: Lab, motion: MotionCounts, frame: number): Promise<void[]> {
  return lab.step(1, () => motion.input(frame));
}

/** Read the engine frame and return any faults with the measurements. */
export async function rustEngine(lab: Lab, command: RustCommand): Promise<Report & {
  replay?: number[][]; frameDetails?: string[];
}> {
  const bridge = RUST.bridge;
  if (!bridge) {
    const why = RUST.failed || 'not booted';
    return { text: `the Rust engine isn't running: ${why}`, problems: ['the Rust engine is not running'], moments: [] };
  }
  const problems: string[] = [];
  // (his way in and out timed as a player's page has it: made on the page, each frame waited for all its rungs asked)
  if (command.detailWorker) detailOnPage(false);
  const where = await stand(lab, command, problems);
  const bodies = bodiesSaid(G.scene);
  if (command.nobody) hideBodies(G.scene);
  const sky = command.skylight ? await turnToSkyLight(lab) : undefined;
  const hold = castHeld(command);
  let motion: MotionCounts | undefined;
  let uploads: ReturnType<typeof meshletUploads> | undefined;
  if (command.motion && bridge.handle.backend() === 'webgl2') throw new Error('rust --motion needs WebGPU');
  /** what a frame timed left undrawn, by its kind: the most of any frame */
  const undrawn = new Map<string, number>();
  const clock = (window as unknown as { __labClock: { realNow: () => number } }).__labClock;
  const pageClock = perfClock.now;
  perfClock.now = clock.realNow;
  const drawing = lab.drawing;
  lab.drawing = true;
  const read = new Map<keyof FrameStats, number[]>(TIMED.map((name) => [name, []]));
  const renders: number[] = [];
  const samples = new RustSamples();
  // (a whole frame of the game by the browser's clock: its update and its render)
  const frames: number[] = [];
  const handedOver = { meshes: 0, textures: 0, materials: 0 };
  // (what the engine or the GPU says while it draws: a refused pipeline or pass draws nothing, and says so here)
  const said: string[] = [];
  let madeBefore = 0;
  const consoleError = console.error;
  console.error = (...parts: unknown[]) => {
    said.push(parts.map(String).join(' '));
    consoleError(...parts);
  };
  // (a great place's pieces thinned for where he stands first: made on the page while timed, 20 ms of each frame
  // was that)
  const thinned = command.room ? await settleBeforeTiming(lab, command.detailWorker) : undefined;
  problems.push(...thinned?.problems ?? []);
  try {
    if (command.motion) {
      bridge.handle.set_moving_reuse(!command.fixed);
      bridge.handle.set_instance_mode(command.instances === 'shared' ? 3
        : command.instances === 'expanded' ? 2 : command.instances === 'direct' ? 1 : 0);
    }
    // (what's first met here is handed over before the frames timed)
    // perfBeginFrame needs one preceding timestamp to start a sample.
    if (command.work) observePerfHud(true);
    await lab.step(hold ? CAST_LEAD : 10, hold);
    await pipelinesCompiled(lab);
    madeBefore = RUST.pipelines.made;
    if (command.motion) motion = new MotionCounts(command);
    if (command.meshlets) uploads = meshletUploads(bridge.handle, command.meshlets);
    for (let frame = 0; frame < command.frames; frame++) {
      const before = bridge.levels.gpuClock().frame;
      if (command.work) threadMark(String(frame), 'start');
      const began = clock.realNow();
      if (motion) await routeStep(lab, motion, frame);
      else await lab.step(1, hold);
      frames.push(clock.realNow() - began);
      if (command.work) threadMark(String(frame), 'end');
      for (const [kind, count] of bridge.skipped) undrawn.set(kind, Math.max(undrawn.get(kind) ?? 0, count));
      motion?.read(bridge);
      samples.drew(before, bridge.levels.gpuClock().frame, bridge.stats);
      // (the browser let go: the engine's timestamps come back on its own time, and a step never yields)
      await window.__labClock.realFrame();
      samples.collect(bridge.levels);
      for (const name of TIMED) read.get(name)!.push(bridge.stats[name]);
      renders.push(RUST.renderMs);
      handedOver.meshes += bridge.stats.newMeshes;
      handedOver.textures += bridge.stats.newTextures;
      handedOver.materials += bridge.stats.newMaterials;
    }
    await samples.finish(bridge.levels, () => window.__labClock.realFrame());
  } finally {
    if (command.work) observePerfHud(false);
    uploads?.restore();
    motion?.restore();
    if (command.motion) {
      bridge.handle.set_moving_reuse(true);
      bridge.handle.set_instance_mode(0);
    }
    perfClock.now = pageClock;
    lab.drawing = drawing;
    console.error = consoleError;
  }
  await pipelinesCompiled(lab);
  const pictured = await lab.screen('the Rust engine\'s frame', [], sky?.clip);
  const of = (name: keyof FrameStats): number => median(read.get(name)!);
  const skipped = [...undrawn].sort((a, b) => b[1] - a[1]).map(([kind, count]) => `${kind} ${count}`);
  const canvas = document.getElementById('rust-canvas') as HTMLCanvasElement;
  const { boot, bridge: { held } } = { boot: RUST.boot, bridge };
  const leftOut = Math.max(...read.get('lightsLeftOut')!);
  const lines = [
    `${where} ${command.view}, ${canvas.width}x${canvas.height} drawn, medians of ${command.frames} frames`,
    `  CPU render: ${timingRange(renders)} (matrices ${of('placeMs').toFixed(2)} ms, `
      + `scene walk ${of('walkMs').toFixed(2)} ms, engine ${of('engineMs').toFixed(2)} ms)`,
    ...samples.lines(),
    ...(motion?.lines(problems) ?? []),
    `  CPU whole frame: ${timingRange(frames)}, the game's update and the lab's step `
      + `${(median(frames) - median(renders)).toFixed(2)} of it`,
    `  ${of('records')} records, ${of('culled')} things out of view, ${of('objects')} objects drawn `
      + `in ${of('draws')} draw calls (+${of('shadowDraws')} for the sun's shadow), ${of(
        'triangles')} triangles (+${of('shadowTriangles')})`,
    `  ${of('lowDraws')} draws at a quarter of the scene's pixels, laid over it`,
    `  fields placed ahead of their draws: ${of('fieldKept')} instances kept of ${of('fieldCounted')} counted `
      + '(none: placed at every vertex)',
    `  the sun's shadow drawn in ${shadowFrames(read.get('shadowsKept')!)} frames timed, kept as it was in the rest`,
    `  point lights left out of a ground cell they reach: ${leftOut} (one bit per frame light, up to 32)`,
    `  held: ${held.meshes} meshes, ${held.textures} maps, ${held.materials} materials, ${held.sets} instance sets; `
      + `handed over while timed: ${handedOver.meshes} meshes, ${handedOver.textures} maps, ${
        handedOver.materials} materials`,
    `  not drawn (a frame): ${skipped.join(', ') || 'nothing'}`,
    `  pipelines: ${RUST.pipelines.made} made, ${RUST.pipelines.made - madeBefore} of them while timed `
      + `(each compiled aside, its draws left out till it's ready)`,
    `  the engine's boot: the module ${boot.wasmMs.toFixed(0)} ms, the device and pipelines ${
      boot.deviceMs.toFixed(0)} ms, `
      + `its first frame ${boot.firstFrameMs.toFixed(0)} ms`,
  ];
  const told = bridge.levels.now();
  lines.push(`  the level as the engine was told it: ${told.samples} samples a pixel, the sun's map ${
    told.shadowSize}, `
    + `the bloom at ${told.bloomShare} of the scene's pixels`);
  lines.push(overLine());
  if (levelsBefore !== undefined) {
    lines.push(`  before its levels (${command.levels.join(', ')}): the GPU ${levelsBefore}`);
  }
  lines.push(`  lit by: ${bridge.lights()}`);
  const lamps = bridge.lampShadowsNow();
  const own = `${lamps.own} of the place's own lights'`;
  lines.push(`  the lamps' shadows: ${lamps.drawn} lamps' drawn and ${own}, ${lamps.waiting} waiting`);
  const cache = bridge.lightCacheNow();
  lines.push(`  the light cache: ${cache.lamps} lamps and ${cache.own} of the scene's own lights in ${
    cache.cells} cells of ${cache.cell.toFixed(2)} m, `
    + `${(cache.cells * 16
      / 1e6).toFixed(1)} MB on the GPU; baked ${cache.bakes} times, the last ${cache.ms.toFixed(
        0)} ms on the page; read ${cache.open.toFixed(2)} bright in the open, `
    + `${cache.sheltered.toFixed(2)} under the shelter`);
  if (thinned) lines.push(`  before them: ${thinned.line}`);
  if (command.census) {
    lines.push(...census(G.scene, G.camera), ...heaviest(G.scene, G.camera), ...byPlace(lab, G.scene));
  }
  if (command.blended) lines.push(...blendedSaid(G.scene, G.camera));
  if (command.parts && samples.times.length) lines.push(...await partsSaid(median(samples.times)));
  else if (command.parts) lines.push('  the frame by its parts: no timestamps from the timed scene');
  if (command.census) lines.push('  the frame\'s point lights:', ...bridge.pointLines().map((line) => `    ${line}`));
  lines.push(`  the hero at ${G.player.pos.x.toFixed(1)}, ${G.player.pos.z.toFixed(1)}; the camera's layers ${
    G.camera.layers.mask}`);
  // (in full: two boots of one commit a hair apart here draw a High frame's fine detail apart, and an A/B's
  // pictures differ with no change behind them; this line says so before the pictures are read)
  lines.push(`  the moment: the game's clock ${G.time} s, the camera at ${G.camera.position.toArray().join(', ')}`);
  lines.push(`  ${bodies}${command.nobody ? ' (all hidden for these frames)' : ''}`);
  // (what reaches the canvas, read in the task that draws it: a tree from before has the engine's `said` too)
  const reached = canvasSaid(canvas);
  lines.push(...reached.lines, ...await plainCanvasSaid());
  problems.push(...reached.problems);
  const turned = sky === undefined ? undefined : skyLightLines(sky);
  if (turned) lines.push(turned.line);
  if (turned) problems.push(...turned.problems);
  if (command.capture) {
    const captured = await captureTape(lab, command, drawing);
    lines.push(...captured.lines);
    problems.push(...captured.problems);
  }
  if (!(of('draws') > 0)) problems.push('the engine drew nothing');
  // (a cell lit by fewer lights than the one beside it shows as a square on the ground that follows the hero)
  if (leftOut > 0) problems.push(`${leftOut} times a point light was left out of a ground cell it reaches`);
  // (a skill's own look left out: from play, "no mage visual effects on spells when casting them")
  if (command.cast
    && skipped.length) problems.push(`${command.cast} cast: not drawn by the engine: ${skipped.join(', ')}`);
  for (const line of new Set(said)) problems.push(`said while drawing: ${line.slice(0, 1500)}`);
  if (command.instances && command.instances !== 'expanded' && command.instances !== 'shared') {
    const check = await instanceParity(lab, command.instances === 'direct', command.instances === 'separate');
    lines.push(check.line);
    problems.push(...check.problems);
  }
  return { text: lines.join('\n'), problems, moments: [pictured],
    counts: { measured: frames.length, ...uploads?.counts }, replay: motion?.replay, frameDetails: motion?.details };
}

/**
 * The frame written down for the engine's own harness (the node side fetches `__rustTape` and saves it), and the
 * tape replayed on the page by an engine of its own, held to the frame it was written from (`tapeReplayed.ts`).
 * With `canary` the tape holds the page's own records alone, as it did: its replay must be caught short.
 */
async function captureTape(lab: Lab, command: RustCommand, drawing: boolean): Promise<TapeReplayed> {
  RUST.captureNext = command.capture;
  TAPE.pageOnly = Boolean(command.canary);
  lab.drawing = true;
  try {
    await lab.step(1);
  } finally {
    lab.drawing = drawing;
    TAPE.pageOnly = false;
  }
  const tape = RUST.tape;
  (window as unknown as { __rustTape: Blob | null }).__rustTape = tape;
  RUST.tape = null;
  if (!tape) return { lines: [], problems: ['no tape was written'] };
  const stats = RUST.bridge!.stats;
  const replayed = await tapeReplayed(tape, { objects: stats.objects, draws: stats.draws + stats.shadowDraws });
  if (!command.canary) return replayed;
  const caught = replayed.problems.length > 0;
  return {
    lines: [...replayed.lines, `  canary (the page's own records alone on the tape): ${caught ? 'caught' : 'MISSED'}`],
    problems: caught ? [] : [`canary missed: a tape of the page's own records alone replayed as the frame`],
  };
}

/** the most real frames the lab waits for the engine's pipelines to compile aside */
const COMPILE_FRAMES_MOST = 1200;

/**
 * Waits, on the browser's own time, until none of the engine's pipelines is compiling aside
 * (`src/engine/pipelinesAside.ts`), then draws a frame with them: a picture taken before would lack what they draw.
 */
export async function pipelinesCompiled(lab: Lab): Promise<void> {
  for (let frame = 0; frame < COMPILE_FRAMES_MOST && RUST.pipelines.compiling > 0; frame++) {
    await window.__labClock.realFrame();
  }
  await lab.step(1);
}
