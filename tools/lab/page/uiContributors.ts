// tools/lab ui `contributors` and `contributorsTouch`: the village's
// contributors' board (src/data/places/contributors.ts)
// inspected as a player does it, stood at its stand and E pressed (on touch, the page in touch mode first), its window
// (src/ui/screens/contributors/) checked at each screen size: within the window, a card for every contributor in
// data/contributors.ts, each card's links opened in a new tab with rel="noopener noreferrer" to an https address, and
// every link and the Close button the element at its middle once scrolled to; on touch each a finger's height. Its
// pictures are the board as the player walks up to it, and the window. Every face shows its picture, which the lab
// answers in GitHub's place (node/avatars.mjs). Its canaries: the box twice the window's height, a link's rel taken
// off, and a face's picture one that can't be read, each of which must be found.
import { Vec3 } from './sceneApi.ts';
import { BOARD } from '../../../src/data/places/contributors';
import { CONTRIBUTORS } from '../../../src/data/contributors';
import { VILLAGE_OBJECTS } from '../../../src/data/village';
import { contributorsOpen, showContributors } from '../../../src/ui/screens/contributors/contributors';
import { boxOf, elementUnder, realWait, revealOf } from './lab';
import { scrollToTop } from '../../../src/ui/kit/drawn';
import type { Lab, Pictured } from './lab';
import { plantLayout } from './kitPlant';
import { standAt, standBack } from './uiKit';
import type { Found, Planted } from './uiKit';
import { touchMode } from './uiTouch';

/** the canaries' problems, and what each plants */
export const BOX_CANARY: Planted = {
  name: 'the contributors\' window leaves the window',
  what: 'the box twice the window\'s height',
};
/** Planted fault in the contributor link attributes. */
export const REL_CANARY: Planted = {
  name: 'opens without rel="noopener noreferrer"',
  what: 'the first link\'s rel taken off',
};
/** Planted fault in the contributor portrait. */
export const FACE_CANARY: Planted = {
  name: 'shows no picture',
  what: 'the first face\'s picture made one that can\'t be read',
};

/** how long the faces' pictures may take to come, of the browser's own time (ms: the lab answers them,
 *  node/avatars.mjs), and how often they're looked at meanwhile */
const FACES_WAIT_MS = 5000;
const FACES_LOOK_MS = 50;

/** the least height of a link or a button on touch (css px): a finger's, as `_contributors.scss` sizes them */
const FINGER_PX = 40;
/** how far off the board its close-ups are taken (m), the height they look at, and where he stands meanwhile */
const BOARD_SEEN_FROM = 4;
const BOARD_SEEN_WIDE = 9;
const BOARD_MIDDLE = 1.5;
const HERO_OUT_OF_SHOT = 12;
/** how far round from square on its slanted close-ups are taken (rad, either side): as a player walking past sees it */
const SLANT = 1.15;
/** frames for the window to open after E, and to settle */
const OPEN_FRAMES = 6;
/** how far from the board the hero stands for its picture (m), and how high the camera looks over his shoulder */
const LOOK_BACK = 4.5;

/** the board's object, as the village lists it */
function boardObject() {
  const found = VILLAGE_OBJECTS.find((o) => o.id === 'contributors');
  if (!found) throw new Error('lab: contributors: the village has no contributors\' board');
  return found;
}

/** The facing (rad about y) from (x, z) toward the board. */
const towardBoard = (x: number, z: number): number => Math.atan2(BOARD.x - x, BOARD.z - z);

/** The window opened as a player opens it: stood at the board's stand facing it, E pressed. */
export async function openContributors(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  const [x, z] = boardObject().stand;
  await standAt(lab, [x, z], towardBoard(x, z));
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.until(contributorsOpen, OPEN_FRAMES * 5, 'the contributors\' window never opened by E at its stand');
  await lab.step(OPEN_FRAMES);
}

/** The window put away, the hero back where he stood. */
export async function closeContributors(lab: Lab): Promise<void> {
  showContributors(false);
  await standBack(lab);
}

/** Whether `r` lies wholly within `round` (the window, by default), a pixel's slack. */
function within(r: DOMRect, round?: DOMRect): boolean {
  const into = round ?? new DOMRect(0, 0, innerWidth, innerHeight);
  return r.width > 0 && r.left >= into.left - 1 && r.top >= into.top - 1 && r.right <= into.right + 1
    && r.bottom <= into.bottom + 1;
}

/** The problems of a link opened from the window: a new tab, no opener, no referrer, an https address. */
function linkProblems(state: string, link: HTMLAnchorElement): string[] {
  const problems: string[] = [];
  const rel = (link.rel || '').split(/\s+/);
  const name = `${link.textContent || link.title} (${link.href})`;
  if (link.target !== '_blank') problems.push(`${state}: the link ${name} doesn't open a new tab`);
  if (!rel.includes('noopener') || !rel.includes('noreferrer')) {
    problems.push(`${state}: the link ${name} ${REL_CANARY.name}`);
  }
  if (!link.href.startsWith('https://')) problems.push(`${state}: the link ${name} isn't an https address`);
  return problems;
}

/** the frames the kit takes to draw a list scrolled */
const SCROLL_FRAMES = 3;

/** Each control scrolled into its list's view where the engine draws it, then within the box, the element at its
 *  middle, and on touch a finger's height: the problems, and the lowest's height (css px). */
async function controlsReached(lab: Lab, state: string, touch: boolean, box: DOMRect, controls: HTMLElement[]) {
  const problems: string[] = [];
  let lowest = Infinity;
  for (const control of controls) {
    revealOf(control);
    await lab.step(SCROLL_FRAMES);
    const r = boxOf(control);
    const name = control.textContent?.trim() || control.getAttribute('aria-label') || '';
    lowest = Math.min(lowest, r.height);
    if (!within(r, box)) problems.push(`${state}: "${name}" lies outside the box`);
    else if (elementUnder(r.left + r.width / 2, r.top + r.height / 2)?.closest('a, button') !== control) {
      problems.push(`${state}: "${name}" isn't the element at its middle`);
    }
    if (touch && r.height < FINGER_PX)
      problems.push(`${state}: "${name}" is ${r.height.toFixed(0)} css px tall (${FINGER_PX})`);
  }
  return { problems, lowest };
}

/** The window as laid out now: its box, its cards, its links and its Close button. */
async function laidOut(lab: Lab, state: string, touch: boolean): Promise<Found> {
  const problems: string[] = [];
  const box = boxOf(document.querySelector('#contributors .cb-box')!);
  if (!within(box)) {
    problems.push(`${state}: ${BOX_CANARY.name} (${box.left.toFixed(0)},${box.top.toFixed(0)} to `
      + `${box.right.toFixed(0)},${box.bottom.toFixed(0)})`);
  }
  const cards = [...document.querySelectorAll<HTMLElement>('#contributors .cb-card')];
  const logins = cards.map((card) => card.querySelector('.cb-login')?.textContent ?? '');
  for (const who of CONTRIBUTORS) {
    if (!logins.includes(who.login)) problems.push(`${state}: no card for ${who.login}`);
  }
  const links = [...document.querySelectorAll<HTMLAnchorElement>('#contributors a')];
  for (const link of links) problems.push(...linkProblems(state, link));
  const close = document.querySelector<HTMLElement>('#contributors .cb-close')!;
  const reached = await controlsReached(lab, state, touch, box, [...links, close]);
  problems.push(...reached.problems);
  scrollToTop(document.querySelector('#contributors .cb-list')!);
  await lab.step(SCROLL_FRAMES);
  const lines = [`  the box ${box.width.toFixed(0)}x${box.height.toFixed(0)} css px at ${box.left.toFixed(0)},`
    + `${box.top.toFixed(0)}, ${cards.length} cards, ${links.length} links, the lowest control `
    + `${reached.lowest.toFixed(0)} css px tall`];
  return { lines, problems };
}

/** The faces without their picture, waited for on the browser's time (a picture comes and decodes there). */
async function facesUnpictured(): Promise<HTMLElement[]> {
  const unpictured = () => [...document.querySelectorAll<HTMLElement>('#contributors .cb-face:not(.pictured)')];
  for (let waited = 0; waited < FACES_WAIT_MS && unpictured().length; waited += FACES_LOOK_MS) {
    await realWait(FACES_LOOK_MS);
  }
  return unpictured();
}

/** Each contributor's face showing their picture (the lab's, in GitHub's place: node/avatars.mjs). */
async function facesPictured(state: string): Promise<Found> {
  const faces = document.querySelectorAll('#contributors .cb-face').length;
  const unpictured = await facesUnpictured();
  const lines = [`  ${faces - unpictured.length} of ${faces} faces pictured`];
  const problems = unpictured.map((face) => {
    const login = face.closest('.cb-card')?.querySelector('.cb-login')?.textContent ?? 'a contributor';
    return `${state}: ${login}'s face ${FACE_CANARY.name}`;
  });
  return { lines, problems };
}

/** The first face's picture made one that can't be read, as a refused one is (the board takes it away): read again,
 *  and put back. */
async function unreadFace(state: string): Promise<Found> {
  const face = document.querySelector<HTMLElement>('#contributors .cb-face')!;
  const picture = face.querySelector('img.cb-avatar');
  face.classList.remove('pictured');
  picture?.remove();
  const broken = document.createElement('img');
  broken.addEventListener('error', () => broken.remove(), { once: true });
  broken.src = 'data:image/png;base64,AAAA';
  face.append(broken);
  const found = await facesPictured(state);
  broken.remove();
  if (picture) face.append(picture);
  face.classList.add('pictured');
  return found;
}

/** The window checked; with the canary, again with each plant. */
export async function contributorsShown(state: string, canary: boolean, lab: Lab): Promise<Found> {
  const touch = state.endsWith('Touch');
  const pictured = await facesPictured(state);
  const shown = await laidOut(lab, state, touch);
  const found = { lines: [...pictured.lines, ...shown.lines], problems: [...pictured.problems, ...shown.problems] };
  if (!canary) return found;
  const unread = await unreadFace(state);
  found.problems.push(...unread.problems);
  const box = document.querySelector<HTMLElement>('#contributors .cb-box')!;
  const putBack = await plantLayout(lab, box, { height: innerHeight * 2 });
  const tall = await laidOut(lab, state, false);
  await putBack();
  const link = document.querySelector<HTMLAnchorElement>('#contributors .cb-link')!;
  const rel = link.rel;
  link.rel = '';
  const bare = await laidOut(lab, state, false);
  link.rel = rel;
  return { lines: found.lines, problems: [...found.problems, ...tall.problems, ...bare.problems] };
}

/** The board as the player walks up to it (the window put away), and the window over it. */
export async function contributorsPictures(lab: Lab): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  showContributors(false);
  const [sx, sz] = boardObject().stand;
  const away = Math.hypot(sx - BOARD.x, sz - BOARD.z);
  const x = BOARD.x + ((sx - BOARD.x) / away) * LOOK_BACK, z = BOARD.z + ((sz - BOARD.z) / away) * LOOK_BACK;
  await standAt(lab, [x, z], towardBoard(x, z));
  await lab.step(OPEN_FRAMES);
  shots.push(await lab.screen('contributors-board-top', ['the board from above, its back to the camera']));
  // (its close-ups with him further back, out of the camera's way: their views turn by his facing, `back` looking
  // past him at its face)
  const fx = BOARD.x + ((sx - BOARD.x) / away) * HERO_OUT_OF_SHOT,
    fz = BOARD.z + ((sz - BOARD.z) / away) * HERO_OUT_OF_SHOT;
  await standAt(lab, [fx, fz], towardBoard(fx, fz));
  shots.push(
    lab.picture('contributors-board', ['plan', 'back'], ['the board from above, north up, and its face'], {
      at: new Vec3(BOARD.x, BOARD_MIDDLE, BOARD.z),
      distance: BOARD_SEEN_FROM,
    })
  );
  shots.push(
    lab.picture(
      'contributors-board-wide',
      ['leftHigh', 'rightHigh'],
      ['where it stands, beside the crypt road, from behind either side'],
      { at: new Vec3(BOARD.x, BOARD_MIDDLE, BOARD.z), distance: BOARD_SEEN_WIDE }
    )
  );
  // (from a slant either side: he stands out that way, the close-up looking past him at the board's face)
  for (const side of [-1, 1]) {
    const turn = Math.atan2(sx - BOARD.x, sz - BOARD.z) + side * SLANT;
    const ox = BOARD.x + Math.sin(turn) * HERO_OUT_OF_SHOT;
    const oz = BOARD.z + Math.cos(turn) * HERO_OUT_OF_SHOT;
    await standAt(lab, [ox, oz], towardBoard(ox, oz));
    const label = side < 0 ? 'contributors-board-slant-left' : 'contributors-board-slant-right';
    const note = `the board's face from ${
      Math.round((SLANT * 180) / Math.PI)
    } degrees round, as one walking past sees it`;
    shots.push(lab.picture(label, ['back'], [note],
      { at: new Vec3(BOARD.x, BOARD_MIDDLE, BOARD.z), distance: BOARD_SEEN_FROM }));
  }
  await standAt(lab, [sx, sz], towardBoard(sx, sz));
  showContributors(true);
  await lab.step(OPEN_FRAMES);
  shots.push(await lab.screen('contributors-window', ['the window, opened at the board']));
  return shots;
}
