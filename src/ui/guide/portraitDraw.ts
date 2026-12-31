// The guide's portraits staged and drawn by the engine (`portraits.ts` makes them, a piece a frame): a model at rest
// in a scene of its own, lit as a portrait, framed head to feet, drawn in the frame's own task before the frame
// (`sceneApart` in core/renderer.ts) at the frame's size, its middle square kept. The engine's canvas is opaque, so
// each is drawn against black and against white and matted, the backdrop's share of a pixel read from the two.
import {
  Box3, Color, DirectionalLight, HemisphereLight, Maths, Mesh, Node, PerspectiveCamera, PointLight, Vec3, World,
} from '../../engine/api/index.ts';
import { drawRust, engineCanvas, type FramePicture, handedLater } from '../../engine';
import { PIPELINES } from '../../engine/pipelinesAside';
import { PLAIN_GRADE, type Grade } from '../../engine/globals';
import { particles } from '../../fx/particles';
import { G } from '../../state';
import type { Model } from '../../types';
import { cutTo, matte, portraitOffset, type MatteAsk, type MatteHow, type MatteMade } from './portraitMatte';

/** the pictures' size (px): shown at up to half of it, crisp on a screen of 2 pixels a css px */
export const SIZE = 320;
/** a hero's large picture's side as it's drawn (px), before it's cut to him (`cutTo` in portraitMatte.ts) */
export const LARGE = 960;
/** where the camera stands: how far round from the foe's front (rad) and how far above level it looks down (rad) */
const VIEW = { round: 0.55, down: 0.12, fov: 28 };

/** A picture's scene and camera, and the camera's field of view for a square picture (deg). */
export interface Framed {
  scene: World;
  camera: PerspectiveCamera;
  fov: number;
  center: boolean;
  /** Full-height, solid colour fitting beside Settings. */
  preview?: boolean;
  /** a hero's large picture, cut to what it shows */
  large?: boolean;
  /** Side of a sheet of small pictures, before cutting it into individual portraits. */
  sheet?: number;
}

/** The lights a portrait is drawn by: a warm key from the front right, a cool rim from behind, a dim fill. */
export function lights(scene: World, preview: boolean): void {
  // At full height the face and the dye need a softer, more oblique
  // key than the tiny Guide portraits. Keep the same colour temperature.
  scene.add(new HemisphereLight(0xcfd8ff, 0x2a1e14, preview ? .78 : 1.1));
  const key = new DirectionalLight(0xfff0dc, preview ? 1.7 : 2.6);
  if (preview) key.position.set(4, 4, 5);
  else key.position.set(3, 5, 6);
  scene.add(key);
  const rim = new DirectionalLight(0x9fc4ff, preview ? 1.3 : 2.2);
  rim.position.set(-4, 3, -5);
  scene.add(rim);
}

/** The box round what's shown of `root` (a hero's model holds every piece of gear he could wear, hidden). */
export function shownBox(root: Node): Box3 {
  const box = new Box3(), part = new Box3();
  root.traverseVisible((o) => {
    const geo = (o as Mesh).geometry;
    if (!(o as Mesh).isMesh || !geo) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    box.union(part.copy(geo.boundingBox!).applyMatrix4(o.matrixWorld));
  });
  return box;
}

/** The model at rest, a moment into its idle, in a scene of its own, and a camera framing it head to feet from a
 *  little round its front. */
export function staged(model: Pick<Model, 'root' | 'animate'>, round = VIEW.round, preview = false):
  { scene: World; camera: PerspectiveCamera } {
  const dt = preview ? 1 / 60 : .1;
  for (let i = 0; i < 3; i++) model.animate({ t: 0.4 + i * dt, dt, phase: 0, move: 0, action: null, hit: 0, dead: -1 });
  const scene = new World();
  lights(scene, preview);
  scene.add(model.root);
  model.root.updateMatrixWorld(true);
  const box = shownBox(model.root);
  const size = box.getSize(new Vec3()), mid = box.getCenter(new Vec3());
  const camera = new PerspectiveCamera(VIEW.fov, 1, 0.05, 200);
  // (far enough that the taller of its height and its width fills the frame, with a margin)
  const fit = Math.max(size.y, Math.hypot(size.x, size.z) * 0.85) * 0.56;
  const dist = fit / Math.tan(Maths.degToRad(VIEW.fov / 2));
  camera.position.set(
    mid.x + Math.sin(round) * Math.cos(VIEW.down) * dist,
    mid.y + Math.sin(VIEW.down) * dist,
    mid.z + Math.cos(round) * Math.cos(VIEW.down) * dist,
  );
  camera.lookAt(mid);
  return { scene, camera };
}

/** how much of him a hero's small picture shows, up and down (m), and how far over his head's joint its middle is */
const HEAD_VIEW = { tall: 0.62, up: 0.03 };

/** A hero staged as `staged` does, the camera on his head and shoulders: his tab in the guide is 38 px across, and a
 *  whole figure there was no face at all. */
export function headStaged(model: Pick<Model, 'root' | 'animate' | 'joints'>): ReturnType<typeof staged> {
  const stage = staged(model);
  const at = model.joints?.head.getWorldPosition(new Vec3());
  if (!at) return stage;
  at.y += HEAD_VIEW.up;
  const dist = HEAD_VIEW.tall / 2 / Math.tan(Maths.degToRad(VIEW.fov / 2));
  stage.camera.position.set(at.x + Math.sin(VIEW.round) * dist, at.y, at.z + Math.cos(VIEW.round) * dist);
  stage.camera.lookAt(at);
  return stage;
}

/** the lamps round a hero's large picture beside its key: each its colour and power, how far round from the camera it
 *  stands (rad, + to the picture's right), how high and how far off (m): a cool one and a warm one behind him, to stand
 *  him off the page's painted scene, and a dim warm one before him for his face. (Point lights: the engine takes one
 *  directional light, the strongest, and a rim stronger than the key took its place.) */
const ACTION_LAMPS = [
  { colour: 0x8fbcff, power: 60, round: 2.45, up: 2.6, off: 2.6 },
  { colour: 0xff8a3a, power: 46, round: -2.4, up: 1.5, off: 2.4 },
  { colour: 0xffd9b0, power: 11, round: 0.35, up: 1.9, off: 3 },
];

/** A hero already in his pose (`posed` in heroArt.ts) in a scene of his own, lit harder than a portrait is, the
 *  camera low and near, so he stands tall. */
export function actionStaged(model: Pick<Model, 'root'>, view: { round: number; down: number }):
  { scene: World; camera: PerspectiveCamera } {
  const scene = new World();
  const foot = model.root.position.y;
  scene.add(new HemisphereLight(0xcfd8ff, 0x3a2414, 1.3));
  const key = new DirectionalLight(0xfff0dc, 3.4);
  key.position.set(Math.sin(view.round - 0.7) * 6, 5, Math.cos(view.round - 0.7) * 6);
  scene.add(key);
  for (const { colour, power, round, up, off } of ACTION_LAMPS) {
    const lamp = new PointLight(colour, power, 12, 2);
    lamp.position.set(Math.sin(view.round + round) * off, foot + up, Math.cos(view.round + round) * off);
    scene.add(lamp);
  }
  scene.add(model.root);
  model.root.updateMatrixWorld(true);
  const box = shownBox(model.root);
  const size = box.getSize(new Vec3()), mid = box.getCenter(new Vec3());
  const camera = new PerspectiveCamera(VIEW.fov, 1, 0.05, 200);
  // (the far corners of what he holds stand well inside the square: he is cut out of it after)
  const fit = Math.max(size.y, Math.hypot(size.x, size.z)) * 0.6;
  const dist = fit / Math.tan(Maths.degToRad(VIEW.fov / 2));
  const { round, down } = view;
  camera.position.set(mid.x + Math.sin(round) * Math.cos(down) * dist, mid.y + Math.sin(down) * dist,
    mid.z + Math.cos(round) * Math.cos(down) * dist);
  camera.lookAt(mid);
  return { scene, camera };
}

/** The grade a picture is drawn with: the frame's own (its samples, its bloom's share, its level: any of them
 *  changed makes the engine's pipelines or targets again, and the frame after it changes them back), with the eye
 *  held, no vignette, nothing laid over the view (his arms, a blow's red, low health's grey and blood, photo mode's
 *  look). */
function portraitGrade(graded: Grade): Grade {
  return {
    ...graded, small: PLAIN_GRADE.small, large: PLAIN_GRADE.large, vignette: 0, hurt: 0, low: 0, arms: null,
    look: graded.look && { ...graded.look, on: false },
    edges: graded.edges && { ...graded.edges, reach: 0 },
  };
}
/** the backdrops a picture is drawn against, its alpha read from the two (the engine's canvas is opaque) */
const BLACK = new Color(0x000000);
const WHITE = new Color(0xffffff);

/** `draw` run with the game's particles' pools held empty: the engine draws them with whatever scene it's handed
 *  (`engine/sprites.ts`), and the lobby's motes would be dots on the picture. */
function withoutParticles(draw: () => void): void {
  const pools = [particles.glow, particles.smoke];
  const shown = pools.map((pool) => pool.points.visible);
  for (const pool of pools) pool.points.visible = false;
  try {
    draw();
  } finally {
    pools.forEach((pool, k) => (pool.points.visible = shown[k]));
  }
}

/** The square in the middle of the engine's frame, `width` by `height`, snapshot at the pictures' size: a copy on
 *  the GPU, read back once it's done (`pixelsOf`). Drawn into a canvas and read at once, each picture's two reads
 *  waited for the card to finish the frame, 100 to 240 ms a picture (`lab guide`, #973). */
function middleSquare(engine: FramePicture, width: number, height: number, size: number): Promise<ImageBitmap> {
  // (the scene at `width` by `height` is graded up onto the canvas at the screen's pixels)
  const scaleX = engine.width / Math.max(1, width);
  const scaleY = engine.height / Math.max(1, height);
  const side = Math.min(width, height);
  return createImageBitmap(engine, (width - side) / 2 * scaleX, (height - side) / 2 * scaleY, side * scaleX,
    side * scaleY, { resizeWidth: size, resizeHeight: size });
}

/** A finished picture's canvas, in the page's own memory (`willReadFrequently`): the engine's UI draws from it into the
 *  atlas's rows, which are there too, and one kept on the GPU held that frame up till it was handed back (a hero's
 *  large one, 72 ms on the lent 4080). */
const kept = (pic: HTMLCanvasElement): CanvasRenderingContext2D => pic.getContext('2d', { willReadFrequently: true })!;

/** A snapshot's pixels, read off a canvas kept on the CPU (where there's no worker). */
function pixelsOf(snapshot: ImageBitmap): ImageData {
  const pic = document.createElement('canvas');
  pic.width = pic.height = snapshot.width;
  const c = pic.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(snapshot, 0, 0);
  snapshot.close();
  return c.getImageData(0, 0, pic.width, pic.height);
}

/** The picture matted on the page: what the worker does, where there's none. */
function mattedHere(onBlack: ImageBitmap, onWhite: ImageBitmap, how: MatteHow): HTMLCanvasElement {
  const { center, preview, large } = how;
  const black = pixelsOf(onBlack);
  matte(black.data, pixelsOf(onWhite).data);
  const pic = document.createElement('canvas');
  if (large) {
    const cut = cutTo(black);
    pic.width = cut.width;
    pic.height = cut.height;
    kept(pic).putImageData(black, -cut.x, -cut.y);
    return pic;
  }
  const [x, y, width] = center ? portraitOffset(black, preview) : [0, 0, black.width];
  pic.width = width;
  pic.height = black.height;
  kept(pic).putImageData(black, x, y);
  return pic;
}

/** the worker matting the pictures (`portraitMatte.worker.ts`), made as the first is matted; null where it can't be */
let matter: Worker | null | undefined;
const waiting = new Map<number, (picture: ImageBitmap | null) => void>();
let asked = 0;

function matterNow(): Worker | null {
  if (matter !== undefined) return matter;
  try {
    matter = new Worker(new URL('./portraitMatte.worker.ts', import.meta.url), { type: 'module' });
    matter.onmessage = (event: MessageEvent<MatteMade>) => {
      waiting.get(event.data.id)?.(event.data.picture);
      waiting.delete(event.data.id);
    };
  } catch {
    matter = null;
  }
  return matter;
}

/**
 * The picture drawn against black and against white, made one with an alpha of its own (`matte`), in the worker:
 * read back and matted on the page, each picture's two reads and its loop were 8 ms of a frame of the guide's
 * opening. The worker's picture is drawn into a canvas of the page's, which every place showing it draws from.
 */
function matted(onBlack: ImageBitmap, onWhite: ImageBitmap, how: MatteHow): Promise<HTMLCanvasElement> {
  const worker = matterNow();
  if (!worker) return Promise.resolve(mattedHere(onBlack, onWhite, how));
  const id = ++asked;
  const ask: MatteAsk = { id, onBlack, onWhite, side: onBlack.width, ...how };
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    waiting.set(id, (picture) => {
      if (!picture) {
        reject(new Error('the portrait could not be matted'));
        return;
      }
      const pic = document.createElement('canvas');
      pic.width = picture.width;
      pic.height = picture.height;
      kept(pic).drawImage(picture, 0, 0);
      picture.close();
      resolve(pic);
    });
    worker.postMessage(ask, [onBlack, onWhite]);
  });
}

/** `m` drawn by the engine against `backdrop` at the frame's `width` by `height`, its middle square snapshot. */
function drawnAgainst(m: Framed, backdrop: Color, width: number, height: number,
  grade: Grade): Promise<ImageBitmap> | null {
  const engine = engineCanvas();
  if (!engine) return null;
  m.scene.background = backdrop;
  // (seeing the game camera's layers: the engine writes every mesh's records again when the layers it draws change
  // (`frameKeyOf` in engine/draws.ts), and with a camera's own each picture's two draws and the frame's after them
  // wrote the whole village's again, 28 ms of each frame a picture was drawn in)
  m.camera.layers.mask = G.camera.layers.mask;
  const size = m.sheet ?? (m.preview ? 576 : m.large ? LARGE : SIZE);
  let give: (picture: Promise<ImageBitmap>) => void = () => {};
  const coming = new Promise<ImageBitmap>((resolve) => { give = resolve; });
  const later = handedLater((picture) => give(middleSquare(picture, width, height, size)));
  withoutParticles(() => drawRust(m.scene, m.camera, G.time, width, height, G.renderer, grade));
  return later ? coming : middleSquare(engine, width, height, size);
}

/** `m`'s camera made for a frame `width` by `height` whose middle square is the picture. */
function framedFor(m: Framed, width: number, height: number): void {
  const half = Maths.degToRad(m.fov / 2);
  m.camera.aspect = width / height;
  // (a frame taller than it's wide: the square's height is its width, so the view is widened to keep it)
  m.camera.fov = height > width ? Maths.radToDeg(2 * Math.atan(Math.tan(half) * height / width)) : m.fov;
  m.camera.updateProjectionMatrix();
}

/**
 * `m`'s picture drawn by the engine, in the frame's own task before the frame itself (`sceneApart`): against black
 * and white at the frame's size, snapshot, and matted once the snapshots are done (the promise's). Null while a draw
 * was left out for a pipeline still compiling (the engine makes a material's pipelines aside on the browser's time:
 * drawn again next frame), or where it can't be.
 */
export function drawnNow(m: Framed, width: number, height: number,
  graded: Grade): Promise<HTMLCanvasElement> | null {
  // Start the matte worker while the first two frames are still being drawn and read back.
  matterNow();
  framedFor(m, width, height);
  const grade = portraitGrade(graded);
  const unready = PIPELINES.unready;
  const onBlack = drawnAgainst(m, BLACK, width, height, grade);
  const onWhite = drawnAgainst(m, WHITE, width, height, grade);
  if (!onBlack || !onWhite || PIPELINES.unready > unready) {
    void Promise.all([onBlack, onWhite]).then((shots) => shots.forEach((shot) => shot?.close()), () => undefined);
    return null;
  }
  return Promise.all([onBlack, onWhite]).then(([black, white]) => matted(black, white,
    { center: m.center, preview: !!m.preview, large: !!m.large }));
}
