// `lab decor`'s curio pictures in the placement menu's cards (src/ui/curioPicture.ts): every card waited for till its
// picture comes, by frames the game steps as a player's browser would, and each picture looked into for its ink, so a
// card that shows a picture with nothing in it is caught as one with none (from the review of #1076's pictures: on a
// phone five of 22 cards showed only the making's diamond, the pictures made a piece now and then behind the lobby).
// `--canary` swaps one card's picture for a blank one of the same size, and lays "More below" over the cards' foot
// (where it lay on a card's "In storage" in the phone's pictures); both must be seen.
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
  return {
    'a card with a blank picture': f.problems.some((p) => p.includes('with a blank picture')),
    '"More below" over the cards\' words': f.problems.some((p) => p.includes('"More below" lies on words')),
  };
}

/** where the canary lays "More below": up over the cards' foot (px from the column's foot) */
const CANARY_MORE_UP = '40px';
/** the least area two boxes of words must share to lie on each other (px²) */
const OVER_LEAST = 2;

type Box = { left: number; top: number; right: number; bottom: number };

/** The boxes of the words under `root` as they're shown (each text node's lines), but those under `skip`; the
 *  cards' words cut to the part of the cards' area shown. */
function wordBoxes(root: HTMLElement, skip: HTMLElement, list: HTMLElement): Box[] {
  const shown = list.getBoundingClientRect();
  const boxes: Box[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const host = node.parentElement;
    if (!host || !node.textContent?.trim() || skip.contains(host) || host.offsetParent === null) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) {
      const clip = list.contains(host) ? shown : line;
      const box = { left: Math.max(line.left, clip.left), top: Math.max(line.top, clip.top),
        right: Math.min(line.right, clip.right), bottom: Math.min(line.bottom, clip.bottom) };
      if (box.right > box.left && box.bottom > box.top) boxes.push(box);
    }
  }
  return boxes;
}

/** The area two boxes share (px²). */
const shared = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** The words "More below" lies on at screen `size` (its own words' box against every other shown in the menu). */
function moreCovers(hint: HTMLElement, list: HTMLElement): string[] {
  const own = hint.getBoundingClientRect();
  const covered: string[] = [];
  for (const box of wordBoxes(menu(), hint, list)) {
    const area = shared(own, box);
    if (area >= OVER_LEAST) covered.push(`${Math.round(area)} px² at ${Math.round(box.left)},${Math.round(box.top)}`);
  }
  return covered;
}

/** The cards' "More below" read at screen `size`: shown while cards lie past the area's foot, lying on no words, and
 *  gone once it's scrolled to its end (scrolled back to its top after). */
export async function moreBelowRead(lab: Lab, f: Findings, size: string, canary = false): Promise<void> {
  const list = menu().querySelector<HTMLElement>('.cu-pieces')!;
  const column = menu().querySelector<HTMLElement>('.cu-col-pieces')!;
  const hint = menu().querySelector<HTMLElement>('.cu-more')!;
  if (list.offsetParent === null) return;
  const overflows = list.scrollHeight - list.clientHeight > 4;
  const saidAtTop = column.classList.contains('more');
  if (canary) hint.style.bottom = CANARY_MORE_UP;
  const covers = saidAtTop ? moreCovers(hint, list) : [];
  if (canary) hint.style.bottom = '';
  f.lines.push(`"More below" at ${size}: ${saidAtTop ? `on ${covers.length} words` : 'not said'}`);
  if (covers.length) {
    f.problems.push(`the curios menu at ${size}: "More below" lies on words: ${covers.slice(0, 3).join('; ')}`);
  }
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
