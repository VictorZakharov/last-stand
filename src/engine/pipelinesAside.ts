// The engine's scene pipelines compiled aside, off the GPU process's main thread. The engine (wgpu) makes a pipeline
// by the browser's `createRenderPipeline`, which compiles it there and then: with it the page's own compositing
// waits, loading bar and all, and a pipeline first needed in a frame held that frame (from play: "first RMB cast in
// fight lags 2-3sec", "first 3 skill cast (maelstorm) also lags 3-4sec", "all loading bars should be 100% smooth").
// wgpu has no way to ask for the browser's `createRenderPipelineAsync`, which compiles on the GPU process's other
// threads, so the page asks in its place: the engine is handed a stand-in at once, the real pipeline is compiled
// aside, and a draw with a stand-in not yet ready is left out (the thing shows a few frames late; nothing waits).
// Only the engine's device, and only the pipelines of its scene (their labels): its post chain's and its maps' are
// made as it boots and drawn with at once.
import { delivery, type AsideCount } from './pkg/bulwark.js';
import type { Mesh, Node } from './api/index.ts';
import { afterItsFirst } from './compileOnce';
import { keptPipeline } from './pipelinesKept';
import { SHADING_WAITS } from './shadingWaits';
import { frameShown } from './leftOutWatch';
import { probeDepthOnly } from './depthProbe';
import type { GpuSaid } from './looksPicked';
import { fault, watchDevice } from './said';

/** what the page asks of the engine ahead of a frame, set as the engine boots (`index.ts`): for the game's code
 *  that can't import the engine (core/shaders.ts' warm-ups, a cycle through the renderer) */
export const AHEAD = {
  /** `objects` and all under them handed to the engine with the pipelines they'll draw with, shown or not */
  prepare: null as ((objects: readonly Node[]) => void) | null,
  /** Offstage geometry prepared before its first pose can request a reduced index. */
  loadMeshes: null as ((root: Node, steps: readonly number[]) => Generator<void | Promise<void>>) | null,
  /** One mesh alone, yielding between heavy uploads. The hall already walks the whole hierarchy. */
  turnsOf: null as ((mesh: Mesh) => Generator<void, void, undefined>) | null,
  /** `prepare`'s work in turns: the GPU's queue waited for every `HAND_OVER_MOST` bytes handed over
   *  (`handOverPaced`) */
  handOver: null as ((objects: readonly Node[], slice?: number, pause?: () => Promise<void>) => Promise<void>) | null,
  /** the effects' pipelines at a quarter of the screen's pixels asked for (`Ahead.readyQuarters`): those met so
   *  far, and each met from now on as it's met */
  readyQuarters: null as (() => void) | null,
  /** the materials asked for apart by `readyQuarters` drawn by their looks' own pipelines (`Ahead.useApart`) */
  useApart: null as (() => void) | null,
  /** the first `lamps` lamps' shadows drawn of `casters`, which stand still (world/lampAtlas.ts asks, as it asks
   *  three for its atlas; `lampShadows.ts` draws them) */
  bakeLamps: null as ((casters: Mesh[], lamps: number, place: Node) => void) | null,
  /** how many times the props have changed (world/destructible.ts `state.rev`, told here: the engine can't import
   *  the world's props, a cycle through the overlays): a place's own lights' shadows are drawn again then */
  propsRev: 0,
  /** whether the still lights' bake is under way (Bulwark's `baking`): drawn a step at the head of each
   *  frame, its lamps out of the frame's loop and not yet in the volume till it's done */
  baking: null as (() => boolean) | null,
  /** whether a readying loading bar (biome/room/heroes) is currently covering the screen (game/warm.ts `isReadying`) */
  readying: null as (() => boolean) | null,
  /** the places the walk of the scene passes over now (`Ahead.walk`), none for every place met: the village's while a
   *  fight is readied or fought (game/biomeReady.ts) */
  passedOver: null as (() => ReadonlySet<Node> | null) | null,
  /** live sub-step progress (0..1) reported to the boot loading screen while pipelines compile or lamps bake */
  progress: null as ((share: number) => void) | null,
};

/** the engine's scene pipelines: how many were asked for, and how many are still compiling */
/** `depthRefused`: a pipeline of the depth drawn first was refused, so the frame is drawn without that pass */
export const PIPELINES = {
  made: 0,
  compiling: 0,
  refused: 0,
  depthRefused: false,
  /** what the boot waited on, for a slow boot's report (perf/upload.ts lays them among its steps): when (ms from
   *  the navigation) and what. A 48 s boot (BM6R-CTRB) said only which loading step was long. */
  notes: [] as [number, string][],
  /** the ms the loading screens may still wait for pipelines, all their waits together (`pipelinesReady`) */
  waitLeft: 12000,
  /** how many were first asked for once the loading screens were done with (`waitLeft` endless) */
  late: 0,
  /** how many times a pass set a pipeline still compiling since this was last set to 0: each a thing left out of
   *  a frame (`sceneReady` reads a frame's) */
  unready: 0,
  /** a harness's: pipelines asked for from now on stay unready until `releaseHeld` (`lab rustcheck`: a frame
   *  drawn with pipelines still compiling, as a busy GPU's process leaves one); 'beside', those alone that no
   *  loading bar waits for (`pipelinesBeside`: a villager's head) */
  hold: false as boolean | 'beside',
  /** a harness's: pipelines asked for from now on are made there and then (`createRenderPipeline`), still counted
   *  as made and as late, so no frame leaves a draw out for one compiling (`lab village`: with 8 sessions on one GPU
   *  the pipelines a check's frames asked for came a varying number of frames late, and checks that passed alone
   *  read a lamp flickering, a fog warmer, the grass undrawn) */
  atOnce: false,
  /** a warm-up behind the lobby is on (`behindTheLobby` in core/shaders.ts): what it asks for is the boot's, made
   *  ahead of the thing it's for, so not counted as first asked for in play */
  behind: false,
  /** the boot is on, till the lobby's frame is drawn with nothing compiling (`sceneReady`): the pipelines drawn
   *  every frame are compiled aside meanwhile too (`ASIDE_BOOTING`) */
  booting: true,
};

/** Each pipeline first asked for in play (`PIPELINES.late`), as a report says it: what it is, the scene's described
 *  by its shaders' entries, its targets, depth and samples (core/shaders.ts' `lateCompiles`, the performance report's
 *  "Shaders compiled after load"). */
export const LATE_PIPELINES: string[] = [];

/** Whether a pipeline asked for now is first asked for in play: the loading screens done with, no warm-up behind
 *  the lobby on. */
const inPlay = (): boolean => PIPELINES.waitLeft === Infinity && !PIPELINES.behind;

/** the pipelines compiled and held back (`PIPELINES.hold`): each made ready, or refused, by its call */
let held: { kind: string; ready: () => void; refuse: () => void }[] = [];

/** A harness's: every pipeline held back made ready (`PIPELINES.hold`, which this ends). */
export function releaseHeld(): void {
  PIPELINES.hold = false;
  for (const { ready } of held.splice(0)) ready();
}

/** A harness's: every pipeline held back refused, as a device that can't make it does (`PIPELINES.hold`, which this ends). */
export function refuseHeld(): void {
  PIPELINES.hold = false;
  for (const { refuse } of held.splice(0)) refuse();
}

/** A harness's: those of one kind held back made ready (`kindOf`), the rest held on: how many. A depth's small
 *  pipeline is made long before its shading's (`lab shownwhole`'s hole). */
export function releaseHeldOf(kind: string): number {
  const these = held.filter((pipeline) => pipeline.kind === kind);
  held = held.filter((pipeline) => pipeline.kind !== kind);
  for (const { ready } of these) ready();
  return these.length;
}

/** how many pipelines first asked for in play are said among the notes */
const LATE_NOTED = 40;

/** the engine's device, for asking how long the GPU's process takes to answer */
let asked: Device | null = null;

/** The engine's device (none before it boots): `lab programs` compiles its pipelines again on it. */
export const engineDevice = (): object | null => asked;

/** What the engine asked of the adapter for its device: the limits past WebGPU's own and the features beyond its
 *  core (`lab programs --limits` holds them to what every device must give), and what its adapter says of its GPU. */
export const DEVICE_ASKED = {
  limits: {} as Record<string, number>,
  features: [] as string[],
  gpu: undefined as GpuSaid | undefined,
};

/** How long the GPU's process takes to answer the engine's device now (ms): past a frame or two, it's busy with
 *  something that holds every canvas's frames with it. -1 with no device. */
async function gpuAnswerMs(): Promise<number> {
  const queue = (asked as unknown as { queue?: { onSubmittedWorkDone?: () => Promise<void> } } | null)?.queue;
  if (!queue?.onSubmittedWorkDone) return -1;
  const began = performance.now();
  await queue.onSubmittedWorkDone();
  return performance.now() - began;
}

/** Resolves once the engine's device has done the work sent to it so far (at once before the engine has one): the
 *  engine draws the game on a device of its own, which waiting on three's never waited for. */
export async function engineWorkDone(): Promise<void> {
  if (delivery.drain) await delivery.drain();
  const queue = (asked as unknown as { queue?: { onSubmittedWorkDone?: () => Promise<void> } } | null)?.queue;
  await queue?.onSubmittedWorkDone?.();
}

/** The bytes handed to the engine for the GPU (meshes' buffers, maps' first levels: `geometry.ts`, `maps.ts`), and
 *  the count as the hand-over last waited for the GPU's queue (`handOverPaced`). */
export const HANDED = { bytes: 0, pausedAt: 0 };

/** Default bytes between GPU fences. While booting, follow the turnaround of the previous
 *  batch. A fast queue gets more work per trip. Back off above a 144 Hz frame, including
 *  when it was the page that was too busy to take the reply. */
const HAND_OVER_MOST = 8 << 20;
let bootBatch = HAND_OVER_MOST;

/**
 * Waits for the engine's queue after each batch of uploads. The GPU's
 * process takes what the page sends in one block of commands on its main thread, and the compositor draws nothing
 * meanwhile: a return's warm-ups handed over 335 MB of meshes and maps in two bursts, the loading screen still for
 * 200 to 300 ms at each (`npm run stalls -- --scenario boot --film-boot --dawn`: `DawnCommands` on `CrGpuMain`).
 */
export async function handOverPaced(): Promise<void> {
  const boot = PIPELINES.booting && !!asked;
  if (HANDED.bytes - HANDED.pausedAt < (boot ? bootBatch : HAND_OVER_MOST)) return;
  HANDED.pausedAt = HANDED.bytes;
  const start = performance.now();
  await engineWorkDone();
  if (!boot) return;
  const ms = performance.now() - start;
  if (ms > 7) bootBatch = Math.max(2 << 20, bootBatch / 2);
  else if (ms < 3) bootBatch = Math.min(16 << 20, bootBatch + (2 << 20));
}

/** the labels of the pipelines stood in for (Bulwark's gpu/pipelines.rs; `sharp`: what bears lettering drawn
 *  again at the screen's pixels, gpu/sharp.rs; `pool`: the clustered meshes' lit shader, gpu/pool_draw.rs, the
 *  heroes' since #1564: made there and then as the first scene was drawn, its six held the GPU's process's main
 *  thread 7 to 11 s of the owner's boot, the loading screen still, SDGG-YG6F), and a look's own in the outlines' mask
 *  (made there and then, the first outline round a grown hero waited 370 ms for its three; it comes that much later now) */
const ASIDE = new Set(['scene', 'shadow', 'sprites', 'sharp', 'pool', 'outline mask looked']);
/** the labels of the engine's pipelines that draw every frame and keep nothing (Bulwark's post.rs entries,
 *  overlay.rs, panels.rs, outline.rs, low.rs, pyramid.rs, volume.rs, volume_occlusion.rs), stood in for too while the
 *  boot is on (`PIPELINES.booting`): made there and then as the engine's first frames asked, on a return they were 22
 *  pipelines and 45 shader stages compiled on the GPU's process's main thread in one stretch, 930 ms in which the
 *  compositor drew nothing and the loading screen stood still, its bar and all (`npm run stalls -- --scenario boot
 *  --film-boot --dawn`). Under the loading screen a frame drawn without one is never seen, and the lobby is shown
 *  only once its frame sets none still compiling (`sceneReady`, which ends the boot). Never what's drawn once and
 *  kept: a map's levels (`mips`), the lamps' shadows, the light cache's bake, the logo's wind. A pass new to Bulwark
 *  is listed here as its build is vendored: the contact shade's three (`occlusion ...`, Bulwark 72e7fcd) weren't, and
 *  were made there and then (`lab pipelines` names such a one) */
const ASIDE_BOOTING = new Set(['fs_down_first', 'fs_down', 'fs_up', 'fs_area', 'fs_grade', 'fs_upscale', 'fs_edges',
  'fs_shown_area', 'fs_areas_both', 'overlay', 'panels', 'outline edge', 'outline mask', 'low depth', 'low over',
  'pyramid', 'volume over', 'occlusion depth half', 'occlusion half']);
/** the engine's compute pipelines run every frame (Bulwark's particles.rs, cut.rs, placed.rs, pool_cut.rs,
 *  volume.rs), compiled aside too while the boot is on, their dispatches left out till they're ready: made there
 *  and then, three of them were 200 ms of the GPU's process's main thread in a return's loading screen */
const COMPUTE_BOOTING = new Set(['particles', 'cut', 'place', 'pool cut', 'volume sum']);

/** the labels of the engine's pipelines that draw a result it keeps (a map's levels, `mips.rs`; the light cache's
 *  bake; the fog's sight map, drawn only as its rays change; the logo's wind, `wind.rs`'s two, named by their
 *  vertex entries; the sun's still shadow put back; the lamps' shadow faces, `gpu/lamps.rs`; the clustered meshes cast into the sun's still map, `pulled shadow`,
 *  gpu/cut_sun.rs), the map's shapes and temporal history. Map layout asks for three pipelines together
 *  at "Kindling the lamps". Compiling them synchronously blocked Chrome's GPU thread for 2.1 s.
 *  Compile these ahead of use, falling back to synchronous creation if a pass sets one before it's ready
 *  (`StandIn.now`). Skipping even a single draw can leave a blank map or invalid history. */
export const KEPT: ReadonlySet<string> = new Set(['mips', 'bake', 'sight map', 'vs_point', 'vs_home', 'shadow restore', 'lamps',
  'pulled shadow', 'shapes', 'shapes painted', 'temporal resolve']);

/** Whether `descriptor` is compiled aside: a scene pipeline always, one drawn every frame while the boot is on and
 *  only with a layout of its own. One whose layout is its shader's (`auto`) is asked for its bind groups' layouts
 *  as it's made, which a stand-in can't give (`getBindGroupLayout`: the engine stopped at its first frame, till
 *  Bulwark 9eb714a gave the overlay, the panels, the outline's edge and the low passes layouts of their own). */
function standsIn(descriptor: Descriptor): boolean {
  const label = descriptor.label ?? '';
  if (ASIDE.has(label)) return true;
  if (KEPT.has(label) && typeof descriptor.layout === 'object') return true;
  return PIPELINES.booting && ASIDE_BOOTING.has(label) && typeof descriptor.layout === 'object';
}

interface Stage {
  entryPoint?: string;
  module?: { label?: string };
  targets?: ({ format?: string; writeMask?: number } | null)[];
  constants?: Record<string, number>;
}
interface Descriptor {
  label?: string;
  /** its layout, or 'auto' for its shader's */
  layout?: object | string;
  vertex?: Stage;
  fragment?: Stage;
  depthStencil?: { format?: string; depthCompare?: string };
  multisample?: { count?: number };
  primitive?: { cullMode?: string };
}

/** What a pipeline is, for a report of its refusal: its shaders' entries, its targets, its depth, its samples. */
function described(descriptor: Descriptor): string {
  const targets = descriptor.fragment?.targets?.map((target) => target?.format ?? 'none').join(',') ?? 'none';
  return `${descriptor.label === 'pool' ? 'pooled ' : ''}vertex ${descriptor.vertex?.module?.label ?? ''}.${descriptor.vertex?.entryPoint ?? '?'}`
    + `${constantsOf(descriptor.vertex?.constants)}, `
    + `fragment ${descriptor.fragment?.module?.label ?? ''}.${descriptor.fragment?.entryPoint ?? 'none'}, `
    + `onto ${targets}, depth ${descriptor.depthStencil?.format ?? 'none'} ${descriptor.depthStencil?.depthCompare ?? ''}, `
    + `${descriptor.multisample?.count ?? 1} samples, cull ${descriptor.primitive?.cullMode ?? 'none'}`
    + constantsOf(descriptor.fragment?.constants);
}
/** A stage's constants, but its samples (the target's): a browser compiles the stage whole for each set of them. */
function constantsOf(constants: Record<string, number> = {}): string {
  const set = Object.entries(constants).filter(([name, value]) => name !== 'SAMPLES' && value !== 0 || name === 'CUTS');
  return set.length ? `, ${set.map(([name, value]) => `${name} ${value}`).join(' ')}` : '';
}
interface Device {
  createRenderPipeline(descriptor: Descriptor): object;
  createComputePipeline(descriptor: Descriptor): object;
  createRenderPipelineAsync(descriptor: Descriptor): Promise<object>;
  createComputePipelineAsync(descriptor: Descriptor): Promise<object>;
}
interface ComputePass {
  setPipeline(pipeline: object): void;
  dispatchWorkgroups(...counts: number[]): void;
  dispatchWorkgroupsIndirect(buffer: object, offset: number): void;
  waits?: boolean;
}
interface Pass {
  setPipeline(pipeline: object): void;
  draw(...counts: number[]): void;
  drawIndexed(...counts: number[]): void;
  drawIndirect(buffer: object, offset: number): void;
  drawIndexedIndirect(buffer: object, offset: number): void;
  /** the pipeline set last is still compiling: its draws are left out */
  waits?: boolean;
}

/** What kind of scene pipeline a descriptor makes: a shadow's, the particles', the depth drawn first (no colour),
 *  the scene after it (its depth equal), or the scene drawn whole in one pass (`lab pipelines` counts them). */
function kindOf(descriptor: Descriptor): string {
  if (descriptor.label !== 'scene') return descriptor.label ?? 'unnamed';
  // (in a pass of its own it has no targets, or for what never cuts out no fragment stage at all; at the head of the
  // scene's own pass the scene's target, none of it written)
  if (!descriptor.fragment?.targets?.some((target) => target && target.writeMask !== 0)) return 'depth first';
  return descriptor.depthStencil?.depthCompare === 'equal' ? 'after the depth' : 'whole';
}

/** A scene pipeline stood in for: its kind, when it was asked for (the page's ms), whether a pass has set it, what
 *  it is (its shaders' entries, targets, depth, samples: `lab compiles` names one first asked for in play), and how
 *  it was asked for (`lab programs --cost` compiles it again alone). */
export interface PipelineAsked {
  kind: string; at: number; drawn: boolean; what: string; descriptor: object;
  /** Requested inside pipelinesBeside, so waitedOn excludes it from the loading bar. */
  beside: boolean;
  /** asked while the boot was on (`PIPELINES.booting`): `sceneReady`, the boot's last step, waits for it */
  booting: boolean;
  /** a frame under the loading screen set it still compiling: `sceneReady` waited for it */
  heldTheBoot: boolean;
  /** a wait under the loading screen saw it compiled: a frame of the boot's last wait set it (`sceneReady`), or a
   *  warm-up's wait ended with nothing compiling (`pipelinesReady`). One asked for in the boot and waited for by
   *  neither may still be compiling when first drawn: a first visit's village, the hall drawn in its place (K74F-VDJ9) */
  waitedFor: boolean;
  /** the stack that asked for it, in dev builds alone: `lab pipelines` names what asked for a late one */
  stack?: string;
  /** the mesh being made ready as it was asked for (its path from the scene), in dev builds alone: a frame's walk
   *  (`Ahead.walk`) asks from no stack that names it */
  mesh?: string;
}
/** The mesh being made ready now (`Ahead`), named on what it asks for: dev builds alone set it. */
export const ASKING = { mesh: '' };
/** how many of a stack's frames a dev build keeps of what asked for a pipeline */
const ASKED_STACK_DEPTH = 60;
/** The stack that asks now, in dev builds alone (none in production: the census is the lab's). */
function askedStack(): string | undefined {
  if (!import.meta.env.DEV) return undefined;
  const limit = Error.stackTraceLimit;
  Error.stackTraceLimit = ASKED_STACK_DEPTH;
  const stack = new Error().stack;
  Error.stackTraceLimit = limit;
  return stack;
}
/** Every scene pipeline stood in for, as it was asked for: what the boot asked for that nothing draws, read by
 *  `lab pipelines`. */
export const PIPELINES_ASKED: PipelineAsked[] = [];
/** The pipelines made there and then while the boot was on, on the GPU's process's main thread, by label and
 *  what they are: what still holds the loading screen's compositor (`lab pipelines` lists them). */
export const MADE_AT_ONCE: string[] = [];

/** What's compiling aside, as a report names it: a pipeline of WebGPU's, or a program of WebGL2's (`countAside`). */
interface Compiling { what: string; label?: string; asked: { drawn: boolean }; beside?: boolean; refused?: boolean }
/** the pipelines still compiling */
const compiling = new Set<Compiling>();

/** Waits for any kept pipelines with `label` (e.g. `mips`) to finish compiling aside before code triggers a pass
 *  that would otherwise compile them synchronously on the spot (`StandIn.now`), stalling Chrome Metal/Dawn mid-boot
 *  (traces VQ5X-ZYKW, 3H56-RD95). Resolves immediately when none are compiling or pipelines are held by a harness. */
export async function keptPipelinesReady(label: string, maxMs = 4000): Promise<void> {
  if (PIPELINES.hold) return;
  const pending = (): boolean => {
    for (const p of compiling) if (p.label === label) return true;
    return false;
  };
  if (!pending()) return;
  const until = performance.now() + maxMs;
  while (pending() && performance.now() < until) await new Promise((r) => setTimeout(r, 16));
}

/** the programs WebGL2 was asked to link so far, for their names: the engine's labels never reach the driver */
let programsAsked = 0;

/** A program of WebGL2's linked aside (`webglAside.ts`), counted as a pipeline compiled aside is: among those the
 *  loading screens wait for (but one asked for beside them, `pipelinesBeside`), those left out of a frame, those first
 *  asked for in play and the refused. */
export function countAside(kept: boolean): AsideCount {
  const what = `program ${++programsAsked}${ASKING.mesh ? ` (${ASKING.mesh})` : ''}`;
  const program: Compiling = { what, asked: { drawn: false }, beside };
  const at = performance.now();
  compiling.add(program);
  PIPELINES.compiling++;
  if (!kept) PIPELINES.made++;
  if (inPlay()) countLate(what);
  return {
    leftOut: () => {
      program.asked.drawn = true;
      PIPELINES.unready++;
    },
    done: (why) => {
      if (!compiling.delete(program)) return;
      PIPELINES.compiling--;
      if (why !== undefined) {
        PIPELINES.refused++;
        program.refused = true;
        fault(`the ${what} was refused`, why);
      }
      performance.measure(`link ${what}`, { start: at });
    },
  };
}

/** `what` counted as first asked for in play, and said among the boot's notes (the first `LATE_NOTED` of them). */
function countLate(what: string): void {
  if (PIPELINES.late < LATE_NOTED) {
    PIPELINES.notes.push([Math.round(performance.now()), `(a pipeline first asked for in play: ${what})`]);
  }
  PIPELINES.late++;
  LATE_PIPELINES.push(what);
}

/** The pipelines still compiling that a pass has set, by what they are with how many of each: what a frame is
 *  drawn without. */
export function leftOut(): string {
  const counts = new Map<string, number>();
  for (const pipeline of compiling) {
    if (pipeline.asked.drawn) counts.set(pipeline.what, (counts.get(pipeline.what) ?? 0) + 1);
  }
  return [...counts].map(([what, count]) => (count > 1 ? `${count} ${what}` : what)).join(', ');
}

/** Whether what compiles aside now is done, asked later: what a pipeline of WebGL2's waits for. The engine (wgpu)
 *  gives several pipelines one program and says nothing of which, so a thing waits for every program linking. */
export function allCompilingNow(): (() => boolean) | null {
  const now = [...compiling];
  return now.length ? () => now.every((program) => !compiling.has(program)) : null;
}

/** the stand-ins asked for while `pipelinesOf` runs its work, there alone */
let caught: StandIn[] | null = null;

/** `work` run, and a test of whether every scene pipeline it asked for is done compiling (made or refused): the
 *  other making of the lit shaders compiled aside while the one drawn with now goes on drawing (`plainSet.ts`). */
export function pipelinesOf(work: () => void): () => boolean {
  const outer = caught;
  const mine: StandIn[] = [];
  caught = mine;
  try {
    work();
  } finally {
    caught = outer;
  }
  return () => mine.every((pipeline) => !compiling.has(pipeline));
}

/** what's asked for now is asked for beside the loading bars (`pipelinesBeside`) */
let beside = false;

/** What was asked for beside the loading bars: whether it's all done compiling (made or refused), and whether this device
 *  refused any of what draws. */
export interface Beside { done(): boolean; refused(): boolean }

/** `work` run, and a test of whether all it asked for is done compiling, on WebGPU and WebGL2, no loading bar waiting for
 *  it (`pipelinesReady`): for a thing that comes on some time after its place shows, and waits for its own (Brother
 *  Hollis's grown head: 3 to 5 s of compiling, which held the library's door). */
export function pipelinesBeside(work: () => void): Beside {
  const before = new Set(compiling);
  beside = true;
  try {
    work();
  } finally {
    beside = false;
  }
  const mine = [...compiling].filter((pipeline) => !before.has(pipeline));
  return {
    done: () => mine.every((pipeline) => !compiling.has(pipeline)),
    refused: () => mine.some((pipeline) => pipeline.refused),
  };
}

/** how many of the pipelines still compiling a loading bar waits for */
function waitedOn(): number {
  let left = PIPELINES.compiling;
  for (const pipeline of compiling) if (pipeline.beside) left--;
  return left;
}

/** A pipeline being compiled aside: what the engine holds in its place. */
class StandIn {
  real: object | null = null;
  readonly beside = beside;
  /** what it draws is never drawn here: refused, and no pipeline of the depth drawn first, which is done without */
  refused = false;
  asked: PipelineAsked;
  /** what it draws is kept (`KEPT`): never left out, made on the spot if needed before it's ready */
  readonly kept: boolean;
  readonly label: string;
  private readonly descriptor: Descriptor;
  private readonly makeNow: (descriptor: Descriptor) => object;
  /** what it is, for a report of what the lobby was shown without */
  readonly what: string;
  constructor(device: Device, descriptor: Descriptor, makeNow: (descriptor: Descriptor) => object, compute = false) {
    this.asked = { kind: kindOf(descriptor), at: performance.now(), drawn: false, what: described(descriptor),
      descriptor, beside: this.beside, booting: PIPELINES.booting, heldTheBoot: false, waitedFor: false };
    this.what = `${this.asked.kind} ${descriptor.vertex?.module?.label ?? ''}`.trim();
    this.label = descriptor.label ?? '';
    this.kept = KEPT.has(this.label);
    this.descriptor = descriptor;
    this.makeNow = makeNow;
    compiling.add(this);
    caught?.push(this);
    // (the scene's alone counted among the pipelines asked for, as `lab pipelines` holds them to a budget: the
    // boot's others, drawn every frame, are made as before, only off the GPU's process's main thread)
    const ofScene = ASIDE.has(descriptor.label ?? '');
    if (ofScene) this.asked.stack = askedStack();
    if (ofScene && ASKING.mesh) this.asked.mesh = ASKING.mesh;
    if (ofScene) PIPELINES_ASKED.push(this.asked);
    if (ofScene) PIPELINES.made++;
    PIPELINES.compiling++;
    // (one first asked for once the loading screens are done with: it compiles as the player plays, the GPU's
    // process busy with it; said among the boot's notes with what it is, the first `LATE_NOTED` of them)
    if (inPlay() && PIPELINES.late < LATE_NOTED) {
      PIPELINES.notes.push([Math.round(performance.now()), `(a pipeline first asked for in play: ${this.asked.what})`]);
    }
    if (inPlay()) {
      PIPELINES.late++;
      LATE_PIPELINES.push(`a ${this.asked.kind} pipeline: ${this.asked.what}`);
    }
    if (PIPELINES.atOnce && !this.isHeld()) {
      this.real = makeNow(descriptor);
      compiling.delete(this);
      PIPELINES.compiling--;
      return;
    }
    // (after the first pipeline of its fragment stage, which answers it from what it kept: `compileOnce.ts`)
    const compile = (): Promise<object> => (compute
      ? device.createComputePipelineAsync(descriptor)
      : device.createRenderPipelineAsync(descriptor));
    const refuse = (refused?: { reason?: string; message?: string }): void => {
      if (!compiling.delete(this)) return;   // (made on the spot already: `now`)
      // (refused by this device: its draws stay left out, and the refusal is a fault with what the GPU said of
      // it. Made the plain way instead, it was an invalid pipeline, and a pass drawing with one made the whole
      // frame invalid: a phone's village all black)
      PIPELINES.compiling--;
      PIPELINES.refused++;
      this.refused = this.asked.kind !== 'depth first';
      // (a pipeline of the depth drawn first, which shades nothing: the pass after it draws only where that
      // depth is, so with it left out nothing opaque was drawn at all. A phone's Adreno refuses every one of
      // them, VK_ERROR_UNKNOWN, on some loads: the frame goes back to one pass, `bridge.ts`)
      if (this.asked.kind === 'depth first') PIPELINES.depthRefused = true;
      // (and the device asked which kind of such a pipeline it refuses, for the report: `depthProbe.ts`)
      if (descriptor.fragment && !descriptor.fragment.targets?.length) void probeDepthOnly(device, descriptor);
      fault(`the pipeline "${descriptor.label ?? ''}" was refused (${refused?.reason ?? 'no reason'})`,
        `${refused?.message || 'the GPU said nothing'} | ${described(descriptor)}`);
    };
    afterItsFirst(descriptor.fragment, descriptor.label === 'pool', compile).then((real) => {
      const ready = (): void => {
        if (!compiling.has(this)) return;   // (made on the spot already: `now`)
        this.real = real;
        compiling.delete(this);
        PIPELINES.compiling--;
        // (what a loading bar waited for: `npm run stalls -- --scenario boot` lists those from Start to the run)
        performance.measure(`pipeline ${this.asked.kind}: ${this.asked.what}`, { start: this.asked.at });
      };
      if (this.isHeld()) held.push({ kind: this.asked.kind, ready, refuse });
      else ready();
    }, refuse);
  }

  /** Whether a harness holds it back (`PIPELINES.hold`). */
  private isHeld(): boolean {
    return PIPELINES.hold === 'beside' ? this.beside : PIPELINES.hold;
  }

  /** Made there and then, on the GPU's process's main thread, as a pipeline the engine can't do without now. */
  now(): object {
    if (this.real) return this.real;
    this.real = this.makeNow(this.descriptor);
    if (compiling.delete(this)) PIPELINES.compiling--;
    PIPELINES.notes.push([Math.round(performance.now()), `(a kept pipeline made on the spot: ${this.asked.what})`]);
    return this.real;
  }
}

/** `pipeline`'s real pipeline, or none while it compiles; one whose result is kept made on the spot then, as the
 *  engine made it before (`StandIn.kept`). */
function realOf(pipeline: StandIn): object | null {
  if (pipeline.real || !pipeline.kept) return pipeline.real;
  return pipeline.now();
}

let patched = false;
/** a frame of the boot's last wait is being drawn (`sceneReady`): what it sets is `waitedFor` */
let sceneWaiting = false;

/** A pass's draws left out while the pipeline set last is a stand-in not yet ready (every device's passes: a check
 *  a call, and three's pipelines are never stand-ins). */
function patchPasses(): void {
  if (patched) return;
  patched = true;
  const pass = (globalThis as unknown as { GPURenderPassEncoder?: { prototype: Pass } }).GPURenderPassEncoder?.prototype;
  if (!pass) return;
  patchDraws(pass);
  // Bulwark records only pipelines reported ready through SHADING_WAITS.
  // Their handles are still StandIns, including those compiled before the first draw.
  const bundle = (globalThis as unknown as {
    GPURenderBundleEncoder?: { prototype: Pass };
  }).GPURenderBundleEncoder?.prototype;
  if (bundle) patchDraws(bundle);
  patchComputePasses();
}

function patchDraws(pass: Pass): void {
  const { setPipeline, draw, drawIndexed, drawIndirect, drawIndexedIndirect } = pass;
  pass.setPipeline = function (this: Pass, pipeline: object): void {
    if (pipeline instanceof StandIn) {
      pipeline.asked.drawn = true;
      const real = realOf(pipeline);
      this.waits = !real;
      if (this.waits) PIPELINES.unready++;
      if (this.waits && PIPELINES.booting) pipeline.asked.heldTheBoot = true;
      if (sceneWaiting) pipeline.asked.waitedFor = true;
      if (real) setPipeline.call(this, real);
      return;
    }
    this.waits = false;
    setPipeline.call(this, pipeline);
  };
  pass.draw = function (this: Pass, ...counts: number[]): void {
    if (!this.waits) draw.apply(this, counts);
  };
  pass.drawIndexed = function (this: Pass, ...counts: number[]): void {
    if (!this.waits) drawIndexed.apply(this, counts);
  };
  // (a counted draw placed ahead, the meadow's blades, is drawn by a buffer's counts: left to draw with no
  // pipeline set, the GPU refused the whole frame, every frame until its pipeline was ready)
  pass.drawIndirect = function (this: Pass, buffer: object, offset: number): void {
    if (!this.waits) drawIndirect.call(this, buffer, offset);
  };
  pass.drawIndexedIndirect = function (this: Pass, buffer: object, offset: number): void {
    if (!this.waits) drawIndexedIndirect.call(this, buffer, offset);
  };
}

/** A compute pass's dispatches left out while the pipeline set last is a stand-in not yet ready (`COMPUTE_BOOTING`):
 *  each runs every frame, so the frame after it's ready runs it whole. */
function patchComputePasses(): void {
  type Holder = { GPUComputePassEncoder?: { prototype: ComputePass } };
  const pass = (globalThis as unknown as Holder).GPUComputePassEncoder?.prototype;
  if (!pass) return;
  const { setPipeline, dispatchWorkgroups, dispatchWorkgroupsIndirect } = pass;
  pass.setPipeline = function (this: ComputePass, pipeline: object): void {
    if (pipeline instanceof StandIn) {
      pipeline.asked.drawn = true;
      const real = realOf(pipeline);
      this.waits = !real;
      if (this.waits) PIPELINES.unready++;
      if (real) setPipeline.call(this, real);
      return;
    }
    this.waits = false;
    setPipeline.call(this, pipeline);
  };
  pass.dispatchWorkgroups = function (this: ComputePass, ...counts: number[]): void {
    if (!this.waits) dispatchWorkgroups.apply(this, counts);
  };
  pass.dispatchWorkgroupsIndirect = function (this: ComputePass, buffer: object, offset: number): void {
    if (!this.waits) dispatchWorkgroupsIndirect.call(this, buffer, offset);
  };
}

/** `device`'s scene pipelines compiled aside from here on (the engine's device; a harness's second one). */
export function asideOn(device: object): void {
  const made = device as Device;
  asked ??= made;
  const make = made.createRenderPipeline;
  // (a scene pipeline asked for again, the same to the last field, is the one made: `pipelinesKept.ts`)
  made.createRenderPipeline = (descriptor: Descriptor): object => {
    SHADING_WAITS.hand(null);
    if (!standsIn(descriptor)) {
      if (PIPELINES.booting) MADE_AT_ONCE.push(`render "${descriptor.label ?? ''}": ${described(descriptor)}`);
      return make.call(made, descriptor);
    }
    const pipeline = keptPipeline(made, descriptor,
      () => new StandIn(made, descriptor, (now) => make.call(made, now)));
    if (pipeline instanceof StandIn && !caught?.includes(pipeline)) caught?.push(pipeline);
    // (one refused is never made: what it would have shaded lays no depth either, and what's behind it shows)
    if (pipeline instanceof StandIn) SHADING_WAITS.hand(() => !!pipeline.real);
    return pipeline;
  };
  // (a compute pipeline is compiled there and then, the GPU's process busy with it: one made in play is said,
  // as a scene pipeline first asked for then is)
  const compute = made.createComputePipeline;
  made.createComputePipeline = (descriptor: Descriptor): object => {
    const label = descriptor.label ?? '';
    if (PIPELINES.booting && COMPUTE_BOOTING.has(label) && typeof descriptor.layout === 'object') {
      return new StandIn(made, descriptor, (now) => compute.call(made, now), true);
    }
    if (inPlay()) {
      PIPELINES.notes.push([Math.round(performance.now()), `(a compute pipeline made in play: ${descriptor.label ?? 'unnamed'})`]);
      PIPELINES.late++;
      LATE_PIPELINES.push(`a compute pipeline: ${descriptor.label ?? 'unnamed'}`);
    }
    return compute.call(made, descriptor);
  };
}

/**
 * While `boot` runs (the engine made: it asks an adapter for its device), the device it's given is taken, and its
 * scene pipelines are compiled aside from then on.
 */
export async function pipelinesAside<T>(boot: () => Promise<T>): Promise<T> {
  type Adapter = { requestDevice(...given: unknown[]): Promise<Device>; info?: object };
  const adapter = (globalThis as unknown as { GPUAdapter?: { prototype: Adapter } }).GPUAdapter?.prototype;
  if (!adapter) return boot();
  const request = adapter.requestDevice;
  adapter.requestDevice = async function (this: Adapter, ...given: unknown[]): Promise<Device> {
    const device = await request.apply(this, given);
    const wanted = given[0] as { requiredLimits?: Record<string, number>; requiredFeatures?: string[] } | undefined;
    DEVICE_ASKED.limits = { ...(wanted?.requiredLimits ?? {}) };
    DEVICE_ASKED.features = [...(wanted?.requiredFeatures ?? [])];
    DEVICE_ASKED.gpu = this.info;
    watchDevice(device, this.info);
    asideOn(device);
    return device;
  };
  try {
    patchPasses();
    return await boot();
  } finally {
    adapter.requestDevice = request;
  }
}

/** The pipelines a loading bar waits for now, or waited for last (`pipelinesReady`): how many of them are compiled, of
 *  how many. What the line under the bar counts (game/readyingWords.ts). */
export const WAITED = { done: 0, of: 0 };

/** the shortest a wait is logged from (ms) */
const NOTED_FROM = 400;

/**
 * Resolves once no pipeline is compiling, or after `most` ms (a loading bar waits for what its place draws with),
 * or once the loading screens' waits together have used their budget (`PIPELINES.waitLeft`): each waited up to
 * 15 s, a boot's four 48 s in all on a desktop whose GPU's process was slow to compile, where the lobby shown with
 * a thing or two a few frames late is the lesser harm. A long wait is logged with what it waited for. `tell` hears
 * the share of them done as it grows (told nothing, the fight's bar stood at 52% for 2 to 4 s, from play: "progress
 * bar froze up for a couple of sec in the middle").
 */
export async function pipelinesReady(most: number, tell?: (share: number) => void): Promise<void> {
  const began = performance.now();
  const until = began + Math.min(most, PIPELINES.waitLeft);
  const { made } = PIPELINES, compilingThen = waitedOn();
  WAITED.done = 0;
  WAITED.of = compilingThen;
  await new Promise<void>((done) => {
    const look = (): void => {
      const left = waitedOn();
      const compiled = Math.max(WAITED.done, WAITED.of - left);
      const moved = compiled !== WAITED.done;
      WAITED.done = compiled;
      // (more asked for meanwhile are waited for too: what's done stays done)
      WAITED.of = Math.max(WAITED.of, compiled + left);
      if (moved) {
        if (PIPELINES.booting) AHEAD.progress?.(compiled / WAITED.of);
        tell?.(compiled / WAITED.of);
      }
      if (left === 0 || performance.now() >= until) done();
      else setTimeout(look, 30);
    };
    look();
  });
  const waited = performance.now() - began;
  PIPELINES.waitLeft = Math.max(0, PIPELINES.waitLeft - waited);
  if (PIPELINES.booting && PIPELINES.compiling === 0) PIPELINES_ASKED.forEach((asked) => { asked.waitedFor = true; });
  if (waited < NOTED_FROM) return;
  const left = waitedOn();
  const note: [number, string] = [Math.round(began), `(pipelines: ${made} made, ${compilingThen} compiling; waited `
    + `${Math.round(waited)} ms, ${left} left)`];
  PIPELINES.notes.push(note);
  // (and how busy the GPU's process is after it, said when it answers: never waited for)
  void gpuAnswerMs().then((ms) => { note[1] = note[1].replace(/\)$/, `; the GPU answered in ${Math.round(ms)} ms)`); });
}

/** the longest the lobby's own frame is waited for (ms), and how often it's drawn again meanwhile */
const SCENE_WAIT_MOST = 10000, SCENE_LOOK_MS = 50;
/** the draws in a row that must set no pipeline still compiling: the engine shows a node's `visible` a frame late,
 *  so the first draw after the view changes (the hall put up in the village's place) can still be the view before */
const SCENE_WHOLE_DRAWS = 2;

/**
 * Resolves once a frame drawn by `draw` sets no pipeline still compiling, or after `most` ms: the last thing a
 * loading screen waits for, with a budget of its own. The loading screens' waits share one (`PIPELINES.waitLeft`),
 * and a boot on a PC whose GPU's process was busy spent it on the fight's pipelines and the other heroes', which
 * the lobby doesn't draw: the lobby was shown with 9 still compiling, its ground among what was left out and the
 * sky's colour in its place (from play, "white ground on load", report 8YEZ-W9ZG). Only what the frame itself
 * draws with holds it here; what it was shown without is said among the boot's notes. `ends` false: a view the
 * player will see after the lobby's first (a first visit's village, behind the hall it opens on), waited for with the
 * boot still on, the lobby's own view waited for after it.
 */
export async function sceneReady(draw: () => void, most = SCENE_WAIT_MOST, ends = true): Promise<void> {
  const began = performance.now();
  let whole = 0;
  let peakPending = 0;
  let bakeSteps = 0;
  for (;;) {
    PIPELINES.unready = 0;
    sceneWaiting = true;
    try {
      draw();
    } finally {
      sceneWaiting = false;
    }
    // (and drawn on while the lamps' bake is: shown before, the village was dark round its lamps a few frames)
    const baking = !!AHEAD.baking?.();
    const ready = PIPELINES.unready === 0 && !baking;
    whole = ready ? whole + 1 : 0;
    if (PIPELINES.booting) {
      const pending = PIPELINES.unready + PIPELINES.compiling;
      if (pending > peakPending) peakPending = pending;
      if (baking) bakeSteps++;
      const pipeShare = peakPending > 0 ? (peakPending - pending) / peakPending : 1;
      const bakeShare = baking ? Math.min(0.85, bakeSteps / (bakeSteps + 4)) : 1;
      AHEAD.progress?.(ready ? 0.95 : pipeShare * 0.65 + bakeShare * 0.3);
    }
    if (whole >= SCENE_WHOLE_DRAWS || performance.now() - began >= most) break;
    // (the bake alone left: its next step once the GPU is done with this one, a step on the GPU at a time and the
    // compositor's frames between them, where a look every 50 ms would add some 0.8 s to the boot)
    if (PIPELINES.unready === 0) await engineWorkDone();
    else await new Promise((done) => setTimeout(done, SCENE_LOOK_MS));
  }
  const waited = performance.now() - began;
  // (from here every pipeline drawn every frame is made there and then again: a guide's picture, drawn once and
  // kept, never with one left out)
  if (ends) PIPELINES.booting = false;
  if (PIPELINES.unready > 0) {
    PIPELINES.notes.push([Math.round(began), `(the lobby shown without: ${leftOut()}; waited ${Math.round(waited)} ms)`]);
  } else if (waited >= NOTED_FROM) {
    PIPELINES.notes.push([Math.round(began), `(the lobby's own pipelines waited for ${Math.round(waited)} ms)`]);
  }
}

/** the frames after the loading screen leaves that are counted for a draw left out (`REVEAL`): two seconds at 60 a
 *  second, under one at 144; every frame after them is still watched for stretches of them (leftOutWatch.ts) */
const REVEAL_WATCHED = 120;

/**
 * What the first frames after the loading screen left were drawn without (`revealDrawn`): how many were watched,
 * how many left a draw out for a pipeline still compiling, and what the first such frame was drawn without. A phone's
 * lobby was shown beige, its ground and houses coming in piece by piece over its first seconds (from play, on #975's
 * preview: "it was beige or partly beige for the first few seconds"), and no report said so: the boot's wait
 * (`sceneReady`) had drawn the lobby from where the camera stood under the loading screen, and the lobby opened at
 * one of its starts after it. `lab rustcheck` holds a boot to none.
 */
export const REVEAL = { frames: 0, leftOut: 0, without: '' };

/** The watch on the frames after the reveal begun again (`lab rustcheck`'s canary). */
export function watchReveal(): void {
  REVEAL.frames = 0;
  REVEAL.leftOut = 0;
  REVEAL.without = '';
}

/** A frame after the loading screen has left, drawn by `draw`: its first `REVEAL_WATCHED` are counted for a
 *  draw left out (`REVEAL`, which `lab rustcheck` holds a boot to), and every frame after the reveal is watched for
 *  stretches of them (`frameShown`), each a note among the boot's, which a report carries. */
export function revealDrawn(draw: () => void): void {
  // (counted as the draw's own, the count left as it stands: a harness sums it over the frames it steps)
  const before = PIPELINES.unready;
  draw();
  const unready = PIPELINES.unready - before;
  frameShown(performance.now(), unready, leftOut, PIPELINES.notes);
  if (REVEAL.frames >= REVEAL_WATCHED) return;
  REVEAL.frames++;
  if (unready <= 0) return;
  REVEAL.leftOut++;
  if (!REVEAL.without) REVEAL.without = leftOut();
}
