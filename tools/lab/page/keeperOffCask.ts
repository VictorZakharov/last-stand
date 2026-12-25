// What `lab keeperday --parts offcask` drives of the keeper: called off the ale cask on the bar to each of his other
// tasks, as he knocks on it, as he wipes it and with it all but done. His right arm lies out over the cask then, its
// tap's lever beside it, and he turns away with it: to his left the turn took his forearm through the lever, his
// sleeve's cuff 2.5 cm in. His day comes from the cask to a task on that side seldom: `takes` alone met it, by the
// tasks it happened to pick. Read every frame from the call till he's well away: his sleeves as drawn
// (`keeperDrawn.ts`), and his hand's bones against the cask's drum and its lever.
import { Vec3, type Node } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import { KEEPER_CASK, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { Worst, type Found } from './keeperKit';
import { QUIET_TASKS, ROOM_TASKS } from './keeperTasksWhole';

/** the moments of his check he's called at (frames into it): his hand on its way to the cask, knocking on it, wiping
 *  it, and at its end */
const CALLED_AT = [30, 66, 126, 214];
/** how much later each task's calls are than the last's (frames), so his strokes aren't all met at one point */
const LATER = 3;
/** how long he's given to come to the cask (frames) */
const COMES_IN = 1500;
/** how long he's read as he leaves it (frames) */
const LEAVES_IN = 75;
/** his sleeves are read one frame in so many as he leaves (14 ms a reading) */
const DRAWN_EVERY = 2;
/** how far into the cask or its lever a bone of his hand may go as he leaves (m); into the drum, as far as his rubbing
 *  it puts his fingers anyway, which is said and isn't this part's to judge */
const HAND_INTO_MOST = 0.005;
/** how high over the cask's top his wrist may go as he leaves (m): brought back over the tap's lever as he
 *  straightened, his fist came up by his mouth, as a man's scratching his beard */
const HAND_OVER_MOST = 0.12;
/** how long he may stand turned to the cask before he goes, his arm coming off it (s) */
const TURNS_WITHIN = 0.6;
/** how far he has turned as he counts as turning (rad) */
const TURNED = 0.15;
/** the game's frames a second */
const FPS = 60;

/** What drives him: frames stepped until `done`, and him read as he's drawn. */
export interface OffCaskDay {
  frames: (most: number, done?: () => boolean) => Promise<number>;
  readDrawn: () => void;
}

/** The worst met over every call. */
class Leaving {
  /** his hand into the drum, and into the tap's lever, as he leaves (m) */
  readonly intoDrum = new Worst();
  readonly intoLever = new Worst();
  /** his hand into the drum at his check of it, before he's called (m) */
  readonly atWork = new Worst();
  /** his wrist over the cask's top (m) */
  readonly lifted = new Worst();
  /** how long he stood before he turned (s) */
  readonly stood = new Worst();

  problems(): string[] {
    const drumMost = Math.max(HAND_INTO_MOST, this.atWork.value);
    const problems: string[] = [];
    const judge = (worst: Worst, most: number, words: string) => {
      if (worst.value > most) problems.push(`off the cask: ${words}: ${worst.at}`);
    };
    judge(this.intoLever, HAND_INTO_MOST, `his hand ${cm(this.intoLever.value)} into its tap`);
    judge(this.intoDrum, drumMost, `his hand ${cm(this.intoDrum.value)} into it`);
    judge(this.lifted, HAND_OVER_MOST, `his hand ${cm(this.lifted.value)} over its top, up by his face`);
    judge(this.stood, TURNS_WITHIN, `he stood ${this.stood.value.toFixed(2)} s before he turned from it`);
    return problems;
  }

  line(): string {
    return [
      `his hand ${intoOrClear(this.intoDrum)}`,
      `its tap: ${intoOrClear(this.intoLever)}`,
      `at his check ${cm(this.atWork.value)} into it (${this.atWork.at})`,
      `up to ${cm(this.lifted.value)} over its top (${this.lifted.at})`,
      `turning at the latest ${this.stood.value.toFixed(2)} s after he's called`,
    ].join('; ');
  }
}

/** Him called off the cask to each of his other tasks (`only` some of them), at each moment of `CALLED_AT`. */
export async function offCask(
  tv: TavernKeeper,
  day: OffCaskDay,
  only: readonly string[] | null = null,
): Promise<Found> {
  const problems: string[] = [];
  const worst = new Leaving();
  const others = [...ROOM_TASKS, ...QUIET_TASKS].filter((task) => task !== 'cask');
  const tasks = others.filter((task) => !only || only.includes(task));
  for (const [nth, task] of tasks.entries()) {
    for (const calledAt of CALLED_AT) {
      const at = calledAt + nth * LATER;
      problems.push(...await atHisCheck(tv, day, at, task, worst));
      problems.push(...await calledAway(tv, day, at, task, worst));
    }
  }
  const times = tasks.length * CALLED_AT.length;
  return {
    lines: [`off the cask ${times} times, to ${tasks.join(', ')}: ${worst.line()}`],
    problems: [...problems, ...worst.problems()],
  };
}

/** Him brought to the cask and `at` frames into his check of it; what went wrong on the way. */
async function atHisCheck(
  tv: TavernKeeper,
  day: OffCaskDay,
  at: number,
  task: string,
  worst: Leaving,
): Promise<string[]> {
  const problems: string[] = [];
  const checking = () => tv.doing().step === 'check cask';
  tv.dropTasks();
  tv.setTask('cask');
  const came = await day.frames(COMES_IN, checking);
  if (came < 0) problems.push(`off the cask: he never came to it (${tv.doing().job}: ${tv.doing().step})`);
  await day.frames(at, () => {
    const { drum } = handInCask(tv.keeper()!);
    worst.atWork.see(drum.depth, () => `${drum.what}, his check of it`);
    return false;
  });
  if (!checking()) problems.push(`off the cask: he was done with it before he was called to ${task}`);
  return problems;
}

/** Him called to `task` and read till he's well away; what went wrong, but for what `worst` judges. */
async function calledAway(
  tv: TavernKeeper,
  day: OffCaskDay,
  at: number,
  task: string,
  worst: Leaving,
): Promise<string[]> {
  tv.setTask(task);
  const him = tv.keeper()!;
  const facing = him.root.rotation.y;
  let frame = 0;
  let turnedAt = 0;
  const when = () => `called to ${task} ${at} frames into it, ${frame} frames after`;
  await day.frames(LEAVES_IN, () => {
    frame++;
    if (!turnedAt && Math.abs(him.root.rotation.y - facing) > TURNED) turnedAt = frame;
    if (frame % DRAWN_EVERY === 0) day.readDrawn();
    const { drum, lever } = handInCask(him);
    worst.lifted.see(overCaskTop(him), when);
    worst.intoDrum.see(drum.depth, () => `${drum.what}, ${when()}`);
    worst.intoLever.see(lever.depth, () => `${lever.what}, ${when()}`);
    return false;
  });
  worst.stood.see(turnedAt / FPS, when);
  return turnedAt ? [] : [`off the cask: he never turned from it, ${when()}`];
}

/** a depth said: into it, or clear of it */
function intoOrClear({ value, at }: Worst): string {
  const depth = value > 0 ? `${cm(value)} into it` : `clear of it by ${cm(-value)}`;
  return `${depth} (${at})`;
}

const cm = (metres: number): string => `${(metres * 100).toFixed(1)} cm`;

/** How high his right wrist is over the cask's top (m). */
function overCaskTop(him: Keeper): number {
  const wrist = him.root.parent!.worldToLocal(him.joints.handR.localToWorld(new Vec3()));
  return wrist.y - KEEPER_CASK.y - KEEPER_CASK.r;
}

interface Deepest { depth: number; what: string }

/** How deep the deepest bone of his right hand is in the cask's drum and in its lever (m, less than 0 off them), and
 *  which. */
function handInCask(him: Keeper): { drum: Deepest; lever: Deepest } {
  const room = him.root.parent!;
  const drum = { depth: -Infinity, what: '' };
  const lever = { depth: -Infinity, what: '' };
  const see = (found: Deepest, depth: number, what: string) => {
    if (depth > found.depth) Object.assign(found, { depth, what });
  };
  const read = (bone: Node, name: string, off = new Vec3()) => {
    const point = room.worldToLocal(bone.localToWorld(off));
    see(drum, -offDrum(point), `his ${name} in the drum at ${placed(point)}`);
    see(lever, -offLever(point), `his ${name} in the lever at ${placed(point)}`);
  };
  read(him.joints.handR, 'wrist');
  for (const [i, finger] of him.handBones[1].f.entries()) {
    const last = finger.j.length - 1;
    for (const [k, joint] of finger.j.entries()) read(joint, `finger ${i + 1}'s joint ${k + 1}`);
    read(finger.j[last], `finger ${i + 1}'s tip`, new Vec3(0, -finger.len[last], 0));
  }
  return { drum, lever };
}

const placed = (at: Vec3): string => at.toArray().map((v) => v.toFixed(2)).join(', ');

/** How far off the cask's drum a point is (room m, less than 0 inside): it lies along x. */
function offDrum({ x, y, z }: Vec3): number {
  const round = Math.hypot(y - KEEPER_CASK.y, z - KEEPER_CASK.z) - KEEPER_CASK.r;
  const past = Math.abs(x - KEEPER_CASK.x) - KEEPER_CASK.long / 2;
  if (round <= 0 && past <= 0) return Math.max(round, past);
  return Math.hypot(Math.max(round, 0), Math.max(past, 0));
}

/** How far off its tap's lever a point is (room m, less than 0 inside): it stands straight up. */
function offLever({ x, y, z }: Vec3): number {
  const { lever } = KEEPER_CASK;
  const past = Math.max(lever.from - y, y - lever.to, 0);
  return Math.hypot(x - lever.x, z - lever.z, past) - lever.r;
}
