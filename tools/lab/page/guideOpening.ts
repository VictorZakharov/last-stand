// `lab guidewalk --open`: the guide opened by G for the first time, none of its pictures made (from play: "first
// open of the guide,
// it does multiple layout shifts as its opening, should be 0"). Every frame from the key on is read off the
// engine's canvas, and every box the engine draws of the guide and of the pause menu under it. Both must come in one
// frame, and from it on nothing but the guide's pictures' own places may change (each filled as its picture is made),
// and no box stand anywhere else than where it first stood. Its canary, `shifting`, shows the guide as it's made.
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { drawnOpacity } from '../../../src/ui/kit/press';
import type { GuideSection } from '../../../src/ui/guide/entries';
import { TURNING, allInGuide } from './guideShown';
import { lastFrameParts } from '../../../src/perf/frameParts';

/** the frames read after the key: past the last of the page's making on a slow PC */
const FRAMES = 110;
/** how far a box may stand from where it stood a frame before (px) */
const MOVED_PX = 0.5;
/** how far apart a pixel's channels may be (summed, of 255 each) and still be the same, and the most of the screen's
 *  pixels that may change in a frame outside the pictures' places */
const GRAIN = 24;
const CHANGED_MOST = 0.0002;
/** the longest from the key to the guide shown (ms) */
const SHOWN_MS = devicePixelRatio >= 2 ? 800 : 300;
/** what's round a picture's place that changes with it: its ring's glow (px) */
const ROUND_PICTURE = 6;
/** the boxes and the frames said at most */
const LISTED = 8;
const PICTURED = 10;
/** the least of a frame's part named (ms) */
const PART_MS = 1;

/** The places that fill in as their pictures are made, or turn as they wait: a foe's, a hero's scene, a painting. */
const PLACES = '#guide .gd-pic';

/** What an element is called in a report. */
function nameOf(element: Element): string {
  const classes = [...element.classList].filter((name) => name !== 'off').join('.');
  const data = Object.entries((element as HTMLElement).dataset).map(([key, value]) => `${key}=${value}`)[0];
  const words = element.children.length ? '' : ` "${element.textContent?.trim().slice(0, 18)}"`;
  return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${classes ? `.${classes}` : ''}`
    + `${data ? `[${data}]` : ''}${words}`;
}

/** A frame as it was read: when it ended (ms of frames since the key, the reads between them not counted), what it
 *  took and its longest parts, its pixels and the boxes drawn in it. */
interface Frame {
  at: number; ms: number; parts: string; pixels: ImageData; boxes: Map<Element, DOMRect>; places: DOMRect[];
}

/** Every box the engine draws of the guide and the pause menu. */
function boxesDrawn(): Map<Element, DOMRect> {
  const boxes = new Map<Element, DOMRect>();
  for (const element of document.querySelectorAll('#guide, #guide *, #pause, #pause *')) {
    if (element.closest('.off, .hidden') || drawnOpacity(element) <= 0) continue;
    const box = boxOf(element);
    if (box.width > 0 && box.height > 0) boxes.set(element, box);
  }
  return boxes;
}

/** This frame, just drawn, `at` ms after the key and `ms` long. */
function frameNow(at: number, ms: number): Frame {
  const parts = lastFrameParts().filter((part) => part.ms >= PART_MS)
    .map((part) => `${part.name} ${part.ms.toFixed(1)}`).join(', ');
  const places = [...document.querySelectorAll(PLACES)].map((place) => boxOf(place)).filter((box) => box.width > 0);
  const pixels = readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  return { at, ms, parts, pixels, boxes: boxesDrawn(),
    places };
}

/** The pixels of a picture `width` across that no place in `places` covers: 1 each. */
function outsideOf(places: DOMRect[], width: number, height: number): Uint8Array {
  const ratio = width / innerWidth;
  const outside = new Uint8Array(width * height).fill(1);
  for (const box of places) {
    const left = Math.max(0, Math.floor((box.left - ROUND_PICTURE) * ratio));
    const right = Math.min(width, Math.ceil((box.right + ROUND_PICTURE) * ratio));
    const last = Math.min(height, Math.ceil((box.bottom + ROUND_PICTURE) * ratio));
    for (let y = Math.max(0, Math.floor((box.top - ROUND_PICTURE) * ratio)); y < last; y++) {
      outside.fill(0, y * width + left, y * width + right);
    }
  }
  return outside;
}

/** The share of the screen that changed from `one` to `next`, where `counts` says to look. */
function changed(one: ImageData, next: ImageData, counts?: Uint8Array): number {
  let apart = 0;
  for (let at = 0, k = 0; at < next.data.length; at += 4, k++) {
    if (counts && !counts[k]) continue;
    const sum = Math.abs(one.data[at] - next.data[at]) + Math.abs(one.data[at + 1] - next.data[at + 1])
      + Math.abs(one.data[at + 2] - next.data[at + 2]);
    if (sum > GRAIN) apart++;
  }
  return apart / (next.data.length / 4);
}

/** The boxes that moved or changed size from `one` to `next`, those that came and those that went. */
function moves(one: Frame, next: Frame): { moved: string[]; came: Element[]; went: Element[] } {
  const moved: string[] = [];
  for (const [element, box] of next.boxes) {
    const was = one.boxes.get(element);
    if (!was) continue;
    const by = [box.left - was.left, box.top - was.top, box.width - was.width, box.height - was.height];
    if (by.every((each) => Math.abs(each) <= MOVED_PX)) continue;
    moved.push(`${nameOf(element)} by ${by.map((each) => each.toFixed(1)).join(', ')} (x, y, w, h)`);
  }
  return { moved, came: [...next.boxes.keys()].filter((each) => !one.boxes.has(each)),
    went: [...one.boxes.keys()].filter((each) => !next.boxes.has(each)) };
}

const realNow = (): number => window.__labClock.realNow();

/** `share` as a percentage. */
const percent = (share: number): string => `${(share * 100).toFixed(2)}%`;

/** `names`, the first few and how many more. */
function some(names: string[]): string {
  const more = names.length - LISTED;
  return names.slice(0, LISTED).join('; ') + (more > 0 ? `; ${more} more` : '');
}

/** The guide opened by G on `section`, as one left there on an earlier visit, and read frame by frame, the browser let
 *  go after each. */
export async function guideOpening(lab: Lab, section: GuideSection, shifting: boolean): Promise<Report> {
  localStorage.setItem('last-stand.guide-page', JSON.stringify({ section }));
  const show = TURNING?.SHOW;
  if (shifting && show) show.whole = false;
  const frames: Frame[] = [];
  try {
    await lab.step(1);
    frames.push(frameNow(0, 0));
    let at = 0;
    await lab.press('KeyG');
    for (let count = 0; count < FRAMES; count++) {
      const began = realNow();
      await lab.step(1);
      const took = realNow() - began;
      at += took;
      frames.push(frameNow(at, took));
      await window.__labClock.realFrame();
    }
  } finally {
    if (show) show.whole = true;
  }
  return openingReport(frames, section, shifting);
}

/** What the frames say: the one the guide came in, and everything that changed after it but its pictures. */
function openingReport(frames: Frame[], section: GuideSection, shifting: boolean): Report {
  const lines: string[] = [];
  const problems: string[] = [];
  const seen: number[] = [];
  const { width, height } = frames[0].pixels;
  const cameIn = frames.findIndex((each) => [...each.boxes.keys()].some((element) => element.closest('#guide')));
  if (cameIn < 0) return { text: 'the guide never came', problems: ['the guide never came'] };
  const on = allInGuide('.gd-body')[0]?.dataset.section;
  if (on && on !== section) problems.push(`the guide opened on ${on}, not on ${section}`);
  let steps = 0;
  let shifts = 0;
  for (let at = 1; at < frames.length; at++) {
    const [was, is] = [frames[at - 1], frames[at]];
    const { moved, came, went } = moves(was, is);
    const outside = changed(was.pixels, is.pixels, at > cameIn ? outsideOf([...was.places, ...is.places], width, height)
      : undefined);
    if (outside <= CHANGED_MOST && !moved.length) continue;
    seen.push(at);
    // (before it, what the pause itself puts away: the village's name)
    if (at > cameIn || moved.length) steps++;
    shifts += moved.length;
    const boxes = [moved.length && `moved: ${some(moved)}`,
      came.length && `came ${came.length}: ${some(came.map(nameOf))}`,
      went.length && `went ${went.length}: ${some(went.map(nameOf))}`].filter(Boolean).join('\n    ');
    lines.push(`  frame ${at} (${is.at.toFixed(0)} ms)${at === cameIn ? ', the guide came' : ''}: ${percent(outside)}`
      + ` of the screen changed${boxes ? `\n    ${boxes}` : ''}`);
  }
  const shownAt = frames[cameIn].at;
  const first = `the guide came in frame ${cameIn} after G (${shownAt.toFixed(0)} ms); after it ${steps} frames`
    + ` changed the screen outside its pictures, ${shifts} boxes moved`;
  lines.push('  till it came:', ...frames.slice(1, cameIn + 1).map((each, k) =>
    `    frame ${k + 1}: ended at ${each.at.toFixed(0)} ms, ${each.ms.toFixed(1)} ms of work (${each.parts})`));
  if (steps) problems.push(`the guide came in steps: ${first}`);
  if (shownAt > SHOWN_MS) problems.push(`the guide came ${shownAt.toFixed(0)} ms after G, at most ${SHOWN_MS}`);
  // (the frame it came in and those after it first: what a player sees of it)
  const told = [cameIn, ...seen.filter((at) => at > cameIn), frames.length - 1, ...seen];
  const moments = pictured(frames, [...new Set(told)].slice(0, PICTURED));
  if (!shifting) return { text: [first, ...lines].join('\n'), problems, moments };
  return { text: [first, 'canary: the guide shown as it\'s made', ...lines].join('\n'), moments,
    problems: steps ? [] : ['the guide coming in steps was missed'] };
}

/** The frames `at` as pictures. */
function pictured(frames: Frame[], at: number[]): Pictured[] {
  return at.map((k) => {
    const { pixels } = frames[k];
    return { label: `frame ${k}, ${frames[k].at.toFixed(0)} ms after G`, notes: [],
      tiles: [{ view: 'screen', png: canvasOf(pixels).toDataURL('image/png'), width: pixels.width,
        height: pixels.height }] };
  });
}
