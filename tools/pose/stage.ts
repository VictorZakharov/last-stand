// The pose studio's page (tools/pose): the engine, one hero, the ground and what he sits on, nothing else of the game.
// A pose tried in the game took a boot of the whole of it, a minute each time a file was saved; this page stays up and
// plays a motion's file again as it changes.
import { Box3, LitMaterial, Mesh, Node, PerspectiveCamera, Vec3, World } from '../../src/engine/api/index.ts';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import { frameRect, initRenderer } from '../../src/core/renderer';
import { preloadHands } from '../../src/entities/models/hands';
import { heroHead } from '../../src/entities/models/person/heroHead';
import { particles } from '../../src/fx/particles';
import { G } from '../../src/state';
import { setRelief } from '../../src/world/ground';
import { envMap } from '../../src/world/props';
import type { ViewMode } from '../../src/core/renderer';
import type { RoomId } from '../../src/data/houses';
import type { Lab } from '../lab/page/lab';
import type { Eye } from '../lab/page/roomViews';
import { cameraOn, studio, studioPicture } from '../lab/page/studio';
import { ARMS_LAYER } from '../../src/core/layers';
import { buildHumanoid } from '../../src/entities/models/rig';
import { Actor, type Read, type Spot } from './actor';
import { StrikeEffects } from './effects';
import { flowsOf, hopsOf, leapsOf, stopsOf, type Flow } from './flow';
import type { KeeperAsked, KeeperPlayed } from './keeper';
import type { MerchantAsked, MerchantPlayed } from './merchant';
import type { ScholarAsked, ScholarPlayed } from './scholar';
import type { WalkerAsked, WalkerPlayed } from './walker';
import { Striker, type Fault } from './striker';
import { withStrikeBody } from './strikeBody';
import { BENCH_DEEP, BOARD, SEAT_HALF, SEAT_TOP } from './touch';
import { checkMotion, type Motion } from './motion';

/** the sides a motion is looked at from (he faces +z, his left +x) */
const VIEWS: Record<string, [number, number, number]> = {
  front: [0.25, 0.18, 1],
  straight: [0, 0, 1],
  left: [1, 0.15, 0.25],
  right: [-1, 0.15, 0.25],
  back: [-0.35, 0.2, -1],
  above: [0.1, 1.4, 0.6],
  /** as the game is seen from above, him going away from the eye */
  top: [-0.2, 1.15, -1],
  paper: [0.46, 1.1, -0.44],
  lip: [0.44, 0.01, 1],
};
/** what a picture takes in (m): him standing, and what he lays beside him */
const FRAMED = new Box3(new Vec3(-0.95, -0.05, -0.35), new Vec3(0.95, 1.95, 0.65));
/** ...and a strike: his foes too */
const FOUGHT = new Box3(new Vec3(-1.35, -0.05, -0.8), new Vec3(1.35, 2.35, 1.9));
const SWUNG = new Box3(new Vec3(-1.51, -0.05, -1.03), new Vec3(1.51, 2.95, 1.84));
const LENS = 26;
/** and what a picture of a hand close up does, from its middle (m) */
const CLOSE = 0.2;
/** how far before him a foe stands to be struck (m), and how wide a picture through his eyes is by its height */
const FOE_AT = 1.75;
const EYES_SHAPE = 1.25;
/** and its width by its height */
const SHAPE = 1;
/** the game's steps a second */
const STEPS = 60;
/** how good a film's frames are kept (JPEG) */
const FRAME_QUALITY = 0.9;

/** Instructions for one studio performance. */
export interface Asked {
  views: string[];
  /** The home page's baked sky, for the card view alone. */
  sky?: string;
  /** the moments pictured (s), or a film of so many pictures a second */
  moments?: number[];
  film?: number;
  /** where his joints and gear are at each moment, and no pictures */
  where?: boolean;
  /** the strikes' own effects too (effects.ts) */
  fx?: boolean;
}

/** Results of playing a motion on stage. */
export interface Played {
  /** each view's pictures in turn, JPEG data URLs */
  pictures: Record<string, string[]>;
  /** what his eyes would find wrong with his strikes */
  faults: Fault[];
  /** how each of his blows is struck */
  power?: string[];
  blows?: Striker['blows'][number][];
  /** what was read of a motion (none of strikes) */
  read?: Omit<Read, 'moves' | 'hands'> & {
    flows: Record<string, Flow[]>; stops: number[]; hops: Record<string, ReturnType<typeof hopsOf>>;
    leaps: Record<string, number[]>;
  };
  /** by moment, where asked for */
  where?: { t: number; spots: Record<string, Spot> }[];
  took: { build: number; solve: number; play: number };
}

// (the lab's studio reads the browser's time from the lab's clock: here it's the browser's)
Object.assign(window, {
  __labClock: { realNow: () => performance.now(), realFrame: () => new Promise((done) => setTimeout(done, 4)) },
});

/** The engine, booted with an empty scene, on level ground. */
async function boot(): Promise<void> {
  G.scene = new World();
  await Promise.all([initRenderer(document.getElementById('game')!, false, G.scene), preloadHands()]);
  G.scene.environment = envMap(null, {} as Parameters<typeof envMap>[1]);
  particles.init(G.scene);
  // (the engine asks the arena which place a frame is of: here it is none)
  G.arena = { place: 'studio', room: null, hallShown: false, villageDaylight: 0 } as unknown as typeof G.arena;
  setRelief({ half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false });
}

const booted = boot();

/** A stool of `radius`, its round seat's top at `top` (m), on four legs. */
function stool(top: number, radius: number, wood: LitMaterial): Mesh[] {
  const seat = new Mesh(shapes.cylinder(radius, radius, BOARD, 32), wood);
  seat.position.y = top - BOARD / 2;
  const legs = [45, 135, 225, 315].map((degrees) => {
    const leg = new Mesh(shapes.cylinder(0.02, 0.025, top - BOARD, 10), wood);
    const turn = degrees * Math.PI / 180;
    leg.position.set(Math.sin(turn) * radius * 0.7, (top - BOARD) / 2, Math.cos(turn) * radius * 0.7);
    return leg;
  });
  return [seat, ...legs];
}

/** The ground, and what he sits on, at the middle. */
function setting(motion: Motion): Mesh[] {
  const radius = motion.strikeBody?.travel ? 6 : 1.6;
  const ground = new Mesh(shapes.cylinder(radius, radius, 0.02, 48), new LitMaterial({ color: 0x6d6a5e }));
  ground.position.y = -0.01;
  const { seat } = motion;
  if (!seat || seat.kind === 'ground') return [ground];
  const top = seat.top ?? SEAT_TOP;
  const deep = seat.depth ?? BENCH_DEEP;
  const wood = new LitMaterial({ color: 0x6b4a2f });
  if (seat.kind === 'stool') return [ground, ...stool(top, deep / 2, wood)];
  const log = seat.kind === 'log';
  const block = new Mesh(
    log ? shapes.cylinder(top / 2, top / 2, SEAT_HALF * 2, 28) : shapes.box(SEAT_HALF * 2, BOARD, deep), wood,
  );
  if (log) block.rotation.z = Math.PI / 2;
  block.position.set(0, log ? top / 2 : top - BOARD / 2, 0);
  return [ground, block];
}

/** The camera of `view` as he is now: a side of him whole, or of a hand close up (`handL-front`). */
function cameraOf(view: string, actor: Actor): ReturnType<typeof cameraOn> {
  const [, hand, side] = /^hand([LR])-(\w+)$/.exec(view) ?? [undefined, undefined, view];
  if (!VIEWS[side]) throw new Error(`no view ${view} (the views: ${Object.keys(VIEWS).join(', ')}, handR-front...)`);
  if (!hand) return cameraOn(FRAMED, VIEWS[side], [0, 1, 0], LENS, SHAPE);
  const at = actor.model.hands![hand as 'L' | 'R'].vis.getWorldPosition(new Vec3());
  const round = new Box3(at.clone().addScalar(-CLOSE), at.clone().addScalar(CLOSE));
  return cameraOn(round, VIEWS[side], [0, 1, 0], LENS, SHAPE);
}

/** Who he strikes: a plain body so far to his left and ahead of him (m), facing him. */
function foe([left, ahead]: [number, number]): World['children'][number] {
  const { root } = buildHumanoid({ skin: new LitMaterial({ color: 0x8998a8, roughness: 0.84 }) });
  root.position.set(left, 0, ahead);
  root.rotation.y = Math.atan2(-left, -ahead);
  return root;
}

/** `motion`'s strikes played, once through his eyes and once as others see him, as `asked`. */
async function strike(motion: Motion, { views, moments, film, fx }: Asked): Promise<Played> {
  const began = performance.now();
  const pictures: Record<string, string[]> = Object.fromEntries(views.map((view) => [view, []]));
  const faults: Fault[] = [];
  const power: string[] = [];
  const blows: Striker['blows'][number][] = [];
  let build = 0;
  for (const eyes of [true, false]) {
    const seen = views.filter((view) => (view === 'eyes') === eyes);
    if (!seen.length) continue;
    const from = performance.now();
    const striker = new Striker(motion, eyes, frameRect().width / frameRect().height);
    const head = motion.face && !eyes ? heroHead(striker.model) : null;
    if (motion.face && !eyes) {
      await head?.swapped;
      if (!head?.who) throw new Error('No face for the strike preview');
    }
    build += performance.now() - from;
    const scene = studio(true);
    const foes = motion.foes ?? [[0, FOE_AT]];
    scene.add(striker.model.root, ...(fx ? [] : foes.map(foe)), ...setting(motion));
    const effects = fx ? new StrikeEffects(striker, scene, foes) : null;
    const bounds = foes.length ? FOUGHT : motion.strikeBody ? SWUNG : FRAMED;
    const follows = !eyes && !!motion.strikeBody?.travel;
    const shape = eyes || follows ? EYES_SHAPE : SHAPE;
    const cameras = seen.map((view) => eyes ? striker.camera : follows ? new PerspectiveCamera(40, shape, 0.02, 60)
      : cameraOn(bounds, VIEWS[view], [0, 1, 0], LENS, SHAPE));
    const left = [...(moments ?? [])].sort((a, b) => a - b);
    let step = 0;
    const every = film ? Math.round(STEPS / film) : 1;
    await striker.play(motion.seconds, 1, async (t) => {
      if (follows) {
        const focus = new Vec3(0, 1.23, 0.82 + 0.86 * striker.model.root.position.z);
        for (const [k, view] of seen.entries()) {
          const way = view === 'back' ? new Vec3(-0.54, 0.32, -1)
            : view === 'front' ? new Vec3(0.68, 0.22, 1) : new Vec3(...VIEWS[view]);
          const camera = cameras[k];
          camera.position.copy(focus).addScaledVector(way.normalize(), view === 'back' ? 5.32 : 5.85);
          camera.lookAt(focus);
          camera.updateMatrixWorld(true);
        }
      }
      effects?.step(1 / STEPS, cameras[0]);
      if (step++ % every) return;
      if (!film && !(left.length && t >= left[0] - 1e-6)) return;
      left.shift();
      scene.updateMatrixWorld(true);
      for (const [k, view] of seen.entries()) {
        const arms = eyes ? striker.armsCamera() : null;
        arms?.layers.set(ARMS_LAYER);
        const image = await studioPicture({ drawing: false } as Lab, scene, cameras[k], shape, arms, fx);
        pictures[view].push(jpegOf(image));
      }
    });
    faults.push(...striker.faults);
    power.push(...striker.power);
    blows.push(...striker.blows);
    effects?.end();
    scene.remove(striker.model.root);
    head?.dispose();
    striker.model.dispose();
  }
  const play = performance.now() - began - build;
  return { pictures, faults, power, blows, took: { build, solve: 0, play } };
}

/** `motion` played, pictured as `asked`. */
async function play(motion: Motion, { views, moments, film, fx, where: asksWhere, sky }: Asked): Promise<Played> {
  await booted;
  checkMotion(motion);
  if (motion.portrait) {
    const { portrait } = await import('./portrait');
    return portrait(motion, { views, moments, film, sky });
  }
  if (motion.strikeBody) {
    if (!motion.taps || !motion.twoHanded) throw Error('strikeBody needs a tapped two-handed chain');
    return withStrikeBody(motion.strikeBody, () => strike(motion, { views, moments, film, fx }));
  }
  if (motion.strikes || motion.taps || motion.punch || motion.fangs || motion.spin || motion.rampage || motion.block)
    return strike(motion, { views, moments, film, fx });
  const marks = [performance.now()];
  const actor = new Actor(motion);
  marks.push(performance.now());
  actor.solve();
  actor.read.into = {};
  actor.read.twist = {};
  actor.read.raised = {};
  actor.read.hold = {};
  actor.read.load = {};
  actor.read.joints = {};
  actor.read.moves = {};
  actor.read.hands = { L: [], R: [] };
  marks.push(performance.now());
  const scene = studio(true);
  scene.add(actor.model.root, ...setting(motion));
  const pictures: Record<string, string[]> = Object.fromEntries(views.map((view) => [view, []]));
  const left = [...(moments ?? [])].sort((a, b) => a - b);
  const every = film ? Math.round(STEPS / film) : 1;
  const where: NonNullable<Played['where']> = [];
  await actor.play(motion.seconds, every, async (t) => {
    if (!film && !(left.length && t >= left[0] - 1e-6)) return;
    left.shift();
    if (asksWhere) {
      where.push({ t, spots: actor.whereNow() });
      return;
    }
    scene.updateMatrixWorld(true);
    for (const view of views) {
      const image = await studioPicture({ drawing: false } as Lab, scene, cameraOf(view, actor), SHAPE);
      pictures[view].push(jpegOf(image));
    }
  });
  marks.push(performance.now());
  const [build, solve, played] = marks.slice(1).map((mark, k) => mark - marks[k]);
  scene.remove(actor.model.root);
  actor.model.dispose();
  const { moves, hands, ...read } = actor.read;
  const flows = Object.fromEntries(Object.entries(moves).map(([piece, samples]) => [piece, flowsOf(samples)]));
  const stops = stopsOf(moves.weapon ?? []);
  const hops = Object.fromEntries(Object.entries(moves).map(([piece, samples]) => [piece, hopsOf(samples)]));
  const leaps = Object.fromEntries(Object.entries(hands).map(([side, went]) => [side, leapsOf(went)]));
  return { pictures, faults: [], read: { ...read, flows, stops, hops, leaps }, where,
    took: { build, solve, play: played } };
}

// Each readback completely replaces the previous image. A fresh 720-square
// backing store per view per frame left hundreds of canvases awaiting GC.
const encoder = document.createElement('canvas');
function jpegOf(image: ImageData): string {
  if (encoder.width !== image.width) encoder.width = image.width;
  if (encoder.height !== image.height) encoder.height = image.height;
  encoder.getContext('2d', { willReadFrequently: true })!.putImageData(image, 0, 0);
  return encoder.toDataURL('image/jpeg', FRAME_QUALITY);
}

/** The tavern's keeper at a task (keeper.ts), his room fetched only when he's asked for. */
async function keeper(asked: KeeperAsked): Promise<KeeperPlayed> {
  await booted;
  const { playKeeper } = await import('./keeper');
  return playKeeper(asked);
}

/** The shop's merchant at a task (merchant.ts), his shop fetched only when he's asked for. */
async function merchant(asked: MerchantAsked): Promise<MerchantPlayed> {
  await booted;
  const { playMerchant } = await import('./merchant');
  return playMerchant(asked);
}

/** The library's scholar on a round of his (scholar.ts), his room fetched only when he's asked for. */
async function scholar(asked: ScholarAsked): Promise<ScholarPlayed> {
  await booted;
  const { playScholar } = await import('./scholar');
  return playScholar(asked);
}

/** One of the village's men walking alone on plain ground (walker.ts). */
async function walker(asked: WalkerAsked): Promise<WalkerPlayed> {
  await booted;
  const { playWalker } = await import('./walker');
  return playWalker(asked);
}

/** The keeper's room stood before it's asked for (a page kept up, loaded again). */
async function stage(): Promise<void> {
  await booted;
  const { stagedRoom } = await import('./keeper');
  await stagedRoom();
}

async function farm(asked: Omit<KeeperAsked, 'near'> & { near?: 'mug' }): Promise<KeeperPlayed> {
  await booted;
  const { farmStudy } = await import('./farm');
  const scene = studio(true);
  const study = await farmStudy(asked.task, scene, asked.from);
  const pictures: KeeperPlayed['pictures'] = Object.fromEntries(asked.views.map(v => [v, []]));
  const left = [...(asked.moments ?? [])];
  for (let n = 0; n <= asked.seconds * STEPS; n++) {
    const t = n / STEPS;
    study.pose(t);
    if (asked.film ? n % Math.round(STEPS / asked.film) : !left.length || t < left[0] - 1e-6) continue;
    left.shift();
    scene.updateMatrixWorld(true);
    const grip = asked.near === 'mug' && 'cup' in study && study.cup instanceof Node
      ? study.cup.getWorldPosition(new Vec3()) :
      'focus' in study && study.focus instanceof Vec3 ? study.focus : null;
    const span = new Vec3().setScalar(asked.near !== 'mug' && 'focus' in study ? 0.53 : 0.224);
    if (asked.from === 'press') span.setScalar(0.71);
    const frame = grip ? new Box3(grip.clone().sub(span), grip.clone().add(span)) : FRAMED;
    for (const view of asked.views) {
      const paper = view === 'paper' && asked.from === 'sketch';
      const mouth = view === 'lip' && asked.from === 'snack' && 'lip' in study && study.lip instanceof Node
        ? study.lip.getWorldPosition(new Vec3()) : null;
      const brim = asked.task === 'ranger' && asked.from === 'brims';
      const cooking = asked.from === 'stir';
      const lever = view === 'right' && (asked.from === 'press' || cooking);
      const extent = new Vec3().setScalar(paper ? 0.154 : mouth ? 0.12 : lever ? 0.28 : 0.213);
      const centre = mouth ?? (paper || brim || lever ? grip : null);
      const shot = centre ? new Box3(centre.clone().sub(extent), centre.clone().add(extent)) : frame;
      const a = t * Math.PI / 2;
      const angle: [number, number, number] = cooking && lever ? [-1, 1.1, 1.24] : VIEWS[view];
      const camera = cameraOn(shot, brim ? [Math.sin(a), -0.34 + 0.23 * Math.sin(a), Math.cos(a)] : angle,
        [0, 1, 0], LENS, SHAPE);
      pictures[view].push(jpegOf(await studioPicture({ drawing: false } as Lab, scene, camera, SHAPE)));
    }
  }
  const read = 'read' in study ? study.read() : [];
  const audio = asked.film && ['snack', 'press', 'wipe', 'scrub', 'stir'].includes(asked.from)
    ? await (await import('./choreTrack')).choreTrack(asked.from, asked.seconds) : undefined;
  return { pictures, steps: study.steps, read, audio };
}

Object.assign(window, { poseStudio: { play, farm, keeper, merchant, scholar, stage, booted } });
/** A house's room pictured from its eyes (room.ts), fetched only when one is asked for. */
async function room(id: RoomId, views: string[] | null, view: ViewMode): Promise<{ name: string; picture: string }[]> {
  await booted;
  const { roomPictures } = await import('./room');
  const eyes = import.meta.glob<Record<string, Eye>>('../lab/page/roomEyes/*.ts', { import: 'EYES' });
  const named = eyes[`../lab/page/roomEyes/${id}.ts`];
  if (!named) throw new Error(`no eyes for "${id}": tools/lab/page/roomEyes/${id}.ts names them`);
  return roomPictures(id, await named(), views, view);
}

Object.assign(window, { poseStudio: { play, keeper, merchant, scholar, walker, room, stage, booted } });
