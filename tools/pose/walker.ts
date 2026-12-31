// A man of the village walking on the pose studio's page, alone on plain ground: the smith, Odo as he's out of doors
// or Bertram, each on his own body and moved as his errands move him (src/world/errands.ts). His walk is looked at from
// any side, one man's beside another's, and how he carries himself over his steps is read (gaitRead.ts).
import { Box3, LitMaterial, Mesh, Node, Vec3, type World } from '../../src/engine/api/index.ts';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import { cameraOn, studio, studioPicture } from '../lab/page/studio';
import type { Joints } from '../../src/entities/models/rig';
import type { Doer, Errands, Work } from '../../src/world/errands';
import type { Lab } from '../lab/page/lab';
import { GaitRead } from './gaitRead';
import { load } from './looking';

/** the sides he's looked at from, by the way he first sets off (+z), and the lens (degrees) */
const VIEWS: Record<string, [number, number, number]> = {
  front: [0, 0.12, 1],
  back: [0, 0.12, -1],
  left: [1, 0.12, 0],
  right: [-1, 0.12, 0],
  corner: [0.75, 0.35, 1],
  chase: [-0.55, 0.46, -1],
  track: [0, 0.56, -1],
  meet: [0, 0.42, 1],
  cross: [-1, 0.29, -0.12],
  boots: [0.79, 0.24, 1],
  heels: [-0.85, 0.16, -1],
  instep: [1, 0.14, 0.12],
  /** as the village is seen from above */
  top: [-0.2, 1.15, -1],
};
const LENS = 24;
const SHAPE = 0.8;
/** what a picture takes in round him (m) */
const FRAMED = { half: 0.72, low: -0.06, high: 1.95 };
/** his errand's steps and the pictures' (a second) */
const TICKS = 240;
const FRAMES = 60;
/** how good a picture is kept (JPEG) */
const FRAME_QUALITY = 0.9;
/** the ground: a strip each half metre, so a foot that slides is seen to (m) */
const GROUND = { half: 9, strip: 0.5 };
/** where he goes: straight on, round a corner to his left and stopped there, then back the way he came (m) */
const STRAIGHT = 4.4;
const ASIDE = 2.2;
/** how long he stands before he sets off and between his ways (s) */
const STANDS = 0.7;
/** how long he stands unseen before a take (s) */
const SETTLES = 1.5;

/** a crate in his arms: how far before him its middle is and how high its foot (m), how far he leans back from it */
const CRATE_HELD = { ahead: 0.53, high: 0.74, lean: 0.06 };

/** Who walks, what he carries, and how he's pictured. */
export interface WalkerAsked {
  /** who: `smith`, `odo`, `bertram` or the `warrior` */
  task: string;
  /** `walk` with hands empty, `carry` a crate, or the Warrior's running course */
  from: string;
  /** A single Warrior weapon, a sheathed Sword by default. */
  weapon?: string;
  shield?: boolean;
  after: number;
  seconds: number;
  views: string[];
  moments?: number[];
  film?: number;
  sets: { path: string; value: number[] }[];
}

/** His pictures, his ways and how he carried himself. */
export interface WalkerPlayed {
  pictures: Record<string, string[]>;
  steps: { at: number; step: string }[];
  read: string[];
}

const made = new Map<string, Promise<Doer>>();

/** The smith, his head and face made by the workers first. */
async function smith(): Promise<Doer> {
  const [{ readyFace }, { heroDetail }, { readyHead }, { SMITH_HEAD, buildSmith }] = await Promise.all([
    load('/src/core/textures.ts'), load('/src/entities/models/armor.ts'), load('/src/entities/models/head.ts'),
    load('/src/entities/models/smith.ts'),
  ]);
  await Promise.all([readyHead(SMITH_HEAD, heroDetail()), readyFace('smith')]);
  return buildSmith();
}

/** Odo as he goes about out of doors, once what he waits for in his build has come. */
async function odo(): Promise<Doer> {
  const { odoOutSteps } = await load('/src/entities/models/odoOut.ts');
  const steps = odoOutSteps();
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
    if (value) await value;
  }
}

/** Bertram, moved as an errand asks it of him: he has a brain of his own in his tavern. */
async function bertram(): Promise<Doer> {
  const { buildKeeper } = await load('/src/entities/models/keeper.ts');
  const { grownHead } = await load('/src/entities/models/person/growing.ts');
  const { shadersReady } = await load('/src/entities/models/person/realHead.ts');
  const keeper = buildKeeper();
  const grown = await grownHead('bertram');
  if (grown) {
    await shadersReady();
    await keeper.wear(grown, true);
  }
  let facing = 0;
  return {
    root: keeper.root,
    joints: keeper.joints,
    placed: () => keeper.placed(),
    fists: (out) => keeper.hands(out),
    pose(dt, { speed, goal, look }) {
      const yaw = keeper.root.rotation.y;
      const pivotRate = speed < 0.2 && dt > 0 ? Math.atan2(Math.sin(yaw - facing), Math.cos(yaw - facing)) / dt : 0;
      facing = yaw;
      keeper.pose(dt, { speed, goal, look, pivotRate, bend: 0, crouch: 0, left: null, right: null });
    },
  };
}

const WHO: Record<string, () => Promise<Doer>> = { smith, odo, bertram };

/** The ground he walks on, striped across his way. */
function ground(): Mesh[] {
  const materials = [0x6d6a5e, 0x77745f].map((color) => new LitMaterial({ color }));
  const strips = (GROUND.half * 2) / GROUND.strip;
  return Array.from({ length: strips }, (_, k) => {
    const strip = new Mesh(shapes.box(GROUND.half * 2, 0.02, GROUND.strip), materials[k % 2]);
    strip.position.set(0, -0.01, -GROUND.half + GROUND.strip * (k + 0.5));
    return strip;
  });
}

/** The swords' crate before him, his hands under its ends: carried as his errand carries it (`nextCrate` in
 *  world/smithPacks.ts), each time it's called. */
async function crateInArms(errands: Errands, scene: World): Promise<() => void> {
  const { buildCrate, CRATE } = await load('/src/world/donkeyCart.ts');
  const { forgeMats } = await load('/src/world/forgeKit.ts');
  const { node } = buildCrate(forgeMats(), () => new Mesh(), 0);
  const under = CRATE.long / 2 + 0.012;
  scene.add(node);
  return () => {
    const { ahead, high, lean } = CRATE_HELD;
    errands.mine(0, high, ahead, node.position);
    node.rotation.y = errands.at.yaw - Math.PI / 2;
    const hand = (side: number) => ({
      key: 'ends',
      at: errands.mine(side * under, high + 0.1, ahead - 0.03),
      dir: errands.mineWay(side, 0, 0),
      r: 0.01,
      elbow: 0.5,
      flat: errands.mineWay(0, -0.15, 1).normalize(),
    });
    errands.left = hand(1);
    errands.right = hand(-1);
    errands.look = errands.mine(0, high + 0.3, ahead);
    errands.settle(lean, 0, 0.01);
  };
}

/** What he does: his ways one after another, each named as he begins it. `holds`: what he does all the while. */
function* course(errands: Errands, says: (step: string) => void, holds?: () => void): Work {
  const stood = (): void => (holds ? holds() : errands.settle(0.05));
  errands.bring = holds ?? null;
  says('stands');
  yield* errands.act(STANDS, stood);
  says('sets off straight on');
  yield* errands.walk({ x: ASIDE, z: STRAIGHT, yaw: Math.PI / 2 }, [0, STRAIGHT]);
  says('stopped');
  yield* errands.act(STANDS, stood);
  says('back the way he came');
  yield* errands.walk({ x: 0, z: 0, yaw: Math.PI }, [0, STRAIGHT]);
  says('stopped again');
  for (;;) yield* errands.act(1, stood);
}

/** Him put where he starts, the pace and the feet a take before left him with stood out of him unseen: his next began
 *  in a split, 16 cm low. */
function standStill(errands: Errands, doer: Doer): void {
  for (const secs of [SETTLES, 0]) {
    doer.placed();
    for (let k = 0; k < secs * FRAMES; k++) errands.show(1 / FRAMES, 1 / FRAMES);
  }
}

/** Follow the root on the ground, keeping the rise of the runner in the frame. */
export function cameraOf(view: string, root: Node, frame = FRAMED): ReturnType<typeof cameraOn> {
  if (!VIEWS[view]) throw new Error(`no view ${view} (the views: ${Object.keys(VIEWS).join(', ')})`);
  const { x, z } = root.position;
  const { half, low, high } = ['boots', 'heels', 'instep'].includes(view)
    ? { half: 0.37, low: -0.045, high: 0.77 } : frame;
  const round = new Box3(new Vec3(x - half, low, z - half), new Vec3(x + half, high, z + half));
  return cameraOn(round, VIEWS[view], [0, 1, 0], LENS, SHAPE);
}

/** One tile for a walker or runner strip. */
export function jpegOf(image: ImageData, heading?: (pen: CanvasRenderingContext2D) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height + (heading ? 80 : 0);
  const pen = canvas.getContext('2d')!;
  pen.putImageData(image, 0, canvas.height - image.height);
  heading?.(pen);
  return canvas.toDataURL('image/jpeg', FRAME_QUALITY);
}

/** `asked` played and pictured, its values set for that long. */
export async function playWalker(asked: WalkerAsked): Promise<WalkerPlayed> {
  if (asked.task === 'warrior') {
    const { runWarrior } = await import('./runner');
    return runWarrior(asked);
  }
  if (!['walk', 'carry'].includes(asked.from)) throw new Error(`he does no ${asked.from}: walk, or carry (a crate)`);
  if (!WHO[asked.task]) throw new Error(`nobody called ${asked.task} walks here (${Object.keys(WHO).join(', ')})`);
  if (!made.has(asked.task)) made.set(asked.task, WHO[asked.task]());
  const doer = await made.get(asked.task)!;
  const were = asked.sets.map(({ path }) => ({ path, value: window.__tuned!(path) }));
  for (const { path, value } of asked.sets) window.__tune!(path, value);
  try {
    return await walked(asked, doer);
  } finally {
    for (const { path, value } of were) window.__tune!(path, value);
  }
}

async function walked(asked: WalkerAsked, doer: Doer & { joints: Joints }): Promise<WalkerPlayed> {
  const { Errands: Walks } = await load('/src/world/errands.ts');
  const scene: World = studio(true);
  scene.add(doer.root, ...ground());
  const errands: Errands = new Walks(doer, scene, { x: 0, z: 0, yaw: 0 });
  errands.braced = asked.task === 'smith';
  standStill(errands, doer);
  const steps: WalkerPlayed['steps'] = [];
  let at = 0;
  const holds = asked.from === 'carry' ? await crateInArms(errands, scene) : undefined;
  const work = course(errands, (step) => { steps.push({ at, step }); }, holds);
  work.next();
  const read = new GaitRead(doer.root, doer.joints);
  const pictures: Record<string, string[]> = Object.fromEntries(asked.views.map((view) => [view, []]));
  const left = [...(asked.moments ?? [])].sort((a, b) => a - b);
  const every = asked.film ? Math.round(FRAMES / asked.film) : 1;
  for (let k = 0; k <= Math.round(asked.seconds * FRAMES); k++) {
    at = k / FRAMES;
    for (let tick = 0; tick < TICKS / FRAMES; tick++) {
      errands.dt = 1 / TICKS;
      work.next(1 / TICKS);
    }
    errands.show(1 / FRAMES, 1 / FRAMES);
    scene.updateMatrixWorld(true);
    read.take(1 / FRAMES);
    const due = asked.film ? k % every === 0 : left.length > 0 && at >= left[0] - 1e-6;
    if (!due) continue;
    left.shift();
    for (const view of asked.views) {
      const image = await studioPicture({ drawing: false } as Lab, scene, cameraOf(view, doer.root), SHAPE);
      pictures[view].push(jpegOf(image));
    }
  }
  scene.remove(doer.root);
  return { pictures, steps, read: read.said() };
}
