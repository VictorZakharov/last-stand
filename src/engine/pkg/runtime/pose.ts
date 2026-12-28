// Run the same bytecode as motion::program on a caller's local transforms.
import { BODY_SIDE, OP, OP_NUMBERS } from './poseOps.ts';
import type { CompiledPose } from './poseCompiler.ts';

type Triple = { x: number; y: number; z: number };
interface Node { rotation: Triple; position: Triple; scale: Triple }
interface Legs {
  reset(): void;
  update(dt: number, phase: number, dead: number, weight: number, lean: number): void;
  bodyPhase(phase: number, side?: number): number;
  thighForward(side: number): number;
  readonly hipsTurn: number;
}

/** A joint's channel's three numbers: its angles, its place or its size. */
function threeOf(node: Node, channel: number): { x: number; y: number; z: number } {
  if (channel < 3) return node.rotation;
  return channel < 6 ? node.position : node.scale;
}

const AXES = ['x', 'y', 'z'] as const;

/** One body's pose run in script: its program, its nodes in the program's order, its legs. */
export class ScriptPose {
  private readonly stack: number[] = [];
  private readonly locals: number[] = [];
  /** the numbers it keeps from run to run */
  private readonly kept: number[];

  readonly pose: CompiledPose;
  private readonly nodes: readonly Node[];
  private readonly legs: Legs | null;

  constructor(pose: CompiledPose, nodes: readonly Node[], legs: Legs | null) {
    this.pose = pose;
    this.nodes = nodes;
    this.legs = legs;
    this.kept = new Array<number>(pose.kept).fill(0);
  }

  fork() {
    const instance = new ScriptPose(this.pose, this.nodes, this.legs);
    const outputs = new Float64Array(this.pose.outputs.length);
    return (row: Float64Array) => instance.run(row, outputs);
  }

  /** The program run once: `inputs` read, the nodes and `outputs` written. */
  run(inputs: ArrayLike<number>, outputs: Float64Array): void {
    const ops = this.pose.numbers;
    const stack = this.stack;
    const locals = this.locals;
    stack.length = 0;
    locals.fill(0);
    const pop = (): number => stack.pop() ?? NaN;
    const count = ops.length / OP_NUMBERS;
    let at = 0;
    while (at < count) {
      const base = at * OP_NUMBERS;
      const code = ops[base];
      const a = ops[base + 1];
      const b = ops[base + 2];
      at++;
      switch (code) {
        case OP.const: stack.push(a); break;
        case OP.input: stack.push(inputs[a] ?? NaN); break;
        case OP.local: stack.push(locals[a] ?? 0); break;
        case OP.setLocal: locals[a] = pop(); break;
        case OP.output: outputs[a] = pop(); break;
        case OP.kept: stack.push(this.kept[a] ?? NaN); break;
        case OP.setKept: this.kept[a] = pop(); break;
        case OP.exp: stack.push(Math.exp(pop())); break;
        case OP.neg: stack.push(-pop()); break;
        case OP.abs: stack.push(Math.abs(pop())); break;
        case OP.sin: stack.push(Math.sin(pop())); break;
        case OP.cos: stack.push(Math.cos(pop())); break;
        case OP.get: {
          const three = threeOf(this.nodes[a], b);
          stack.push(three[AXES[b % 3]]);
          break;
        }
        case OP.set: {
          const three = threeOf(this.nodes[a], b);
          three[AXES[b % 3]] = pop();
          break;
        }
        case OP.jumpIfZero: if (pop() === 0) at = a; break;
        case OP.jump: at = a; break;
        case OP.legsUpdate: {
          const lean = pop();
          const weight = pop();
          const dead = pop();
          const phase = pop();
          const dt = pop();
          this.legs?.update(dt, phase, dead, weight, lean);
          break;
        }
        case OP.legsReset: this.legs?.reset(); break;
        case OP.legsBodyPhase: {
          const phase = pop();
          const side = a === BODY_SIDE ? undefined : a;
          stack.push(this.legs ? this.legs.bodyPhase(phase, side) : phase);
          break;
        }
        case OP.legsThighForward: stack.push(this.legs ? this.legs.thighForward(a) : NaN); break;
        case OP.legsHipsTurn: stack.push(this.legs?.hipsTurn ?? 0); break;
        default: {
          const right = pop();
          const left = pop();
          stack.push(binary(code, left, right));
        }
      }
    }
  }
}

function binary(code: number, a: number, b: number): number {
  switch (code) {
    case OP.add: return a + b;
    case OP.sub: return a - b;
    case OP.mul: return a * b;
    case OP.div: return a / b;
    case OP.min: return Math.min(a, b);
    case OP.max: return Math.max(a, b);
    case OP.pow: return a ** b;
    case OP.atan2: return Math.atan2(a, b);
    case OP.hypot: return Math.hypot(a, b);
    case OP.less: return a < b ? 1 : 0;
    case OP.lessOrEqual: return a <= b ? 1 : 0;
    case OP.greater: return a > b ? 1 : 0;
    case OP.greaterOrEqual: return a >= b ? 1 : 0;
    case OP.equal: return a === b ? 1 : 0;
    case OP.orIfNaN: return Number.isNaN(a) ? b : a;
    default: throw new Error(`pose program: no instruction ${code}`);
  }
}

export interface Clip {
  readonly start: number;
  readonly frames: number;
  readonly duration: number;
  readonly loop?: boolean;
}

/** Precompute immutable input rows once per clip set. Loops omit their repeated endpoint. */
export function clipInputs<C extends Clip, T>(clips: readonly C[],
    sample: (clip: C, time: number, fraction: number) => T): T[] {
  const rows: T[] = [];
  for (const clip of clips) {
    if (clip.start !== rows.length || !Number.isInteger(clip.frames) || clip.frames < 1) {
      throw new RangeError('Expected consecutive nonempty clips');
    }
    const steps = clip.loop ? clip.frames : Math.max(1, clip.frames - 1);
    for (let i = 0; i < clip.frames; i++) {
      const fraction = i / steps;
      rows.push(sample(clip, fraction * clip.duration, fraction));
    }
  }
  return rows;
}

/** Bake dual quaternions a row at a time. No borrowed Wasm views across yields.
 *  Game effects and live pose state never participate in this pass. */
export function* bakePalette<T>(out: Float32Array, bones: number, rows: readonly T[],
    pose: (input: T) => void, write: (out: Float32Array, offset: number) => void) {
  const stride = ((bones + 1) & ~1) * 8;
  if (stride * rows.length > out.length) throw new RangeError('pose palette too short');
  let offset = 0;
  for (const input of rows) {
    yield;
    pose(input);
    write(out, offset);
    if (bones % 2) {
      out.fill(0, offset + bones * 8, offset + stride);
      out[offset + bones * 8 + 3] = 1;
    }
    offset += stride;
  }
}
