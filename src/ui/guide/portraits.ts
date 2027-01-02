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
import { portraitPoses as poses } from '../../audio/hollis/poses';
import { frameRect, sceneApart } from '../../core/renderer';
import { drawnNow, SIZE } from './portraitDraw';
import { faceAt, faceSheet, sitter, tabLook, type Sitter } from './hallFaces';
import { clearFigures, stepFigures } from './hallFigure';
import { PLAIN_GRADE, type Grade } from '../../engine/globals';
import { piece, portraitPlant, stagedSteps, type Making, type Who } from './portraitBuild';
import { CACHE, keep, kept, keptOne } from './portraitStore';
import { ENEMIES, type EnemyId } from '../../data/enemies';
import { CLASS_IDS } from '../../data/classes/index';
import { buildFirst, buildLater, buildOnly, finishNow, queued, type BuildStep } from '../../game/behind';
import { perfClock } from '../perfHud';
import { folkReady, isFolk } from './folkPortraits';
import { disposeFurnitureModel } from '../../furniture/ui/furnitureView';
import { lastFrameMs } from '../../perf/frameParts';
import { stillMaking } from '../kit/drawn';
import { heroIn, isHeroArt, letGoBodies, prepareStarterOutfit, type HeroArt } from './heroArt';

export { handedOver, portraitPieces, portraitPlant, type Who } from './portraitBuild';

/** the build's key behind the lobby */
const JOB = 'guide portraits';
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
/** the same for the hero the open page waits for: he comes in half the frames, and on a PC too busy to leave the
 *  pictures a share he took a second or more a click (from play: "character loading taking forever") */
const HERO_WAITED = { least: 2, most: 4 };
/** and of a frame that comes slower than this (ms: 60 a second), this share, as he's waited for in time, not frames;
 *  more while he's gone from his page, a spinner in his place */
const SLOW_FRAME = { over: 16, share: 0.3, gone: 0.5, most: 16 };
/** when the pictures were last stepped, and how long before that (ms; 0 past `STOPPED_MS`: the guide was shut) */
const STOPPED_MS = 500;
let steppedAt = 0;
/** the last few of those times, and the shortest: one frame long for a page's own sake isn't a slow PC, and its share
 *  given to the pictures made the next one long too */
const lastSteps = [0, 0, 0];
let sinceStep = 0;
/** the pictures' own time in the last frame (ms) */
let picturesLast = 0;

/** a picture's draw (its two passes, some 4 ms of a frame on the lent laptop) waits while the kit is still making
 *  a page or the last frame left less than this (ms), at most `DRAW_WAIT_MOST` frames: drawn in a frame of a page
 *  being made, the foes clicked through one a frame held 6 frames at 7 to 9.6 ms (`lab guidewalk`'s rapid clicks) */
const DRAW_ROOM_MS = 4;
const DRAW_WAIT_MOST = 60;
/** Give a click's page its first two frames. Waiting six for a quiet frame on a busy PC added another
 *  tenth of a second to a change of weapon, sometimes twice if the previous picture hadn't drawn yet. */
const HERO_DRAW_WAIT_MOST = 2;

/** Whether a picture's draw waits this frame: the guide open, a page still being made or the last frame busy. */
function drawWaits(m: Making): boolean {
  const visible = heroWaited() || tabWaited(m.id);
  if (!guideShown() || (m.waited ?? 0) >= (visible ? HERO_DRAW_WAIT_MOST : DRAW_WAIT_MOST)) return false;
  const busy = stillMaking() || OPEN_FRAME_MS - lastFrameMs() < DRAW_ROOM_MS;
  if (busy) m.waited = (m.waited ?? 0) + 1;
  return busy;
}

/** Whether a picture's draw waits for the page being made: no other is begun ahead of a click till it's drawn. */
export const drawHeld = (): boolean => (making[0]?.waited ?? 0) > 0;

/** Whether the guide is open (its pictures' draws are its frames' then). */
const guideShown = (): boolean => document.getElementById('guide')?.classList.contains('hidden') === false;

/** What the last frame left of the guide's frame for the pictures (ms), between `LEAST_MS` and `WHILE_OPEN`'s. */
function picturesShare(): number {
  const room = OPEN_FRAME_MS - (lastFrameMs() - picturesLast);
  const hero = heroWaited();
  const visible = hero || tabWaited(pending[0]);
  if (visible && sinceStep > SLOW_FRAME.over) {
    return Math.min(SLOW_FRAME.most, sinceStep * (hero && own && !standIn(own) ? SLOW_FRAME.gone : SLOW_FRAME.share));
  }
  // Once the page is painted, use the whole hero budget to settle the requested pose. A busy
  // previous frame otherwise halves the budget for every step of a weapon switch.
  if (hero && !stillMaking()) return HERO_WAITED.most;
  const { least, most } = visible ? HERO_WAITED : { least: LEAST_MS, most: WHILE_OPEN.ms };
  return Math.min(most, Math.max(least, room));
}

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

/** when each picture's compile was done, when its draw was sent to the card and the card had done it, and when it was
 *  drawn into its canvas (by `perfClock`), for a harness (`lab guide`) */
export const portraitTimes = new Map<Who, { compiled: number; sent: number; onCard: number; drawn: number }>();
/** Every picture the guide shows: the foes', the bosses' and the heroes'. */
function guides(): Who[] {
  const foes = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => !ENEMIES[id].dummy && !ENEMIES[id].questOnly);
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

/** A canvas holding what `from` shows, at the pictures' size or a large one's own. */
function copied(from: CanvasImageSource, width = SIZE, height = SIZE): HTMLCanvasElement {
  const pic = document.createElement('canvas');
  pic.width = width;
  pic.height = height;
  pic.getContext('2d', { willReadFrequently: true })?.drawImage(from, 0, 0, width, height);
  return pic;
}

/** `id`'s picture, as it's made behind the lobby (or at once if it is); null where none can be made. */
export function portrait(id: Who, forGuide = false): Promise<HTMLCanvasElement | null> {
  const have = made.get(id);
  if (have || failed) return Promise.resolve(have ?? null);
  if (forGuide) startPortraits();
  else startAlone(id);
  return new Promise((done) => waiting.set(id, [...(waiting.get(id) ?? []), done]));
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
  keptRead ??= kept<Who>((id) => !isHeroArt(id) && !id.startsWith('hero:'), (id, picture) => {
    if (made.has(id)) return;
    if (!isFolk(id)) { settle(id, copied(picture)); return; }
    if (picture.width !== SIZE * poses.length) return;
    const photos = poses.map((_, i) => {
      const pic = document.createElement('canvas');
      pic.width = pic.height = SIZE;
      pic.getContext('2d', { willReadFrequently: true })?.drawImage(picture, -i * SIZE, 0);
      return pic;
    });
    speakingPhotos.set(id, photos);
    settle(id, photos[0]);
  });
  return keptRead;
}

/** `id`'s picture made before the others (a page showing it opened), the build behind the lobby moved to the front. */
export function hurryPortrait(id: Who): void {
  own = made.has(id) ? null : id;
  if (!own && isHeroArt(id)) lastShown.set(heroIn(id)!, id);
  const at = pending.indexOf(id);
  if (at > 0) { pending.splice(at, 1); pending.unshift(id); }
  buildFirst(JOB);
}

/** the page's own picture while it's being made: no other picture's compile is started until it's drawn (started
 *  beside it, theirs ran on the card ahead of its draw, and the Twins' pages showed theirs 200 to 330 ms after
 *  their compiles, `lab guide`) */
let own: Who | null = null;
/** Whether the open page waits for its hero. */
const heroWaited = (): boolean => own !== null && isHeroArt(own);
/** The small faces are visible the whole time Heroes is open. Elsewhere they can use spare frames. */
let tabsShown = false;
const tabWaited = (id?: Who): boolean => tabsShown && !!id?.startsWith('hero:');

/** each hero's large picture last shown: he stands in his scene as he was till the way clicked is made, and it's the
 *  one kept of his as the guide closes */
const lastShown = new Map<string, HeroArt>();
/** What stands in for a hero's large picture still to be made: himself as last shown; none where he hasn't been. */
export const standIn = (id: Who): HeroArt | null => {
  const last = lastShown.get(heroIn(id) ?? '');
  return last && made.has(last) ? last : null;
};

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
  if (held) return stepFigures();
  // (all of them once the guide is opened; while the talk's card waits for his picture, his alone, already queued)
  if (all) startPortraits();
  const began = perfClock.now();
  lastSteps.shift();
  lastSteps.push(began - steppedAt > STOPPED_MS ? 0 : began - steppedAt);
  sinceStep = Math.min(...lastSteps);
  steppedAt = began;
  buildOnly(JOB, { ms: picturesShare(), most: WHILE_OPEN.most });
  picturesLast = perfClock.now() - began;
  if (all) stepFigures();
}

/** Hold model builds while the Guide opens. The already prepared heads need only a single sheet. */
let held = false;

/** A Hall picture is personal to this save and look. Keep it only here, never under a class's shared storage key. */
const photographed = new Map<Who, string>();
/** Distinguish the kit's cached tab paints when the player picks another look. */
export const portraitLook = (id: Who): string => photographed.get(id) ?? '';
let sitting: Sitter[] = [];

/** Take one picture of the ready heroes during layout. Never hold the page for a shader or for the readback. */
function drawFaces(width: number, height: number, grade: Grade): void {
  const group = sitting;
  if (!group.length) return;
  try {
    const sheet = piece('Hall faces: staged', () => faceSheet(group));
    const drawn = piece('Hall faces: drawn', () => drawnNow(sheet, width, height, grade));
    if (!drawn) { sitting = []; return; }
    void drawn.then((picture) => {
      if (sitting !== group) return;
      group.forEach(({ id, look }, i) => {
        const pic = faceAt(picture, i);
        photographed.set(id, look);
        pending = pending.filter((who) => who !== id);
        const at = perfClock.now();
        portraitTimes.set(id, { compiled: at, sent: at, onCard: at, drawn: at });
        settle(id, pic);
      });
    }).catch((err) => console.warn('guide: no Hall portraits', err)).finally(() => {
      if (sitting === group) sitting = [];
    });
  } catch (err) {
    sitting = [];
    console.warn('guide: no Hall portraits', err);
  }
}

/** The pictures' making held as the guide opens, and let go on once it's in sight: a first piece and the engine's draw
 *  of the first picture's meshes were 40 ms of the opening (`lab guide`, #973), the guide out of sight till its page
 *  is whole. */
export function holdPortraits(hold: boolean): void {
  held = hold;
  if (!hold || portraitPlant.notWhileOpen) return;
  sitting = [];
  for (const cls of CLASS_IDS) {
    const id = `hero:${cls}` as const;
    if (photographed.get(id) !== tabLook(cls)) {
      made.delete(id);
      photographed.delete(id);
    }
    if (made.has(id) || id === portraitPlant.failNext || id === staging || making.some((m) => m.id === id)) continue;
    const ready = sitter(cls);
    if (ready && !sceneApart.take) sitting.push(ready);
  }
  if (sitting.length) sceneApart.take = drawFaces;
}

/** what the open page shows, or shows next: made before the others, once those kept from an earlier visit are read */
let wanted: Who[] = [];

/** `ids`' pictures made before the others, in their order (the entries the guide's list shows; a hero's page's his
 *  every way, asked for here alone: `askPictures` in turning.ts). */
export function hurryPortraits(ids: Who[], heroes = false): void {
  if (heroes && !tabsShown) void readKept().then(() => {
    // A ready tab no longer means the large illustration's starter outfit is ready.
    if (tabsShown) for (const cls of CLASS_IDS) {
      if (!lastShown.has(cls) || !made.has(`hero:${cls}`)) prepareStarterOutfit(cls);
    }
  });
  tabsShown = heroes;
  wanted = [...new Set(ids)];
  wantedFirst();
}

/** The pictures wanted put before the others still to make. */
function wantedFirst(): void {
  const first = wanted.filter((id) => !made.has(id) && (isHeroArt(id) || pending.includes(id)));
  if (!first.length) return;
  pending = [...first, ...pending.filter((id) => !first.includes(id))];
  requeue();
  buildFirst(JOB);
}

/** A harness's: every picture forgotten, to be made again as on a first visit (`lab guide`). */
export function forgetPortraits(): void {
  clearFigures();
  // (the guide's alone: the scholar's is his talk's card's, made as it asks for it)
  for (const id of [...guides(), ...[...made.keys()].filter(isHeroArt)]) made.delete(id);
  lastShown.clear();
  portraitTimes.clear();
  pending = [];
  letGoIdle();
  pending = guides();
  started = true;
  requeue();
}

/** The pictures still to make, the next first (a harness's: `lab guidewalk --heroes`). */
export const portraitsPending = (): readonly Who[] => pending;

/** Each hero built for his pictures let go once none of his is left to make. */
const letGoIdle = (): void =>
  letGoBodies([...pending, ...making.map((picture) => picture.id), ...(staging ? [staging] : [])].map(heroIn));

/** Drop the guide's backlog. Let the current picture finish, as well as any requested by other screens. */
export function stopGuidePortraits(): void {
  clearFigures();
  started = false;
  if (sceneApart.take === drawFaces) sceneApart.take = null;
  sitting = [];
  tabsShown = false;
  const keep = (id: Who) => separate.has(id) || id === staging || making.some((picture) => picture.id === id);
  pending = pending.filter(keep);
  // A first opening may still be waiting for the cache, before any pictures have been queued.
  for (const id of waiting.keys()) if (!keep(id)) settle(id, null);
  if (own && !pending.includes(own)) own = null;
  wanted = [];
  // (the heroes' large pictures are some 15 MB together: closed, one a hero is kept, as his page opens on it)
  const last = [...lastShown.values()];
  for (const id of [...made.keys()]) if (isHeroArt(id) && !last.includes(id)) made.delete(id);
  letGoIdle();
}

/** Read the cache once. Each opening resumes the pictures still missing. */
export function startPortraits(): void {
  if (started || failed) return;
  started = true;
  void readKept().then(() => {
    if (!started) return;
    for (const id of everyone()) if (!made.has(id) && !pending.includes(id)) pending.push(id);
    wantedFirst();
    requeue();
  });
}

/** A picture made: kept, and given to whoever waits for it. */
function settle(id: Who, pic: HTMLCanvasElement | null): void {
  separate.delete(id);
  if (pic) made.set(id, pic);
  if (own === id) {
    own = null;
    if (pic && isHeroArt(id)) lastShown.set(heroIn(id)!, id);
  }
  for (const done of waiting.get(id) ?? []) done(pic);
  waiting.delete(id);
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
  pending = pending.filter((who) => who !== m.id);
  try {
    m.scene.remove(m.root);
    // (a hero stands for his next picture: `letGoIdle`)
    if (heroIn(m.id)) letGoIdle();
    else disposeFurnitureModel(m.root);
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

/** how the browser's store keeps a small picture, and a hero's large one */
const SMALL_AS = { type: 'image/png', quality: undefined };
const LARGE_AS = { type: 'image/webp', quality: 0.92 };

/** A hero's large picture this build kept on an earlier visit, read as it's wanted and not with the small ones as the
 *  guide opens; null where there's none. */
function* readBack(id: HeroArt): Generator<BuildStep, HTMLCanvasElement | null, undefined> {
  if (!CACHE.on) return null;
  let picture: ImageBitmap | null | undefined;
  const read = keptOne(id).then((found) => { picture = found; });
  while (picture === undefined) yield read;
  if (!picture) return null;
  const own = copied(picture, picture.width, picture.height);
  picture.close();
  return own;
}

/** `next` built and staged, unless the open page comes to wait for another hero's picture before it's done (null: left
 *  to make): one built ahead kept a way clicked waiting for a whole hero. */
function* stagedUnlessWanted(next: Who): Generator<BuildStep, Making | null, undefined> {
  const steps = stagedSteps(next);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    yield;
    if (heroIn(next) && own !== next && heroWaited() && pending[0] === own) return null;
  }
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
    // (kept for a later visit, encoded off the page's thread: nothing waits on it; a hero's large one smaller, as each
    // is a megabyte as a PNG)
    if (CACHE.on && !portraitPlant.allAtOnce && !m.id.startsWith('hero:')) {
      const { type, quality } = isHeroArt(m.id) ? LARGE_AS : SMALL_AS;
      cache.toBlob((blob) => { if (blob) keep(m.id, blob); }, type, quality);
    }
    finished(m, pic);
  }, (err) => {
    console.warn(`guide: no portrait of ${m.id}`, err);
    finished(m, null);
  }).finally(requeue);
}

/**
 * The pictures made, one at a time, a piece a frame: its model built and staged, then drawn by the engine in the
 * frames after (`drawApart`, two draws in a frame's own task: against black and white, for its alpha). three's WebGL
 * renderer drew them before (#973), its compile asked for, its textures and buffers sent and its draw fenced; the
 * engine's pipelines compile aside, and the picture is drawn again till none of its draws is left out.
 */
function* steps(): Generator<BuildStep, void, undefined> {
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
    if (sitting.some((s) => s.id === next)) { yield; continue; }
    staging = next;
    try {
      const back = isHeroArt(next) ? yield* readBack(next) : null;
      if (back) {
        pending = pending.filter((who) => who !== next);
        settle(next, back);
        continue;
      }
      const m = yield* stagedUnlessWanted(next);
      if (!m) continue;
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
