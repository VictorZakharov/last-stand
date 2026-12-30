// The guide's portraits: each foe's own model and each hero's in his starting gear (entities/models), drawn once into a
// picture by the engine, in a scene of their own drawn apart before a frame (`sceneApart` in core/renderer.ts). They're
// made once the guide is first opened, never before
// (most players never open it, and on a phone's WebGL each portrait made behind the lobby beforehand held its frames
// up 130 to 950 ms, trace S307-J274), a piece a frame as the heroes are (game/behind.ts): the renderer, each
// model (a hero's in his build's own pieces), and its draw copied into a canvas of its own the guide's places are
// drawn from (`made`: shown the frame it's drawn,
// where a PNG encoded first held each picture back a few frames more; Victor on #665: "model renders take 5-10sec to
// appear"). While the guide is open they're made first (`stepPortraits`), the ones it shows before the others. Made all at once as the guide opened, they held it up
// 330 ms and then 90 to 110 ms a picture (from Victor's review of #665: "lags for 1-2sec"; `npm run lab -- guide`).
// A production build keeps them in the browser's storage for its own build (`CACHE`), so a later visit makes none.
// Opened before they're made, the guide shows a picture as it comes, the ones it shows first (`hurryPortrait`).
// The village folk are pictured here too, each first as his card asks for it (Brother Hollis's talk, Odo's trade):
// another of him built on his own model, looking into the camera, head and shoulders in the room behind him
// (`folkPortraits.ts`; from play, "lets have an actual picture of him, of his actual face", "Have him look straight").
// Odo's curios too, each as the curios menu asks for it (its picture by a curio in the list: from play, Kenneth's "so
// the player knows what it is"), built as the house of records builds it.
//
// From #973 to its fix the pictures were drawn by nothing (three's WebGL renderer gone, the engine not drawing them yet),
// and every foe's place showed its glyph (from play, "mob pics dont show in guide, like ever").
import type { Mesh, Node, PerspectiveCamera, World } from '../../engine/api/index.ts';
import { AHEAD } from '../../engine/pipelinesAside';
import { portraitPoses as poses, type SpeechPose } from '../../audio/hollis/poses';
import { frameRect, sceneApart } from '../../core/renderer';
import { actionStaged, drawnNow, headStaged, SIZE, staged, type Framed } from './portraitDraw';
import { PLAIN_GRADE, type Grade } from '../../engine/globals';
import { CACHE, keep, kept } from './portraitStore';
import { foeLoaded, loadFoe } from '../../entities/bosses';
import { sculptCome, sculptReady } from '../../entities/models/form/sculpts';
import { ENEMIES, type EnemyId } from '../../data/enemies';
import { CLASSES, CLASS_IDS } from '../../data/classes/index';
import { buildModel, modelSteps } from '../../entities/models/index';
import { gearOf } from '../../loot/items';
import { buildFirst, buildLater, buildOnly, finishNow, queued } from '../../game/behind';
import { perfClock } from '../perfHud';
import type { Model } from '../../types';
import { FOLK, folkReady, folkStaged, isFolk, type FolkId } from './folkPortraits';
import type { DecorId } from '../../data/decor';
import { curioPiece } from '../../world/homeDecor';
import { shopDecor } from '../../world/shopDecor';
import { isDesign, type Design } from '../../furniture/data/joinery';
import type { FurnitureId } from '../../furniture/data/furniture';
import { disposeFurnitureModel, furnitureModel, furnitureView } from '../../furniture/ui/furnitureView';
import { lastFrameMs } from '../../perf/frameParts';
import { stillMaking } from '../kit/drawn';
import { heroHead, HEADS_COMING } from '../../entities/models/person/heroHead';
import { heldOf, heroOf, isHeroArt, posed, startingGear, type HeroArt } from './heroArt';

/** how many frames one of the folk's pictures waits for his room to build him (asked for as the hero walks in) */
const FOLK_WAIT = 600;
/** the build's key behind the lobby */
const JOB = 'guide portraits';
/** a picture's meshes handed to the engine ahead of its draw, this many a frame: handed over by its draw, a foe's
 *  whole model was 100 to 280 ms of the frame that drew it (`lab guide`, #973) */
const HANDED_A_FRAME = 6;

/** how much of a frame the pictures may take while the guide is open (ms, and the most pieces): made only behind the
 *  lobby, 2 ms a frame after the heroes and never while the fight's warm-up ran, a first visit's guide showed one
 *  picture 20 s after it opened and most of them after a minute (from play: "icons not loading in guide"). At 8 ms
 *  a frame, more than a whole frame at 144 a second, the open guide ran at 80 a second until all 21 were made (its
 *  own frame 4.6 ms: "it should fail on screens below 144 FPS"); their whole work is about 0.55 s on the owner's PC,
 *  so at 2 ms every picture is made within some 2 s of G */
export const WHILE_OPEN = { ms: 2, most: 40 };
/** the frame the guide is held to (ms: 144 a second, less a little for the browser's own work), and the least the
 *  pictures take of it whatever the frame before took: 2 ms on top of a busy frame, the foes clicked through one a
 *  frame held 9 frames at 10 ms while their pictures were made (`lab guidewalk`'s rapid clicks) */
const OPEN_FRAME_MS = (1000 / 144) * 0.9;
const LEAST_MS = 0.5;
/** the pictures' own time in the last frame (ms) */
let picturesLast = 0;

/** a picture's draw (its two passes, some 4 ms of a frame on the lent laptop) waits while the kit is still making
 *  a page or the last frame left less than this (ms), at most `DRAW_WAIT_MOST` frames: drawn in a frame of a page
 *  being made, the foes clicked through one a frame held 6 frames at 7 to 9.6 ms (`lab guidewalk`'s rapid clicks) */
const DRAW_ROOM_MS = 4;
const DRAW_WAIT_MOST = 60;

/** Whether a picture's draw waits this frame: the guide open, a page still being made or the last frame busy. */
function drawWaits(m: Making): boolean {
  if (!guideShown() || (m.waited ?? 0) >= DRAW_WAIT_MOST) return false;
  const busy = stillMaking() || OPEN_FRAME_MS - lastFrameMs() < DRAW_ROOM_MS;
  if (busy) m.waited = (m.waited ?? 0) + 1;
  return busy;
}

/** Whether the guide is open (its pictures' draws are its frames' then). */
const guideShown = (): boolean => document.getElementById('guide')?.classList.contains('hidden') === false;

/** What the last frame left of the guide's frame for the pictures (ms), between `LEAST_MS` and `WHILE_OPEN`'s. */
function picturesShare(): number {
  const others = lastFrameMs() - picturesLast;
  return Math.min(WHILE_OPEN.ms, Math.max(LEAST_MS, OPEN_FRAME_MS - others));
}

/** a harness's planted faults: each picture drawn and encoded at once, as they were (`remakeAllNow`); the pictures not
 *  made while the guide is open, only behind the lobby, as they were (`lab guide --canary=slow`); the next try at
 *  `failNext`'s picture failing, as one came back empty in play and the talk card showed a drawing (`lab talk`) */
export const portraitPlant = { allAtOnce: false, notWhileOpen: false, failNext: null as Who | null };

/** Whose picture: a foe's id, `hero:` and a class's id, one of the village folk, or `curio:` and a curio's id. */
export type Who = EnemyId | `hero:${string}` | HeroArt | FolkId | `curio:${DecorId | Design | `home-${FurnitureId}`}`;
/** Whether `id` is a curio's picture. */
const isCurio = (id: Who): id is `curio:${DecorId | Design | `home-${FurnitureId}`}` => id.startsWith('curio:');

/** how many of the heroes' large pictures are kept, the latest shown: each is 1 to 2 MB, and is made again in a third
 *  of a second */
const LARGE_KEPT = 4;
/** each picture made: a canvas of its own (`SIZE` square) every place showing it is drawn from */
const made = new Map<Who, HTMLCanvasElement>();
// Photographs of the same sitter, one draw per frame, cached together.
const speakingPhotos = new Map<Who, HTMLCanvasElement[]>();
export const speakingPhoto = (id: Who, pose: number): HTMLCanvasElement | undefined => speakingPhotos.get(id)?.[pose];
export const scholarPhoto = (pose: number): HTMLCanvasElement | undefined => speakingPhoto('scholar', pose);
const waiting = new Map<Who, ((pic: HTMLCanvasElement | null) => void)[]>();
/** the pictures still to make, the first made next */
let pending: Who[] = [];
/** a picture couldn't be drawn here (no WebGL): every foe shows its glyph */
let failed = false;
/** Pictures wanted independently of the guide (a study, a talk, a curio). */
const separate = new Set<Who>();
/** The guide has asked for the full list since it last closed. */
let started = false;

/** Each piece's name, when it began and how long it took (ms, by `perfClock`: a harness's, `lab guide`, reads the
 *  browser's own), the latest `PIECES_KEPT`: what the slowest is made of, and where a late one waited. */
export const portraitPieces: { what: string; at: number; ms: number; waited?: boolean }[] = [];
/** when each picture's compile was done, when its draw was sent to the card and the card had done it, and when it was
 *  drawn into its canvas (by `perfClock`), for a harness (`lab guide`) */
export const portraitTimes = new Map<Who, { compiled: number; sent: number; onCard: number; drawn: number }>();
const PIECES_KEPT = 2000;
/** `work` done as a piece named `what`, its time kept. */
function piece<T>(what: string, work: () => T): T {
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

/** Every picture the guide shows: the foes', the bosses' and the heroes'. */
function guides(): Who[] {
  const foes = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => !ENEMIES[id].dummy);
  return [...foes.filter((id) => !ENEMIES[id].boss), ...foes.filter((id) => ENEMIES[id].boss), ...CLASS_IDS.map((id) => `hero:${id}` as Who)];
}
/** Every picture the guide makes once it's opened (the folk's are their cards', each made as it asks for it:
 *  `startAlone`). */
const everyone = (): Who[] => guides();

/** The pictures not made yet, of every foe, boss and hero the guide shows (a harness's: `lab guide`). */
export const portraitsLeft = (): Who[] => guides().filter((id) => !made.has(id));

/** A picture made already, or null. */
export const portraitMade = (id: Who): HTMLCanvasElement | null => made.get(id) ?? null;

/** `pic` drawn into `into` (a place in the guide showing it), filling it. */
export function drawPortrait(into: HTMLCanvasElement, pic: HTMLCanvasElement): void {
  if (into.width !== SIZE) into.width = into.height = SIZE;
  const ctx = into.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.drawImage(pic, 0, 0);
}

/** A canvas of the pictures' size holding what `from` shows now. */
function copied(from: CanvasImageSource): HTMLCanvasElement {
  const pic = document.createElement('canvas');
  pic.width = pic.height = SIZE;
  pic.getContext('2d', { willReadFrequently: true })?.drawImage(from, 0, 0, SIZE, SIZE);
  return pic;
}

/** `id`'s picture, as it's made behind the lobby (or at once if it is); null where none can be made. */
export function portrait(id: Who, forGuide = false): Promise<HTMLCanvasElement | null> {
  const have = made.get(id);
  if (have || failed) return Promise.resolve(have ?? null);
  if (forGuide) startPortraits();
  else startAlone(id);
  if (isHeroArt(id)) queueLarge(id);
  return new Promise((done) => waiting.set(id, [...(waiting.get(id) ?? []), done]));
}

/** A hero's large picture queued before the others: it's made as his page asks for it, never with the guide's list.
 *  One asked for before it and not begun is let go: his page has moved on to another way. */
function queueLarge(id: HeroArt): void {
  const begun = (who: Who): boolean => who === staging || making.some((m) => m.id === who);
  for (const other of pending.filter((who) => isHeroArt(who) && who !== id && !begun(who))) {
    pending = pending.filter((who) => who !== other);
    settle(other, null);
  }
  if (!pending.includes(id) && !begun(id)) pending.unshift(id);
  requeue();
  hurryPortrait(id);
}

/** `id`'s picture alone, made first behind the lobby, the guide's others left for the guide's opening: a foe's
 *  plate in the library's study corner (world/plateShown.ts). */
export function portraitAlone(id: Who): Promise<HTMLCanvasElement | null> {
  const have = made.get(id);
  if (have || failed) return Promise.resolve(have ?? null);
  startAlone(id);
  hurryPortrait(id);
  return new Promise((done) => waiting.set(id, [...(waiting.get(id) ?? []), done]));
}

/** One picture alone queued (one of the folk's, for his card; a curio's, for the curios menu; a foe's, for its
 *  plate): the guide's are made once the guide is opened, not because he was talked to or traded with, or a foe was
 *  studied. */
function startAlone(id: Who): void {
  separate.add(id);
  if (made.has(id) || pending.includes(id) || making.some((m) => m.id === id)) return;
  // (the pictures the browser kept read first, once: the curios menu's cards were all made again each visit, some
  // 25 frames a picture, while each was kept as it was made)
  void readKept().then(async () => {
    if (!made.has(id) && isFolk(id)) await folkReady(id);
    if (made.has(id) || pending.includes(id) || making.some((m) => m.id === id)) return;
    pending.unshift(id);
    requeue();
  });
}

/** the read of the pictures the browser kept, begun once (by the guide's opening or a picture asked for alone) */
let keptRead: Promise<void> | null = null;

/** The pictures this build kept on an earlier visit settled, read once whoever asks first. */
function readKept(): Promise<void> {
  keptRead ??= kept<Who>((id, picture) => {
    if (made.has(id)) return;
    if (!isFolk(id)) { settle(id, copied(picture)); return; }
    if (picture.width !== SIZE * poses.length) return;
    const photos = poses.map((_, i) => {
      const pic = document.createElement('canvas');
      pic.width = pic.height = SIZE;
      pic.getContext('2d')?.drawImage(picture, -i * SIZE, 0);
      return pic;
    });
    speakingPhotos.set(id, photos);
    settle(id, photos[0]);
  });
  return keptRead;
}

/** `id`'s picture made before the others (a page showing it opened), the build behind the lobby moved to the front. */
export function hurryPortrait(id: Who): void {
  if (!made.has(id)) own = id;
  else if (isHeroArt(id)) settle(id, made.get(id)!);
  const at = pending.indexOf(id);
  if (at > 0) { pending.splice(at, 1); pending.unshift(id); }
  buildFirst(JOB);
}

/** the page's own picture while it's being made: no other picture's compile is started until it's drawn (started
 *  beside it, theirs ran on the card ahead of its draw, and the Twins' pages showed theirs 200 to 330 ms after
 *  their compiles, `lab guide`) */
let own: Who | null = null;

/** `id`'s picture tried again, first, after a try came back empty (a talk's card waits on with a spinner). */
export function retryPortrait(id: Who): void {
  if (made.has(id)) return;
  failed = false;
  if (!pending.includes(id)) pending.unshift(id);
  requeue();
  hurryPortrait(id);
}

/** A harness's: `id`'s picture forgotten, to be made again as if it never had been (`lab talk`). */
export function forgetPortrait(id: Who): void {
  made.delete(id);
  portraitTimes.delete(id);
  if (!pending.includes(id)) pending.unshift(id);
  requeue();
}

/** The pictures made while the guide is open, ahead of everything built behind the lobby and whatever holds it
 *  (called each frame it's open, from main.ts): the player is looking at them. `all` false: the talk's card's alone,
 *  while it waits for it. */
export function stepPortraits(all = true): void {
  if (portraitPlant.notWhileOpen) return;
  if (heldAFrame) {
    heldAFrame = false;
    return;
  }
  // (all of them once the guide is opened; while the talk's card waits for his picture, his alone, already queued)
  if (all) startPortraits();
  const began = perfClock.now();
  buildOnly(JOB, { ms: picturesShare(), most: WHILE_OPEN.most });
  picturesLast = perfClock.now() - began;
}

/** whether the next frame makes no picture (the guide's opening: its page is the frame's) */
let heldAFrame = false;

/** The pictures' making held for the next frame, the one the guide opens in: a first piece and the engine's draw
 *  of the first picture's meshes were 40 ms of that frame (`lab guide`, #973), the page already the most a frame
 *  takes. */
export function holdPortraitsAFrame(): void {
  heldAFrame = true;
}

/** `ids`' pictures made before the others (the entries the guide's list shows), in their order. */
export function hurryPortraits(ids: Who[]): void {
  const first = ids.filter((id) => pending.includes(id));
  if (!first.length) return;
  pending = [...first, ...pending.filter((id) => !first.includes(id))];
  buildFirst(JOB);
}

/** A harness's: every picture forgotten, to be made again as on a first visit (`lab guide`). */
export function forgetPortraits(): void {
  // (the guide's alone: the scholar's is his talk's card's, made as it asks for it)
  for (const id of guides()) made.delete(id);
  portraitTimes.clear();
  pending = guides();
  started = true;
  requeue();
}

/** Drop the guide's backlog. Let the current picture finish, as well as any requested by other screens. */
export function stopGuidePortraits(): void {
  started = false;
  const keep = (id: Who) => separate.has(id) || id === staging || making.some((picture) => picture.id === id);
  pending = pending.filter(keep);
  // A first opening may still be waiting for the cache, before any pictures have been queued.
  for (const id of waiting.keys()) if (!keep(id)) settle(id, null);
  if (own && !pending.includes(own)) own = null;
}

/** Read the cache once. Each opening resumes the pictures still missing. */
export function startPortraits(): void {
  if (started || failed) return;
  started = true;
  void readKept().then(() => {
    if (!started) return;
    for (const id of everyone()) if (!made.has(id) && !pending.includes(id)) pending.push(id);
    requeue();
  });
}

/** A picture made: kept, and given to whoever waits for it. */
function settle(id: Who, pic: HTMLCanvasElement | null): void {
  separate.delete(id);
  if (pic) {
    // (the last one shown last)
    made.delete(id);
    made.set(id, pic);
    const large = [...made.keys()].filter(isHeroArt);
    for (const old of large.slice(0, Math.max(0, large.length - LARGE_KEPT))) made.delete(old);
  }
  for (const done of waiting.get(id) ?? []) done(pic);
  waiting.delete(id);
}

/** A picture being made: its model staged in a scene of its own, framed for a square picture. */
interface Making extends Framed {
  /** what its model holds besides its pieces let go */
  letGo?: () => void;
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
/** the picture being made (one at a time: each is two draws of the engine's in a frame of the game's) */
let making: Making[] = [];
/** The model whose generator is partway through its build. */
let staging: Who | null = null;
/** the most frames a picture is drawn again while its pipelines compile, before it's given up */
const MOST_TRIES = 900;

/** The build queued again behind the lobby. */
function requeue(): void {
  if (!queued(JOB) && (pending.length || making.length)) buildLater(JOB, steps(), () => undefined);
}

/** `m` done with, its picture (or none) given to whoever waits for it. */
function finished(m: Making, pic: HTMLCanvasElement | null): void {
  making = making.filter((x) => x !== m);
  if (own === m.id) own = null;
  pending = pending.filter((who) => who !== m.id);
  try {
    m.letGo?.();
    m.scene.remove(m.root);
    disposeFurnitureModel(m.root);
  } catch { /* let go as it is */ }
  settle(m.id, pic);
}

/** the frame's grade a picture was last drawn with (a harness's canary draws one outside a frame with it) */
let lastGrade: Grade | null = null;

/** The picture being made drawn apart in this frame (`core/renderer.ts` calls it), settled once it's whole. */
function drawApart(width: number, height: number, graded: Grade): void {
  lastGrade = graded;
  const m = making[0];
  sceneApart.take = null;
  if (!m) return;
  if (drawWaits(m)) {
    sceneApart.take = drawApart;
    return;
  }
  let drawn: Promise<HTMLCanvasElement> | null = null;
  try {
    drawn = piece(`${m.id}: drawn`, () => drawnNow(m, width, height, graded));
  } catch (err) {
    console.warn(`guide: no portrait of ${m.id}`, err);
    finished(m, null);
    return;
  }
  if (!drawn) {
    if (++m.tries < MOST_TRIES) sceneApart.take = drawApart;
    else finished(m, null);
    return;
  }
  matting(m, drawn);
}

/** `m`'s picture settled once its snapshots are matted (none if that failed). */
function matting(m: Making, drawn: Promise<HTMLCanvasElement>): void {
  m.drawing = true;
  drawn.then((pic) => {
    let cache = pic;
    if (m.speech) {
      const { photos, say } = m.speech;
      photos.push(pic);
      if (photos.length < poses.length) {
        say(poses[photos.length]);
        m.root.updateMatrixWorld(true);
        m.drawing = false;
        sceneApart.take = drawApart;
        return;
      }
      speakingPhotos.set(m.id, photos);
      pic = photos[0];
      if (CACHE.on) {
        cache = document.createElement('canvas');
        cache.width = SIZE * photos.length;
        cache.height = SIZE;
        const ctx = cache.getContext('2d');
        photos.forEach((pose, i) => ctx?.drawImage(pose, SIZE * i, 0));
      }
    }
    const at = perfClock.now();
    portraitTimes.set(m.id, { compiled: at, sent: at, onCard: at, drawn: at });
    // (kept for a later visit, encoded off the page's thread: nothing waits on it; a hero's large ones aren't, all of
    // them read back at the guide's opening for the one it shows)
    if (CACHE.on && !isHeroArt(m.id) && !portraitPlant.allAtOnce) cache.toBlob((blob) => { if (blob) keep(m.id, blob); }, 'image/png');
    finished(m, pic);
  }, (err) => {
    console.warn(`guide: no portrait of ${m.id}`, err);
    finished(m, null);
  }).finally(requeue);
}

/** `next`'s model built and staged, a piece a frame: one of the folk on his room's sitter, else the foe's or hero's. */
function* stagedSteps(next: Who): Generator<void, Making, undefined> {
  if (portraitPlant.failNext === next) {
    portraitPlant.failNext = null;
    throw new Error('a planted failure');
  }
  let root: Node;
  let scene: World;
  let camera: PerspectiveCamera;
  let speech: Making['speech'];
  let letGo: Making['letGo'];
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
    const built = yield* timedSteps(`${next}: its model built`, heroOf(next));
    const model = yield* headed(built);
    yield* timedSteps(`${next}: posed`, posed(model, heldOf(next)));
    ({ root, letGo } = model);
    ({ scene, camera } = piece(`${next}: staged and framed`, () => actionStaged(model, heldOf(next))));
    yield* model.sharpen(camera.position.distanceTo(root.position));
    yield* handedOver(next, root);
    return { id: next, root, scene, camera, letGo, fov: camera.fov, center: false, large: true, tries: 0 };
  } else {
    const model: Shown = yield* timedSteps(`${next}: its model built`, modelOf(next));
    yield;
    ({ root, letGo } = model);
    // Furniture elevations face the buyer. Oblique lighting still reveals the relief.
    const id = furnitureId(next);
    ({ scene, camera } = piece(`${next}: staged and framed`, () => id ? furnitureView(id, root)
      : next.startsWith('hero:') ? headStaged(model) : staged(model)));
  }
  yield* handedOver(next, root);
  return { id: next, root, scene, camera, speech, letGo, fov: camera.fov, tries: 0,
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
  root.traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); });
  for (let at = 0; at < meshes.length; at += HANDED_A_FRAME) {
    const some = meshes.slice(at, at + HANDED_A_FRAME);
    piece(`${id}: handed over`, () => AHEAD.prepare?.(some));
    yield;
  }
}

/**
 * The pictures made, one at a time, a piece a frame: its model built and staged, then drawn by the engine in the
 * frames after (`drawApart`, two draws in a frame's own task: against black and white, for its alpha). three's WebGL
 * renderer drew them before (#973), its compile asked for, its textures and buffers sent and its draw fenced; the
 * engine's pipelines compile aside, and the picture is drawn again till none of its draws is left out.
 */
function* steps(): Generator<void, void, undefined> {
  while (pending.length || making.length) {
    if (making.length) {
      // (a harness's canary: drawn at once, in this task, whatever its pipelines)
      if (portraitPlant.allAtOnce && !making[0].drawing) {
        const frame = frameRect();
        const m = making[0];
        const drawn = drawnNow(m, frame.width, frame.height, lastGrade ?? PLAIN_GRADE);
        if (drawn) matting(m, drawn);
        else finished(m, null);
        continue;
      }
      // (being drawn by the frames: looked at again next frame)
      yield;
      continue;
    }
    const next = pending[0];
    staging = next;
    try {
      const m = yield* stagedSteps(next);
      making.push(m);
      if (!portraitPlant.allAtOnce) sceneApart.take = drawApart;
    } catch (err) {
      console.warn(`guide: no portrait of ${next}`, err);
      pending = pending.filter((who) => who !== next);
      settle(next, null);
    } finally { staging = null; }
    if (!portraitPlant.allAtOnce) yield;
  }
}

/** What a picture's stager reads of a model: its root and its idle. */
type Shown = Pick<Model, 'root' | 'animate' | 'joints'> & Pick<Making, 'letGo'>;

/** `model` once he has his grown head on, the body and clothes that come with one following him as he's posed. */
function* headed(model: Model): Generator<void, Shown & { sharpen: (away: number) => Generator<void, void, undefined> }, undefined> {
  const head = heroHead(model);
  let come = !head || portraitPlant.allAtOnce;
  void head?.ready.then(() => { come = true; });
  while (!come) yield;
  return {
    root: model.root, joints: model.joints, letGo: () => head?.dispose(),
    animate: (now) => {
      model.animate(now);
      head?.frame(now.dt);
      // (how far the game's own camera is says nothing of a picture)
      head?.seenFrom(Infinity);
    },
    // (as fine as he's drawn `away` metres off, waited for a while)
    *sharpen(away) {
      head?.seenFrom(away);
      for (let f = 0; HEADS_COMING.size && f < FOLK_WAIT && !portraitPlant.allAtOnce; f++) yield;
      head?.seenFrom(Infinity);
    },
  };
}

/** Whose model built: a curio as the house of records builds it, a foe's in one piece, or a hero's in his build's own
 *  pieces, holding his class's starting gear. */
function* modelOf(id: Who): Generator<void, Shown, undefined> {
  if (isCurio(id)) {
    const furniture = furnitureId(id);
    const piece = id.slice('curio:'.length) as DecorId;
    const root = furniture ? furnitureModel(furniture) : shopDecor()?.portrait(piece) ?? curioPiece(piece);
    if (!root) throw new Error(`No room available to build ${id}`);
    return { root, animate: () => undefined };
  }
  if (!id.startsWith('hero:')) {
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
  const cls = CLASSES[id.slice('hero:'.length)];
  const model = yield* modelSteps(cls.model);
  // (his gear made and put on in steps of their own, after his body's last piece: in that piece, a hero's picture took
  // 16 to 17 ms of one frame, `lab guide`)
  yield;
  const equipped = startingGear(cls);
  yield;
  model.setGear?.(gearOf(cls, equipped));
  return yield* headed(model);
}

/** Where the pictures' making stands, for a harness (`lab guide`): what's still to make, the one being made and how
 *  often it was drawn with its pipelines compiling, and whether the build is queued behind the lobby. */
export function portraitState(): string {
  const m = making.map((x) => `${x.id} (drawn ${x.tries} times with a pipeline compiling)`).join(', ') || 'none';
  return `to make: ${pending.join(', ') || 'none'}; being made: ${m}; queued: ${queued(JOB)}`;
}

/** A harness's planted fault (`lab guide --canary`): every picture forgotten and made again at once, in this task, as
 *  the guide made them before they were made behind the lobby. */
export function remakeAllNow(): void {
  made.clear();
  pending = everyone();
  started = true;
  portraitPlant.allAtOnce = true;
  try {
    if (!queued(JOB)) buildLater(JOB, steps(), () => undefined);
    finishNow(JOB);
  } finally { portraitPlant.allAtOnce = false; }
}
