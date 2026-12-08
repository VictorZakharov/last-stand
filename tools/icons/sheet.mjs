// Every class's skill icons side by side, a row a class, as the player sees them: each large, then at a hotbar
// slot's size (60 px, the size the set is judged at) square and as the round touch button cuts it. Pictures not yet in
// the game can be tried in a skill's place (padded and sized as `add` would make them), marked as new.
import { existsSync } from 'node:fs';
import { SIDE, iconFrom } from './export.mjs';
import { readRgb } from './image.mjs';
import { pastePicture, page, rectangle, text } from './draw.mjs';
import { resizeLanczos } from './resample.mjs';
import { artOf } from './skills.mjs';

/** @typedef {import('./resample.mjs').Pixels} Pixels */
/** @typedef {import('./skills.mjs').Skill} Skill */
/** @typedef {import('./draw.mjs').Context} Context */

/** a skill's icon large, at a slot's size, and the gaps round them */
const LARGE = 192;
const SLOT = 60;
const GAP = 14;
/** the heights of a class's heading and a skill's name under its icons */
const HEADING = 30;
const NAME = 34;
/** the page, the HUD's dark, and its text */
const BACKGROUND = 'rgb(20, 20, 26)';
const TEXT = 'rgb(220, 214, 200)';
const NEW = 'rgb(255, 214, 90)';
/** a missing icon's frame */
const FRAME = 'rgb(90, 90, 100)';
/** how much larger the round mask is drawn, before it's shrunk to smooth its edge */
const MASK_SUPERSAMPLE = 4;

/**
 * The round touch button's shape at `side` px, one channel, its edge smoothed (drawn at four times the size, every
 * pixel whose middle is inside the circle, and shrunk).
 * @param {number} side
 * @returns {Pixels}
 */
export function roundMask(side) {
  const big = side * MASK_SUPERSAMPLE;
  const data = new Uint8Array(big * big);
  const radius = big / 2;
  for (let row = 0; row < big; row++) {
    for (let column = 0; column < big; column++) {
      const inside = Math.hypot(column + 0.5 - radius, row + 0.5 - radius) <= radius;
      data[row * big + column] = inside ? 255 : 0;
    }
  }
  return resizeLanczos({ width: big, height: big, channels: 1, data }, side, side);
}

/**
 * The skill's icon at the game's size: a tried picture's, else its painted one's, else none (it shows its glyph).
 * @param {Skill} skill @param {Map<string, string>} tries @param {number} zoom
 * @returns {Promise<Pixels | null>}
 */
async function iconOf(skill, tries, zoom) {
  const tried = tries.get(skill.impl);
  if (tried) {
    return iconFrom(tried, zoom);
  }
  if (!existsSync(artOf(skill))) {
    return null;
  }
  return resizeLanczos(await readRgb(artOf(skill)), SIDE, SIDE);
}

/** A skill's cell, its icons and its name: its width and height. */
function cellSize() {
  return [LARGE, LARGE + GAP + SLOT + NAME];
}

/**
 * Draws one skill's cell at (`left`, `top`): its icon large, at a slot's size square and round, and its name.
 * @param {Context} context @param {[number, number]} at @param {Skill} skill @param {Pixels | null} icon
 * @param {boolean} isNew
 */
function drawCell(context, at, skill, icon, isNew) {
  const [left, top] = at;
  if (icon === null) {
    rectangle(context, [left, top, left + LARGE - 1, top + LARGE - 1], { outline: FRAME });
    text(context, [left + LARGE / 2, top + LARGE / 2], 'no icon', { size: 16, fill: TEXT, anchor: 'mm' });
  } else {
    pastePicture(context, resizeLanczos(icon, LARGE, LARGE), left, top);
    const small = resizeLanczos(icon, SLOT, SLOT);
    const row = top + LARGE + GAP;
    const middle = left + Math.floor(LARGE / 2);
    pastePicture(context, small, middle - SLOT - Math.floor(GAP / 2), row);
    pastePicture(context, small, middle + Math.floor(GAP / 2), row, roundMask(SLOT));
  }
  const name = isNew ? `${skill.name} (new)` : skill.name;
  const nameTop = top + LARGE + GAP + SLOT + 8;
  text(context, [left + LARGE / 2, nameTop], name, { size: 14, fill: isNew ? NEW : TEXT, anchor: 'mt' });
  const swatch = top + LARGE + GAP + SLOT + 26;
  rectangle(context, [left + LARGE / 2 - 12, swatch, left + LARGE / 2 + 12, swatch + 3], { fill: skill.colour });
}

/**
 * The sheet of every class's icons (`tries`: pictures to show in some skills' places, by impl), as a canvas.
 * @param {Map<string, Skill[]>} classes @param {Map<string, string>} tries @param {number} [zoom] a tried picture's
 */
export async function sheet(classes, tries, zoom = 1) {
  const [width, height] = cellSize();
  const most = Math.max(...[...classes.values()].map((skills) => skills.length));
  const pageWidth = GAP + most * (width + GAP);
  const pageHeight = GAP + classes.size * (HEADING + height + GAP);
  const { canvas, context } = page(pageWidth, pageHeight, BACKGROUND);
  let top = GAP;
  for (const [name, skills] of classes) {
    text(context, [GAP, top], name, { size: 20, fill: TEXT });
    top += HEADING;
    for (const [index, skill] of skills.entries()) {
      const left = GAP + index * (width + GAP);
      drawCell(context, [left, top], skill, await iconOf(skill, tries, zoom), tries.has(skill.impl));
    }
    top += height + GAP;
  }
  return canvas;
}
