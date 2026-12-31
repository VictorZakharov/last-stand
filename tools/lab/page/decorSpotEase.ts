// `lab decor --ease`: the display spot's card left and stepped from spot to spot, smoothly (from Victor's review of
// #1321: "cancelling out of curio placement view is abrupt and not pleasant. Same with moving between curios"). With
// motion let run (the lab's pages ask for reduced motion), the camera is read every frame through a step to the next
// spot and through the card's close, by the keyboard (D, Escape) and by a finger (the ▶ and the × tapped): the camera
// and a point ahead of it along its look must go the whole way without a jump or a lurch (`flightSmooth.ts`), and the
// card must fade out rather than go at once. The hero is read in every frame of each: shown as he is, never brought in
// by his dissolve (a blink's look: Victor's next review, "When moving away from curio placement, character teleports
// back in. Lets not teleport them. Just show them normally"), shown from the close's first frame and never moved.
// Under reduced motion the close is a cut, card and hero at once. Its canaries: every move and close a cut
// (`SPOT_EASE.snaps`: as reduced motion has them), which the camera's and the card's readings must catch; and the
// hero brought back in by his dissolve and stood off for a frame, which his reading must catch each of.
// Then a film strip of each, a few frames apart, for the PR's before and after.
import { boxOf, type Lab, type PagePoint, type Pictured } from './lab';
import { G } from '../../../src/state';
import type { SpotId } from '../../../src/data/decor';
import type { ViewMode } from '../../../src/core/renderer';
import { goUse, villageObject } from '../../../src/game/village';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { drawnOpacity, drawnSeen } from '../../../src/ui/kit/press';
// (by its module whole: an A/B against a commit before the ease copies this module into its tree, where `SPOT_EASE`
// isn't, and a named import of an export it hasn't got stops the page loading)
import * as spotSheet from '../../../src/ui/screens/curioSpot/curioSpotSheet';
import { Vec3 } from './sceneApi.ts';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';
import { roughness, smoothness, type Point3 } from './flightSmooth';
import { filmRead, type FilmReader } from './decorSpotFilm';

/** the spot opened (the mantel's last), and the most frames his walk to it may take */
const SPOT: SpotId = 'mantel-3';
const WALK_MOST = 900;
/** frames the camera is given to come to its shot, and frames read through a move or a close (3 s: a flight that
 *  turns half round takes 2.6 s, `SPOT_EASE.flight.turnMost`; read for 1.8 s, its film was cut off mid-move, and the
 *  stop read as a kick) */
const SETTLED = 200;
const READ_FRAMES = 180;
/** how far ahead of the camera along its look the second point is (m): a turn moves it */
const AHEAD = 2;
/** the least way a move or a close must take the camera (m): less, and nothing was read */
const WAY_LEAST = 0.2;
/** the card's opacity in the first frame of its close: at least this, or it went at once */
const CARD_STAYS = 0.5;
/** the most the hero's body may step in a frame (m) while the card shows or closes: he stands still, so more is a
 *  jump (his ground settling moves him under a millimetre) */
const HERO_STEP_MOST = 0.02;
/** the least share of its way a cut goes in its one frame (the views' own follow may move it on a little after) */
const CUT_LEAST = 0.8;
/** the canaries' plants: how far the hero is stood off for one frame (m), and over how many frames his dissolve is
 *  run back from 1 to none (0.45 s: the fade-in this replaced) */
const PLANT_OFF = 0.5;
const PLANT_FADE_FRAMES = 27;
/** frames apart in a film strip, and the frames pictured (1.2 s: a step's flight on the mantel takes 0.9 s) */
const STRIP_EVERY = 10;
const STRIP_FRAMES = 8;

/** What the canaries were caught by. */
interface EaseCanaries { move: boolean; close: boolean; card: boolean; fade: boolean; jump: boolean }

/** A plant of the hero's canary in a close: his dissolve run back in from 1, or his body stood off for a frame. */
type HeroPlant = 'fade' | 'jump';

const card = (): HTMLElement => document.querySelector<HTMLElement>('#curio-spot .cs-box')!;
const centre = (element: Element): PagePoint => {
  const box = boxOf(element);
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/** The camera and the point ahead of it along its look, as drawn now. */
function cameraPoints(): [Point3, Point3] {
  const camera = G.camera;
  const look = camera.getWorldDirection(new Vec3()).multiplyScalar(AHEAD).add(camera.position);
  const at = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
  return [at, { x: look.x, y: look.y, z: look.z }];
}

/** The hero's dissolve now (1: none of him shown). */
const dissolveOf = (): number => G.player.model.kit.u.uDissolve.value;

/** Where the hero's body stands as drawn. */
function heroAt(): Point3 {
  const at = G.player.obj.position;
  return { x: at.x, y: at.y, z: at.z };
}

/** One frame stepped and read: the camera's points, the card's opacity as drawn, the hero's dissolve, whether he
 *  shows and where his body stands. */
interface FrameRead { camera: Point3; ahead: Point3; card: number; dissolve: number; shown: boolean; hero: Point3 }

/** Done to the page before each frame read through an act (`frame` 0: the act's own), as a canary plants. */
type BeforeFrame = (frame: number) => void;

/** Frames read from now on, the first before `act` (at rest), `act` started on the next. */
async function readThrough(lab: Lab, act: () => Promise<void> | void, keys: string[] = [],
  before: BeforeFrame = () => {}): Promise<FrameRead[]> {
  const read = (): FrameRead => {
    const [camera, ahead] = cameraPoints();
    const shown = drawnSeen(card()) ? drawnOpacity(card()) : 0;
    return { camera, ahead, card: shown, dissolve: dissolveOf(), shown: G.player.obj.visible, hero: heroAt() };
  };
  const frames = [read()];
  await act();
  before(0);
  await lab.step(1, () => ({ keys }));
  frames.push(read());
  for (let i = 1; i < READ_FRAMES; i++) {
    before(i);
    await lab.step(1);
    frames.push(read());
  }
  return frames;
}

/** What's wrong with the camera's way over `frames`, said of `what`. */
function cameraRead(f: Findings, what: string, frames: FrameRead[]): string[] {
  const moved = smoothness(frames.map((frame) => frame.camera));
  const turned = smoothness(frames.map((frame) => frame.ahead));
  const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;
  f.lines.push(`${what}: the camera went ${moved.way.toFixed(2)} m, its longest frame ${percent(moved.longest)}, `
    + `its step changing by ${percent(moved.lurch)} at most; the point ahead went ${turned.way.toFixed(2)} m, `
    + `${percent(turned.longest)} and ${percent(turned.lurch)}`);
  if (Math.max(moved.way, turned.way) < WAY_LEAST) return [`${what}: the camera never moved`];
  return [...roughness(`${what}: the camera`, moved), ...roughness(`${what}: the point ahead`, turned)];
}

/** A move's x, y and z in centimetres, as a line says it. */
const centimetres = (by: Point3): string => [by.x, by.y, by.z].map((v) => (v * 100).toFixed(1)).join(', ') + ' cm';

/** The longest step the hero's body took from one frame to the next over `frames` (m), and the frame it ended on. */
function longestHeroStep(frames: FrameRead[]): { step: number; at: number; by: Point3 } {
  let longest = { step: 0, at: 0, by: { x: 0, y: 0, z: 0 } };
  for (let i = 1; i < frames.length; i++) {
    const [from, to] = [frames[i - 1]!.hero, frames[i]!.hero];
    const step = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const by = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    if (step > longest.step) longest = { step, at: i, by };
  }
  return longest;
}

/** What's wrong with the hero over `frames` of `what` (`closing`: he must be shown from its first frame): brought in
 *  by his dissolve in any frame, not shown again at once, or moved. */
function heroRead(f: Findings, what: string, frames: FrameRead[], closing: boolean): string[] {
  const problems: string[] = [];
  const dissolved = frames.filter((frame) => frame.dissolve > 0).length;
  const jump = longestHeroStep(frames);
  const firstShown = frames.findIndex((frame, i) => i > 0 && frame.shown);
  f.lines.push(`${what}: the hero dissolved in ${dissolved} frames, shown from frame ${firstShown}, his body's `
    + `longest step ${(jump.step * 100).toFixed(1)} cm (frame ${jump.at}: ${centimetres(jump.by)})`);
  if (dissolved > 0) problems.push(`${what}: the hero was brought in by his dissolve, as a blink brings him`);
  if (closing && firstShown !== 1) problems.push(`${what}: the hero wasn't shown again at once`);
  if (jump.step > HERO_STEP_MOST) {
    problems.push(`${what}: the hero's body jumped ${(jump.step * 100).toFixed(0)} cm in frame ${jump.at}`);
  }
  return problems;
}

/** The card's spot opened by a use from the room's middle (in `view`), the camera let come to its shot. */
async function opened(lab: Lab, view: ViewMode = 'top'): Promise<boolean> {
  await standAt(lab, 0, 1.2, Math.PI, view);
  goUse(villageObject(`curioSpot-${SPOT}`)!);
  const came = await lab.until(() => curioSpotShown() === SPOT, WALK_MOST, '').then(() => true, () => false);
  await lab.step(SETTLED);
  return came;
}

/** The canary's plant in a close's frames, put right after its last. */
function planted(plant: HeroPlant | null): BeforeFrame {
  const dissolve = G.player.model.kit.u.uDissolve;
  if (plant === 'fade') return (frame) => {
    dissolve.value = Math.max(0, 1 - frame / PLANT_FADE_FRAMES);
  };
  if (plant === 'jump') return (frame) => {
    if (frame === 0) G.player.pos.x += PLANT_OFF;
    if (frame === 1) G.player.pos.x -= PLANT_OFF;
  };
  return () => {};
}

/** What a step and a close by one way found, a list of problems each. */
interface WayFound { move: string[]; close: string[]; card: string[]; hero: string[] }

/** A step to the next spot and the close read, by the keyboard or by a finger (`plant`: the hero's canary's, in the
 *  close); the problems each found. */
async function wayRead(lab: Lab, f: Findings, touch: boolean, plant: HeroPlant | null = null): Promise<WayFound> {
  const by = touch ? 'by a finger' : 'by the keyboard';
  const found: WayFound = { move: [], close: [], card: [], hero: [] };
  if (!await opened(lab)) {
    found.move.push(`the spot's card never opened at ${SPOT} (${by})`);
    return found;
  }
  const next = card().querySelector('.cs-next')!;
  const moving = touch ? await readThrough(lab, () => lab.tap(centre(next))) : await readThrough(lab, () => {}, ['d']);
  found.move = cameraRead(f, `a step to the next spot ${by}`, moving);
  found.hero.push(...heroRead(f, `a step to the next spot ${by}`, moving, false));
  await lab.step(SETTLED);
  const close = card().querySelector('.cs-x')!;
  const before = planted(plant);
  const closing = touch ? await readThrough(lab, () => lab.tap(centre(close)), [], before)
    : await readThrough(lab, () => {}, ['escape'], before);
  found.close = cameraRead(f, `the card's close ${by}`, closing);
  const first = closing[1]!;
  const gone = closing.findIndex((frame, i) => i > 0 && frame.card <= 0);
  f.lines.push(
    `the card's close ${by}: its opacity ${first.card.toFixed(2)} in the first frame, gone by frame ${gone}`
  );
  if (first.card < CARD_STAYS) found.card.push(`the card's close ${by}: the card went at once`);
  if (gone < 0) found.card.push(`the card's close ${by}: the card never went`);
  found.hero.push(...heroRead(f, `the card's close ${by}`, closing, true));
  return found;
}

/** A film strip of `act`: the screen pictured every few frames from its start. */
async function strip(lab: Lab, f: Findings, name: string, act: () => Promise<void> | void, keys: string[] = []):
  Promise<void> {
  await act();
  await lab.step(1, () => ({ keys }));
  for (let shot = 0; shot < STRIP_FRAMES; shot++) {
    const pictured: Pictured = await lab.screen(`decor-ease-${name}-${shot}`,
      [`${name}, ${shot * STRIP_EVERY + 1} frames in`]);
    f.moments.push(pictured);
    await lab.step(STRIP_EVERY - 1);
  }
}

/** Under reduced motion (the lab's pages' own) the close is a cut, as asked: the camera there in a frame, the card
 *  and the hero at once, nothing eased. */
async function reducedRead(lab: Lab, f: Findings): Promise<void> {
  if (!await opened(lab)) {
    f.problems.push(`the spot's card never opened at ${SPOT} (reduced motion)`);
    return;
  }
  const closing = await readThrough(lab, () => {}, ['escape']);
  const moved = smoothness(closing.map((frame) => frame.camera));
  const first = closing[1]!;
  const longest = (moved.longest * 100).toFixed(0);
  f.lines.push(`the card's close under reduced motion: the camera's longest frame ${longest}% of its way, `
    + `the card's opacity ${first.card.toFixed(2)} and the hero's dissolve ${first.dissolve.toFixed(2)} `
    + 'in the first frame');
  if (moved.longest < CUT_LEAST) f.problems.push('the close under reduced motion glides: it should cut');
  if (first.card > 0 || first.dissolve > 0) f.problems.push('the close under reduced motion fades: it should cut');
  f.problems.push(...heroRead(f, 'the card\'s close under reduced motion', closing, true));
}

/** The canaries, read by the keyboard: every move and close a cut, then the hero's two plants, each caught. */
async function canaryRead(lab: Lab, f: Findings, ease: typeof spotSheet.SPOT_EASE | undefined): Promise<void> {
  if (!ease) {
    f.problems.push('canary: this commit has no eased spots to plant a cut in');
    return;
  }
  const quiet = (): Findings => ({ lines: [], problems: [], moments: [] });
  ease.snaps = true;
  const cut = await wayRead(lab, quiet(), false);
  ease.snaps = false;
  const fade = await wayRead(lab, quiet(), false, 'fade');
  G.player.model.kit.u.uDissolve.value = 0;
  const jump = await wayRead(lab, quiet(), false, 'jump');
  const caught: EaseCanaries = { move: cut.move.length > 0, close: cut.close.length > 0, card: cut.card.length > 0,
    fade: fade.hero.length > 0, jump: jump.hero.length > 0 };
  const said = (hit: boolean): string => (hit ? 'caught' : 'missed');
  f.lines.push(`canary (every move and close a cut): the move ${said(caught.move)}, the close ${said(caught.close)}, `
    + `the card ${said(caught.card)}; the hero brought in by his dissolve ${said(caught.fade)}, stood off a frame `
    + said(caught.jump));
  if (!Object.values(caught).every(Boolean)) f.problems.push('canary: a planted fault went unseen');
}

/** Film strips of a step to the next spot and of the close, by the keyboard. */
async function strips(lab: Lab, f: Findings): Promise<void> {
  if (!await opened(lab)) return;
  await strip(lab, f, 'move', () => {}, ['d']);
  await lab.step(SETTLED);
  await strip(lab, f, 'close', () => {}, ['escape']);
}

/** What the film's read is handed: the card opened at `SPOT`, frames read through an act, the camera settled. */
const FILM: FilmReader = {
  spot: SPOT,
  // (over the shoulder, where the close ends in the room: from above it ends over the roof, through the house)
  opened: (lab) => opened(lab, 'third'),
  read: async (lab, act, keys) => readThrough(lab, act, keys),
  settle: async (lab) => {
    await lab.step(SETTLED);
  },
};

/** The card stepped and closed, smoothly, by the keyboard and a finger, and round every spot as a film's camera; then
 *  its film strips. */
export async function easeRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const ease = spotSheet.SPOT_EASE;
  await goInto(lab, 'home');
  await reducedRead(lab, f);
  await lab.reduceMotion(false);
  try {
    const keys = await wayRead(lab, f, false);
    const touch = await wayRead(lab, f, true);
    f.problems.push(...keys.move, ...keys.close, ...keys.card, ...keys.hero);
    f.problems.push(...touch.move, ...touch.close, ...touch.card, ...touch.hero);
    if (canary) await canaryRead(lab, f, ease);
    await filmRead(lab, f, FILM, canary);
    if (!canary) await strips(lab, f);
  } finally {
    if (ease) ease.snaps = false;
    G.player.model.kit.u.uDissolve.value = 0;
    await lab.reduceMotion(true);
    await lab.step(SETTLE);
  }
}
