// Resolve by base so a trade or inspection can also show another hero's gear.
// The SVG remains available for new bases and offline cache misses.
import { CROSSBOW_FINISH, CROSSBOW_FINISHES, type CrossbowFinish } from '../data/crossbowFinishes';
import crossbow from './gear-crossbow.webp?url';
import mage from './gear-mage.webp?url';
import ranger from './gear-ranger.webp?url';
import warrior from './gear-warrior.webp?url';
import shared from './gear-shared.webp?url';
import heroes from './gearPortraits.webp?url';
import { SCHOOLS } from '../data/schools';
import type { Item, School } from '../types';

function atlas(url: string, columns: number, bases: string[]) {
  return bases.map((base, i) => ({ base, url, x: (i % columns) * 144, y: Math.floor(i / columns) * 144 }));
}

const tiles = [
  ...atlas(crossbow, 1, ['Crossbow']),
  ...atlas(warrior, 5, [
    'Sword', 'Axe', 'Mace', 'Greatsword', 'Greataxe',
    'Maul', 'Shield', 'Buckler', 'Helm', 'Greathelm',
    'Cuirass', 'Hauberk', 'Gauntlets',
  ]),
  ...atlas(ranger, 4, [
    'Hunting Bow', 'Recurve Bow', 'Longbow', 'Hornback Bow',
    'Ironbound Flatbow', 'Thornglass Bow', 'Bronzerib Recurve', 'Gloamgold Bow',
    'Scout Cap', 'Trailcoat', 'Trail Charm', 'Bowguards',
  ]),
  ...atlas(mage, 6, [
    'Staff', 'Scepter', 'Wand', 'Rod', 'Spire', 'Orb',
    'Tome', 'Focus', 'Codex', 'Lantern', 'Hood', 'Circlet',
    'Cowl', 'Crown', 'Mask', 'Gloves', 'Robes', 'Vestments',
    'Mantle', 'Raiment', 'Garb', 'Wraps',
  ]),
  ...atlas(shared, 5, [
    'Grips', 'Handguards', 'Amulet', 'Pendant', 'Talisman',
    'Choker', 'Ring', 'Band', 'Signet', 'Loop',
  ]),
];
const offsets = new Map(tiles.map(({ base }, i) => [base, i]));
const portraits = ['mage', 'warrior', 'ranger'];
type Sheet = HTMLImageElement | ImageBitmap;
// Absent until requested, null while decoding, false on failure (draw the item's SVG).
const sheets = new Map<string, Sheet | null | false>();
const cutouts = new Map<string, HTMLCanvasElement>();

// An <img> can be complete while the first draw of its canvas cutout still has to
// decode the full WebP. Decode the sheet from bytes before making any of its tiles.
async function decodeSheet(url: string): Promise<void> {
  try {
    if (typeof createImageBitmap === 'function') {
      const response = await fetch(url);
      if (!response.ok) throw new Error('missing gear sheet');
      sheets.set(url, await createImageBitmap(await response.blob()));
    } else {
      const image = new Image();
      image.src = url;
      await image.decode();
      sheets.set(url, image);
    }
  } catch {
    sheets.set(url, false);
  }
}

/** The lab checks the actual decoded item sheets, including those opened during warm-up. */
export function loadedItemSheets(): string[] {
  return Object.entries({ mage, ranger, warrior, shared, crossbow })
    .filter(([, url]) => sheets.get(url)).map(([name]) => name);
}

export function gearTag(item: Item): string {
  const i = offsets.get(item.base);
  const finish = item.base === 'Crossbow' ? CROSSBOW_FINISH[item.rarity] : undefined;
  return i === undefined ? '' : ' data-art="' + i + '"'
    + (finish ? ' data-finish="' + finish + '"' : '')
    + (item.school ? ' data-school="' + item.school + '"' : '');
}

// The school crystals were painted violet. Preserve their highlights and the
// metal around them. This runs once per shape and school, never per item.
function crystal(c: CanvasRenderingContext2D, side: number, school: School) {
  const image = c.getImageData(0, 0, side, side);
  const pixels = image.data;
  const rgb = SCHOOLS[school].color;
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const violet = Math.min(b - g, r - g);
    if (violet <= 4) continue;
    const mix = Math.min(1, (violet - 4) / 25);
    for (let j = 0; j < 3; j++) {
      const lit = g + (Math.max(r, b) - g) * channels[j] / 255;
      pixels[i + j] += (lit - pixels[i + j]) * mix;
    }
  }
  c.putImageData(image, 0, 0);
}

// The painted tile has warm wood, yellow bindings and cool steel. Keep its light
// and shade when changing finishes, once per finish as for a school crystal.
function tintCrossbow(c: CanvasRenderingContext2D, side: number, finish: CrossbowFinish) {
  if (finish === 'cherry') return;
  const palette = CROSSBOW_FINISHES[finish];
  const image = c.getImageData(0, 0, side, side), data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const warm = r - b > 16;
    const wood = warm && (r - g) > (g - b) * 1.08;
    const color = !warm ? palette.iron : wood ? palette.wood : palette.brass;
    const light = Math.max(r, g, b) / (wood ? 177 : warm ? 214 : 112);
    for (let j = 0; j < 3; j++) {
      const channel = (color >> (16 - 8 * j)) & 255;
      data[i + j] = light <= 1 ? channel * light : channel + (255 - channel) * (light - 1) * 0.8;
    }
  }
  c.putImageData(image, 0, 0);
}

export function gearArt(svg: SVGSVGElement, wait: (loading: Promise<void>) => void) {
  const portrait = svg.classList.contains('doll');
  if (!portrait && !svg.dataset.art) return;
  const i = portrait ? portraits.indexOf(svg.dataset.class ?? '') : Number(svg.dataset.art);
  if (i < 0 || !Number.isInteger(i) || (!portrait && i >= tiles.length)) return;
  const school = svg.dataset.school as School | undefined;
  const finish = svg.dataset.finish as CrossbowFinish | undefined;
  const key = (portrait ? 'portrait-' : 'item-') + i + (school ?? '') + (finish ?? '');
  const ready = cutouts.get(key);
  if (ready) return { key, image: ready };
  const url = portrait ? heroes : tiles[i].url;
  const sheet = sheets.get(url);
  if (sheet === undefined) {
    sheets.set(url, null);
    wait(decodeSheet(url));
  }
  if (sheet === false) return;
  if (!sheet) return { key, image: null };
  const tile = document.createElement('canvas');
  const w = tile.width = portrait ? 384 : 144;
  const h = tile.height = portrait ? 576 : 144;
  const c = tile.getContext('2d', { willReadFrequently: true });
  if (!c) return;
  if (portrait) {
    // The mantle extends a little beyond the warrior's third.
    const cuts = [0, 360, 785, 1152];
    const width = cuts[i + 1] - cuts[i];
    c.drawImage(sheet, cuts[i], 0, width, h, (w - width) / 2, 0, width, h);
    const fade = c.createLinearGradient(0, h * 0.45, 0, h);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
  } else {
    const { x, y } = tiles[i];
    c.drawImage(sheet, x + 0.5, y + 0.5, w - 1, h - 1, 2, 2, w - 4, h - 4);
    if (finish && CROSSBOW_FINISHES[finish]) tintCrossbow(c, w, finish);
    if (school && SCHOOLS[school]) crystal(c, w, school);
  }
  cutouts.set(key, tile);
  return { key, image: tile };
}
