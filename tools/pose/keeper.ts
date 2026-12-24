// The tavern's keeper on the pose studio's page: his room staged alone, as the lab's headless host stages it, a task
// set him, and the moments of it pictured from any side of him. `npm run lab -- keeperday` reads his numbers without a
// picture; a pose tuned by those alone went from bad to worse unseen (his broom put back through his own chest).
import { HemisphereLight, PerspectiveCamera, Vec3, type Node } from '../../src/engine/api/index.ts';
import { BAR } from '../../src/data/tavern';
import type { Keeper } from '../../src/entities/models/keeper';
import { G } from '../../src/state';
import type { TavernKeeper } from '../../src/world/tavernKeeper';
import type { Lab } from '../lab/page/lab';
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
const SHAPE = 0.72;
/** how much fuller the room's sky lights him here: by the tavern's own evening his apron and legs were black */
const FULLER = 3.5;
/** the frames he's given to come to the step asked for */
const COMES_IN = 6000;
/** the frames he's left to settle at the door before a task is set */
const SETTLES = 60;
const FRAME_QUALITY = 0.9;

export interface KeeperAsked {
  /** the task set (`setTask`; `ale` one asked for, `mug` a used one left), the step it's pictured from, and frames into that step */
  task: string;
  from: string;
  after: number;
  /** a task that breaks the first one off, once at the step */
  then?: string;
  /** where along the bar the hero stands who asks for an ale, or left a mug (room m) */
  hero?: number;
  /** the mug left on a table instead: which of the lab's places round them (`aroundTables`) */
  table?: number;
  seconds: number;
  views: string[];
  moments?: number[];
  film?: number;
}

export interface KeeperPlayed {
  pictures: Record<string, string[]>;
  /** each step he was at, and when it began (s from the first picture) */
  steps: { at: number; step: string }[];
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

let staged: Promise<{ room: Room; frame: number }> | null = null;

/** The tavern alone, lit as the game lights it, its folk in it (once a page). */
async function tavern(): Promise<{ room: Room; frame: number }> {
  // (before the room: the overlay's glyphs and its layer import each other, and only this way round do they load)
  await load('/src/ui/overlay/glyphs.ts');
  const { stageRoom, FRAME_S } = await load('/tools/lab/headless/stage.mjs');
  const { room } = await stageRoom(load, 'tavern');
  for (const wait of room.seatFolk()) if (wait) await wait;
  G.scene.traverse((light) => { if (light instanceof HemisphereLight) light.intensity *= FULLER; });
  // (out of his way by the door, never sat down by the room's stools)
  G.player.place(room.group.localToWorld(new Vec3(0.3, 0, 2.9)), 0);
  return { room, frame: FRAME_S };
}

/** What `asked` says, played and pictured. */
export async function playKeeper(asked: KeeperAsked): Promise<KeeperPlayed> {
  staged ??= tavern();
  const { room, frame } = await staged;
  const tv = room.tavern();
  const step = () => {
    G.time += frame;
    room.always(frame);
    room.update(frame, G.time);
  };
  for (let k = 0; k < SETTLES; k++) step();
  await begin(tv, room, asked);
  let waited = 0;
  while (tv.doing().step !== asked.from) {
    if (waited++ > COMES_IN) throw new Error(`he never came to "${asked.from}" of ${asked.task}`);
    step();
  }
  for (let k = 0; k < asked.after; k++) step();
  if (asked.then) tv.setTask(asked.then);
  return pictured(asked, room, tv, frame, step);
}

/** What he's called to: one of his tasks, an ale asked for by a hero at the bar (`ale`), or a used mug left before
 *  one (`mug`), `asked.hero` where along the bar (room m), or on a table (`asked.table`). */
async function begin(tv: TavernKeeper, room: Room, asked: KeeperAsked): Promise<void> {
  const along = asked.hero ?? -0.4;
  if (asked.task === 'ale') {
    G.player.place(room.group.localToWorld(new Vec3(BAR.x - BAR.half - 0.45, 0, along)), Math.PI / 2);
    room.serveAle(G.player);
  } else if (asked.task === 'mug' && asked.table !== undefined) {
    const { aroundTables, sideSpot } = await load('/tools/lab/page/keeperKit.ts');
    const { top, toward } = aroundTables()[asked.table];
    const { x, z } = sideSpot(top, toward);
    tv.mugs.move(tv.mugs.mugs[0].id, { at: 'table', x, z, y: top.top }, { full: 0.03, dirty: true });
  } else if (asked.task === 'mug') {
    tv.mugs.move(tv.mugs.mugs[0].id, { at: 'bar', x: BAR.x - 0.1, z: along }, { full: 0.03, dirty: true });
  } else tv.setTask(asked.task);
}

async function pictured(asked: KeeperAsked, room: Room, tv: TavernKeeper, frame: number,
  step: () => void): Promise<KeeperPlayed> {
  const pictures: Record<string, string[]> = Object.fromEntries(asked.views.map((view) => [view, []]));
  const steps: KeeperPlayed['steps'] = [];
  const keeper = tv.keeper();
  if (!keeper) throw new Error('the tavern has no keeper');
  const left = [...(asked.moments ?? [])].sort((a, b) => a - b);
  const every = asked.film ? Math.round(1 / frame / asked.film) : 1;
  const facing = facingOf(keeper);
  const frames = Math.round(asked.seconds / frame);
  for (let k = 0; k <= frames; k++) {
    const at = k * frame;
    const doing = `${tv.doing().job}: ${tv.doing().step}`;
    if (steps.at(-1)?.step !== doing) steps.push({ at, step: doing });
    const due = asked.film ? k % every === 0 : left.length > 0 && at >= left[0] - 1e-6;
    if (due) {
      left.shift();
      for (const view of asked.views) pictures[view].push(await shoot(room, keeper, view, facing));
    }
    step();
  }
  return { pictures, steps };
}

/** The way he faces (rad, the world's). */
function facingOf(keeper: Keeper): number {
  const ahead = new Vec3(0, 0, 1).transformDirection(keeper.root.matrixWorld);
  return Math.atan2(ahead.x, ahead.z);
}

/** Him from `view`, the sides taken from how he faced at the first picture, so a turn of his is seen as one. */
async function shoot(room: Room, keeper: Keeper, view: string, facing: number): Promise<string> {
  const side = SIDES[view];
  if (!side) throw new Error(`no view ${view} (the views: ${Object.keys(SIDES).join(', ')})`);
  const middle = keeper.root.getWorldPosition(new Vec3());
  middle.y += MIDDLE;
  const turn = facing + side.turn;
  const camera = new PerspectiveCamera(LENS, 1, 0.05, 60);
  camera.position.set(
    middle.x + Math.sin(turn) * side.far, middle.y + side.up, middle.z + Math.cos(turn) * side.far,
  );
  camera.near = Math.max(0.05, camera.position.distanceTo(middle) - CLEARED);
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
