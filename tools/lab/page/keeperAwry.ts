// What `lab keeperday --parts awry` drives and reads: the moments of his day that one hero alone in the room, played at
// a steady rate, never meets. Each was found by reading his code, not by a run of it (#1689): in a party a late frame's
// time is stepped undrawn, and read as time nobody was there, it threw him a second and a half ahead before the hero's
// eyes; put back at his stand with a tool in his hand, the tool hung in
// the air metres from its corner; and asked for an
// ale with every mug out, he broke his work off and began it again every frame.
import { Box3, Mesh, Vec3, type Node } from './sceneApi.ts';
import { KEEPER_CALLS, KEEPER_SEEN, KEEPER_STUCK, KEEPER_TOOLS } from '../../../src/world/tavernKeeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { KEEPER_FIST_SEAT } from '../../../src/entities/models/keeper';
import { BACK, BAR } from '../../../src/data/tavern';
import { ROOM_TASKS } from './keeperTasksWhole';

/** how often a frame comes late, how late (frames stepped undrawn), how
 * far apart, and how long he's let settle after */
const LATE = { times: 12, by: 24, apart: 150, settles: 45 };
/** the most he may go in the one frame drawn after them (m: three times his walk's) */
const LEAP_MOST = 0.08;
/** how often he's drawn again after a hitch no eye bridges (a host's tab hidden and shown again), how long each lasts
 *  (frames stepped undrawn: the least, and how far apart they are, off any beat of his work's), and how long he's
 *  watched then */
const HITCH = { times: 60, least: 70, more: 131, most: 700, watched: 60 };
/** the most his body may stand to a side of the middle of his planted feet (m: 16 cm round a bend) */
const ASIDE_MOST = 0.2;
/** how far from where it leant a tool put back may stand, and in its corner how far off the floor or in it the broom's
 *  straw, and its handle into the wall (m) */
const LEANS = { off: 0.03, floor: 0.02, wall: 0.01 };
/** how long he's watched with every mug out (frames), the longest one of his steps may last then, and the most jobs he
 *  may set out on */
const ALL_OUT = { watched: 1500, stepMost: 900, jobsMost: 6 };
/** the most frames he takes to come to a task, and to serve an ale once a mug is back */
const COMES_IN = 2400;
/** the most frames he takes over a task unseen, its tool put away again, and how many are stepped at a time */
const UNSEEN = { most: 9000, by: 60 };
/** his tools: the task each is for, its name in the room and what it's called */
const TOOLS = [['sweep', 'broom grip', 'his broom'], ['stoke', 'poker', 'his poker']] as const;
/** where each leans as the check begins (its box's middle, world): read later, a plant before had moved it */
const leant = new Map<string, Vec3>();

const cm = (metres: number) => (metres * 100).toFixed(1);

/** What it gives `lab keeperday`. */
export interface Awry { lines: string[]; problems: string[] }

/** What drives him. */
export interface AwryDrives {
  /** stepped and drawn until `done`, at most `most` frames: how many it took, or -1 */
  frames: (most: number, done?: () => boolean) => Promise<number>;
  /** the same, the watch reading none of them */
  unread: (most: number, done?: () => boolean) => Promise<number>;
  /** stepped with nothing drawn, the hero in the room still: a late frame's time caught up */
  undrawn: (count: number) => void;
  /** an ale asked for by the hero, wherever he stands */
  serve: () => void;
  /** the watch begun afresh */
  forget: () => void;
}

/** Each of the moments in turn, `canary` planting its fault. */
export async function awry(tv: TavernKeeper, drives: AwryDrives, canary: boolean): Promise<Awry> {
  const found: Awry = { lines: [], problems: [] };
  const room = tv.keeper()!.root.parent!;
  for (const [, name] of TOOLS) leant.set(name, boxOf(room.getObjectByName(name)!).getCenter(new Vec3()));
  const parts: [
    string,
    (tv: TavernKeeper, drives: AwryDrives, found: Awry) => Promise<void>,
    (on: boolean) => void,
  ][] = [
    [
      'thrown ahead',
      lateFrames,
      on => {
        KEEPER_SEEN.byTime = on;
      },
    ],
    [
      'from where it leant',
      putBackHolding,
      on => {
        KEEPER_STUCK.leansInHand = on;
      },
    ],
    [
      'off the floor',
      putBackHolding,
      on => {
        KEEPER_TOOLS.hovers = on;
      },
    ],
    [
      'used unseen',
      putAwayUnseen,
      on => {
        KEEPER_FIST_SEAT.seatsDropped = on;
      },
    ],
    [
      'drawn again',
      drawnAgain,
      on => {
        KEEPER_SEEN.cold = on;
      },
    ],
    [
      'with every mug out',
      everyMugOut,
      on => {
        KEEPER_CALLS.unservedBreaks = on;
      },
    ],
  ];
  for (const [fault, part, plant] of canary ? parts : parts.filter(([, part], i) => parts[i - 1]?.[1] !== part)) {
    const one: Awry = { lines: [], problems: [] };
    plant(canary);
    await part(tv, drives, one);
    plant(false);
    drives.forget();
    found.lines.push(...one.lines);
    if (!canary) found.problems.push(...one.problems);
    else if (!one.problems.some((problem) => problem.includes(fault))) {
      found.problems.push(`awry canary: planted, "${fault}" went unseen`);
    }
  }
  return found;
}

/** Frames come late as he walks and works: his day goes on by their time and no more. */
async function lateFrames(tv: TavernKeeper, drives: AwryDrives, found: Awry): Promise<void> {
  const root = tv.keeper()!.root, before = new Vec3();
  let most = 0, mostAt = '', walking = 0;
  for (let time = 0; time < LATE.times; time++) {
    tv.setTask(time % 2 ? 'longTable' : 'plates');
    await drives.frames(LATE.apart);
    drives.undrawn(LATE.by);
    before.copy(root.position);
    if (tv.doing().speed > 0.5) walking++;
    await drives.unread(1);
    const went = before.distanceTo(root.position);
    // (his feet and arms catching up with his body are the late frame's own, as they were on main)
    await drives.unread(LATE.settles);
    if (went <= most) continue;
    most = went;
    mostAt = `${tv.doing().job}: ${tv.doing().step}`;
  }
  found.lines.push(
    `awry: ${LATE.times} frames ${(LATE.by / 60).toFixed(1)} s late, ${walking} of them as he walked: he went ` +
      `${(most * 100).toFixed(1)} cm at the most in the frame drawn after one`
  );
  if (!walking) found.problems.push('awry: no frame came late as he walked');
  if (most > LEAP_MOST) {
    found.problems.push(`awry: thrown ahead ${(most * 100).toFixed(0)} cm by a late frame (${mostAt})`);
  }
}

/** Put back at his stand by his watch's last resort, a tool in his hand: it leans in its corner again. */
async function putBackHolding(tv: TavernKeeper, drives: AwryDrives, found: Awry): Promise<void> {
  const room = tv.keeper()!.root.parent!;
  for (const [task, name, said] of TOOLS) {
    const tool = room.getObjectByName(name)!;
    tv.setTask(task);
    const held = () => tool.parent !== room && tv.doing().step === 'walk';
    if (await drives.frames(COMES_IN, held) < 0) {
      found.problems.push(`awry: ${said} was never carried on a walk`);
      continue;
    }
    const { resets, resetAfter } = KEEPER_STUCK;
    KEEPER_STUCK.resetAfter = -Infinity;
    await drives.unread(60, () => KEEPER_STUCK.resets > resets);
    KEEPER_STUCK.resetAfter = resetAfter;
    if (KEEPER_STUCK.resets === resets) found.problems.push(`awry: he was never put back with ${said} in his hand`);
    await drives.frames(60);
    readLeant(tool, room, found, said, 'put back at his stand with it in his hand');
  }
}

/** A tool taken, used and put away with nobody there to see him (his body isn't posed then): it leans as it did. */
async function putAwayUnseen(tv: TavernKeeper, drives: AwryDrives, found: Awry): Promise<void> {
  const room = tv.keeper()!.root.parent!;
  for (const [task, name, said] of TOOLS) {
    const tool = room.getObjectByName(name)!;
    tv.setTask(task);
    let taken = false;
    for (let count = 0; count < UNSEEN.most && !(taken && tool.parent === room); count += UNSEEN.by) {
      drives.undrawn(UNSEEN.by);
      taken ||= tool.parent !== room;
    }
    if (!taken || tool.parent !== room) {
      found.problems.push(`awry: ${said} was never ${taken ? 'put away' : 'taken'} unseen`);
      continue;
    }
    await drives.frames(60);
    readLeant(tool, room, found, said, 'used unseen');
  }
}

/** Drawn again after a hitch, each time at another moment of his work: read from its first frame on, by the watch. */
async function drawnAgain(tv: TavernKeeper, drives: AwryDrives, found: Awry): Promise<void> {
  const moments: Record<string, number> = {};
  let most = 0, mostAt = '';
  const readAside = () => {
    const aside = asideOfFeet(tv);
    if (aside > most) [most, mostAt] = [aside, `${tv.doing().job}: ${tv.doing().step} (${tv.doing().foot})`];
    return false;
  };
  for (let time = 0; time < HITCH.times; time++) {
    tv.setTask(ROOM_TASKS[time % ROOM_TASKS.length]);
    drives.undrawn(HITCH.least + ((time * HITCH.more) % HITCH.most));
    drives.forget();
    const moment = tv.doing().foot.replace(/,.*| of .*/, '');
    moments[moment] = (moments[moment] ?? 0) + 1;
    await drives.frames(HITCH.watched, readAside);
  }
  const said = Object.entries(moments)
    .map(([moment, times]) => `${times} ${moment}`)
    .join(', ');
  found.lines.push(
    `awry: drawn again ${HITCH.times} times after a hitch: ${said}; his body at most ${cm(most)} cm to a side of ` +
      `his feet, ${mostAt}`
  );
  if (most > ASIDE_MOST) {
    found.problems.push(
      `awry: drawn again after a hitch, his body stood ${cm(most)} cm to a side of his feet, ${mostAt}`
    );
  }
}

/** How far to a side of the middle of his feet his body stands (m), both planted; 0 with one up. */
function asideOfFeet(tv: TavernKeeper): number {
  const keeper = tv.keeper()!, { position, rotation } = keeper.root, left = new Vec3(), right = new Vec3();
  if (!keeper.feet([left, right]).every(Boolean)) return 0;
  const middle = keeper.root.parent!.worldToLocal(left.add(right).multiplyScalar(0.5));
  return Math.abs((middle.x - position.x) * Math.cos(rotation.y) - (middle.z - position.z) * Math.sin(rotation.y));
}

/** Where a tool put away stands against where it leant, the floor and the wall (`when`: what he did with it). */
function readLeant(tool: Node, room: Node, found: Awry, said: string, when: string): void {
  const stands = boxOf(tool), off = stands.getCenter(new Vec3()).distanceTo(leant.get(tool.name)!), up = stands.min.y;
  found.lines.push(`awry: ${when}, ${said} stands ${(off * 100).toFixed(1)} cm from where it leant, `
    + `its foot ${(up * 100).toFixed(1)} cm up`);
  if (off > LEANS.off) found.problems.push(`awry: ${said} ${(off * 100).toFixed(0)} cm from where it leant, ${when}`);
  if (tool.name !== 'broom grip') return;
  if (Math.abs(up) > LEANS.floor) {
    found.problems.push(`awry: ${said} stood ${(up * 100).toFixed(1)} cm off the floor in its corner`);
  }
  const inWall = room.worldToLocal(stands.max.clone()).x - BACK.wall;
  if (inWall > LEANS.wall) {
    found.problems.push(`awry: ${said} stood ${(inWall * 100).toFixed(1)} cm into the wall in its corner`);
  }
}

/** The box round every point a tool is made of (world). */
function boxOf(tool: Node): Box3 {
  const box = new Box3(), point = new Vec3();
  tool.updateWorldMatrix(true, true);
  tool.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { position } = part.geometry.attributes;
    for (let i = 0; i < position.count; i++)
      box.expandByPoint(part.localToWorld(point.fromBufferAttribute(position, i)));
  });
  return box;
}

/** An ale asked for with every mug full on the bar: his work goes on, and it's poured once a mug is back. */
async function everyMugOut(tv: TavernKeeper, drives: AwryDrives, found: Awry): Promise<void> {
  const { mugs } = tv.mugs, apart = (BAR.to - BAR.from - 0.6) / (mugs.length - 1);
  tv.setTask('stoke');
  if (await drives.frames(COMES_IN, () => tv.doing().step === 'stoke fire') < 0) {
    found.problems.push('awry: he never came to the fire');
  }
  for (const { id } of mugs) {
    tv.mugs.move(id, { at: 'bar', x: BAR.x - 0.1, z: BAR.from + 0.3 + id * apart }, { full: 1, dirty: false });
  }
  drives.forget();
  drives.serve();
  let jobs = 0, jobWas = tv.doing().job, stepWas = '', lasted = 0, longest = 0, longestStep = '';
  await drives.frames(ALL_OUT.watched, () => {
    const { job, step } = tv.doing();
    if (job !== jobWas) jobs++;
    lasted = step === stepWas ? lasted + 1 : 0;
    if (lasted > longest) [longest, longestStep] = [lasted, `${job}: ${step}`];
    [jobWas, stepWas] = [job, step];
    return false;
  });
  found.lines.push(
    `awry: with every mug out and an ale asked for, ${jobs} jobs in ${ALL_OUT.watched / 60} s, the longest ` +
      `step ${(longest / 60).toFixed(1)} s (${longestStep})`
  );
  if (jobs > ALL_OUT.jobsMost || longest > ALL_OUT.stepMost) {
    found.problems.push(`awry: with every mug out he ${jobs > ALL_OUT.jobsMost ? `set out on ${jobs} jobs`
      : `stood ${(longest / 60).toFixed(0)} s at ${longestStep}`}`);
  }
  // (the first drunk and stood back clean: the ale asked for comes)
  for (const { id } of mugs.slice(1)) tv.mugs.move(id, { at: 'shelf', slot: id }, { full: 0, dirty: false });
  tv.mugs.move(mugs[0].id, { at: 'shelf', slot: mugs[0].id }, { full: 0, dirty: false });
  drives.forget();
  const poured = () => mugs.some(mug => mug.place.at === 'bar' && mug.full > 0.5);
  if ((await drives.frames(COMES_IN, poured)) < 0)
    found.problems.push('awry: the ale asked for with every mug out never came');
  for (const { id, place } of mugs) {
    if (place.at === 'bar') tv.mugs.move(id, { at: 'shelf', slot: id }, { full: 0, dirty: false });
  }
}
