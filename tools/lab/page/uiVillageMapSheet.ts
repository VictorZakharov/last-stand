// tools/lab ui `villageMap`'s parchment: the map's sheet read off the engine's frame, its share of the sheet's box
// that's parchment. From play (#1257, "Mini Map in Village Fails to Open"): the map opened as its names, Close and
// the hero's arrow over the village, no sheet under them. The atlas was full and packed again every frame unchanged
// (`packedAsIs` in src/ui/overlay/atlas.ts), so the sheet's four pictures never found a slot, and the check read the
// names alone and passed. Its canary takes the sheet away from under them.
// And that the village on it is as large as its names have it: the fountain's water lies where the fountain stands,
// and none round it. (With Highwarden's map its plan was scaled twice over, the square and the fountain filling the
// sheet under names in their places, and every line here read as before.) Its canary draws the sheet enlarged.
import type { Lab } from './lab';
import { boxOf } from './lab';
import { readOpaque } from './pixels';
import { render } from '../../../src/core/renderer';
import { overChanged } from '../../../src/engine/frameChanged';
import { toSheet, VIEW } from '../../../src/ui/villageMapArt';
import { SHEET_UNITS } from '../../../src/ui/sheetTold';
import { FOUNTAIN } from '../../../src/world/fountain';
import type { TouchFound } from './uiTouch';

/** the canaries' problems, and what each plants */
export const VILLAGE_MAP_SHEET_CANARY = { name: 'no parchment', what: 'the sheet taken away' };
/** the other's: the village at the wrong size under names in their places */
export const VILLAGE_MAP_LARGE_CANARY = { name: 'the fountain isn\'t its size', what: 'the village drawn enlarged' };
/** the least share of the sheet's box that must read as parchment (the map is painted to its ruled border, so its
 *  bare margin, title, compass and scale are what reads: 15 to 21% from a phone's screen to a desktop's; the
 *  missing one read the village's grass under it, none) */
const PARCHMENT_LEAST = 0.08;
/** the least share of the fountain's round that reads as water, and the most of the ring about it, from and to so many
 *  of its radii: there it's paving */
const WATER_LEAST = 0.25;
const WATER_ROUND_MOST = 0.05;
const RING = [2, 4];
/** what lies over the sheet: on a phone a name and his arrow hid three quarters of the fountain */
const OVER_SHEET = '#vmap .vm-name:not([hidden]), #vmap .vm-you';
/** the least share of the fountain's round nothing lies over, to be judged by */
const BARE_LEAST = 0.15;
/** how many times larger the canary draws it */
const ENLARGED = 6;
/** frames for the kit to draw the sheet again after a change */
const SETTLE = 3;

/** Whether a pixel is the parchment's: a light warm paper (`#f0e2c4` and its washes), never grass or a roof. */
function isParchment(red: number, green: number, blue: number): boolean {
  return red > 170 && green > 150 && blue > 110 && red - blue > 25 && red >= green;
}

/** Whether a pixel is the fountain's water under the parchment's wash (135, 150, 137): the grass and the crowns have
 *  far less blue than red, the paving more red than green. */
const isWater = (red: number, green: number, blue: number): boolean => green - red > 8 && blue - red > -8;

/** The sheet's box off the frame, read in the task that drew it. */
function sheetDrawn(): ImageData {
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  // (drawn in this task, to be read in it: a still frame with nothing changed is left as drawn)
  overChanged('the lab');
  render();
  return readOpaque({ left: sheet.left, top: sheet.top, width: sheet.width, height: sheet.height });
}

/** Whether a pixel of the sheet's `image` lies under a name or his mark. */
function underNames({ width }: ImageData): (x: number, y: number) => boolean {
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const scale = width / sheet.width;
  const boxes = [...document.querySelectorAll(OVER_SHEET)].map((element) => boxOf(element));
  return (x, y) => {
    const [across, down] = [sheet.left + x / scale, sheet.top + y / scale];
    return boxes.some((box) => across > box.left && across < box.right && down > box.top && down < box.bottom);
  };
}

/** The share of the sheet's box drawn as parchment. The names' plates are of its colour: on a phone they alone read as
 *  a sheet there. */
function parchmentShare(image: ImageData): number {
  const hidden = underNames(image);
  let paper = 0;
  const pixels = image.data.length / 4;
  for (let i = 0; i < pixels; i++) {
    const [red, green, blue] = image.data.subarray(i * 4);
    if (isParchment(red, green, blue) && !hidden(i % image.width, Math.floor(i / image.width))) paper++;
  }
  return pixels ? paper / pixels : 0;
}

/** The shares of the fountain's round on the sheet, and of the ring about it, that are water where nothing lies over
 *  them, and the share of the round that's so bare. */
function waterShares(image: ImageData): { within: number; round: number; bare: number } {
  const [u, v] = toSheet(0, 0);
  const radius = (FOUNTAIN.r / (VIEW.x1 - VIEW.x0)) * image.width;
  const hidden = underNames(image);
  const counts = { within: 0, withinOf: 0, covered: 0, round: 0, roundOf: 0 };
  const reach = Math.ceil(RING[1] * radius);
  const [middleX, middleY] = [Math.round(u * image.width), Math.round(v * image.height)];
  for (let y = middleY - reach; y <= middleY + reach; y++) {
    for (let x = middleX - reach; x <= middleX + reach; x++) {
      const off = Math.hypot(x - middleX, y - middleY) / radius;
      const at = (y * image.width + x) * 4;
      const water = isWater(image.data[at], image.data[at + 1], image.data[at + 2]);
      if (hidden(x, y)) {
        if (off < 1) counts.covered++;
      } else if (off < 1) {
        counts.withinOf++;
        if (water) counts.within++;
      } else if (off > RING[0] && off < RING[1]) {
        counts.roundOf++;
        if (water) counts.round++;
      }
    }
  }
  const { within, withinOf, covered, round, roundOf } = counts;
  return { within: within / withinOf, round: round / roundOf, bare: withinOf / (withinOf + covered) };
}

const percent = (share: number): string => `${(share * 100).toFixed(0)}%`;

/** The map's sheet as drawn now. */
export function villageMapSheet(): TouchFound {
  const image = sheetDrawn();
  const share = parchmentShare(image);
  const { within, round, bare } = waterShares(image);
  const water = `${percent(within)} of its round water, ${percent(round)} of the paving about it, `
    + `${percent(bare)} of it clear of names`;
  const problems: string[] = [];
  if (share < PARCHMENT_LEAST) {
    problems.push(`villageMap: ${VILLAGE_MAP_SHEET_CANARY.name} (${(share * 100).toFixed(1)}% of the sheet's box)`);
  }
  // (each said on its own: drawn enlarged there's no parchment to be seen either)
  if (bare < BARE_LEAST) {
    problems.push(`villageMap: the fountain hidden, its size unread (${water})`);
  } else if (within < WATER_LEAST || round > WATER_ROUND_MOST) {
    problems.push(`villageMap: ${VILLAGE_MAP_LARGE_CANARY.name} (${water})`);
  }
  return { lines: [`  the sheet: ${percent(share)} of its box parchment; the fountain: ${water}`], problems };
}

/** The sheet read with its parchment taken away, and with it drawn enlarged under the names, both of which must be
 *  found. */
export async function villageMapSheetCanary(lab: Lab): Promise<TouchFound> {
  const paper = document.querySelector<HTMLElement>('#vmap .vm-paper')!;
  const size = SHEET_UNITS as { w: number; h: number };
  const { w, h } = size;
  const { parentNode, nextSibling } = paper;
  /** the sheet drawn from `units` of its shapes (the kit reads them again as its classes change) */
  const drawnFrom = async (units: { w: number; h: number }): Promise<void> => {
    Object.assign(size, units);
    paper.classList.toggle('lab-drawn-again');
    await lab.step(SETTLE);
  };
  try {
    await drawnFrom({ w: w / ENLARGED, h: h / ENLARGED });
    const enlarged = villageMapSheet();
    paper.remove();
    await lab.step(SETTLE);
    const bare = villageMapSheet();
    return { lines: [], problems: [...enlarged.problems, ...bare.problems] };
  } finally {
    parentNode!.insertBefore(paper, nextSibling);
    await drawnFrom({ w, h });
  }
}
