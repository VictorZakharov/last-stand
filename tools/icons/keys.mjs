// A class's default keys as a diagram for the README (`docs/screenshots/keys-<class>.png`): the mouse with what each
// button casts beside it, and the keys 1 to 4 and Q in a row, each skill by its painted icon, its name and a few words
// (what each key casts is keyData.mjs's). A key of the row that casts another skill with another weapon has that one on
// a card under it, as the mouse's have theirs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readRgb } from './image.mjs';
import { line, page, pastePicture, rectangle, roundedRectangle, text, textLength, upperHalf } from './draw.mjs';
import { BY_ATTACK, MOUSE_KEYS, NOTES, ROW_KEYS, classKeys } from './keyData.mjs';
import { resizeLanczos } from './resample.mjs';
import { ART } from './skills.mjs';

/** @typedef {import('./draw.mjs').Context} Context */
/** @typedef {import('./keyData.mjs').Bound} Bound */
/** @typedef {import('./keyData.mjs').ClassKeys} ClassKeys */

/** the page: its width, its margin, the HUD's dark and its text */
const WIDTH = 1600;
const MARGIN = 36;
const BACKGROUND = 'rgb(17, 16, 22)';
const PANEL = 'rgb(30, 28, 38)';
const EDGE = 'rgb(78, 70, 58)';
const TEXT = 'rgb(232, 226, 212)';
const DIM = 'rgb(160, 152, 138)';
const GOLD = 'rgb(226, 184, 104)';
/** the heading's height, and the gap under it */
const HEADING = 64;
/** a mouse button's entries: an icon with its name and words beside it, one under another */
const ENTRY_ICON = 68;
const ENTRY_GAP = 12;
const ENTRY_WIDTH = 304;
/** the mouse drawn between its buttons' entries */
const MOUSE_WIDTH = 104;
const MOUSE_HEIGHT = 168;
const MOUSE_GAP = 22;
/** the keys' row: each key's icon, its cap under it and its column's width */
const KEY_ICON = 112;
const KEY_CAP = 46;
const KEY_COLUMN = 156;
/** what a mouse button's heading says */
const BUTTON_NAMES = { mouse0: 'Left click', mouse2: 'Right click' };
/** the room a mouse button's heading takes over its entries */
const BUTTON_HEADING = 26;
/** the lines of words under a key's name, and on a card: two, one where the gear it's cast with stands over the name */
const KEY_LINES = 3;
const CARD_LINES = { plain: 2, withGear: 1 };
/** how tall the keys' row is: icon, cap, name and its lines of words */
const ROW_HEIGHT = KEY_ICON + 12 + KEY_CAP + 12 + 26 + KEY_LINES * 16;
/** the gap from a key's words to the card under them, and that card's own small key cap */
const CARD_GAP = 10;
const SMALL_CAP = 22;

/**
 * A skill's painted icon at `side` px.
 * @param {string} impl @param {number} side
 */
async function iconOf(impl, side) {
  return resizeLanczos(await readRgb(join(ART, `${impl}.webp`)), side, side);
}

/**
 * `words` broken into lines no wider than `width` at `size` px.
 * @param {Context} context @param {string} words @param {number} size @param {number} width
 * @returns {string[]}
 */
export function wrapped(context, words, size, width) {
  const lines = [''];
  for (const word of words.split(/\s+/).filter(Boolean)) {
    const last = lines.length - 1;
    const tried = `${lines[last]} ${word}`.trim();
    if (textLength(context, tried, size) <= width || !lines[last]) {
      lines[last] = tried;
    } else {
      lines.push(word);
    }
  }
  return lines;
}

/**
 * The words on `bound` in lines no wider than `width`, refusing more than `most` of them: Full Auto's ran out of its
 * card's foot and into the README.
 * @param {Context} context @param {Bound} bound @param {number} width @param {number} most
 * @returns {string[]}
 */
export function wordsFitted(context, bound, width, most) {
  const lines = wrapped(context, NOTES[bound.impl], 13, width);
  if (lines.length > most) {
    throw new Error(`${bound.name}'s words take ${lines.length} lines of ${most}: shorten them in keyData.mjs's NOTES`);
  }
  return lines;
}

/**
 * A small "hold" tag, its right edge at `right`.
 * @param {Context} context @param {number} right @param {number} top
 */
function heldTag(context, right, top) {
  const width = Math.trunc(textLength(context, 'HOLD', 13)) + 14;
  roundedRectangle(context, [right - width, top, right, top + 20], { radius: 6, outline: GOLD });
  text(context, [right - width / 2, top + 10], 'HOLD', { size: 13, fill: GOLD, anchor: 'mm' });
}

/**
 * A small cap of the key a card under the row belongs to, its right edge at `right`.
 * @param {Context} context @param {number} right @param {number} top @param {string} key
 */
function smallCap(context, right, top, key) {
  const left = right - SMALL_CAP;
  roundedRectangle(context, [left, top, right, top + SMALL_CAP], { radius: 6, outline: GOLD });
  text(context, [left + SMALL_CAP / 2, top + SMALL_CAP / 2], key, { size: 14, fill: TEXT, anchor: 'mm' });
}

/** How tall `count` entries are, one under another. */
function stackHeight(count) {
  return count * ENTRY_ICON + (count - 1) * ENTRY_GAP;
}

/**
 * A skill's card at `at`: its icon, and beside it the gear it's cast with, its name and words.
 * @param {Context} context @param {[number, number]} at @param {Bound} bound
 */
async function drawEntry(context, at, bound) {
  const [left, top] = at;
  roundedRectangle(context, [left, top, left + ENTRY_WIDTH, top + ENTRY_ICON], { radius: 8, fill: PANEL });
  pastePicture(context, await iconOf(bound.impl, ENTRY_ICON), left, top);
  const textLeft = left + ENTRY_ICON + 12;
  let lineTop = top + 6;
  if (bound.gear) {
    text(context, [textLeft, lineTop], bound.gear.toUpperCase(), { size: 12, fill: GOLD });
    lineTop += 16;
  }
  text(context, [textLeft, lineTop], bound.name, { size: 19, fill: TEXT });
  if (bound.held) {
    heldTag(context, left + ENTRY_WIDTH - 8, top + 6);
  }
  const most = bound.gear ? CARD_LINES.withGear : CARD_LINES.plain;
  const lines = wordsFitted(context, bound, ENTRY_WIDTH - ENTRY_ICON - 20, most);
  for (const [row, words] of lines.entries()) {
    text(context, [textLeft, lineTop + 25 + row * 16], words, { size: 13, fill: DIM });
  }
}

/**
 * The mouse at `at`, both its buttons in the class's accent.
 * @param {Context} context @param {[number, number]} at @param {string} accent
 */
function drawMouse(context, at, accent) {
  const [left, top] = at;
  const right = left + MOUSE_WIDTH;
  const bottom = top + MOUSE_HEIGHT;
  const middle = left + MOUSE_WIDTH / 2;
  const split = top + MOUSE_HEIGHT * 0.42;
  const body = { radius: MOUSE_WIDTH / 2, fill: PANEL, outline: EDGE, width: 3 };
  roundedRectangle(context, [left, top, right, bottom], body);
  upperHalf(context, [left, top, right, top + MOUSE_WIDTH], { fill: accent, outline: EDGE, width: 3 });
  rectangle(context, [left + 2, top + MOUSE_WIDTH / 2, right - 2, split], { fill: accent });
  line(context, [left, split, right, split], { fill: EDGE, width: 3 });
  line(context, [middle, top, middle, split], { fill: EDGE, width: 3 });
  const wheel = { radius: 7, fill: PANEL, outline: EDGE, width: 2 };
  roundedRectangle(context, [middle - 7, top + 18, middle + 7, top + 48], wheel);
}

/**
 * The mouse with its buttons' entries either side, in a block `height` tall from `top`; where it ends on the right.
 * @param {Context} context @param {ClassKeys} keys @param {number} top @param {number} height
 */
async function drawMouseSide(context, keys, top, height) {
  const mouseLeft = MARGIN + ENTRY_WIDTH + MOUSE_GAP;
  const mouseTop = top + BUTTON_HEADING + Math.floor((height - BUTTON_HEADING - MOUSE_HEIGHT) / 2);
  drawMouse(context, [mouseLeft, mouseTop], keys.accent);
  const sides = [
    [MARGIN, 'mouse0'],
    [mouseLeft + MOUSE_WIDTH + MOUSE_GAP, 'mouse2'],
  ];
  for (const [left, key] of sides) {
    const bound = keys.keys.get(key);
    const entryTop = top + BUTTON_HEADING + Math.floor((height - BUTTON_HEADING - stackHeight(bound.length)) / 2);
    text(context, [left, entryTop - BUTTON_HEADING], BUTTON_NAMES[key].toUpperCase(), { size: 16, fill: TEXT });
    for (const [index, skill] of bound.entries()) {
      await drawEntry(context, [left, entryTop + index * (ENTRY_ICON + ENTRY_GAP)], skill);
    }
  }
  return mouseLeft + MOUSE_WIDTH + MOUSE_GAP + ENTRY_WIDTH;
}

/**
 * The skills that take another's place on `key` with another weapon.
 * @param {ClassKeys} keys @param {string} key
 */
function swappedOn(keys, key) {
  return keys.keys.get(key).filter((bound) => bound.swapped);
}

/** The room the cards under the row take, by the most any key has: none, or each with its gap over it. */
function cardsHeight(keys) {
  const most = Math.max(...ROW_KEYS.map((key) => swappedOn(keys, key).length));
  return most * (CARD_GAP + ENTRY_ICON);
}

/**
 * One key of the row at `at` (its column's left and top): its icon, its cap, the skill's name and words.
 * @param {Context} context @param {[number, number]} at @param {string} key @param {Bound} bound
 */
async function drawKey(context, at, key, bound) {
  const [left, top] = at;
  const middle = left + KEY_COLUMN / 2;
  pastePicture(context, await iconOf(bound.impl, KEY_ICON), middle - KEY_ICON / 2, top);
  const capTop = top + KEY_ICON + 12;
  const cap = [middle - KEY_CAP / 2, capTop, middle + KEY_CAP / 2, capTop + KEY_CAP];
  // (a skill cast by holding the attack answers no key of its own)
  if (!BY_ATTACK.has(bound.impl)) {
    roundedRectangle(context, cap, { radius: 9, fill: PANEL, outline: GOLD, width: 2 });
    text(context, [middle, capTop + KEY_CAP / 2], key.toUpperCase(), { size: 24, fill: TEXT, anchor: 'mm' });
  }
  if (bound.held) {
    heldTag(context, middle + KEY_CAP / 2 + 52, capTop + 13);
  }
  const nameTop = capTop + KEY_CAP + 12;
  text(context, [middle, nameTop], bound.name, { size: 17, fill: TEXT, anchor: 'mt' });
  const lines = wordsFitted(context, bound, KEY_COLUMN - 14, KEY_LINES);
  for (const [row, words] of lines.entries()) {
    text(context, [middle, nameTop + 26 + row * 16], words, { size: 13, fill: DIM, anchor: 'mt' });
  }
}

/**
 * `classId`'s keys drawn, as a canvas.
 * @param {string} classId
 */
export async function diagram(classId) {
  const keys = classKeys(classId);
  const most = Math.max(...MOUSE_KEYS.map((key) => keys.keys.get(key).length));
  const rowHeight = ROW_HEIGHT + cardsHeight(keys);
  const block = Math.max(BUTTON_HEADING + stackHeight(most), BUTTON_HEADING + MOUSE_HEIGHT, rowHeight);
  const top = MARGIN + HEADING;
  const { canvas, context } = page(WIDTH, top + block + MARGIN, BACKGROUND);
  const title = keys.name.toUpperCase();
  text(context, [MARGIN, MARGIN], title, { size: 34, fill: keys.accent });
  const titleEnd = MARGIN + textLength(context, title, 34);
  const subtitle = 'default keys, each can be rebound';
  text(context, [titleEnd + 16, MARGIN + 16], subtitle, { size: 15, fill: DIM });
  const mouseEnd = await drawMouseSide(context, keys, top, block);
  const rowWidth = ROW_KEYS.length * KEY_COLUMN;
  const rowLeft = mouseEnd + Math.floor((WIDTH - MARGIN - mouseEnd - rowWidth) / 2) + 8;
  const rowTop = top + Math.floor((block - rowHeight) / 2);
  for (const [index, key] of ROW_KEYS.entries()) {
    const left = rowLeft + index * KEY_COLUMN;
    await drawKey(context, [left, rowTop], key, keys.keys.get(key)[0]);
    const cardLeft = left + (KEY_COLUMN - ENTRY_WIDTH) / 2;
    for (const [row, bound] of swappedOn(keys, key).entries()) {
      const cardTop = rowTop + ROW_HEIGHT + CARD_GAP + row * (ENTRY_ICON + CARD_GAP);
      await drawEntry(context, [cardLeft, cardTop], bound);
      smallCap(context, cardLeft + ENTRY_WIDTH - 8, cardTop + 7, key.toUpperCase());
    }
  }
  return canvas;
}

/**
 * Each class's diagram written into `folder` as `keys-<class>.png`; the files written.
 * @param {string} folder @param {string[]} classIds
 * @returns {Promise<string[]>}
 */
export async function writeDiagrams(folder, classIds) {
  mkdirSync(folder, { recursive: true });
  const written = [];
  for (const classId of classIds) {
    const path = join(folder, `keys-${classId}.png`);
    const canvas = await diagram(classId);
    writeFileSync(path, await canvas.encode('png'));
    written.push(path);
  }
  return written;
}
