// `lab guidewalk --heroes`: each large picture of a hero, drawn from the one body dressed again for each way and
// briefly settled into it (`SETTLE`), beside the same way drawn from a hero built for it alone and given all the time
// to settle. What one pose left in him (a sleeve's cloth, a weapon still shown, his stance) must not show in the next
// one's picture, nor him caught on his way into it.
import type { Pictured, Tile } from './lab';
import * as portraits from '../../../src/ui/guide/portraits';
import * as heroArt from '../../../src/ui/guide/heroArt';
import type { Who } from '../../../src/ui/guide/portraits';

/** the side both are drawn at to be compared (px) */
const SIDE = 200;
/** how far apart a pixel's channel must be to count as differing (levels of 255), from every pixel of the other within
 *  `NEAR` (px: he settles a hair higher or lower), and the most of a picture may differ */
const APART = 40;
const NEAR = 2;
const MOST_APART = 0.022;
/** how long the one built alone settles, and in what steps (s) */
const LONG = { s: 1.6, step: 1 / 30 };
/** the pairs pictured, the furthest apart first */
const PAIRS = 4;

/** What the comparison found. */
export interface HeroLooks { line: string; problem: string | null; pictures: Pictured[] }

/** `pic` fitted in a square, over grey. */
function fitted(pic: HTMLCanvasElement): HTMLCanvasElement {
  const square = document.createElement('canvas');
  square.width = square.height = SIDE;
  const c = square.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#777';
  c.fillRect(0, 0, SIDE, SIDE);
  const share = Math.min(SIDE / pic.width, SIDE / pic.height);
  c.drawImage(pic, (SIDE - pic.width * share) / 2, SIDE - pic.height * share, pic.width * share, pic.height * share);
  return square;
}

const pixelsOf = (square: HTMLCanvasElement): Uint8ClampedArray =>
  square.getContext('2d')!.getImageData(0, 0, SIDE, SIDE).data;

/** Whether `a`'s pixel at (`x`, `y`) has one like it in `b`, within `NEAR` of there. */
function likeNear(a: Uint8ClampedArray, b: Uint8ClampedArray, x: number, y: number): boolean {
  const at = (y * SIDE + x) * 4;
  for (let row = Math.max(0, y - NEAR); row <= Math.min(SIDE - 1, y + NEAR); row++) {
    for (let column = Math.max(0, x - NEAR); column <= Math.min(SIDE - 1, x + NEAR); column++) {
      const other = (row * SIDE + column) * 4;
      if (Math.abs(a[at] - b[other]) <= APART && Math.abs(a[at + 1] - b[other + 1]) <= APART
        && Math.abs(a[at + 2] - b[other + 2]) <= APART) return true;
    }
  }
  return false;
}

/** The share of the square's pixels with none like them near where they are in the other. */
function shareApart(one: HTMLCanvasElement, other: HTMLCanvasElement): number {
  const a = pixelsOf(one);
  const b = pixelsOf(other);
  let apart = 0;
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) if (!likeNear(a, b, x, y)) apart++;
  return apart / (SIDE * SIDE);
}

/** The least two different ways of one hero are apart: the comparison must tell a wrong weapon. */
function leastBetween(names: string[], squares: HTMLCanvasElement[]): number {
  let least = 1;
  for (let at = 1; at < names.length; at++) {
    if (names[at].split(':')[0] !== names[at - 1].split(':')[0]) continue;
    least = Math.min(least, shareApart(squares[at], squares[at - 1]));
  }
  return least;
}

/** Both of a way's pictures, as the sheet lays them. */
const tilesOf = (dressed: HTMLCanvasElement, alone: HTMLCanvasElement): Tile[] => [
  { view: 'dressed again', png: dressed.toDataURL('image/png'), width: SIDE, height: SIDE },
  { view: 'built for it alone', png: alone.toDataURL('image/png'), width: SIDE, height: SIDE },
];

/** Every way of `names` ("warrior: dual") as it's drawn now beside one built for it alone; `until` steps frames till
 *  what it's given is so. */
export async function heroLooks(
  names: string[], until: (done: () => boolean) => Promise<boolean>,
): Promise<HeroLooks | null> {
  const ids = names.map((name) => `art:${name.replace(': ', ':')}` as Who);
  const dressed = ids.map((id) => portraits.portraitMade(id));
  if (dressed.some((pic) => !pic)) return null;
  const before = dressed.map((pic) => fitted(pic!));
  const pairs: { name: string; apart: number; tiles: Tile[] }[] = [];
  // (asked through the module: `main`'s side of an A/B has none)
  const settle = heroArt.SETTLE ?? { ...LONG };
  const brief = { ...settle };
  Object.assign(settle, LONG);
  try {
    for (const [at, id] of ids.entries()) {
      portraits.forgetPortraits();
      portraits.hurryPortraits([id]);
      if (!await until(() => portraits.portraitMade(id) !== null)) throw new Error(`lab: ${id} was never made alone`);
      const alone = fitted(portraits.portraitMade(id)!);
      pairs.push({ name: names[at], apart: shareApart(before[at], alone), tiles: tilesOf(before[at], alone) });
    }
  } finally {
    Object.assign(settle, brief);
  }
  pairs.sort((a, b) => b.apart - a.apart);
  const said = ({ name, apart }: { name: string; apart: number }): string => `${name} ${(apart * 100).toFixed(1)}%`;
  const over = pairs.filter((pair) => pair.apart > MOST_APART);
  const between = leastBetween(names, before);
  const blind = between <= MOST_APART ? 'two ways of one hero read as one picture: the comparison would miss a wrong '
    + 'weapon' : null;
  return {
    line: `dressed again beside built for it alone, the pixels over ${APART} levels apart: `
      + pairs.map(said).join(', ')
      + ` (two different ways: ${(between * 100).toFixed(1)}% at least)`,
    problem: over.length ? `drawn otherwise once dressed again: ${over.map(said).join(', ')}` : blind,
    pictures: pairs.slice(0, PAIRS).map((pair) => ({ label: said(pair), tiles: pair.tiles, notes: [] })),
  };
}
