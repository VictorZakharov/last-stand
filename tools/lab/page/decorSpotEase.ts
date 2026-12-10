// `lab decor --ease`: the display spot's card left and stepped from spot to spot, smoothly (from Victor's review of
// #1321: "cancelling out of curio placement view is abrupt and not pleasant. Same with moving between curios"). With
// motion let run (the lab's pages ask for reduced motion), the camera is read every frame through a step to the next
// spot and through the card's close, by the keyboard (D, Escape) and by a finger (the ▶ and the × tapped): the camera
// and a point ahead of it along its look must go the whole way without a jump or a lurch (`flightSmooth.ts`), the card
// must fade out rather than go at once, and the hero must come back in rather than stand there at once; under reduced
// motion the close is a cut, card and hero at once. Its canary
// has every move and close a cut (`SPOT_EASE.snaps`: as reduced motion has them), which every reading must catch.
// Then a film strip of each, a few frames apart, for the PR's before and after.
import { boxOf, type Lab, type PagePoint, type Pictured } from './lab';
import { G } from '../../../src/state';
import type { SpotId } from '../../../src/data/decor';
import { goUse, villageObject } from '../../../src/game/village';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { drawnOpacity, drawnSeen } from '../../../src/ui/kit/press';
// (by its module whole: an A/B against a commit before the ease copies this module into its tree, where `SPOT_EASE`
// isn't, and a named import of an export it hasn't got stops the page loading)
import * as spotSheet from '../../../src/ui/screens/curioSpot/curioSpotSheet';
import { Vec3 } from './sceneApi.ts';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';
import { roughness, smoothness, type Point3 } from './flightSmooth';

/** the spot opened (the mantel's last), and the most frames his walk to it may take */
const SPOT: SpotId = 'mantel-3';
const WALK_MOST = 900;
/** frames the camera is given to come to its shot, and frames read through a move or a close (about 1.5 s) */
const SETTLED = 120;
const READ_FRAMES = 90;
/** how far ahead of the camera along its look the second point is (m): a turn moves it */
const AHEAD = 2;
/** the least way a move or a close must take the camera (m): less, and nothing was read */
const WAY_LEAST = 0.2;
/** the card's opacity in the first frame of its close: at least this, or it went at once */
const CARD_STAYS = 0.5;
/** the hero's dissolve in the first frame of the close: at least this, or he stood there at once */
const HERO_COMES = 0.5;
/** the least share of its way a cut goes in its one frame (the views' own follow may move it on a little after) */
const CUT_LEAST = 0.8;
/** frames apart in a film strip, and the frames pictured */
const STRIP_EVERY = 5;
const STRIP_FRAMES = 6;

/** What the canary was caught by. */
interface EaseCanaries { move: boolean; close: boolean; card: boolean; hero: boolean }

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

/** One frame stepped and read: the camera's points, the card's opacity as drawn, the hero's dissolve and whether he
 *  shows. */
interface FrameRead { camera: Point3; ahead: Point3; card: number; dissolve: number; hero: boolean }

/** Frames read from now on, the first before `act` (at rest), `act` started on the next. */
async function readThrough(lab: Lab, act: () => Promise<void> | void, keys: string[] = []): Promise<FrameRead[]> {
  const read = (): FrameRead => {
    const [camera, ahead] = cameraPoints();
    const shown = drawnSeen(card()) ? drawnOpacity(card()) : 0;
    return { camera, ahead, card: shown, dissolve: dissolveOf(), hero: G.player.obj.visible };
  };
  const frames = [read()];
  await act();
  await lab.step(1, () => ({ keys }));
  frames.push(read());
  for (let i = 1; i < READ_FRAMES; i++) {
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

/** The card's spot opened by a use from the room's middle, the camera let come to its shot. */
async function opened(lab: Lab): Promise<boolean> {
  await standAt(lab, 0, 1.2, Math.PI, 'top');
  goUse(villageObject(`curioSpot-${SPOT}`)!);
  const came = await lab.until(() => curioSpotShown() === SPOT, WALK_MOST, '').then(() => true, () => false);
  await lab.step(SETTLED);
  return came;
}

/** A step to the next spot and the close read, by the keyboard or by a finger; the problems each found. */
async function wayRead(lab: Lab, f: Findings, touch: boolean): Promise<{ move: string[]; close: string[];
  card: string[]; hero: string[] }> {
  const by = touch ? 'by a finger' : 'by the keyboard';
  const found = { move: [] as string[], close: [] as string[], card: [] as string[], hero: [] as string[] };
  if (!await opened(lab)) {
    found.move.push(`the spot's card never opened at ${SPOT} (${by})`);
    return found;
  }
  const next = card().querySelector('.cs-next')!;
  const moving = touch ? await readThrough(lab, () => lab.tap(centre(next))) : await readThrough(lab, () => {}, ['d']);
  found.move = cameraRead(f, `a step to the next spot ${by}`, moving);
  await lab.step(SETTLED);
  const close = card().querySelector('.cs-x')!;
  const closing = touch ? await readThrough(lab, () => lab.tap(centre(close)))
    : await readThrough(lab, () => {}, ['escape']);
  found.close = cameraRead(f, `the card's close ${by}`, closing);
  const first = closing[1]!;
  const gone = closing.findIndex((frame, i) => i > 0 && frame.card <= 0);
  f.lines.push(`the card's close ${by}: its opacity ${first.card.toFixed(2)} in the first frame, gone by frame `
    + `${gone}; the hero shown ${first.hero}, his dissolve ${first.dissolve.toFixed(2)} in the first frame, `
    + `${closing[closing.length - 1]!.dissolve.toFixed(2)} at the end`);
  if (first.card < CARD_STAYS) found.card.push(`the card's close ${by}: the card went at once`);
  if (gone < 0) found.card.push(`the card's close ${by}: the card never went`);
  if (!first.hero) found.hero.push(`the card's close ${by}: the hero wasn't shown again`);
  else if (first.dissolve < HERO_COMES) found.hero.push(`the card's close ${by}: the hero stood there at once`);
  if (closing[closing.length - 1]!.dissolve > 0) found.hero.push(`the card's close ${by}: the hero never came back`);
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
  f.lines.push(`the card's close under reduced motion: the camera's longest frame ${(moved.longest * 100).toFixed(0)}% `
    + `of its way, the card's opacity ${first.card.toFixed(2)} and the hero's dissolve ${first.dissolve.toFixed(2)} `
    + 'in the first frame');
  if (moved.longest < CUT_LEAST) f.problems.push('the close under reduced motion glides: it should cut');
  if (first.card > 0 || first.dissolve > 0) f.problems.push('the close under reduced motion fades: it should cut');
}

/** The canary: every move and close a cut, read by the keyboard, each reading of it caught. */
async function canaryRead(lab: Lab, f: Findings, ease: typeof spotSheet.SPOT_EASE | undefined): Promise<void> {
  if (!ease) {
    f.problems.push('canary: this commit has no eased spots to plant a cut in');
    return;
  }
  ease.snaps = true;
  const found = await wayRead(lab, { lines: [], problems: [], moments: [] }, false);
  ease.snaps = false;
  const caught: EaseCanaries = { move: found.move.length > 0, close: found.close.length > 0,
    card: found.card.length > 0, hero: found.hero.length > 0 };
  const said = (hit: boolean): string => (hit ? 'caught' : 'missed');
  f.lines.push(`canary (every move and close a cut): the move ${said(caught.move)}, the close ${said(caught.close)}, `
    + `the card ${said(caught.card)}, the hero ${said(caught.hero)}`);
  if (!Object.values(caught).every(Boolean)) f.problems.push('canary: a planted cut went unseen');
}

/** Film strips of a step to the next spot and of the close, by the keyboard. */
async function strips(lab: Lab, f: Findings): Promise<void> {
  if (!await opened(lab)) return;
  await strip(lab, f, 'move', () => {}, ['d']);
  await lab.step(SETTLED);
  await strip(lab, f, 'close', () => {}, ['escape']);
}

/** The card stepped and closed, smoothly, by the keyboard and a finger; then its film strips. */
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
    else await strips(lab, f);
  } finally {
    if (ease) ease.snaps = false;
    await lab.reduceMotion(true);
    await lab.step(SETTLE);
  }
}
