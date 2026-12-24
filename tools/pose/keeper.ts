// The tavern's keeper on the pose studio's page: his room staged alone, as the lab's headless host stages it, a task
// set him, and the moments of it pictured from any side of him. `npm run lab -- keeperday` reads his numbers without a
// picture; a pose tuned by those alone went from bad to worse unseen (his broom put back through his own chest).
import { HemisphereLight, PerspectiveCamera, Vec3, type Node } from '../../src/engine/api/index.ts';
import { BAR, TABLES } from '../../src/data/tavern';
import type { Keeper } from '../../src/entities/models/keeper';
import { G } from '../../src/state';
import type { TavernKeeper } from '../../src/world/tavernKeeper';
import { wristOf } from '../lab/page/keeperWrists';
import type { Lab } from '../lab/page/lab';
import type { Watch } from '../lab/page/tavern';
import { studioPicture } from '../lab/page/studio';

/** how he's looked at: a turn from the way he faces (rad), how high the eye is over his middle and how far off (m) */
const SIDES: Record<string, { turn: number; up: number; far: number }> = {
  front: { turn: 0, up: 0.25, far: 2.9 },
  left: { turn: Math.PI / 2, up: 0.25, far: 2.9 },
  right: { turn: -Math.PI / 2, up: 0.25, far: 2.9 },
  back: { turn: Math.PI, up: 0.25, far: 2.9 },
  above: { turn: Math.PI, up: 2.6, far: 1.1 },
};
/** his middle over the floor (m), the lens (degrees), and how near him the picture begins: what stands between the eye
 *  and him (the bar, a barrel) is cut away (m) */
const MIDDLE = 0.92;
const LENS = 40;
const CLEARED = 1.15;
/** a hand looked at close up (`near`): how far off the eye is, and how near it the picture begins (m) */
const NEAR = { far: 0.75, cleared: 0.42, up: 0.12 };
/** what's looked at close up: a joint of his, and how far over it (m) */
const CLOSE_ON = {
  left: { joint: 'handL', up: 0 }, right: { joint: 'handR', up: 0 },
  elbowL: { joint: 'elbowL', up: 0 }, elbowR: { joint: 'elbowR', up: 0 },
  chest: { joint: 'chest', up: 0.06 }, collar: { joint: 'neck', up: 0 },
  apron: { joint: 'hips', up: -0.3 }, feet: { joint: 'root', up: 0.15 },
} as const;
/** a reading that only says nothing was there to read: a strip is a part of one task */
const NOTHING_READ = /never (read|walked at his pace|seen laid on a top)/;
const SHAPE = 0.72;
/** how much fuller the room's sky lights him here: by the tavern's own evening his apron and legs were black */
const FULLER = 3.5;
/** the frames he's given to come to the step asked for */
const COMES_IN = 6000;
/** the frames he's left to settle at the door before a task is set */
const SETTLES = 60;
/** the frames a talk holds him at the bar */
const TALKS_FOR = 60;
/** and to come into a pose tried after another */
const TAKES_TRY = 40;
/** and how often a hand looked at close up has its bend said (frames) */
const BENDS_EVERY = 4;
const FRAME_QUALITY = 0.9;

export interface KeeperAsked {
  /** the task set (`setTask`; `ale` one asked for, `mug` a used one left), the step it's pictured from, and frames into that step */
  task: string;
  from: string;
  after: number;
  /** a task that breaks the first one off, once at the step (`talk`: he's called to the bar, then sent back to it) */
  then?: string;
  /** and then so many frames with nobody in the room, so he's walked in on at the first picture */
  unseen?: number;
  /** where along the bar the hero stands who asks for an ale, or left a mug (room m) */
  hero?: number;
  /** the mug left on a table instead: which of the lab's places round them (`aroundTables`) */
  table?: number;
  seconds: number;
  views: string[];
  moments?: number[];
  film?: number;
  /** tunable values of his code set for this play alone (`tunable`, src/core/tuning.ts) */
  sets: { path: string; value: number[] }[];
  /** another try of the play before: gone on from where that one left him, where he's still at the step */
  goesOn?: boolean;
  /** a part of his looked at close up */
  near?: keyof typeof CLOSE_ON;
}

export interface KeeperPlayed {
  pictures: Record<string, string[]>;
  /** each step he was at, and when it began (s from the first picture) */
  steps: { at: number; step: string }[];
  /** what `lab tavern`'s watch finds wrong with what was pictured, and how far his wrists were bent */
  read: string[];
}

interface Room {
  always: (dt: number) => void;
  update: (dt: number, t: number) => void;
  seatFolk: () => (Promise<unknown> | null)[];
  tavern: () => TavernKeeper;
  serveAle: (hero: typeof G.player) => void;
  group: Node;
  cutAway: (eye: Vec3, whole: boolean) => void;
}

/** A module by its plain address: an import of a name in a variable is given a query by Vite, and the page had a second
 *  copy of each module, the game's state among them. */
const load = new Function('id', 'return import(id)') as (id: string) => Promise<any>;

let staged: ReturnType<typeof tavern> | null = null;
/** The tavern, stood the first time it's asked for. */
export const stagedRoom = (): ReturnType<typeof tavern> => (staged ??= tavern());

/** The tavern alone, lit as the game lights it, its folk in it (once a page). */
async function tavern(): Promise<{ room: Room; frame: number; watchOf: (tv: TavernKeeper) => Watch }> {
  // (before the room: the overlay's glyphs and its layer import each other, and only this way round do they load)
  await load('/src/ui/overlay/glyphs.ts');
  const began = performance.now();
  const { stageRoom, FRAME_S } = await load('/tools/lab/headless/stage.mjs');
  const { room } = await stageRoom(load, 'tavern');
  const stood = performance.now();
  for (const wait of room.seatFolk()) if (wait) await wait;
  console.info(`the room ${Math.round(stood - began)} ms, its folk ${Math.round(performance.now() - stood)} ms`);
  G.scene.traverse((light) => { if (light instanceof HemisphereLight) light.intensity *= FULLER; });
  const { Watch: Reader } = await load('/tools/lab/page/tavern.ts');
  return { room, frame: FRAME_S, watchOf: (tv) => new Reader(tv) };
}

/** Out of his way by the door, never sat down by the room's stools. */
const byTheDoor = (room: Room): void => G.player.place(room.group.localToWorld(new Vec3(0.3, 0, 2.9)), 0);

/** What `asked` says, played and pictured, its values set for that long. */
export async function playKeeper(asked: KeeperAsked): Promise<KeeperPlayed> {
  const stage = await stagedRoom();
  const were = asked.sets.map(({ path }) => ({ path, value: window.__tuned!(path) }));
  for (const { path, value } of asked.sets) window.__tune!(path, value);
  try {
    return await played(asked, stage);
  } finally {
    for (const { path, value } of were) window.__tune!(path, value);
  }
}

async function played(asked: KeeperAsked, { room, frame, watchOf }: Awaited<ReturnType<typeof tavern>>): Promise<KeeperPlayed> {
  const tv = room.tavern();
  const step = () => {
    G.time += frame;
    room.always(frame);
    room.update(frame, G.time);
  };
  const watch = watchOf(tv);
  // (his walk there played again for each value tried was most of a try: 6 s where the pictures take a tenth of one)
  if (asked.goesOn && tv.doing().step === asked.from) {
    for (let k = 0; k < TAKES_TRY; k++) step();
    if (tv.doing().step === asked.from) return pictured(asked, room, tv, { frame, step, watch });
  }
  // (what the play before left him, on a page kept up)
  byTheDoor(room);
  tv.dropTasks();
  // (nor a mug still in his hand, which the next play may ask for)
  const holdsMug = () => tv.mugs.mugs.some(({ place }) => place.at === 'keeper');
  for (let k = 0; k < COMES_IN && holdsMug(); k++) step();
  for (let k = 0; k < SETTLES; k++) step();
  await begin(tv, room, asked);
  let waited = 0;
  while (tv.doing().step !== asked.from) {
    if (waited++ > COMES_IN) throw new Error(`he never came to "${asked.from}" of ${asked.task}`);
    step();
  }
  for (let k = 0; k < asked.after; k++) step();
  if (asked.then === 'talk') await calledOver(tv, asked.task, step);
  else if (asked.then) await begin(tv, room, { ...asked, task: asked.then });
  if (asked.unseen) leftAlone(room, frame, asked.unseen);
  return pictured(asked, room, tv, { frame, step, watch });
}

/** A talk begun with him: he leaves `task`, comes to the bar and stands there, and as it's over sets out for it again. */
async function calledOver(tv: TavernKeeper, task: string, step: () => void): Promise<void> {
  const { keeperTalk } = await load('/src/world/tavernKeeper.ts');
  keeperTalk.talking = true;
  let waited = 0;
  while (tv.doing().step !== 'attend') {
    if (waited++ > COMES_IN) throw new Error('a talk never brought him to the bar');
    step();
  }
  for (let k = 0; k < TALKS_FOR; k++) step();
  keeperTalk.talking = false;
  tv.dropTasks();
  tv.setTask(task);
  for (waited = 0; tv.doing().job !== task && waited < COMES_IN; waited++) step();
}

/** `count` frames with nobody in the room: he works on, unposed. */
function leftAlone(room: Room, frame: number, count: number): void {
  const arena = G.arena as { room: typeof G.arena.room };
  const here = arena.room;
  arena.room = null;
  for (let k = 0; k < count; k++) {
    G.time += frame;
    room.always(frame);
  }
  arena.room = here;
}

/** A cider ordered by a hero sat on the round table's first stool. */
async function orderSat(tv: TavernKeeper, room: Room): Promise<void> {
  const { fillStools, tableSeat } = await load('/src/world/wordwatchSeats.ts');
  const { seatSpot } = await load('/src/world/seats.ts');
  const { x, z } = TABLES.partyTable;
  // (up from the seat the play before left him in)
  tv.leaveSeat();
  fillStools([{ chair: 0, id: 'solo' }]);
  const spot = seatSpot(tableSeat(0), x, z, G.player.radius);
  G.player.place(room.group.localToWorld(new Vec3(spot.x, 0, spot.z)), 0);
  Object.assign(G.player, { local: true, cls: { id: 'ranger' }, sitting: { guided: true, sat: true } });
  if (!tv.orderAtSeat('cider')) throw new Error('his order at the table was refused');
}

/** What he's called to: one of his tasks, an ale asked for by a hero at the bar (`ale`) or sat (`seat`), or a used mug left before
 *  one (`mug`), `asked.hero` where along the bar (room m), or on a table (`asked.table`). */
async function begin(tv: TavernKeeper, room: Room, asked: KeeperAsked): Promise<void> {
  const along = asked.hero ?? -0.4;
  if (asked.task === 'ale') {
    G.player.place(room.group.localToWorld(new Vec3(BAR.x - BAR.half - 0.45, 0, along)), Math.PI / 2);
    room.serveAle(G.player);
  } else if (asked.task === 'seat') {
    await orderSat(tv, room);
  } else if (asked.task === 'mug' && asked.table !== undefined) {
    const { aroundTables, sideSpot } = await load('/tools/lab/page/keeperKit.ts');
    const { top, toward } = aroundTables()[asked.table];
    const { x, z } = sideSpot(top, toward);
    tv.mugs.move(tv.mugs.mugs[0].id, { at: 'table', x, z, y: top.top }, { full: 0.03, dirty: true });
  } else if (asked.task === 'mug') {
    tv.mugs.move(tv.mugs.mugs[0].id, { at: 'bar', x: BAR.x - 0.1, z: along }, { full: 0.03, dirty: true });
  } else tv.setTask(asked.task);
}

async function pictured(asked: KeeperAsked, room: Room, tv: TavernKeeper,
  { frame, step, watch }: { frame: number; step: () => void; watch: Watch }): Promise<KeeperPlayed> {
  const pictures: Record<string, string[]> = Object.fromEntries(asked.views.map((view) => [view, []]));
  const steps: KeeperPlayed['steps'] = [];
  const keeper = tv.keeper();
  if (!keeper) throw new Error('the tavern has no keeper');
  const left = [...(asked.moments ?? [])].sort((a, b) => a - b);
  const every = asked.film ? Math.round(1 / frame / asked.film) : 1;
  const facing = facingOf(keeper);
  const frames = Math.round(asked.seconds / frame);
  const bends: string[] = [];
  watch.forget();
  for (let k = 0; k <= frames; k++) {
    const at = k * frame;
    const doing = `${tv.doing().job}: ${tv.doing().step}`;
    if (steps.at(-1)?.step !== doing) steps.push({ at, step: doing });
    const due = asked.film ? k % every === 0 : left.length > 0 && at >= left[0] - 1e-6;
    if (due) {
      left.shift();
      for (const view of asked.views) pictures[view].push(await shoot(room, keeper, view, facing, asked.near));
    }
    step();
    watch.read();
    if ((asked.near === 'left' || asked.near === 'right') && k % BENDS_EVERY === 0) bends.push(bendOf(tv, keeper, asked.near));
  }
  const wrong = watch.problems().filter((problem) => !NOTHING_READ.test(problem) && !/his (wrist folded|forearm wrung|grip:)/.test(problem));
  const through = bends.length ? [`his ${asked.near} wrist, to the palm/to the thumb/turned over, every ${BENDS_EVERY} frames: ${bends.join(' ')}`,
    watch.choreHands.gripsSaid()] : [];
  return { pictures, steps, read: [...wrong, ...watch.wrists.table(), ...watch.grips.table(), ...through] };
}

/** How a hand of his is bent on its forearm now, and how far that is turned over: `12/-30/90`. */
function bendOf(tv: TavernKeeper, keeper: Keeper, hand: 'left' | 'right'): string {
  const { flexion, radial, pronation } = wristOf(keeper, hand === 'left' ? 0 : 1, tv.body()[hand]);
  return `${flexion.toFixed(0)}/${radial.toFixed(0)}/${pronation.toFixed(0)}`;
}

/** The way he faces (rad, the world's). */
function facingOf(keeper: Keeper): number {
  const ahead = new Vec3(0, 0, 1).transformDirection(keeper.root.matrixWorld);
  return Math.atan2(ahead.x, ahead.z);
}

/** Him from `view`, or a part of him `near`, the sides taken from how he faced at the first picture, so a turn of his is
 *  seen as one. */
async function shoot(room: Room, keeper: Keeper, view: string, facing: number, near?: keyof typeof CLOSE_ON): Promise<string> {
  const side = SIDES[view];
  if (!side) throw new Error(`no view ${view} (the views: ${Object.keys(SIDES).join(', ')})`);
  const middle = keeper.root.getWorldPosition(new Vec3());
  middle.y += MIDDLE;
  if (near) {
    const part = CLOSE_ON[near];
    if (!part) throw new Error(`nothing of his is called ${near} (${Object.keys(CLOSE_ON).join(', ')})`);
    keeper.joints[part.joint].getWorldPosition(middle);
    middle.y += part.up;
  }
  const far = near ? NEAR.far : side.far;
  const turn = facing + side.turn;
  const camera = new PerspectiveCamera(LENS, 1, 0.05, 60);
  camera.position.set(
    middle.x + Math.sin(turn) * far, middle.y + (near ? NEAR.up : side.up), middle.z + Math.cos(turn) * far,
  );
  camera.near = Math.max(0.05, camera.position.distanceTo(middle) - (near ? NEAR.cleared : CLEARED));
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  room.cutAway(camera.position, true);
  const image = await studioPicture({ drawing: false } as Lab, G.scene, camera, SHAPE);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas.toDataURL('image/jpeg', FRAME_QUALITY);
}
