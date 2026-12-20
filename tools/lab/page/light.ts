// The frame's light as the player sees it (tools/lab `light`): the hero standing in a biome, in one of the game's
// views and looking one way, the frame drawn by the game's own camera and read back from the canvas as shown. Its
// light is a share of the screen's white (SDR white: on a display in HDR mode, the OS's white for SDR content): the
// mean, by thirds of the frame (the sky's at the top through the eyes), its brightest pixels, and how much of it is
// near white, or past white where the frame is HDR. An SDR frame is read as an SDR screen shows it (gamma 2.2), an
// HDR one as the browser shows its extended sRGB (the sRGB curve, past 1 for the highlights).
//
// With HDR (`--hdr`, a page booted at `?hdr=1`: the engine's canvas is made in extended range as it starts), the same
// moment is drawn in SDR and in HDR (core/hdr.ts), the eye's adaptation held and the UI left off (it's SDR content
// over the grade), and the HDR frame, read back as floats (`extendedPixels.ts`), checked against the SDR one: under
// the knee every pixel as the SDR screen shows it at the paper white, nothing past the peak, past white where the SDR
// frame has white, its alpha 1. A frame needs pixels to judge, so this draws, where the lab's other measures never do.
//
// At every quality level and Resolution (`--levels`, `--resolutions`), the same moment is drawn again at each, set as
// the pause menu sets them, and held to the first's light: a level is there to cost less, never to look brighter.
// A level with no light in the air (Very low's: `airCells` 0, src/engine/air.ts) is held to the first drawn again
// without it: its scene is drawn straight onto the screen, with no frame of light to lay the air over, and the
// air's light is the one thing it goes without by design (from the owner: "Very low goes without").
import { setTunes, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { hdrOutput } from './hdrOutput';
import { useQuality } from '../../../src/core/quality';
import { levelDrawn } from './levelDrawn';
import { webGpuPixels } from './pixels';
import { drawnWhole } from './gpuTurns';
import { engineWorkDone } from '../../../src/engine/pipelinesAside';
import { extendedPixels } from './extendedPixels';
import { QUALITY, type QualityLevel } from '../../../src/data/quality';
import type { BiomeId } from '../../../src/data/biomes';
import type { HeldStyle } from '../../../src/types';
import { TUNE } from '../../../src/engine/globals';
import { AIR_SWITCH as AIR } from './airSwitch';
import type { RoomId } from '../../../src/data/houses';
import { enterRoom, leaveRoom, roomHere } from '../../../src/game/rooms';

/** One of the frames measured: the biome, the view and the way the view looks (degrees, 0 is +z). */
export interface LightScenario {
  biome: BiomeId;
  view: renderer.ViewMode;
  facing: number;
  /** the way the hero holds his weapons (as rolled when not given), and with it the weapon, by its base
   *  (`Fixture.weapon`) */
  gear?: HeldStyle;
  weapon?: string;
  /** where he stands (x, z; the set-up's spot off the dais when not given) */
  at?: [number, number];
  /** the hero built afresh for it (a quality's detail is the hero's from his build) */
  fresh?: boolean;
  /** the top-down view's zoom (the game's: under 1 is nearer); the game's own where none */
  zoom?: number;
  /** tunable values set for it, by their paths (`Fixture.tune`) */
  tune?: Record<string, number[]>;
  /** in the lobby's village instead of the biome: lit for `hour`, on the square or in house `room`'s room */
  village?: VillageStand;
}

/** Where in the lobby's village a frame is measured: the hour it's lit for, and the room he stands in (none: the
 *  square, out of doors). */
export interface VillageStand {
  hour: number;
  room?: RoomId;
}

/** HDR's levels, as shares of the screen's white for SDR content. */
export interface HdrLevels {
  paper: number;
  peak: number;
}

/** A quality level a frame is drawn at, and the share of the screen's pixels each way its scene is drawn at. */
export interface LevelSetting {
  level: QualityLevel;
  /** a share set over the level's own (`--resolutions`); none: the level's (`sceneShare`, data/quality.ts) */
  resolution?: number | null;
  /** one of the level's settings (`SETTINGS` in data/quality.ts) taken from another level's (`--swap`): which
   *  setting makes a level differ */
  swap?: { setting: string; from: QualityLevel };
}

export interface LightOptions {
  scenario: LightScenario;
  /** the settings the frame is drawn at again, each held to the first's light (none: the boot's alone) */
  settings?: LevelSetting[];
  /** at each setting, the hero walked this many frames too, each drawn: how its light flickers as the view moves */
  walk?: number;
  /** each setting's level read as booted and reached from each other level too, held to the same light
   *  (`lightReached.ts`) */
  reached?: boolean;
  /** the trees shown weighed too: each kind's simple crown's shade against its grown leaves' (`crownShade.ts`),
   *  with its own canaries if asked */
  shade?: { canary: boolean };
  /** the frame pictured too */
  pictures: boolean;
  /** plant faults the measures must catch: the frame at twice the exposure, and in HDR at another paper white */
  canary: boolean;
  /** the same moment drawn again in HDR at these levels, and checked against the SDR frame */
  hdr?: HdrLevels;
}

/** a pixel's light this bright or more (a share of white) is near white */
const NEAR_WHITE = 0.75;
/** the pixels read each way for the light: every this many, so a frame's sort stays small */
const SAMPLE_STEP = 2;
/** the frames stood before a frame is drawn, once the view is set (its particles, the adaptation) */
const SETTLE_FRAMES = 30;
/** with --canary: the exposure's planted factor, and how much brighter its frame's mean must come out */
const CANARY_EXPOSURE = 2;
const CANARY_BRIGHTER = 1.25;
/** a setting's frame may be this many times the first's mean, and its brightest hundredth, plus a little (dark frames) */
const LEVEL_BRIGHTER = 1.12;
const LEVEL_SLACK = 0.004;
/** and this much more of the frame near white */
const LEVEL_NEAR_WHITE = 0.002;
/** with --canary and --hdr: the paper white's planted factor, which the check under the knee must catch */
const CANARY_PAPER = 1.2;
/** how far an HDR pixel under the knee may be off the SDR one at the paper white: a share of it, and outright (an
 *  8-bit channel's step is 1/255 of the encoded value: a few % of a dark pixel's light) */
const KNEE_SHARE = 0.03;
const KNEE_LIGHT = 0.002;
/** the share of the pixels under the knee that may be off it (none should be) */
const KNEE_OFF_MOST = 0.001;
/** how far past the peak a highlight may be (float16's step) */
const PEAK_SLACK = 1.01;
/** how far the canvas's alpha may be off 1, encoded (float16's step at the brightest) */
const ALPHA_SLACK = 0.004;
/** the frames drawn to settle before the moment's SDR frame is read (`lab tour`'s) */
const SETTLE_DRAWS = 3;
/** the least the brightest highlight must reach past white in HDR (a frame clipped at white reads 1) */
const PAST_WHITE = 1.05;

/** The canvas's pixels as last drawn, each channel as encoded (1 is white), its size and whether it's HDR. */
export interface Canvas {
  pixels: Float32Array;
  width: number;
  height: number;
  hdr: boolean;
}

/** A box of the canvas's pixels, from its bottom left (the canvas reads from its bottom row up). */
export interface CanvasBox {
  left: number;
  bottom: number;
  width: number;
  height: number;
}

/** How bright a frame is, as shares of white. */
export interface FrameLight {
  mean: number;
  /** the means of its top, middle and bottom thirds */
  thirds: [number, number, number];
  p50: number;
  p90: number;
  p99: number;
  max: number;
  /** the share of its pixels at least `NEAR_WHITE` */
  nearWhite: number;
  /** the share past white (an HDR frame's highlights) */
  pastWhite: number;
  hdr: boolean;
}

/** An SDR channel's light by gamma 2.2. */
const sdrLight = (encoded: number): number => Math.max(0, encoded) ** 2.2;

/** the light of each of an SDR channel's 256 values: a byte's light worked out at each read was a sixth of a
 *  `trialzoom --spots` share's time (12 of 71 s), every frame's sampled pixels decoded by a power */
const SDR_LIGHTS = Float64Array.from({ length: 256 }, (_, byte) => sdrLight(Math.fround(byte / 255)));

/** An encoded channel's light: by the sRGB curve (extended past 1) for an HDR frame, gamma 2.2 for an SDR one (a
 *  byte's own, `SDR_LIGHTS`, where the channel is one: the canvas's pixels are its bytes over 255, as floats). */
function decoded(encoded: number, hdr: boolean): number {
  if (!hdr) {
    const byte = Math.round(encoded * 255);
    const isByte = byte >= 0 && byte <= 255 && Math.fround(byte / 255) === encoded;
    return isByte ? SDR_LIGHTS[byte] : sdrLight(encoded);
  }
  if (encoded <= 0.04045) return encoded / 12.92;
  return ((encoded + 0.055) / 1.055) ** 2.4;
}

/** The light of the pixel at `at` (its first channel's index), Rec. 709's weights. */
export function pixelLight(canvas: Canvas, at: number): number {
  const { pixels, hdr } = canvas;
  const red = decoded(pixels[at], hdr);
  const green = decoded(pixels[at + 1], hdr);
  const blue = decoded(pixels[at + 2], hdr);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The brightest channel's light of the pixel at `at`: what the grade grows past the knee. */
export function topLight(canvas: Canvas, at: number): number {
  const { pixels, hdr } = canvas;
  return Math.max(decoded(pixels[at], hdr), decoded(pixels[at + 1], hdr), decoded(pixels[at + 2], hdr));
}

/** The canvas's active frame size in its own pixels. */
export function canvasSize(): { width: number; height: number } {
  const { width, height } = renderer.frameRect();
  return { width, height };
}

/** Bytes as encoded channels (a byte loop: `Float32Array.from` with a mapping took most of a measure's time). */
function channelsOf(bytes: Uint8Array): Float32Array {
  const channels = new Float32Array(bytes.length);
  for (let at = 0; at < bytes.length; at++) channels[at] = bytes[at] / 255;
  return channels;
}

/** The canvas's pixels as last drawn: all of them, or those of `box`. */
function readCanvas(box?: CanvasBox): Canvas {
  const frame = renderer.frameRect();
  const { left, bottom, width, height } = box ?? { left: 0, bottom: 0, width: frame.width, height: frame.height };
  return readWebGpuCanvas({ left, bottom, width, height });
}

/** A frame as read back, before its bytes are made channels: what a measure of thousands of frames keeps of each
 *  (`villageHallEntry.ts`: making every frame's 8 MB of bytes floats was a quarter of its time). The WebGPU canvas
 *  is read as `pixels`; `bytes` are what a WebGL read gave, none now. */
export interface RawFrame {
  bytes: Uint8Array | null;
  pixels: Float32Array | null;
  width: number;
  height: number;
}

/** The frame drawn now by the game's own camera and read back whole. */
export function drawRaw(lab: Lab): RawFrame {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = drawing;
  }
  const { pixels, width, height } = readCanvas();
  return { bytes: null, pixels, width, height };
}

/** A raw frame as a canvas's pixels, as `drawFrame` gives them. */
export function canvasOf(raw: RawFrame): Canvas {
  const { width, height } = raw;
  if (raw.pixels) return { pixels: raw.pixels, width, height, hdr: true };
  return { pixels: channelsOf(raw.bytes!), width, height, hdr: false };
}

/** `box` of the WebGPU canvas as last drawn, its rows from the bottom up. Its HDR canvas isn't read so: SDR only. */
function readWebGpuCanvas(box: CanvasBox): Canvas {
  const { left, bottom, width, height } = box;
  const frame = renderer.frameRect();
  const top = frame.top + frame.height - bottom - height;
  const rows = webGpuPixels({ left: frame.left + left, top, width, height }).data;
  const bytes = new Uint8Array(width * height * 4);
  const rowBytes = width * 4;
  for (let row = 0; row < height; row++) {
    const from = (height - 1 - row) * rowBytes;
    bytes.set(rows.subarray(from, from + rowBytes), row * rowBytes);
  }
  return { pixels: channelsOf(bytes), width, height, hdr: false };
}

/** The frame drawn now by the game's own camera, as the player sees it; returns its pixels, or those of `box`. */
export function drawFrame(lab: Lab, box?: CanvasBox): Canvas {
  drawNow(lab);
  return readCanvas(box);
}

/** The frame drawn now by the game's own camera, the lab's drawing on for it. */
function drawNow(lab: Lab): void {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = drawing;
  }
}

/** how many frames `wholeFrame` draws at one moment, the browser let go after each, before the frame it reads */
const READS_LANDED_FRAMES = 3;

/**
 * The engine's reads of its own frames let land (`READS_LANDED_FRAMES` frames drawn at one moment, each waited for
 * on the GPU with the browser let go): the pool's culling keeps the clusters a frame read back, which come on the
 * browser's time, never within a stepped frame, as the grass count's do (`drainReads` in `grassCount.ts`).
 */
async function readsLanded(lab: Lab): Promise<void> {
  for (let frame = 0; frame < READS_LANDED_FRAMES; frame++) {
    drawNow(lab);
    await engineWorkDone();
    await window.__labClock.realFrame();
  }
}

/**
 * The frame drawn now as `drawFrame` draws it, once the engine's reads have landed (`readsLanded`) and it draws
 * whole: drawn again in the browser's next frames while a pipeline it asks for still compiles aside (`drawnWhole`:
 * the engine leaves that draw out), and read in the task that drew it. Read at once, the Trials' chamber from above
 * round the tunnel's bend read 1.45% lit on a loaded PC where it reads 2.82%, and `lab check` failed or passed it
 * by the load; drawn whole alone, it still did under main's engine, which culls by clusters read back.
 */
export async function wholeFrame(lab: Lab, box?: CanvasBox): Promise<Canvas> {
  await readsLanded(lab);
  await drawnWhole(() => drawNow(lab));
  return readCanvas(box);
}

/** The value `share` of the way up sorted `values`. */
function percentile(values: Float32Array, share: number): number {
  return values[Math.min(values.length - 1, Math.floor(values.length * share))];
}

/** How bright `canvas` is. */
export function lightOf(canvas: Canvas): FrameLight {
  const { width, height } = canvas;
  const lights: number[] = [];
  const thirds = [0, 0, 0];
  const counts = [0, 0, 0];
  let nearWhite = 0;
  let pastWhite = 0;
  for (let y = 0; y < height; y += SAMPLE_STEP) {
    // (the canvas reads from its bottom row up)
    const third = Math.min(2, Math.floor((height - 1 - y) / height * 3));
    for (let x = 0; x < width; x += SAMPLE_STEP) {
      const light = pixelLight(canvas, (y * width + x) * 4);
      lights.push(light);
      thirds[third] += light;
      counts[third]++;
      if (light >= NEAR_WHITE) nearWhite++;
      if (light > 1) pastWhite++;
    }
  }
  const sorted = Float32Array.from(lights).sort();
  return {
    mean: (thirds[0] + thirds[1] + thirds[2]) / sorted.length,
    thirds: [thirds[0] / counts[0], thirds[1] / counts[1], thirds[2] / counts[2]],
    p50: percentile(sorted, 0.5),
    p90: percentile(sorted, 0.9),
    p99: percentile(sorted, 0.99),
    max: sorted[sorted.length - 1],
    nearWhite: nearWhite / sorted.length,
    pastWhite: pastWhite / sorted.length,
    hdr: canvas.hdr,
  };
}

/** What the HDR frame did against the SDR frame of the same moment. */
interface HdrCheck {
  /** the share of the pixels under the knee that were off the SDR frame at the paper white, and the worst */
  offShare: number;
  worst: string;
  /** the brightest pixel's brightest channel, a share of white */
  brightest: number;
}

/**
 * The HDR frame against the SDR one, pixel by pixel: under the knee (the SDR pixel's brightest channel, as shown)
 * each as the SDR screen shows it at `paper`, and the brightest channel anywhere.
 */
function againstSdr(sdr: Canvas, hdr: Canvas, paper: number): HdrCheck {
  let under = 0;
  let off = 0;
  let worst = '';
  let worstBy = 0;
  let brightest = 0;
  for (let at = 0; at < sdr.pixels.length; at += 4) {
    brightest = Math.max(brightest, topLight(hdr, at));
    if (topLight(sdr, at) >= renderer.HDR_KNEE) continue;
    under++;
    const wanted = pixelLight(sdr, at) * paper;
    const got = pixelLight(hdr, at);
    const by = Math.abs(got - wanted);
    if (by <= wanted * KNEE_SHARE + KNEE_LIGHT) continue;
    off++;
    if (by > worstBy) {
      worstBy = by;
      worst = `${got.toFixed(4)} where the SDR frame's ${wanted.toFixed(4)}`;
    }
  }
  return { offShare: off / Math.max(1, under), worst, brightest };
}

/** The frame drawn now in HDR, read back as floats (past 1 where it's brighter than white); null where this browser
 *  reads no half floats. */
function drawExtended(lab: Lab): Canvas | null {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = drawing;
  }
  const read = extendedPixels();
  return read && { ...read, hdr: true };
}

/** Whether `canvas` has a pixel at white (its brightest channel 0.98 of it or more). */
function whiteIn(canvas: Canvas): boolean {
  for (let at = 0; at < canvas.pixels.length; at += 4) {
    if (topLight(canvas, at) >= 0.98) return true;
  }
  return false;
}

/** How far the canvas shown's alpha is off 1 at most: an opaque frame's, whatever was added to the scene under it.
 *  (#575: the forest's shafts of light, added, left 2 and 3 in the frame's alpha, which a Mac's screen multiplied the
 *  colour by: flat bright bands where the shafts stood. Windows shows such a canvas the same.) */
function shownAlphaOff(shown: Float32Array): number {
  let most = 0;
  for (let index = 3; index < shown.length; index += 4) most = Math.max(most, Math.abs(shown[index] - 1));
  return most;
}

/** A scenario's name: `forest first 90°`. */
export function scenarioName(scenario: LightScenario): string {
  const { village } = scenario;
  if (!village) return `${scenario.biome} ${scenario.view} ${scenario.facing}°`;
  const place = village.room ?? 'outdoors';
  return `village ${village.hour}h ${place} ${scenario.view} ${scenario.facing}°`;
}

const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** A frame's light as a line. */
export function lightLine(light: FrameLight): string {
  const thirds = light.thirds.map((mean) => mean.toFixed(3)).join(' / ');
  const spread = `p50 ${light.p50.toFixed(3)}, p90 ${light.p90.toFixed(3)}, p99 ${light.p99.toFixed(3)}`;
  const past = light.hdr ? `, past white ${percent(light.pastWhite)}` : '';
  return `mean ${light.mean.toFixed(3)} (thirds ${thirds}), ${spread}, max ${light.max.toFixed(2)}, `
    + `near white ${percent(light.nearWhite)}${past}`;
}

/** The camera turned to look along `facing` (rad, 0 is +z): in the close views the body follows the camera's look. */
export async function lookAlong(lab: Lab, facing: number): Promise<void> {
  // (the camera looks along its yaw and a half turn)
  const yaw = facing - Math.PI;
  const turn = Math.atan2(Math.sin(yaw - renderer.cameraYaw()), Math.cos(yaw - renderer.cameraYaw()));
  await lab.step(1, () => ({ look: [-turn / CAMERA.lookSpeed, 0] }));
}

/** The hero set up standing in `scenario`'s biome and view, looking its way, the frame settled. */
export async function standIn(lab: Lab, scenario: LightScenario): Promise<void> {
  if (scenario.village) {
    await standInVillage(lab, scenario, scenario.village);
    return;
  }
  if (G.arena.biome !== scenario.biome) G.arena.setBiome(scenario.biome);
  const facing = scenario.facing * Math.PI / 180;
  const { view, gear, weapon, at, fresh, tune } = scenario;
  await lab.setup({ view, facing, gear, weapon, at, fresh, tune });
  if (scenario.view !== 'top') await lookAlong(lab, facing);
  if (scenario.zoom !== undefined) renderer.setZoom(scenario.zoom);
  await lab.step(SETTLE_FRAMES);
}

/** the frames a room is given to open (its folk, the warm-up it waits for) */
const ROOM_FRAMES = 600;

/**
 * The hero stood in the lobby's village lit for `stand.hour` (as `lab tour` stands him: `standAt` in draws.ts), on
 * its square or in a house's room, in `scenario`'s view and looking its way, the frame settled.
 */
async function standInVillage(lab: Lab, scenario: LightScenario, stand: VillageStand): Promise<void> {
  // (imported as it runs: draws.ts imports this module)
  const { standAt } = await import('./draws');
  leaveRoom(true);
  const { view, zoom } = scenario;
  await standAt(lab, { biome: G.arena.biome, view, village: true, hour: stand.hour, zoom });
  // (`standAt`'s set-up takes no tunable values: set over it)
  setTunes(scenario.tune ?? {});
  if (stand.room) {
    const room = stand.room;
    enterRoom(room);
    await lab.until(() => roomHere() === room, ROOM_FRAMES, `light: the ${room}'s room never opened`);
  }
  if (scenario.view !== 'top') await lookAlong(lab, scenario.facing * Math.PI / 180);
  await lab.step(SETTLE_FRAMES);
}

/** a walk's flicker may be this many times the first setting's, plus this much of the frame's mean */
const FLICKER_MOST = 1.5;
const FLICKER_SLACK = 0.002;

/** How a walk's frames flickered: the mean change of the frame's light from a frame to the next, as a share of its
 *  mean, and the largest. */
interface Flicker {
  mean: number;
  most: number;
}

/**
 * The hero walked `frames` frames, each drawn: how the frame's light changes from one to the next. A glow gathered
 * from too few of the scene's pixels is caught by one frame and missed by the next as the view moves (from play, at
 * Very low: "blinding light... it only happens when I'm moving").
 */
async function walkFlicker(lab: Lab, frames: number): Promise<Flicker> {
  const means: number[] = [];
  await lab.step(frames, () => ({ keys: ['d'] }), () => {
    means.push(lightOf(drawFrame(lab)).mean);
  });
  const whole = means.reduce((sum, mean) => sum + mean, 0) / means.length;
  const changes = means.slice(1).map((mean, at) => Math.abs(mean - means[at]) / whole);
  return { mean: changes.reduce((sum, change) => sum + change, 0) / changes.length, most: Math.max(...changes) };
}

/** A small share as a line says it. */
const share = (of: number): string => `${(of * 100).toFixed(2)}%`;

/** The share of the screen's pixels each way `setting` draws the scene at: its own, or its level's (all of them on
 *  a commit from before the levels carried one). */
function shareOf(setting: LevelSetting): number {
  const levels = (QUALITY[setting.level] as { sceneShare?: number }).sceneShare ?? 1;
  return setting.resolution ?? levels;
}

/** A setting as a line names it. */
function settingName(setting: LevelSetting): string {
  const level = `${setting.level} at ${Math.round(shareOf(setting) * 100)}%`;
  if (!setting.swap) return level;
  return `${level} with ${setting.swap.from}'s ${setting.swap.setting}`;
}

/** The level's preset with `swap`'s setting taken from another level's, put to use as `useQuality` puts it, and the
 *  preset given back its own (what the level put to use keeps is read from the preset as it's applied). */
function useQualityWith(level: QualityLevel, swap: LevelSetting['swap']): void {
  if (!swap) {
    useQuality(level);
    return;
  }
  const preset = QUALITY[level] as unknown as Record<string, unknown>;
  if (!(swap.setting in preset)) throw new Error(`light --swap: no quality setting ${swap.setting}`);
  const own = preset[swap.setting];
  preset[swap.setting] = (QUALITY[swap.from] as unknown as Record<string, unknown>)[swap.setting];
  try {
    useQuality(level);
  } finally {
    preset[swap.setting] = own;
  }
}

/** `setting` put to use as the pause menu puts it and drawn by its own making (`levelDrawn.ts`: read before it,
 *  a level's frame was the level before's making), the frame settled under it and drawn whole. */
async function settle(lab: Lab, setting: LevelSetting): Promise<void> {
  useQualityWith(setting.level, setting.swap);
  // (after the level, which sets its own share: a share asked for stands over it)
  if (setting.resolution != null) renderer.setResolutionShare(setting.resolution);
  await levelDrawn(lab);
  await lab.step(SETTLE_FRAMES);
  // (a level whose shading is another making has its pipelines made aside, on the browser's time: drawn before
  // they are, its draws are left out, and High's plain lit shading swapped into Very low read a black frame)
  await drawnWhole(() => drawFrame(lab));
}

/** Whether `setting` draws the light in the air (its level's `airCells`, or the level's it's swapped from). */
function drawsAir(setting: LevelSetting): boolean {
  const from = setting.swap?.setting === 'airCells' ? setting.swap.from : setting.level;
  return QUALITY[from].airCells > 0;
}

/** The frame as it's settled now, drawn again without the light in the air: what a level that goes without it is
 *  held to. */
async function withoutAir(lab: Lab): Promise<FrameLight> {
  const on = AIR.on;
  AIR.on = 0;
  try {
    await lab.step(SETTLE_FRAMES);
    return lightOf(drawFrame(lab));
  } finally {
    AIR.on = on;
  }
}

/** What makes `frame` brighter than `first` allows, in words; none where it's within it. */
function brighterThan(first: FrameLight, frame: FrameLight): string[] {
  const over: string[] = [];
  const most = (light: number): number => light * LEVEL_BRIGHTER + LEVEL_SLACK;
  if (frame.mean > most(first.mean)) over.push(`mean ${frame.mean.toFixed(3)} against ${first.mean.toFixed(3)}`);
  if (frame.p99 > most(first.p99)) over.push(`its brightest hundredth ${frame.p99.toFixed(3)} against ${first.p99.toFixed(3)}`);
  if (frame.nearWhite > first.nearWhite + LEVEL_NEAR_WHITE) {
    over.push(`near white ${percent(frame.nearWhite)} against ${percent(first.nearWhite)}`);
  }
  return over;
}

/** What makes `frame` darker than `first` allows, in words (its mean under the first's by as much as `brighterThan`
 *  lets it be over); none where it's within it. A level is there to cost less, never to change how bright the scene
 *  is (from the owner: "quality level should not change overall/average scene brightness"; #1122). */
function darkerThan(first: FrameLight, frame: FrameLight): string[] {
  const least = first.mean / LEVEL_BRIGHTER - LEVEL_SLACK;
  if (frame.mean >= least) return [];
  return [`mean ${frame.mean.toFixed(3)} against ${first.mean.toFixed(3)}`];
}

/** The last setting drawn again at `factor` times the exposure: what `judge` found of it, in words. */
function atExposure(lab: Lab, factor: number, judge: (frame: FrameLight) => string[]): string[] {
  const exposure = TUNE.exposure;
  TUNE.exposure = exposure * factor;
  try {
    return judge(lightOf(drawFrame(lab)));
  } finally {
    TUNE.exposure = exposure;
  }
}

/**
 * The same moment at each of `settings`, each frame's light held to the first's: a problem where one is brighter or
 * darker. With a canary, the last drawn again at twice the exposure, which must be found brighter, and at half, which
 * must be found darker. The first is put back after.
 */
async function levelsRound(lab: Lab, name: string, settings: LevelSetting[], pictures: boolean, canary: boolean,
  walk = 0, scenario?: LightScenario): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let first: FrameLight | undefined;
  // (the first drawn again without the light in the air, for a level that goes without it)
  let firstAirless: FrameLight | undefined;
  let firstFlicker: Flicker | undefined;
  const airless = settings.some((setting) => !drawsAir(setting)) && drawsAir(settings[0]);
  for (const setting of settings) {
    await settle(lab, setting);
    const frame = lightOf(drawFrame(lab));
    if (!first) {
      first = frame;
      if (airless) {
        firstAirless = await withoutAir(lab);
        lines.push(`  ${settingName(setting)}, the air left out: ${lightLine(firstAirless)}`);
      }
    }
    const held = !drawsAir(setting) && firstAirless ? firstAirless : first;
    const against = held === first ? settingName(settings[0]) : `${settingName(settings[0])} without the air`;
    const over = brighterThan(held, frame);
    const under = darkerThan(held, frame);
    const verdict = `${over.length ? ' (BRIGHTER)' : ''}${under.length ? ' (DARKER)' : ''}`;
    lines.push(`  ${settingName(setting)}: ${lightLine(frame)}${verdict}`);
    if (over.length) problems.push(`${name}: ${settingName(setting)} is brighter than ${against}: ${over.join(', ')}`);
    if (under.length) problems.push(`${name}: ${settingName(setting)} is darker than ${against}: ${under.join(', ')}`);
    if (pictures) moments.push(await lab.screen(`${name} ${settingName(setting)}`, [lightLine(frame)]));
    if (walk > 0) {
      const flicker = await walkFlicker(lab, walk);
      firstFlicker ??= flicker;
      const over = flicker.mean > firstFlicker.mean * FLICKER_MOST + FLICKER_SLACK;
      lines.push(`    walking: its light changes ${share(flicker.mean)} a frame, at most ${share(flicker.most)}`
        + `${over ? ' (FLICKERS)' : ''}`);
      if (over) {
        problems.push(`${name}: ${settingName(setting)} flickers as the hero walks: ${share(flicker.mean)} a frame `
          + `against ${settingName(settings[0])}'s ${share(firstFlicker.mean)}`);
      }
      if (scenario) await standIn(lab, scenario);
    }
  }
  if (canary && first) {
    const held = first;
    const brighter = atExposure(lab, CANARY_EXPOSURE, (frame) => brighterThan(held, frame));
    lines.push(`  canary, the last at ${CANARY_EXPOSURE} times the exposure: ${brighter.join(', ') || 'not found brighter'}`);
    if (!brighter.length) problems.push(`${name}: the canary's brighter setting went unseen`);
    const darker = atExposure(lab, 1 / CANARY_EXPOSURE, (frame) => darkerThan(held, frame));
    lines.push(`  canary, the last at 1/${CANARY_EXPOSURE} of the exposure: ${darker.join(', ') || 'not found darker'}`);
    if (!darker.length) problems.push(`${name}: the canary's darker setting went unseen`);
  }
  await settle(lab, settings[0]);
  return { text: lines.join('\n'), problems, moments };
}

/** The exposure canary: the frame drawn again at twice the exposure, a problem unless it's found brighter. */
function exposureCanary(lab: Lab, name: string, frame: FrameLight, lines: string[], problems: string[]): void {
  const exposure = TUNE.exposure;
  TUNE.exposure = exposure * CANARY_EXPOSURE;
  const planted = lightOf(drawFrame(lab));
  TUNE.exposure = exposure;
  lines.push(`  canary, at ${CANARY_EXPOSURE} times the exposure: mean ${planted.mean.toFixed(3)}`);
  if (planted.mean < frame.mean * CANARY_BRIGHTER) {
    problems.push(`${name}: the canary's brighter frame went unseen (mean ${planted.mean.toFixed(3)})`);
  }
}

/** The SDR frame at this moment, the eye's adaptation held and a few frames drawn first to settle (as `lab tour`
 *  draws a stand twice): the HDR frame is held to it pixel by pixel. */
function settledSdr(lab: Lab): Canvas {
  for (let draw = 0; draw < SETTLE_DRAWS; draw++) drawFrame(lab);
  return drawFrame(lab);
}

/**
 * The same moment in HDR at `levels`, against the SDR frame, both drawn with the eye's adaptation held: its light,
 * the pixels under the knee off the SDR frame, the brightest, past white where the SDR frame has white, and its
 * alpha. With a canary, drawn again at another paper white, which the check under the knee must catch. HDR is set off
 * again after, and the adaptation let go.
 */
async function hdrRound(lab: Lab, name: string, levels: HdrLevels, canary: boolean): Promise<Report> {
  const output = await hdrOutput();
  if (!output) return { text: '', problems: [`${name}: this tree has no HDR output (src/core/hdr.ts)`] };
  const lines: string[] = [];
  const problems: string[] = [];
  // (the scene alone: the UI's panels and the world's labels are drawn over the grade as SDR content, by the sRGB
  // curve at the screen's own white, as the page's UI was over three's HDR canvas, never at the paper white)
  renderer.holdAdaptation(true);
  renderer.showPanels(false);
  renderer.showOverlays(false);
  const sdr = settledSdr(lab);
  // (the SDR frame drawn again: how still the moment stands, which the HDR frame's check leans on)
  const again = againstSdr(sdr, drawFrame(lab), 1);
  lines.push(`  the SDR frame drawn again: ${percent(again.offShare)} off it under the knee`);
  if (again.offShare > KNEE_OFF_MOST) {
    problems.push(`${name}: the SDR frame drawn twice differs (${percent(again.offShare)}): no moment to hold HDR to`);
  }
  output.setHdrSettings(levels);
  await output.forceHdr(true);
  try {
    if (!output.hdrActive()) {
      return { text: '', problems: [`${name}: HDR never came on (no WebGPU, or no extended range)`] };
    }
    const hdr = drawExtended(lab);
    if (!hdr) return { text: '', problems: [`${name}: this browser reads no half floats off a canvas`] };
    const check = againstSdr(sdr, hdr, levels.paper);
    lines.push(`  HDR at paper ${levels.paper}, peak ${levels.peak}: ${lightLine(lightOf(hdr))}`);
    const worst = check.worst ? ` (worst ${check.worst})` : '';
    lines.push(`  under the knee: ${percent(check.offShare)} off the SDR frame${worst}; `
      + `brightest ${check.brightest.toFixed(2)} of the peak's ${levels.peak}`);
    if (check.offShare > KNEE_OFF_MOST) {
      problems.push(`${name}: HDR under the knee is off the SDR frame (${percent(check.offShare)})`);
    }
    if (check.brightest > levels.peak * PEAK_SLACK) {
      problems.push(`${name}: HDR goes past its peak (${check.brightest.toFixed(2)})`);
    }
    // (a frame with white in it shows its highlights past white: read clipped at 1, or drawn SDR, it wouldn't)
    if (whiteIn(sdr) && check.brightest < PAST_WHITE) {
      problems.push(`${name}: HDR shows nothing past white (brightest ${check.brightest.toFixed(2)})`);
    }
    const alphaOff = shownAlphaOff(hdr.pixels);
    lines.push(`  the canvas's alpha: at most ${alphaOff.toFixed(4)} off 1`);
    if (alphaOff > ALPHA_SLACK) {
      problems.push(`${name}: the HDR canvas's alpha isn't 1 everywhere (off by ${alphaOff.toFixed(4)})`);
    }
    if (canary) {
      output.setHdrSettings({ paper: levels.paper * CANARY_PAPER });
      const plantedFrame = drawExtended(lab);
      const planted = plantedFrame ? againstSdr(sdr, plantedFrame, levels.paper) : { offShare: 0 };
      output.setHdrSettings(levels);
      const caught = percent(planted.offShare);
      lines.push(`  canary, at ${CANARY_PAPER} times the paper white: ${caught} off under the knee`);
      if (planted.offShare <= KNEE_OFF_MOST) {
        problems.push(`${name}: the canary's paper white went unseen under the knee`);
      }
    }
  } finally {
    await output.forceHdr(false);
    renderer.holdAdaptation(false);
    renderer.showPanels(true);
    renderer.showOverlays(true);
  }
  return { text: lines.join('\n'), problems };
}

/**
 * `lab light`, one scenario: the frame's light, pictured if asked, and in HDR if asked; with a canary, faults planted
 * that the measures must catch.
 */
export async function light(lab: Lab, options: LightOptions): Promise<Report> {
  const name = scenarioName(options.scenario);
  await (await hdrOutput())?.forceHdr(false);
  await standIn(lab, options.scenario);
  const sdr = drawFrame(lab);
  const frame = lightOf(sdr);
  const lines = [`${name}: ${lightLine(frame)}`];
  const problems: string[] = [];
  if (frame.max <= 0) problems.push(`${name}: the frame is black (nothing was drawn)`);
  if (options.canary) exposureCanary(lab, name, frame, lines, problems);
  const moments: Pictured[] = [];
  if (options.pictures) moments.push(await lab.screen(name, [lightLine(frame)]));
  if (options.hdr) {
    const round = await hdrRound(lab, name, options.hdr, options.canary);
    if (round.text) lines.push(round.text);
    problems.push(...round.problems);
  }
  if (options.shade) {
    const { shadeRound } = await import('./crownShade');
    const round = shadeRound(name, options.shade.canary);
    if (round.text) lines.push(round.text);
    problems.push(...round.problems);
  }
  if (options.reached && options.settings?.length) {
    const { reachedRound } = await import('./lightReached');
    const round = await reachedRound(lab, name, options.settings, options.canary);
    lines.push(round.text);
    problems.push(...round.problems);
  }
  if (options.settings?.length) {
    const round = await levelsRound(lab, name, options.settings, options.pictures, options.canary, options.walk,
      options.scenario);
    lines.push(round.text);
    problems.push(...round.problems);
    moments.push(...round.moments ?? []);
  }
  if (options.scenario.village) leaveRoom(true);
  return { text: lines.join('\n'), problems, moments };
}
