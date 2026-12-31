// `lab ui`'s `fullPromptLoading`: the prompt back to the window over the loading screen, where the page paints it
// itself (`src/ui/toastSheet.ts`), beside the same prompt as the engine draws it over the game. From play: "full screen
// dialog looks odd": the page's copy of its badge was a glow alone, a brown smudge with no rim and no sign. The two
// badges are read off the screen and held to the same share of gold (the rim and the sign). Its canary takes the
// page's badge back to that glow.
import * as autoFull from '../../../src/ui/autoFullScreen';
import { closeLoading, openLoading } from './uiStates/loading';
import { boxOf, type Clip, type Lab, type Pictured } from './lab';
import type { Found, Planted } from './uiKit';

/** the problem the canary must raise */
export const BADGE_CANARY: Planted = { name: 'its badge is not the engine\'s', what: 'the badge a glow alone' };
/** how bright a pixel of the badge's gold is (its red, of 255: the bed under it reaches 122) */
const GOLD = 170;
/** how far apart the two badges' shares of gold may be, as a share of the engine's (the page's edges are smoothed by
 *  the browser, the engine's by its own sampling) */
const GOLD_OFF = 0.3;
/** css px pictured round the prompt */
const ROUND = 14;
/** frames for the engine to draw the prompt */
const DRAWN_FRAMES = 12;

const prompt = (): HTMLElement => document.getElementById('full-prompt')!;
const badgeOf = (card: HTMLElement): HTMLElement => card.querySelector<HTMLElement>('.pop-badge')!;
/** the prompt over the loading screen and over the game, as last checked */
let pictures: Pictured[] = [];

/** The prompt shown as the game shows it (a commit whose `showPrompt` is its own alone: its element unhidden). */
function show(): void {
  const { showPrompt } = autoFull as { showPrompt?: () => void };
  if (showPrompt) showPrompt();
  else prompt().classList.remove('hidden');
}

/** `box` with `round` css px about it, as whole pixels. */
function clipRound(box: DOMRect, round: number): Clip {
  const x = Math.max(0, Math.floor(box.left - round));
  const y = Math.max(0, Math.floor(box.top - round));
  return { x, y, width: Math.ceil(box.right + round) - x, height: Math.ceil(box.bottom + round) - y };
}

/** The share of `badge`'s box that is gold in `picture`, which shows `clip` of the page. */
async function goldIn(picture: Pictured, clip: Clip, badge: DOMRect): Promise<number> {
  const image = new Image();
  image.src = picture.tiles[0].png;
  await image.decode();
  const ratio = image.width / clip.width;
  const side = Math.round(badge.width * ratio);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, -(badge.left - clip.x) * ratio, -(badge.top - clip.y) * ratio);
  const { data } = context.getImageData(0, 0, side, side);
  let gold = 0;
  for (let at = 0; at < data.length; at += 4) {
    if (data[at] > GOLD) gold++;
  }
  return gold / (side * side);
}

/** The prompt pictured over the loading screen, painted by the page, and how much of its badge is gold. */
async function overLoading(lab: Lab, canary: boolean): Promise<number> {
  await openLoading();
  try {
    show();
    // (the page's to paint, as it is until the loading screen has left: no frame of the game's runs meanwhile)
    prompt().classList.remove('kit-mirror');
    if (canary) badgeOf(prompt()).style.background = 'radial-gradient(circle at 50% 60%, #7a3f12, #1a0d05 65%)';
    const clip = clipRound(prompt().getBoundingClientRect(), ROUND);
    const picture = await lab.screenNow('the prompt over the loading screen', [], clip);
    pictures.push(picture);
    return await goldIn(picture, clip, badgeOf(prompt()).getBoundingClientRect());
  } finally {
    prompt().classList.add('kit-mirror');
    closeLoading();
  }
}

/** The prompt pictured over the game, drawn by the engine, and how much of its badge is gold. */
async function overGame(lab: Lab): Promise<number> {
  show();
  await lab.step(DRAWN_FRAMES);
  const clip = clipRound(boxOf(prompt()), ROUND);
  const picture = await lab.screen('the prompt over the game', [], clip);
  pictures.push(picture);
  return goldIn(picture, clip, boxOf(badgeOf(prompt())));
}

/** The prompt's badge over the loading screen held to the one the engine draws. */
export async function promptLoadingChecked(lab: Lab, canary: boolean): Promise<Found> {
  pictures = [];
  const page = await overLoading(lab, canary);
  const engine = await overGame(lab);
  const said =
    `gold over ${(page * 100).toFixed(1)}% of it over the loading screen, ${(engine * 100).toFixed(1)}% over ` +
    'the game';
  const problems: string[] = [];
  if (engine < 0.05) problems.push(`fullPromptLoading: the engine's own badge shows no gold: ${said}`);
  if (Math.abs(page - engine) > engine * GOLD_OFF) {
    problems.push(`fullPromptLoading: ${BADGE_CANARY.name}: ${said}`);
  }
  return { lines: [`  the badge: ${said}`], problems };
}

/** Collect views of the fullscreen prompt over loading. */
export const promptPictures = (): Pictured[] => pictures;

/** The prompt put away, its badge's planted look taken off. */
export function closePromptLoading(): void {
  autoFull.hidePrompt();
  badgeOf(prompt()).style.removeProperty('background');
}
