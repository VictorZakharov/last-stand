// The shop's merchant on the pose studio's page: Odo at a task of his in his shop alone, the moments of it pictured
// from any side of him, and what his hands and his legs went into on the way read. `npm run lab -- odo` reads his whole
// day in the game.
import { Node, Vec3 } from '../../src/engine/api/index.ts';
import type { Odo } from '../../src/entities/models/merchant';
import type { CrateOf, OdoTask } from '../../src/entities/models/odoLife';
import { placeLife } from '../../src/net/placeLife';
import { G } from '../../src/state';
import type { Into } from '../lab/page/odoHands';
import { facingOf, load, roomAlone, shoot, type Part } from './looking';

/** where the hero stands, by the door and out of his way (room m) */
const AWAY = [0.6, 2.9];
/** the frames he's given to come to what's asked for */
const COMES_IN = 4000;
/** what's looked at close up: a joint of his, how far over it, and how far off the eye is and how near him the picture
 *  begins (m) */
const CLOSE_ON: Record<string, { joint: string; up: number; far?: number; cleared?: number }> = {
  left: { joint: 'handL', up: 0 }, right: { joint: 'handR', up: 0 },
  crate: { joint: 'handR', up: 0, far: 1.5, cleared: 1.1 },
};
/** what a play may begin at: where in his task he is */
const BEGINS: Record<string, (odo: Odo) => boolean> = {
  walk: () => true,
  'first jar': ({ life }) => life.doing.crouch > 0 && !life.shop.stock.jars[0].held,
  'second jar': ({ life }) => life.doing.crouch > 0 && !life.shop.stock.jars[1].held
    && life.shop.stock.jars[0].at.pos.distanceTo(life.shop.stock.jars[0].home.pos) > 0.5,
};
/** the frames in which he's called to greet the hero who came in, before a task is asked of him */
const CALLED_IN = 180;
/** his counter's length, its top's overhang with it (m: world/houses/merchant.ts) */
const COUNTER_LONG = 4.3;
/** the reading of what he goes into is taken each so many frames */
const READ_EVERY = 2;

/** Requested shopkeeper action and staging. */
export interface MerchantAsked {
  /** the task he's set (`stock`, `dust`, `weigh`...), where in it the play begins (`BEGINS`), and frames past that */
  task: string;
  from: string;
  after: number;
  seconds: number;
  views: string[];
  moments?: number[];
  film?: number;
  /** tunable values of his code set for this play alone (`tunable`, src/core/tuning.ts) */
  sets: { path: string; value: number[] }[];
  /** a part of his looked at close up (his `left` or `right` hand, the `crate` he bends to) */
  near?: string;
}

/** The merchant’s performance and measurements. */
export interface MerchantPlayed {
  pictures: Record<string, string[]>;
  /** each jar taken up or put down, and when (s from the first picture) */
  steps: { at: number; step: string }[];
  /** the deepest his hands and his legs went into the crates and the counter */
  read: string[];
}

interface Room {
  update: (dt: number, t: number) => void;
  cutAway: (eye: Vec3, whole: boolean) => void;
  group: Node;
  odo: () => Odo;
}

let staged: Promise<{ room: Room; frame: number }> | null = null;

/** His shop alone, him in it (once a page). */
async function shop(): Promise<{ room: Room; frame: number }> {
  // (what's tuned is named as its module loads, and is set before he's built)
  await load('/src/entities/models/odoLife.ts');
  placeLife.enter('merchant');
  const { room, frame } = await roomAlone('merchant');
  G.player.place(room.group.localToWorld(new Vec3(AWAY[0], 0, AWAY[1])), Math.PI);
  return { room, frame };
}

/** What `asked` says, played and pictured, its values set for that long. */
export async function playMerchant(asked: MerchantAsked): Promise<MerchantPlayed> {
  const { room, frame } = await (staged ??= shop());
  const were = asked.sets.map(({ path }) => ({ path, value: window.__tuned!(path) }));
  for (const { path, value } of asked.sets) window.__tune!(path, value);
  try {
    if (asked.task === 'dispatch') return await dispatch(asked, room, frame);
    return await played(asked, room, frame);
  } finally {
    for (const { path, value } of were) window.__tune!(path, value);
  }
}

/** Use the same neutral light and floor for the gate pose, without the wagon or forest. */
async function dispatch(asked: MerchantAsked, room: Room, frame: number): Promise<MerchantPlayed> {
  const { wagonOdo } = await load('/src/world/wagonOdo.ts') as typeof import('../../src/world/wagonOdo');
  const stand = new Node();
  room.group.add(stand);
  const original = room.odo().root;
  const shown = original.visible;
  original.visible = false;
  try {
    const building = wagonOdo(stand);
    let result = building.next();
    while (!result.done) {
      await result.value;
      result = building.next();
    }
    const pose = result.value;
    const root = stand.children[0].children[0];
    const pictures: Record<string, string[]> = Object.fromEntries(asked.views.map(v => [v, []]));
    const moments = [...(asked.moments ?? [])];
    const every = asked.film ? Math.round(1 / frame / asked.film) : 1;
    for (let k = 0; k <= Math.round(asked.seconds / frame); k++) {
      const at = k * frame;
      G.time += frame;
      const look = -0.92 + 1.54 * Math.min(1, Math.max(0, (at - 0.8) / 2));
      pose(0, 1.85, 0, frame, -1, undefined, 0, look);
      if (asked.film ? k % every : !moments.length || at + 1e-6 < moments[0]) continue;
      moments.shift();
      for (const view of asked.views) pictures[view].push(await shoot({ root, room }, view, facingOf(root)));
    }
    return { pictures, steps: [{ at: 0, step: 'Waiting at the cart' }], read: [] };
  } finally {
    room.group.remove(stand);
    original.visible = shown;
  }
}

async function played(asked: MerchantAsked, room: Room, frame: number): Promise<MerchantPlayed> {
  const odo = room.odo();
  const step = (): void => {
    G.time += frame;
    placeLife.step(frame);
    room.update(frame, G.time);
  };
  // (as his shop is walked into: a jar the play before left on the shelf back on its crate)
  odo.openShop();
  // (asked at once, he dropped it to greet the hero, a customer who's just come in)
  for (let waited = 0; waited < CALLED_IN || odo.life.now === 'serve'; waited++) {
    if (waited > COMES_IN) throw new Error(`he never had done greeting (${standing(odo)})`);
    step();
  }
  odo.life.force(asked.task as OdoTask);
  const begins = BEGINS[asked.from];
  if (!begins) throw new Error(`nothing begins at "${asked.from}" (${Object.keys(BEGINS).join(', ')})`);
  for (let waited = 0; odo.life.now !== asked.task || !begins(odo); waited++) {
    if (waited > COMES_IN) throw new Error(`he never came to "${asked.from}" of ${asked.task} (${standing(odo)})`);
    step();
  }
  for (let k = 0; k < asked.after; k++) step();
  return pictured(asked, odo, room, { frame, step });
}

/** What he's at and where, said when he never comes to what was asked for. */
function standing({ life }: Odo): string {
  const { x, z, yaw, goal, arrived, stepping, speed } = life.walker, { stock: { jars } } = life.shop;
  const at = (one: { x: number; z: number; yaw: number }): string =>
    [one.x, one.z, one.yaw].map((n) => n.toFixed(2)).join(',');
  return `at ${life.now}, stood at ${at({ x, z, yaw })}, his way to ${at(goal)}, ${arrived ? 'there' : 'not there'}`
    + `${stepping ? ', stepping' : ''}, ${speed.toFixed(2)} m/s, bent ${life.doing.crouch.toFixed(2)}`
      + `; jars ${jars.map((jar) => jar.held ?? 'put').join(' ')}`;
}

/** The part of his called `name`, or none. */
function partOf(odo: Odo, name?: string): Part | undefined {
  if (!name) return undefined;
  const part = CLOSE_ON[name];
  if (!part) throw new Error(`nothing of his is called ${name} (${Object.keys(CLOSE_ON).join(', ')})`);
  return { ...part, joint: odo.joints[part.joint as 'handL' | 'handR'] };
}

/** His counter as one box, as his crates are said. */
function counterBox({ top, near, far }: Odo['life']['shop']['counter']): CrateOf {
  return { x: 0, y: 0, z: (near + far) / 2, w: COUNTER_LONG, h: top, d: far - near, turn: 0 };
}

/** The deepest each part of him went into the crates and into his counter, kept as he's played. */
async function crateReader(odo: Odo): Promise<{ read: (at: number) => void; said: () => string[] }> {
  const { handSkin, legSkin } = await load('/tools/lab/page/odoHands.ts');
  const { intoCrates } = await load('/tools/lab/page/odoTouch.ts');
  const parts: Record<string, () => unknown> = {
    'left hand': () => handSkin(odo, 'L'), 'right hand': () => handSkin(odo, 'R'), legs: () => legSkin(odo),
  };
  const { stock, counter } = odo.life.shop;
  const things: Record<string, CrateOf[]> = { crate: stock.crates, counter: [counterBox(counter)] };
  const deepest: Record<string, Into & { when: number }> = {};
  return {
    read(at) {
      for (const [part, points] of Object.entries(parts)) {
        const drawn = points();
        for (const [thing, boxes] of Object.entries(things)) {
          const into: Into = intoCrates(boxes, drawn), what = `his ${part} into the ${thing}`;
          if (into.depth > (deepest[what]?.depth ?? 0)) deepest[what] = { ...into, when: at };
        }
      }
    },
    said: () => Object.entries(deepest).map(([what, { depth, at, when }]) => {
      return `${what} by ${(depth * 100).toFixed(1)} cm at ${when.toFixed(2)} s: ${at}`;
    }),
  };
}

async function pictured(asked: MerchantAsked, odo: Odo, room: Room,
  { frame, step }: { frame: number; step: () => void }): Promise<MerchantPlayed> {
  const pictures: Record<string, string[]> = Object.fromEntries(asked.views.map((view) => [view, []]));
  const steps: MerchantPlayed['steps'] = [];
  const left = [...(asked.moments ?? [])].sort((a, b) => a - b);
  const near = partOf(odo, asked.near), facing = facingOf(odo.root), reader = await crateReader(odo);
  const every = asked.film ? Math.round(1 / frame / asked.film) : 1;
  for (let k = 0; k <= Math.round(asked.seconds / frame); k++) {
    const at = k * frame, held = odo.life.shop.stock.jars.findIndex((jar) => jar.held);
    const doing = `${odo.life.now}${held < 0 ? '' : `, jar ${held + 1} in his hand`}`;
    if (steps.at(-1)?.step !== doing) steps.push({ at, step: doing });
    const due = asked.film ? k % every === 0 : left.length > 0 && at >= left[0] - 1e-6;
    if (due) {
      left.shift();
      for (const view of asked.views) pictures[view].push(await shoot({ root: odo.root, room }, view, facing, near));
    }
    if (k % READ_EVERY === 0) reader.read(at);
    step();
  }
  return { pictures, steps, read: reader.said() };
}
