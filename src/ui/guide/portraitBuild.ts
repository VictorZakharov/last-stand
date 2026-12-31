// One of the guide's pictures built and staged, a piece a frame (`portraits.ts` says which and when): its model, its
// place before the camera, and its meshes handed to the engine ahead of its draw.
import type { Mesh, Node, PerspectiveCamera, World } from '../../engine/api/index.ts';
import { AHEAD } from '../../engine/pipelinesAside';
import type { SpeechPose } from '../../audio/hollis/poses';
import { actionStaged, headStaged, staged, type Framed } from './portraitDraw';
import { foeLoaded, loadFoe } from '../../entities/bosses';
import { sculptCome, sculptReady } from '../../entities/models/form/sculpts';
import { ENEMIES, type EnemyId } from '../../data/enemies';
import { buildModel } from '../../entities/models/index';
import { perfClock } from '../perfHud';
import type { Model } from '../../types';
import { FOLK, folkStaged, isFolk, type FolkId } from './folkPortraits';
import type { DecorId } from '../../data/decor';
import { curioPiece } from '../../world/homeDecor';
import { shopDecor } from '../../world/shopDecor';
import { isDesign, type Design } from '../../furniture/data/joinery';
import type { FurnitureId } from '../../furniture/data/furniture';
import { furnitureModel, furnitureView } from '../../furniture/ui/furnitureView';
import { dressed, headed, heldOf, isHeroArt, posed, type HeroArt } from './heroArt';

/** how many frames one of the folk's pictures waits for his room to build him (asked for as the hero walks in) */
const FOLK_WAIT = 600;
/** a picture's meshes handed to the engine ahead of its draw, this many a frame: handed over by its draw, a foe's
 *  whole model was 100 to 280 ms of the frame that drew it (`lab guide`, #973) */
const HANDED_A_FRAME = 6;


/** a harness's planted faults: each picture drawn and encoded at once, as they were (`remakeAllNow`); the pictures not
 *  made while the guide is open, only behind the lobby, as they were (`lab guide --canary=slow`); the next try at
 *  `failNext`'s picture failing, as one came back empty in play and the talk card showed a drawing (`lab talk`) */
export const portraitPlant = { allAtOnce: false, notWhileOpen: false, failNext: null as Who | null };

/** Whose picture: a foe's id, `hero:` and a class's id, one of the village folk, or `curio:` and a curio's id. */
export type Who = EnemyId | `hero:${string}` | HeroArt | FolkId | `curio:${DecorId | Design | `home-${FurnitureId}`}`;
/** Whether `id` is a curio's picture. */
const isCurio = (id: Who): id is `curio:${DecorId | Design | `home-${FurnitureId}`}` => id.startsWith('curio:');

/** Each piece's name, when it began and how long it took (ms, by `perfClock`: a harness's, `lab guide`, reads the
 *  browser's own), the latest `PIECES_KEPT`: what the slowest is made of, and where a late one waited. */
export const portraitPieces: { what: string; at: number; ms: number; waited?: boolean }[] = [];
const PIECES_KEPT = 2000;
/** `work` done as a piece named `what`, its time kept. */
export function piece<T>(what: string, work: () => T): T {
  const at = perfClock.now();
  try { return work(); } finally {
    portraitPieces.push({ what, at, ms: perfClock.now() - at });
    if (portraitPieces.length > PIECES_KEPT) portraitPieces.shift();
  }
}

/** A build in pieces, each piece timed as `what`'s and numbered, so the slowest is found in its builder. */
function* timedSteps<T>(what: string, steps: Generator<void, T, undefined>): Generator<void, T, undefined> {
  for (let step = 1; ; step++) {
    const next = piece(`${what} (piece ${step})`, () => steps.next());
    if (next.done) return next.value;
    yield;
  }
}

/** A picture being made: its model staged in a scene of its own, framed for a square picture. */
export interface Making extends Framed {
  speech?: { say: (pose: SpeechPose) => void; photos: HTMLCanvasElement[] };
  id: Who;
  root: Node;
  /** the frames it was drawn with a pipeline still compiling, its draws left out */
  tries: number;
  /** drawn, its snapshots on their way to be matted */
  drawing?: boolean;
  /** the frames its draw waited for a quieter one (`drawWaits`) */
  waited?: number;
}

/** `next`'s model built and staged, a piece a frame: one of the folk on his room's sitter, else the foe's or hero's. */
export function* stagedSteps(next: Who): Generator<void, Making, undefined> {
  if (portraitPlant.failNext === next) {
    portraitPlant.failNext = null;
    throw new Error('a planted failure');
  }
  let root: Node;
  let scene: World;
  let camera: PerspectiveCamera;
  let speech: Making['speech'];
  if (isFolk(next)) {
    // (built a slice at a time, as his room builds him: whole, Brother Hollis was one task of 0.9 to 2.7 s)
    // (asked for as the hero walks into his room, before the room has built him: waited for, a while)
    const folk = FOLK[next];
    let building = folk.sitter();
    for (let f = 0; !building && f < FOLK_WAIT; f++) {
      yield;
      building = folk.sitter();
    }
    if (!building) throw new Error(`${next} was never built in his room: nothing to build him on`);
    const sitter = yield* timedSteps(`${next}: built`, building);
    if (sitter.say && !portraitPlant.allAtOnce) speech = { say: sitter.say, photos: [] };
    yield;
    ({ root, scene, camera } = piece(`${next}: staged`, () => folkStaged(sitter, folk.backdrop)));
  } else if (isHeroArt(next)) {
    const [, cls, way] = next.split(':');
    yield* timedSteps(`${next}: its model built`, dressed(cls, way));
    const model = yield* headed(cls, !portraitPlant.allAtOnce);
    yield* timedSteps(`${next}: posed`, posed(model, heldOf(next)));
    root = model.root;
    ({ scene, camera } = piece(`${next}: staged and framed`, () => actionStaged(model, heldOf(next))));
    yield* handedOver(next, root);
    return { id: next, root, scene, camera, fov: camera.fov, center: false, large: true, tries: 0 };
  } else {
    let model: Shown;
    if (next.startsWith('hero:')) {
      // A cold outfit can still be in the people worker after the hero's body has been built.
      const cls = next.slice('hero:'.length);
      yield* timedSteps(`${next}: its model built`, dressed(cls, null));
      model = yield* timedSteps(`${next}: fitting head`, headed(cls, !portraitPlant.allAtOnce));
    } else model = yield* timedSteps(`${next}: its model built`, modelOf(next));
    yield;
    root = model.root;
    // Furniture elevations face the buyer. Oblique lighting still reveals the relief.
    const id = furnitureId(next);
    ({ scene, camera } = piece(`${next}: staged and framed`, () => id ? furnitureView(id, root)
      : next.startsWith('hero:') ? headStaged(model) : staged(model)));
  }
  yield* handedOver(next, root);
  return { id: next, root, scene, camera, speech, fov: camera.fov, tries: 0,
    center: !isFolk(next) && !furnitureId(next) && !next.startsWith('hero:') };
}

function furnitureId(id: Who): FurnitureId | undefined {
  if (!isCurio(id)) return;
  const key = id.slice('curio:'.length);
  if (key.startsWith('home-')) return key.slice(5) as FurnitureId;
  return isDesign(key) ? key : undefined;
}

/** `root`'s meshes handed to the engine ahead of the picture's draw (their geometry, materials and pipelines), a
 *  few a frame. */
export function* handedOver(id: Who, root: Node): Generator<void, void, undefined> {
  const meshes: Mesh[] = [];
  const collect = (part: Node): void => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); };
  // A posed hero still holds all the other weapons and clothes. Only prepare the pieces in this picture.
  if (isHeroArt(id)) root.traverseVisible(collect);
  else root.traverse(collect);
  for (let at = 0; at < meshes.length; at += HANDED_A_FRAME) {
    const some = meshes.slice(at, at + HANDED_A_FRAME);
    piece(`${id}: handed over`, () => AHEAD.prepare?.(some));
    yield;
  }
}

/** What a picture's stager reads of a model: its root and its idle. */
type Shown = Pick<Model, 'root' | 'animate' | 'joints'>;

/** A curio as the house of records builds it, or a foe once its code and sculpt are ready. */
function* modelOf(id: Who): Generator<void, Shown, undefined> {
  if (isCurio(id)) {
    const furniture = furnitureId(id);
    const piece = id.slice('curio:'.length) as DecorId;
    const root = furniture ? furnitureModel(furniture) : shopDecor()?.portrait(piece) ?? curioPiece(piece);
    if (!root) throw new Error(`No room available to build ${id}`);
    return { root, animate: () => undefined };
  }
  // (a boss's code is loaded at its wave: loaded here first, its picture a frame or more later)
  let here = foeLoaded(id as EnemyId);
  if (!here) void loadFoe(id as EnemyId).then(() => { here = true; });
  while (!here) yield;
  // (and a foe's body, sculpted in a worker)
  const { model } = ENEMIES[id as EnemyId];
  void sculptReady(model);
  while (!sculptCome(model)) yield;
  return buildModel(model);
}
