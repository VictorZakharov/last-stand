// What a foe's pose program reads a frame: Last Stand's own slots (the engine knows them only by number), written from
// the `AnimState` a model's `animate` is given, and the actions' numbers its scripts compare against.
import type { AnimState } from '../../../types';

/** The input slots in order, by the names the pose scripts read them by: what `animate` is given, then what the
 *  head's look at its target reads (`lookAt` in `humanoid.ts`). */
export const POSE_INPUTS = [
  't', 'dt', 'phase', 'move', 'hit', 'dead', 'action', 'actionT', 'actionHit',
  'rootScale', 'fromX', 'fromY', 'fromZ', 'facing', 'aim', 'aimX', 'aimY', 'aimZ',
  'recoil', 'twist', 'crush', 'hitBrace', 'hitLoad', 'hitTrail', 'catchStep', 'hitBack', 'attackWeight',
  'felled', 'felledWay', 'shock', 'stunned',
] as const;
/** where the look's inputs start */
const LOOK_AT = 9;

/** the action names given a number, in the order first met (0 is none) */
const actionNumbers = new Map<string, number>();

/** The server build stores the action order alongside the programs it compiled. */
export const poseActionNames = (): string[] => [...actionNumbers.keys()];

/** An action's number (1 on: the order its name was first asked for), the same everywhere in this page. */
export function actionNumber(name: string): number {
  let number = actionNumbers.get(name);
  if (number === undefined) {
    number = actionNumbers.size + 1;
    actionNumbers.set(name, number);
  }
  return number;
}

/** The constants a pose script names its actions by: `attack`, `slam`... each its number. */
export function actionConstants(names: readonly string[]): Record<string, number> {
  const constants: Record<string, number> = {};
  for (const name of names) constants[name] = actionNumber(name);
  return constants;
}

/** The look's inputs (`LookAt.update`'s): the root's size, the body's spot and facing, and its target or none. */
export function writeLookInputs(row: Float64Array, rootScale: number, from: { x: number; y: number; z: number },
  facing: number, target: { x: number; y: number; z: number } | null): void {
  row[LOOK_AT] = rootScale;
  row[LOOK_AT + 1] = from.x;
  row[LOOK_AT + 2] = from.y;
  row[LOOK_AT + 3] = from.z;
  row[LOOK_AT + 4] = facing;
  row[LOOK_AT + 5] = target ? 1 : 0;
  row[LOOK_AT + 6] = target?.x ?? 0;
  row[LOOK_AT + 7] = target?.y ?? 0;
  row[LOOK_AT + 8] = target?.z ?? 0;
}

/** `st` written into a pose's inputs (`POSE_INPUTS`); an action's unset share to its blow is NaN (`either` reads it). */
export function writePoseInputs(st: AnimState, row: Float64Array): void {
  const action = st.action;
  row[0] = st.t;
  row[1] = st.dt;
  row[2] = st.phase;
  row[3] = st.move;
  row[4] = st.hit;
  row[5] = st.dead;
  row[6] = action ? actionNumber(action.name) : 0;
  row[7] = action?.t ?? 0;
  row[8] = action?.hit ?? NaN;
  row[18] = st.recoil ?? 0;
  row[19] = st.twist ?? 0;
  row[20] = st.crush ?? 0;
  row[21] = st.brace ?? 0;
  row[22] = st.load ?? 0;
  row[23] = st.trail ?? 0;
  row[24] = st.catchStep ?? 0;
  row[25] = st.back ?? 0;
  row[26] = st.attackWeight ?? 1;
  row[27] = st.felled ?? -1;
  row[28] = st.felledWay ?? 1;
  row[29] = st.shock ?? 0;
  row[30] = st.stunned ?? 0;
}
