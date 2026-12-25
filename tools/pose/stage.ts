// The pose studio's page (tools/pose): the engine, one hero, the ground and what he sits on, nothing else of the game.
// A pose tried in the game took a boot of the whole of it, a minute each time a file was saved; this page stays up and
// plays a motion's file again as it changes.
import { Box3, LitMaterial, Mesh, Vec3, World } from '../../src/engine/api/index.ts';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import { initRenderer } from '../../src/core/renderer';
import { preloadHands } from '../../src/entities/models/hands';
import { particles } from '../../src/fx/particles';
import { G } from '../../src/state';
import { setRelief } from '../../src/world/ground';
import { envMap } from '../../src/world/props';
import type { ViewMode } from '../../src/core/renderer';
import type { RoomId } from '../../src/data/houses';
import type { Lab } from '../lab/page/lab';
import type { Eye } from '../lab/page/roomViews';
import { cameraOn, studio, studioPicture } from '../lab/page/studio';
import { Actor, type Read } from './actor';
import type { KeeperAsked, KeeperPlayed } from './keeper';
import { checkMotion, type Motion } from './motion';

/** the sides a motion is looked at from (he faces +z, his left +x) */
const VIEWS: Record<string, [number, number, number]> = {
  front: [0.25, 0.18, 1],
  left: [1, 0.15, 0.25],
  right: [-1, 0.15, 0.25],
  back: [-0.35, 0.2, -1],
  above: [0.1, 1.4, 0.6],
};
/** what a picture takes in (m): him standing, and what he lays beside him */
const FRAMED = new Box3(new Vec3(-0.95, -0.05, -0.35), new Vec3(0.95, 1.95, 0.65));
const LENS = 26;
/** and its width by its height */
const SHAPE = 1;
/** the game's steps a second */
const STEPS = 60;
/** how good a film's frames are kept (JPEG) */
const FRAME_QUALITY = 0.9;

export interface Asked {
  views: string[];
  /** the moments pictured (s), or a film of so many pictures a second */
  moments?: number[];
  film?: number;
}

export interface Played {
  /** each view's pictures in turn, JPEG data URLs */
  pictures: Record<string, string[]>;
  read: Read;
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

/** The ground, and what he sits on, at the middle. */
function setting(motion: Motion): Mesh[] {
  const ground = new Mesh(shapes.cylinder(1.6, 1.6, 0.02, 48), new LitMaterial({ color: 0x6d6a5e }));
  ground.position.y = -0.01;
  const { seat } = motion;
  if (!seat || seat.kind === 'ground') return [ground];
  const top = seat.top ?? 0.6;
  const deep = seat.depth ?? 0.5;
  const wood = new LitMaterial({ color: 0x6b4a2f });
  const log = seat.kind === 'log';
  const block = new Mesh(
    log ? shapes.cylinder(top / 2, top / 2, 2.2, 28) : shapes.box(2.2, 0.08, deep), wood,
  );
  if (log) block.rotation.z = Math.PI / 2;
  block.position.set(0, log ? top / 2 : top - 0.04, 0);
  return [ground, block];
}

/** `motion` played, pictured as `asked`. */
async function play(motion: Motion, { views, moments, film }: Asked): Promise<Played> {
  await booted;
  checkMotion(motion);
  const marks = [performance.now()];
  const actor = new Actor(motion);
  marks.push(performance.now());
  actor.solve();
  actor.read.under = {};
  marks.push(performance.now());
  const scene = studio(true);
  scene.add(actor.model.root, ...setting(motion));
  const cameras = views.map((view) => {
    if (!VIEWS[view]) throw new Error(`no view ${view} (the views: ${Object.keys(VIEWS).join(', ')})`);
    return cameraOn(FRAMED, VIEWS[view], [0, 1, 0], LENS, SHAPE);
  });
  const pictures: Record<string, string[]> = Object.fromEntries(views.map((view) => [view, []]));
  const left = [...(moments ?? [])].sort((a, b) => a - b);
  const every = film ? Math.round(STEPS / film) : 1;
  await actor.play(motion.seconds, every, async (t) => {
    if (!film && !(left.length && t >= left[0] - 1e-6)) return;
    left.shift();
    scene.updateMatrixWorld(true);
    for (const [k, view] of views.entries()) {
      const image = await studioPicture({ drawing: false } as Lab, scene, cameras[k], SHAPE);
      pictures[view].push(jpegOf(image));
    }
  });
  marks.push(performance.now());
  const [build, solve, played] = marks.slice(1).map((mark, k) => mark - marks[k]);
  scene.remove(actor.model.root);
  actor.model.dispose();
  return { pictures, read: actor.read, took: { build, solve, play: played } };
}

function jpegOf(image: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas.toDataURL('image/jpeg', FRAME_QUALITY);
}

/** The tavern's keeper at a task (keeper.ts), his room fetched only when he's asked for. */
async function keeper(asked: KeeperAsked): Promise<KeeperPlayed> {
  await booted;
  const { playKeeper } = await import('./keeper');
  return playKeeper(asked);
}

/** A house's room pictured from its eyes (room.ts), fetched only when one is asked for. */
async function room(id: RoomId, views: string[] | null, view: ViewMode): Promise<{ name: string; picture: string }[]> {
  await booted;
  const { roomPictures } = await import('./room');
  const eyes = import.meta.glob<Record<string, Eye>>('../lab/page/roomEyes/*.ts', { import: 'EYES' });
  const named = eyes[`../lab/page/roomEyes/${id}.ts`];
  if (!named) throw new Error(`no eyes for "${id}": tools/lab/page/roomEyes/${id}.ts names them`);
  return roomPictures(id, await named(), views, view);
}

Object.assign(window, { poseStudio: { play, keeper, room, booted } });
