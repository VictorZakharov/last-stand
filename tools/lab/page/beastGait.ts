// An animal walked through all its footwork by itself: off from a stand, round a turn, straight on, stopped, down and
// up again. Read for a planted foot that slides or leaves the ground, for a joint that jolts, and for a hen's head,
// which goes on once for each of her steps and is held still over the ground between.
import { Node, Quat, Vec3 } from './sceneApi.ts';
import type { AnimalKind, Rest } from '../../../src/data/villageAnimals';
import { HABITS } from '../../../src/data/villageAnimals';
import type { Creature, Pose } from '../../../src/world/animals';
import { Eased, Manner, SETS_OFF, TROTS_OFF, TURNS } from '../../../src/world/beasts/manner';

const FRAME = 1 / 60;
/** What it's put through: how long (s), how fast it goes (a share of its walk), how fast it turns (rad/s), what it
 *  does stopped. */
type Leg = [seconds: number, speed: number, turn: number, does: Rest | null];
const COURSE: Leg[] = [
  [1, 0, 0, 'look'], [1.2, 0, 1.4, null], [4, 1, 0, null], [2, 1, 0.8, null], [2.5, 0, 0, 'look'],
  [3.5, 0, 0, 'lie'], [3, 0, 0, 'look'],
];
/** What one that trots goes on to: off at a trot, round a bend, and down to a walk before it stops. */
const TROTS: Leg[] = [[3, 1, 0, null], [2, 1, 0.6, null], [1.5, 0.5, 0, null], [2, 0, 0, 'look']];

/** What a course read. */
export interface GaitRead {
  /** the furthest a planted foot goes from where it was set down, and how far off the ground one is held (m) */
  slides: number;
  floats: number;
  /** the foot that slides furthest, and when */
  where: string;
  /** the quickest any joint turns, and the most that changes in a frame (rad/s), and which joint that is */
  quickest: number;
  jolt: number;
  jolts: string;
  /** steps taken in the straight walk, a second; a hen's throws of her head for each step;
   * how far it drifts held (m) */
  cadence: number;
  throws: number;
  drifts: number;
}

/** A bird's own counts of her head (`Hen`). */
type Bird = Creature & { throws?: number; eye?: { thrown: boolean } };

/**
 * `beast` walked over its course from where it stands, `each` called with every frame. `byClock`, its legs are swung by
 * a clock under it, as they were before they had footfalls: they slide as it turns, which a reading must find.
 */
export function walkCourse(
  kind: AnimalKind, beast: Creature, each: (time: number, straight: boolean, stands: boolean) => void,
  byClock = false,
): void {
  const { walk, trot } = HABITS[kind];
  const course = trot ? [...COURSE, ...TROTS] : COURSE;
  const manner = new Manner(kind);
  const pressing = new Eased();
  const turning = new Eased();
  const pose: Pose = { lie: 0, round: 0, walk: 0, feed: 0, sit: 0, look: 0, wag: 1.6, t: 3 };
  let time = 0;
  course.forEach(([seconds, speed, turn, does], leg) => {
    const pace = leg < COURSE.length ? walk : trot!;
    for (let k = 0; k < seconds / FRAME; k++) {
      const off = leg < COURSE.length || speed < 1 ? SETS_OFF : TROTS_OFF;
      const going = { speed: pressing.to(speed * pace, off, FRAME), turn: turning.to(turn, TURNS, FRAME) };
      const { root } = beast;
      root.rotation.y += going.turn * FRAME;
      root.position.x += Math.sin(root.rotation.y) * going.speed * FRAME;
      root.position.z += Math.cos(root.rotation.y) * going.speed * FRAME;
      time += FRAME;
      pose.t += FRAME;
      if (byClock) pose.round = (pose.round + (going.speed * FRAME) / beast.pieces.stride) % 1;
      else pose.going = going;
      manner.ease(pose, { does, look: 0, wag: 1.6 }, byClock ? going.speed > 0.03 : !beast.steps.resting, FRAME);
      beast.pose(pose);
      each(time, leg === 2 && k > 120, manner.up(pose));
    }
  });
}

/** `beast` put over its course and read. */
export function gaitRead(kind: AnimalKind, beast: Bird, byClock = false): GaitRead {
  const read: GaitRead = {
    slides: 0, floats: 0, where: '', quickest: 0, jolt: 0, jolts: '', cadence: 0, throws: 0, drifts: 0,
  };
  const bones = new Map<string, Node>();
  beast.root.traverse((node) => { if (node.name) bones.set(node.name, node); });
  const stood = new Map<string, Vec3>();
  const rest = new Map<string, number>();
  const last = new Map<string, { turned: Quat; speed: number }>();
  let held: Vec3 | null = null;
  let began: { time: number; steps: number; throws: number } | null = null;
  let ended = { time: 0, steps: 0, throws: 0 };
  let stepped = -1;
  const place = (name: string): Vec3 => bones.get(name)!.getWorldPosition(new Vec3());
  walkCourse(kind, beast, (time, straight, stands) => {
    beast.root.updateMatrixWorld(true);
    for (const foot of beast.steps.feet) {
      const at = place(foot.name);
      // (the ground's height for it, read as it first stands on it: put over its course in the village it may begin in
      // the middle of a step, and a foot in the air was read as standing 4 cm off the ground ever after)
      if (!rest.has(foot.name) && stands && !foot.swing) rest.set(foot.name, at.y);
      // (rolled up over its toes as it's about to leave, a bird's ankle rises off them)
      const ground = rest.get(foot.name) ?? Infinity;
      const down = byClock ? at.y - ground < 0.002 : !foot.swing;
      const flat = stands && down && (!(kind === 'hen' || kind === 'rooster') || foot.gone < 0.7);
      if (!flat) stood.delete(foot.name);
      else if (stood.has(foot.name)) {
        const was = stood.get(foot.name)!;
        const slid = Math.hypot(at.x - was.x, at.z - was.z);
        if (slid > read.slides) {
          read.slides = slid;
          read.where = `${foot.name} at ${time.toFixed(2)} s`;
        }
        read.floats = Math.max(read.floats, Math.abs(at.y - ground));
      } else stood.set(foot.name, at);
    }
    for (const [name, bone] of bones) {
      const was = last.get(name);
      const speed = was ? bone.quaternion.angleTo(was.turned) / FRAME : 0;
      if (was && time > 0.1 && !/^(ear|lids|tongue|tail)/.test(name)) {
        read.quickest = Math.max(read.quickest, speed);
        if (Math.abs(speed - was.speed) > read.jolt) {
          read.jolt = Math.abs(speed - was.speed);
          read.jolts = `${name} at ${time.toFixed(2)} s`;
        }
      }
      last.set(name, { turned: bone.quaternion.clone(), speed });
    }
    if (!straight) return;
    // (counted from the start of one step to the start of a later one: cut off anywhere in a step, one throw more or
    // less than its few steps was read as 1.25 a step)
    if (beast.steps.steps !== stepped) {
      if (stepped >= 0) {
        began ??= { time, steps: beast.steps.steps, throws: beast.throws ?? 0 };
        ended = { time, steps: beast.steps.steps, throws: beast.throws ?? 0 };
      }
      stepped = beast.steps.steps;
    }
    if (!beast.eye) return;
    if (beast.eye.thrown) held = null;
    else if (held) read.drifts = Math.max(read.drifts, Math.hypot(place('head').x - held.x, place('head').z - held.z));
    else held = place('head');
  }, byClock);
  const from = began ?? ended;
  read.cadence = (ended.steps - from.steps) / Math.max(FRAME, ended.time - from.time);
  read.throws = (ended.throws - from.throws) / Math.max(1, ended.steps - from.steps);
  return read;
}
