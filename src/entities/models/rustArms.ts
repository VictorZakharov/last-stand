// An arm's IK done by the engine (Bulwark's port of `armIK.ts`'s `solveArm`, `motion/arm`): each solve's arm, goal
// and body handed over as numbers, the joints taken back, what each arm remembers kept there (one `ArmMemory` a
// shoulder). Held to the script's own solve by `npm run lab -- armik`, which solves every call both ways
// (`ARMS_RUST.check`) and compares every joint. VictorZakharov/last-stand#973: the animation moves into Rust whole.
// `--tune armsRust.on=0` keeps the script's own, to compare.
import { Vec3, type Node, type Quat } from '../../engine/api/index.ts';
import type { ArmMemory as EngineMemory } from '../../engine/pkg/bulwark';
import { rustCalls } from '../../engine/rustCalls';
import { tunable } from '../../core/tuning';
import { ROM, ROM_ON, type BodyShape } from './anatomy';
import type { Joints } from './rig';
import type { ArmGoal, ArmMemory, ArmResult } from './armIK';

/** Whether the arms are solved by the engine, and whether each solve is checked against the script's. */
export const ARMS_RUST = tunable('armsRust', { on: 1, check: 0 });

/** the numbers a solve is handed before its solids (the engine's `HEAD`), each solid's, and the answer's */
const HEAD = 107;
const SOLID = 23;
const POSED = 21;
/** what a memory is read and written with (`ArmMemory.read`) */
const REMEMBERED = 11;
/** the most solids a body has (`bodyShape`: chest, belly, neck, both thighs, the head) */
const MOST_SOLIDS = 8;

const numbers = new Float64Array(HEAD + SOLID * MOST_SOLIDS);
const posed = new Float64Array(POSED);
const rememberedNumbers = new Float64Array(REMEMBERED);
const point = new Vec3();

/** each shoulder's memory in the engine, freed as its shoulder is collected */
const memories = new WeakMap<Node, EngineMemory>();
const FREED = new FinalizationRegistry<EngineMemory>((memory) => memory.free());

/** The engine's memory of the arm `shoulder`, made at its first solve. */
function memoryOf(shoulder: Node): EngineMemory | null {
  const calls = rustCalls();
  if (!calls) return null;
  let memory = memories.get(shoulder);
  if (!memory) {
    memory = new calls.ArmMemory();
    memories.set(shoulder, memory);
    FREED.register(shoulder, memory, memory);
  }
  return memory;
}

/** The engine's arm `shoulder` remembering nothing, as at its first solve. */
export function engineForget(shoulder: Node): void {
  const memory = memories.get(shoulder);
  if (!memory) return;
  // (off the collector's list first: freed again with its shoulder, it threw "null pointer passed to rust")
  FREED.unregister(memory);
  memory.free();
  memories.delete(shoulder);
}

/** Whether the arms go to the engine now (its module loaded and the switch on). */
export const armsByEngine = (): boolean => ARMS_RUST.on > 0 && rustCalls() !== null;

/** Numbers written in order into `numbers`. */
class Writer {
  at = 0;
  number(x: number): void {
    numbers[this.at++] = x;
  }
  flag(on: boolean): void {
    this.number(on ? 1 : 0);
  }
  vec3(v: Vec3): void {
    this.number(v.x);
    this.number(v.y);
    this.number(v.z);
  }
  quat(q: Quat): void {
    this.number(q.x);
    this.number(q.y);
    this.number(q.z);
    this.number(q.w);
  }
  matrix(elements: ArrayLike<number>): void {
    for (let i = 0; i < 16; i++) this.number(elements[i]);
  }
  /** a flag, then a value's numbers (`count` zeros when it's absent) */
  maybe<T>(value: T | undefined, count: number, write: (value: T) => void): void {
    this.flag(value !== undefined);
    if (value !== undefined) write(value);
    else for (let i = 0; i < count; i++) this.number(0);
  }
}

/** A number as `if (x)` reads it, for the goal's options the page tests so. */
const truthy = (x: number | undefined): boolean => !!x;

function writeArm(write: Writer, j: Joints, left: boolean, goal: ArmGoal): void {
  const shoulder = left ? j.shoulderL : j.shoulderR;
  const elbow = left ? j.elbowL : j.elbowR;
  const hand = left ? j.handL : j.handR;
  write.flag(left);
  write.flag(ROM_ON);
  write.matrix(shoulder.parent!.matrixWorld.elements);
  write.vec3((shoulder.userData.rest as Vec3 | undefined) ?? shoulder.position);
  for (const length of [j.P.upperL, j.P.foreL, j.P.upperR, j.P.foreR, j.P.thighR, j.root.scale.x]) write.number(length);
  write.vec3(goal.pole ? point.set(0, 0, 0) : elbow.getWorldPosition(point));
  write.quat(hand.quaternion);
}

function writeGoal(write: Writer, goal: ArmGoal): void {
  write.vec3(goal.wrist);
  write.maybe(goal.hand, 4, (q) => write.quat(q));
  write.maybe(goal.vis, 4, (q) => write.quat(q));
  write.maybe(goal.pole, 3, (v) => write.vec3(v));
  write.number(goal.keep ?? 8);
  write.maybe(goal.roll, 7, (roll) => {
    write.vec3(roll.axis);
    write.number(roll.range);
    write.vec3(roll.at);
  });
  write.maybe(goal.shoulder, 3, (v) => write.vec3(v));
  write.flag(!!goal.girdle);
  write.maybe(goal.girdleSet, 2, (set) => {
    write.number(set[0]);
    write.number(set[1]);
  });
  write.number(goal.shoulderW ?? 3);
  write.number(goal.wristW ?? 0);
  const slant = goal.slant;
  const [low, high] = typeof slant === 'number' ? [-slant, slant] : slant ?? [0, 0];
  write.number(low);
  write.number(high);
  write.flag(typeof slant === 'number' ? truthy(slant) : slant !== undefined);
  write.flag(!!goal.slantOnHandle);
  write.maybe(goal.ease, 5, (ease) => {
    write.quat(ease.rest);
    write.number(ease.w);
  });
  write.number(goal.maxMove || 0);
  write.number(goal.maxJerk ?? 0);
  write.maybe(goal.slack, 1, (slack) => write.number(slack));
  write.maybe(goal.glide, 1, (glide) => write.number(glide));
  write.flag(goal.remember !== false);
  const flexion = goal.flexion ?? ROM['wrist.flexion'];
  write.number(flexion[0]);
  write.number(flexion[1]);
  write.number(goal.inside ?? 0);
  write.flag(!!goal.free);
}

/** The solid's kind as the engine numbers it (`SolidKind`): the trunk's, the head, a thigh. */
const kindOf = (name: string): number => (name === 'head' ? 1 : name.startsWith('thigh') ? 2 : 0);

function writeBody(write: Writer, j: Joints, body: BodyShape | undefined): void {
  write.flag(body !== undefined);
  const legs = body?.legs ?? 0;
  write.number(legs);
  const capsules = legs > 0 && !!body?.legCapsules;
  write.flag(capsules);
  for (const joint of [j.thighL, j.kneeL, j.thighR, j.kneeR]) {
    write.vec3(capsules ? joint.getWorldPosition(point) : point.set(0, 0, 0));
  }
  const solids = body?.solids ?? [];
  write.number(solids.length);
  for (const solid of solids) {
    write.number(kindOf(solid.name));
    write.matrix(solid.at.matrixWorld.elements);
    write.vec3(solid.c);
    write.vec3(solid.r);
  }
}

/** The engine's solve of `goal` for the arm (`left` or right), into `posed`: false where the engine isn't there. */
export function engineSolve(j: Joints, left: boolean, goal: ArmGoal): Float64Array | null {
  const memory = memoryOf(left ? j.shoulderL : j.shoulderR);
  const calls = rustCalls();
  if (!memory || !calls) return null;
  const write = new Writer();
  writeArm(write, j, left, goal);
  writeGoal(write, goal);
  writeBody(write, j, goal.body);
  calls.arm_solve(memory, numbers.subarray(0, write.at), posed);
  return posed;
}

/** The arm's joints set as the engine posed them, and its answer. */
export function applyPosed(j: Joints, left: boolean, answer: Float64Array): ArmResult {
  const shoulder = left ? j.shoulderL : j.shoulderR;
  shoulder.position.set(answer[0], answer[1], answer[2]);
  shoulder.quaternion.set(answer[3], answer[4], answer[5], answer[6]);
  (left ? j.elbowL : j.elbowR).quaternion.set(answer[7], answer[8], answer[9], answer[10]);
  (left ? j.handL : j.handR).quaternion.set(answer[11], answer[12], answer[13], answer[14]);
  return { excess: answer[15], depth: answer[16], roll: answer[17], girdle: [answer[18], answer[19]], slant: answer[20] };
}

/** What the engine's arm `shoulder` remembers (`remembered`). */
export function engineRemembered(shoulder: Node): ArmMemory {
  const memory = memoryOf(shoulder);
  if (!memory) return {};
  memory.read(rememberedNumbers);
  const n = rememberedNumbers;
  return {
    elbow: n[0] ? new Vec3(n[1], n[2], n[3]) : undefined,
    girdle: n[4] ? [n[5], n[6]] : undefined,
    slant: n[7] ? n[8] : undefined,
    roll: n[9] ? n[10] : undefined,
  };
}

/** The engine's arm `shoulder` remembering `memory` again (`recall`). */
export function engineRecall(shoulder: Node, memory: ArmMemory): void {
  const engine = memoryOf(shoulder);
  if (!engine) return;
  const n = rememberedNumbers;
  const elbow = memory.elbow;
  n.set([elbow ? 1 : 0, elbow?.x ?? 0, elbow?.y ?? 0, elbow?.z ?? 0]);
  n.set([memory.girdle ? 1 : 0, memory.girdle?.[0] ?? 0, memory.girdle?.[1] ?? 0], 4);
  n.set([memory.slant !== undefined ? 1 : 0, memory.slant ?? 0, memory.roll !== undefined ? 1 : 0, memory.roll ?? 0], 7);
  engine.write(n);
}
