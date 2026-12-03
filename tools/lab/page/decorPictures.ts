// `lab decor`'s curio pictures in the placement menu's cards (src/ui/curioPicture.ts): every card waited for till its
// picture comes, by frames the game steps as a player's browser would, and each picture looked into for its ink, so a
// card that shows a picture with nothing in it is caught as one with none (from the review of #1076's pictures: on a
// phone five of 22 cards showed only the making's diamond, the pictures made a piece now and then behind the lobby).
// `--canary` swaps one card's picture for a blank one of the same size; it must be seen.
import type { Lab } from './lab';
import type { Findings } from './decorStand';

/** the most frames every card's picture is waited for (the menu asks for them all as it opens, made every frame
 *  while one shown waits: `curiosWaiting`) */
const PICTURES_FRAMES = 2400;
/** the side the pictures are read at (px), and the least share of it a curio's ink must cover */
const READ_PX = 48;
const INKED_LEAST = 0.03;
/** a pixel is ink when its alpha is past this (of 255) */
const INK_ALPHA = 24;

const menu = (): HTMLElement => document.getElementById('curios')!;
const cardImages = (): HTMLImageElement[] => [...menu().querySelectorAll<HTMLImageElement>('.cu-pieces .cu-item img')];

/** The share of image `img` its ink covers (pixels past `INK_ALPHA`), read at `READ_PX` square. */
async function inkOf(img: HTMLImageElement): Promise<number> {
  await img.decode().catch(() => undefined);
  const canvas = document.createElement('canvas');
  canvas.width = READ_PX;
  canvas.height = READ_PX;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(img, 0, 0, READ_PX, READ_PX);
  const { data } = context.getImageData(0, 0, READ_PX, READ_PX);
  let inked = 0;
  for (let at = 3; at < data.length; at += 4) if (data[at] > INK_ALPHA) inked++;
  return inked / (READ_PX * READ_PX);
}

/** A blank picture's source, the canary's plant. */
function blankSource(): string {
  const canvas = document.createElement('canvas');
  canvas.width = READ_PX;
  canvas.height = READ_PX;
  return canvas.toDataURL('image/png');
}

/** Every card waited for till its picture comes, then each picture read for its ink: a card with none, or a picture
 *  with no curio in it, is a problem. Returns the frames waited. */
export async function picturesCome(lab: Lab, f: Findings, canary: boolean): Promise<number> {
  const waiting = (): number => cardImages().filter((img) => !img.getAttribute('src')).length;
  let frames = 0;
  for (; frames < PICTURES_FRAMES && waiting(); frames++) {
    await lab.step(1);
    if (frames % 30 === 0) await window.__labClock.realFrame();
  }
  const images = cardImages();
  const planted = canary ? images.find((img) => img.getAttribute('src')) : undefined;
  const kept = planted?.getAttribute('src') ?? null;
  if (planted) planted.src = blankSource();
  const blank: string[] = [];
  for (const img of images) {
    if (!img.getAttribute('src')) continue;
    const ink = await inkOf(img);
    if (ink < INKED_LEAST) blank.push(`${img.dataset.curio} (${(ink * 100).toFixed(1)}%)`);
  }
  if (planted && kept) planted.src = kept;
  f.lines.push(`the menu's pictures: ${images.length - waiting()} of ${images.length} cards pictured after ${frames} `
    + `frames, ${blank.length} blank`);
  if (waiting()) f.problems.push(`${waiting()} of the curios menu's cards had no picture after ${frames} frames`);
  if (blank.length) f.problems.push(`curios menu cards with a blank picture: ${blank.join(', ')}`);
  return frames;
}

/** Whether the pictures' planted fault was caught. */
export function picturesCanaries(f: Findings): Record<string, boolean> {
  return { 'a card with a blank picture': f.problems.some((p) => p.includes('with a blank picture')) };
}

/** The cards' "More below" read at screen `size`: shown while cards lie past the area's foot, and gone once it's
 *  scrolled to its end (scrolled back to its top after). */
export async function moreBelowRead(lab: Lab, f: Findings, size: string): Promise<void> {
  const list = menu().querySelector<HTMLElement>('.cu-pieces')!;
  const column = menu().querySelector<HTMLElement>('.cu-col-pieces')!;
  if (list.offsetParent === null) return;
  const overflows = list.scrollHeight - list.clientHeight > 4;
  const saidAtTop = column.classList.contains('more');
  list.scrollTop = list.scrollHeight;
  list.dispatchEvent(new Event('scroll'));
  await lab.step(2);
  const saidAtEnd = column.classList.contains('more');
  list.scrollTop = 0;
  list.dispatchEvent(new Event('scroll'));
  await lab.step(2);
  f.lines.push(`the cards at ${size}: ${overflows ? 'more than the area shows' : 'all shown'}, "More below" `
    + `${saidAtTop ? 'said' : 'not said'} at the top, ${saidAtEnd ? 'said' : 'gone'} at the end`);
  if (overflows !== saidAtTop) {
    const said = saidAtTop ? 'said' : 'not said';
    f.problems.push(`the curios menu at ${size}: "More below" ${said} with `
      + `${overflows ? 'cards past the foot' : 'every card shown'}`);
  }
  if (saidAtEnd) f.problems.push(`the curios menu at ${size}: "More below" still said scrolled to the end`);
}
