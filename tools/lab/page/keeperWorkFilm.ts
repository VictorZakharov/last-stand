// Normal-speed clips of the keeper's moves mended in #1689 (`lab tavern --film` with a name of `WORK_FILMS`): his walk
// behind the bar, his sweep broken off and the broom carried away, his step along the bar as he wipes it, the bottles
// looked over, his walk begun from standing, the poker carried from the fire, a clean mug taken for an ale and a
// washed one stood back. Each is played from its own start on the lab's clock and filmed from one side of him, the
// camera going with him where he walks, so a clip of the game before a change lies beside one after it frame for frame.
import { Vec3, type Node } from './sceneApi.ts';
import type { Lab, Report, ViewName } from './lab';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { BAR, TABLES } from '../../../src/data/tavern';
import { G } from '../../../src/state';
import { framesUntil } from './keeperKit';

const RATE = 60, EVERY = 2;

/** One clip: the task he's set, the step it's filmed from, and how it's filmed. */
interface Clip {
  /** the task set, and the step whose start the clip waits for */
  task: string;
  from: string;
  /** frames into that step the clip begins, and how long it is (s) */
  after: number;
  long: number;
  /** a second task set this many frames into the clip, breaking off the first */
  then?: { at: number; task: string };
  /** the camera: which side of him, his facing taken as this (rad, the room's: 0 to +z), how far, and at what height */
  view: ViewName;
  facing: number;
  distance: number;
  height: number;
  /** the spot the camera looks at instead of him (room m), for what goes from him */
  over?: { x: number; z: number };
}

/** the clips by name */
export const WORK_FILMS = {
  chores: {
    task: 'wipeBar', from: 'wipe bar', after: 0, long: 9,
    view: 'front', facing: -Math.PI / 2, distance: 1.2, height: 1.17,
  },
  // (from his bottles along the narrow way behind the bar, round its end and out: seen over the bar)
  aisle: {
    task: 'lookBottles', from: 'look over bottles', after: 60, long: 5, then: { at: 20, task: 'longTable' },
    view: 'front', facing: -Math.PI / 2, distance: 2.6, height: 1.3,
  },
  // (the same seen along the gap, his boots and his clothes between the two counters)
  gap: {
    task: 'cask', from: 'check cask', after: 40, long: 6, then: { at: 20, task: 'bottles' },
    view: 'back', facing: Math.PI, distance: 2.4, height: 1.05,
  },
  sweepOff: {
    task: 'sweep', from: 'sweep', after: 45, long: 6, then: { at: 30, task: 'stoke' },
    view: 'left', facing: Math.PI, distance: 4, height: 0.95,
  },
  sidle: {
    task: 'wipeBar', from: 'wipe bar', after: 60, long: 6,
    view: 'left', facing: -Math.PI / 2, distance: 3.4, height: 0.8,
  },
  // (his hand coming down from the shelf as he goes on to the bar)
  bottles: {
    task: 'bottles', from: 'tidy bottles', after: 240, long: 4, then: { at: 100, task: 'wipeBar' },
    view: 'right', facing: Math.PI / 2, distance: 2.6, height: 1.25,
  },
  // (from the long table: the small one, a chessboard on it, is no longer one he goes to wipe)
  setOff: {
    task: 'longTable', from: 'wipe table', after: 60, long: 4, then: { at: 20, task: 'stoke' },
    view: 'left', facing: 0, distance: 3.6, height: 0.9,
  },
  // (the fire stoked, and the poker carried back to its place: from behind
  // his right shoulder, between the table and the
  // bar's stools, as from his side the camera stood in the bar)
  poker: {
    task: 'stoke', from: 'stoke fire', after: 200, long: 6,
    view: 'back', facing: -Math.PI * 0.75, distance: 3.3, height: 0.9, over: { x: 0.95, z: -2.6 },
  },
  // (his broom taken from its corner and leant back there, from over his left shoulder: the wall is before him)
  takeBroom: {
    task: 'sweep', from: 'fetch broom', after: 0, long: 1.9,
    view: 'above', facing: 0.44, distance: 3.2, height: 1.05,
  },
  putBroom: {
    task: 'sweep', from: 'put back broom', after: 0, long: 2.5, then: { at: 2, task: 'plates' },
    view: 'above', facing: 0.44, distance: 3.2, height: 1.05,
  },
  // (a clean mug taken from the back counter for an ale, and a washed one stood back there: seen along the aisle)
  takeMug: {
    task: 'ale', from: 'take', after: 0, long: 4.5,
    view: 'left', facing: Math.PI / 2, distance: 2.3, height: 1.2,
  },
  shelveMug: {
    task: 'mug', from: 'shelve', after: 0, long: 4,
    view: 'left', facing: Math.PI / 2, distance: 2.3, height: 1.2,
  },
  // (a mug left on the long table taken up over its bench, and the way he turns off by the wall: the floor there is
  // 82 cm wide)
  tableMug: {
    task: 'tableMug', from: 'collect', after: 0, long: 5,
    view: 'left', facing: Math.PI / 2, distance: 3, height: 0.9,
  },
  // (an ale slid to a hero at the bar's far end, seen from the room, down over the keg)
  slideMug: {
    task: 'farAle', from: 'slide', after: 0, long: 3.5,
    view: 'leftHigh', facing: Math.PI, distance: 3.4, height: 0.9, over: { x: BAR.x, z: -0.9 },
  },
} as const satisfies Record<string, Clip>;

/** Keeper work sequence available for recording. */
export type WorkFilm = keyof typeof WORK_FILMS;

/** What a film gives `lab tavern`. */
export interface Film extends Report { frames: string[]; fps: number }

/** The clip `name`, filmed. */
export async function workFilm(lab: Lab, tv: TavernKeeper, keeper: Keeper, name: WorkFilm): Promise<Film> {
  if (name === 'chores') {
    const { choreFilm } = await import('./choreFilm');
    return choreFilm(lab, tv, keeper.root.parent!);
  }
  const clip: Clip = WORK_FILMS[name], fps = RATE / EVERY, frames: string[] = [];
  const done = (problems: string[] = []): Film => ({
    text: `${name}: ${frames.length} frames at ${fps} fps (${(frames.length / fps).toFixed(2)} s)`,
    problems,
    frames,
    fps,
  });
  begin(tv, keeper.root.parent!, clip.task);
  if (!await framesUntil(lab, () => tv.doing().step === clip.from)) {
    return done([`${name}: he never got to ${clip.from}`]);
  }
  await lab.step(clip.after);
  for (let f = 0; f < clip.long * RATE; f += EVERY) {
    if (clip.then && f === clip.then.at) tv.setTask(clip.then.task);
    await lab.step(EVERY);
    frames.push(shoot(lab, keeper, clip));
  }
  return done();
}

/** What he's called to for the clip: one of his tasks, an ale asked for at the bar, or a mug left empty on it. */
function begin(tv: TavernKeeper, room: Node, task: string): void {
  if (task === 'ale' || task === 'farAle') {
    const along = task === 'ale' ? -0.4 : BAR.from + 0.1;
    G.player.place(room.localToWorld(new Vec3(BAR.x - BAR.half - 0.45, 0, along)), Math.PI / 2);
    G.arena.rooms.tavern?.serveAle?.(G.player);
  } else if (task === 'mug') {
    tv.mugs.move(tv.mugs.mugs[0].id, { at: 'bar', x: BAR.x - 0.1, z: -0.4 }, { full: 0.03, dirty: true });
  } else if (task === 'tableMug') {
    const { x, z, top, hx } = TABLES.longTable;
    tv.mugs.move(tv.mugs.mugs[0].id, { at: 'table', x: x - hx + 0.1, z: z + 0.3, y: top }, { full: 0.03, dirty: true });
  } else tv.setTask(task);
}

/** One frame of the clip, the hero hidden. */
function shoot(lab: Lab, keeper: Keeper, clip: Clip): string {
  const facing = G.player.facing, visible = lab.model.root.visible;
  const at = clip.over
    ? keeper.root.parent!.localToWorld(new Vec3(clip.over.x, 0, clip.over.z))
    : keeper.root.getWorldPosition(new Vec3());
  at.y += clip.height;
  try {
    lab.model.root.visible = false;
    G.player.facing = clip.facing;
    const [shot] = lab.drawn([clip.view], { at, distance: clip.distance });
    return shot.canvas.toDataURL('image/jpeg', 0.94).split(',')[1];
  } finally {
    G.player.facing = facing;
    lab.model.root.visible = visible;
  }
}
