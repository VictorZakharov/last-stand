// tools/lab `posetape`: every foe's pose written down as a wave comes at the hero, from each foe's first frame (each
// call to a foe model's `animate`: its pose program's inputs, its root's matrix, whether its legs' IK is on; each call
// its walk makes to its legs' `setOff`), with every node it may move before and after for its first call and the last
// frames, and each body's pose program (`models/pose/`), for Bulwark's pose programs (`motion::program`) to replay
// with no browser (`cargo run --profile harness --bin poses -- <tape>`): there each body's program is run frame after
// frame on its own rig and legs, as the engine's crowd runs it, and held to the page's nodes where the
// tape has them. The first stage of the crowd in the engine (Bulwark's docs/crowd.md: posing in script and writing
// every joint was 24 of 40 ms at ten times wave 36's foes).
import { G } from '../../../src/state';
import type { Node } from '../../../src/engine/api/index.ts';
import type { AnimState, Model } from '../../../src/types';
import { Enemy } from '../../../src/entities/enemy';
import { LegIK, LookAt } from '../../../src/entities/models/ik';
import type { BiomeId } from '../../../src/data/biomes';
import type { Lab, Report } from './lab';
import { waveCome } from './perfWave';
import { heroUnhurt } from './crowdTimes';
import { shapeOf, writeGround } from './legTape';
import { TapeWriter, base64Of } from './tapeWriter';
import { POSE_INPUTS, writeLookInputs, writePoseInputs } from '../../../src/entities/models/pose/inputs';
import { namedAmong, poseNodes, programOn } from '../../../src/entities/models/pose/rigNodes';
import { CROWD_POSES } from '../../../src/entities/models/pose/crowd';

/** What `lab posetape` takes. */
export interface PoseTapeOptions {
  /** the battleground the wave comes in */
  biome: BiomeId;
  /** the wave that comes (36 by default) */
  wave?: number;
  /** frames written down whole once it has come */
  frames?: number;
  /** the canary: every whole call's nodes given back moved, which the replay must find unlike the port's */
  canary?: boolean;
}

/** What `lab posetape` gives back: its report and the tape, base64 (node writes it to a file). */
export interface PoseTapeReport extends Report {
  tape: string;
}

/** the tape's first eight bytes (its format's name and version) */
const MAGIC = 'POSES4\0\0';
const WAVE = 36;
const FRAMES = 120;
/** how far the canary moves each whole call's second node's place's x (the first, the root, is the game's) */
const CANARY_MOVE = 0.01;
/** the events on the tape, as the replay numbers them */
const POSE = 0;
const SET_OFF = 1;

/** euler orders as the port numbers them (`Order::from_index`) */
const ORDERS = ['XYZ', 'YXZ', 'ZXY', 'ZYX', 'YZX', 'XZY'];

/** One body's rig as the replay builds it: its kind, its nodes depth first with their parents, its named joints and
 *  parts by their index among them, its shoulders' rest, its thigh's and shin's lengths and its legs, if it has
 *  them. */
interface Rig {
  /** Physical solver identity across loans. A reset plants the feet again but preserves their phase. */
  solver: number;
  kind: string;
  nodes: Node[];
  parents: number[];
  named: number[];
  parts: [string, number[]][];
  shoulderRests: number[];
  thigh: number;
  shin: number;
  legs: LegIK | null;
  /** its pose program, its joints by their index here, or none */
  program: Float64Array | null;
}

/** One pose as made: its body, what it was given, its root's matrix, whether its legs were on, and its nodes before
 *  and after where it's written whole. */
interface PoseCall {
  event: typeof POSE;
  rig: number;
  given: AnimState;
  inputs: number[];
  rootWorld: number[];
  legsOn: boolean;
  before: number[] | null;
  after: number[] | null;
}

/** One `setOff` its walk made of its legs: the phase given and the phase given back. */
interface SetOffCall {
  event: typeof SET_OFF;
  rig: number;
  phase: number;
  result: number;
  rootWorld: number[];
}

type Call = PoseCall | SetOffCall;

/** A body's part's nodes, one or a list. */
function nodesOfPart(part: Node | readonly Node[]): readonly Node[] {
  return Array.isArray(part) ? part : [part as Node];
}


/** The root's matrix in the world as the leg IK reads it: made fresh first. */
function freshRootWorld(root: Node): number[] {
  root.updateWorldMatrix(true, false);
  return [...root.matrixWorld.elements];
}

/** A body's rig, as the replay builds it. */
function rigOf(foe: Enemy): Rig {
  const model = foe.model;
  const { nodes, parents } = poseNodes(model);
  const joints = model.joints as unknown as Record<string, Node | undefined> | undefined;
  const named = namedAmong(model, nodes);
  const parts: [string, number[]][] = Object.entries(model.poseParts ?? {}).map(([name, part]) => {
    return [name, nodesOfPart(part).map((node) => nodes.indexOf(node))];
  });
  const shoulderRests: number[] = [];
  for (const name of ['shoulderL', 'shoulderR']) {
    const rest = joints?.[name]?.userData.rest as { x: number; y: number; z: number } | undefined;
    shoulderRests.push(rest ? 1 : 0, rest?.x ?? 0, rest?.y ?? 0, rest?.z ?? 0);
  }
  const proportions = model.joints?.P;
  const legs = (model.joints?.root.userData.legs as LegIK | undefined) ?? null;
  return {
    solver: -1, kind: foe.type, nodes, parents, named, parts, shoulderRests,
    thigh: proportions?.thighL ?? 0, shin: proportions?.shinL ?? 0, legs, program: programOn(model, nodes),
  };
}

/** A rig's nodes as the replay reads them: each one's place, angles, their order, quaternion and size. */
function stateOf(rig: Rig): number[] {
  const out: number[] = [];
  for (const node of rig.nodes) {
    const { position: p, rotation: r, quaternion: q, scale: s } = node;
    out.push(p.x, p.y, p.z, r.x, r.y, r.z, ORDERS.indexOf(r.order), q.x, q.y, q.z, q.w, s.x, s.y, s.z);
  }
  return out;
}

/** Records every foe's pose from its first: each foe's model wrapped as its body is first posed. */
class Recorder {
  readonly rigs: Rig[] = [];
  readonly calls: Call[] = [];
  /** whether the frames now are written whole */
  whole = false;
  private readonly original = new WeakMap<Model, Model['animate']>();
  private readonly rigOfLegs = new WeakMap<LegIK, number>();
  private readonly rigOfRoot = new WeakMap<Node, number>();
  /** each body's pose made this frame, its look's inputs and its nodes after still to write (`LookAt.update`) */
  private readonly pending = new Map<number, PoseCall>();
  private readonly undo: (() => void)[] = [];

  /** `Enemy.animate` and `LegIK.setOff` wrapped: each foe's model wrapped at its first pose. */
  install(): void {
    const recorder = this;
    // (the tape is the script's poses: a body the engine's crowd poses has no `animate` to wrap)
    const crowdWas = CROWD_POSES.on;
    CROWD_POSES.on = 0;
    this.undo.push(() => {
      CROWD_POSES.on = crowdWas;
    });
    // A pooled enemy may still expose the shared template on entry to animate.
    // Record the actual rig from its very first pose, including its first look,
    // and start a fresh lifetime every time it leaves the pool.
    const ensure = Enemy.prototype.ensureRig;
    Enemy.prototype.ensureRig = function (this: Enemy, ...args: Parameters<Enemy['ensureRig']>): boolean {
      const had = this.hasRig;
      const ready = ensure.apply(this, args);
      if (ready && !had && this.model.joints) recorder.wrap(this);
      return ready;
    };
    this.undo.push(() => { Enemy.prototype.ensureRig = ensure; });
    const animate = Enemy.prototype.animate;
    Enemy.prototype.animate = function (this: Enemy, ...args: Parameters<Enemy['animate']>): void {
      if (this.hasRig && this.model.joints && !recorder.original.has(this.model)) recorder.wrap(this);
      animate.apply(this, args);
    };
    this.undo.push(() => {
      Enemy.prototype.animate = animate;
    });
    const setOff = LegIK.prototype.setOff;
    LegIK.prototype.setOff = function (this: LegIK, phase: number): number {
      const result = setOff.call(this, phase);
      const rig = recorder.rigOfLegs.get(this);
      if (rig === undefined) return result;
      const rootWorld = freshRootWorld(recorder.rigs[rig].nodes[0]);
      recorder.calls.push({ event: SET_OFF, rig, phase, result, rootWorld });
      return result;
    };
    this.undo.push(() => {
      LegIK.prototype.setOff = setOff;
    });
    const look = LookAt.prototype.update;
    LookAt.prototype.update = function (this: LookAt, ...args: Parameters<LookAt['update']>): void {
      look.apply(this, args);
      recorder.looked(this, args);
    };
    this.undo.push(() => {
      LookAt.prototype.update = look;
    });
  }

  /** A body's look after its pose: its inputs written into its pose's, and its nodes after read. */
  private looked(look: LookAt, args: Parameters<LookAt['update']>): void {
    const joints = (look as unknown as { j: { root: Node } }).j;
    const rig = this.rigOfRoot.get(joints.root);
    const call = rig === undefined ? undefined : this.pending.get(rig);
    if (rig === undefined || !call) return;
    this.pending.delete(rig);
    const [, from, facing, target] = args;
    const row = Float64Array.from(call.inputs);
    writeLookInputs(row, joints.root.scale.x, from, facing, target);
    call.inputs = [...row];
    if (call.before) call.after = stateOf(this.rigs[rig]);
  }

  private wrap(foe: Enemy): void {
    const model = foe.model;
    const rig = this.rigs.length;
    const made = rigOf(foe);
    const last = made.legs && this.rigOfLegs.get(made.legs);
    made.solver = last == null ? rig : this.rigs[last].solver;
    this.rigs.push(made);
    this.rigOfRoot.set(made.nodes[0], rig);
    if (made.legs) this.rigOfLegs.set(made.legs, rig);
    const animate = this.original.get(model) ?? model.animate;
    this.original.set(model, animate);
    const recorder = this;
    let first = true;
    model.animate = function (given: AnimState): void {
      const whole = recorder.whole || first;
      first = false;
      const before = whole ? stateOf(made) : null;
      const rootWorld = freshRootWorld(made.nodes[0]);
      const legsOn = made.legs?.active ?? false;
      animate.call(model, given);
      // (its nodes after are read after its look, `looked`)
      const after = whole ? stateOf(made) : null;
      const kept = { ...given, action: given.action ? { ...given.action } : null };
      const row = new Float64Array(POSE_INPUTS.length);
      writePoseInputs(given, row);
      const inputs = [...row];
      const call: PoseCall = { event: POSE, rig, given: kept, inputs, rootWorld, legsOn, before, after };
      recorder.calls.push(call);
      recorder.pending.set(rig, call);
    };
    this.undo.push(() => {
      model.animate = animate;
    });
  }

  /** Every wrap taken off again. */
  uninstall(): void {
    for (const undo of this.undo.splice(0).reverse()) undo();
  }
}

/** The action names on the tape, each written once where it's first met. */
function actionNames(calls: Call[]): string[] {
  const names: string[] = [];
  for (const call of calls) {
    const name = call.event === POSE ? call.given.action?.name : undefined;
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** `text`'s length (u32) and its bytes. */
function writeText(writer: TapeWriter, text: string): void {
  writer.u32(text.length);
  writer.text(text);
}

/** A rig as the tape lays it (see `tapeOf`). */
function writeRig(writer: TapeWriter, rig: Rig): void {
  writeText(writer, rig.kind);
  writer.u32(rig.solver);
  writer.u32(rig.nodes.length);
  for (const parent of rig.parents) writer.i32(parent);
  for (const index of rig.named) writer.i32(index);
  writer.u32(rig.parts.length);
  for (const [name, indices] of rig.parts) {
    writeText(writer, name);
    writer.u32(indices.length);
    for (const index of indices) writer.u32(index);
  }
  writer.f64s(rig.shoulderRests);
  writer.f64(rig.thigh);
  writer.f64(rig.shin);
  const shape = rig.legs ? shapeOf(rig.legs) : null;
  writer.u32(rig.legs ? 1 : 0);
  writer.u32(shape ? 1 : 0);
  if (shape) writer.f64s(shape);
  writer.u32(rig.program ? rig.program.length : 0);
  if (rig.program) writer.f64s([...rig.program]);
}

/** A pose as the tape lays it (see `tapeOf`). */
function writePose(writer: TapeWriter, call: PoseCall): void {
  writer.f64s(call.inputs);
  writer.f64s(call.rootWorld);
  writer.u32(call.legsOn ? 1 : 0);
  writer.u32(call.before && call.after ? 1 : 0);
  if (call.before && call.after) {
    writer.f64s(call.before);
    writer.f64s(call.after);
  }
}

/**
 * The tape: `MAGIC`; the floor (legTape.ts' `writeGround`); the inputs a pose reads (their count, u32); the rigs
 * (each: its kind (a text: a u32 length and its bytes), its solver's index (u32), its nodes' count,
 * each node's parent as i32, its named joints
 * (i32, -1 none), its parts (their count, each its name and its nodes' count and indices, u32), its shoulders' rests
 * (for each, 1 or 0 and x, y, z, f64), its thigh and shin (f64), 1 if it has legs (u32), 1 and its feet's shapes (6
 * f64) or 0, and its program's numbers' count (u32, 0 none) and its numbers (f64)); then the events in the order made
 * (each: its rig and its kind (u32); a pose: its inputs (f64), its root's matrix (16 f64), whether its legs were on
 * (u32), and 1 and its nodes before and after (14 f64 each) or 0; a `setOff`: the phase given and the phase given back,
 * and its root's matrix (f64)).
 */
function tapeOf(recorder: Recorder): Uint8Array {
  const writer = new TapeWriter();
  writer.text(MAGIC);
  writeGround(writer);
  writer.u32(POSE_INPUTS.length);
  writer.u32(recorder.rigs.length);
  for (const rig of recorder.rigs) writeRig(writer, rig);
  writer.u32(recorder.calls.length);
  for (const call of recorder.calls) {
    writer.u32(call.rig);
    writer.u32(call.event);
    if (call.event === POSE) writePose(writer, call);
    else writer.f64s([call.phase, call.result, ...call.rootWorld]);
  }
  return writer.done();
}

/** The poses counted by kind, in a line. */
function summaryOf(recorder: Recorder): string {
  const counts = new Map<string, number>();
  let whole = 0;
  for (const call of recorder.calls) {
    if (call.event !== POSE) continue;
    const kind = recorder.rigs[call.rig].kind;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    if (call.after) whole++;
  }
  const kinds = [...counts].map(([kind, count]) => `${kind} ${count}`).join(', ');
  const poses = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const setOffs = recorder.calls.length - poses;
  const most = Math.max(0, ...recorder.rigs.map((rig) => rig.nodes.length));
  const programs = recorder.rigs.filter((rig) => rig.program).length;
  const aimed = recorder.calls.filter((call) => call.event === POSE && call.inputs[14] === 1).length;
  const actions = actionNames(recorder.calls).join(', ') || 'none';
  const reused = recorder.rigs.filter((r, i) => r.solver !== i).length;
  return `${poses} poses on ${recorder.rigs.length} bodies (${kinds}), ${reused} repeat loans, `
    + `${whole} written whole, `
    + `${setOffs} setOffs, ${aimed} looking at a target; up to ${most} nodes a body, ${programs} with a pose program; `
    + `actions: ${actions}`;
}

/** Every whole pose's second node's place's x moved a little, as a program that went wrong would: each kind with
 *  a program must find its poses unlike the page's. */
function plantCanary(recorder: Recorder): void {
  for (const call of recorder.calls) if (call.event === POSE && call.after) call.after[14] += CANARY_MOVE;
}

/** `lab posetape`: a wave comes at the hero, every foe's pose written down from its first frame, and whole for
 *  `frames` frames once the wave has come. */
export async function poseTape(lab: Lab, options: PoseTapeOptions): Promise<PoseTapeReport> {
  const recorder = new Recorder();
  const frames = options.frames ?? FRAMES;
  // (a wave 36 brings him down before it has all come: the lab's hold of his health refills him a frame at a time)
  const hurtBack = heroUnhurt();
  try {
    if (G.arena.biome !== options.biome) G.arena.setBiome(options.biome);
    await lab.setup({ at: [0, 0], facing: 0 });
    recorder.install();
    await waveCome(lab, options.wave ?? WAVE);
    recorder.whole = true;
    await lab.step(frames, () => ({}));
  } finally {
    recorder.whole = false;
    recorder.uninstall();
    hurtBack();
  }
  if (!recorder.calls.length) return { text: 'no foe was posed', problems: ['posetape: no calls'], tape: '' };
  if (options.canary) plantCanary(recorder);
  return { text: summaryOf(recorder), problems: [], tape: base64Of(tapeOf(recorder)) };
}
