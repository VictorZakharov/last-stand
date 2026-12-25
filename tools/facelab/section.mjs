// Face harness, the head's sections: across the head at several heights, how far out its side reaches at each depth
// (front to back), from its distance field. A lump on the side of the face, a crevice between the cheek and the ear or
// a temple narrower than the cheekbones reads here as numbers, where a picture shows only a dark patch that the light
// may have made (the mage's cheeks, 2026-10-27).
//   node tools/facelab/section.mjs <class> [heights, mm up from the chin: 60,75,90,100,110] [depths: -60..100 by 10]
//   node tools/facelab/section.mjs <class> profile [from,to,step: 0,140,2]: how far forward the middle of the face
//   reaches at each height (the lips, the groove under them and the chin as numbers)
import { loadFace } from './sdf.mjs';

const [CLS = 'mage', ROWS, COLUMNS] = process.argv.slice(2);
const DEPTHS = Array.from({ length: 17 }, (_, i) => -60 + 10 * i);
/** no head is wider to a side than this, or reaches farther forward or back (mm from the middle) */
const WIDEST = 120;
const FOREMOST = 160;
const REARMOST = -120;

/** the numbers of a list between commas, or `fallback` when it isn't given */
const listOr = (argument, fallback) => (argument ? argument.split(',').map(Number) : fallback);

/** how far out (mm from the middle) the skin is at this height and depth: the last point inside, marching out */
function sideAt(distance, y, z) {
  if (distance(0, y, z) > 0) return NaN;
  let inside = 0;
  while (inside < WIDEST && distance(inside + 1, y, z) <= 0) inside += 1;
  let outside = inside + 1;
  for (let k = 0; k < 12; k++) {
    const middle = (inside + outside) / 2;
    if (distance(middle, y, z) <= 0) inside = middle;
    else outside = middle;
  }
  return inside;
}

/** how far forward (mm) the skin is at the middle at this height: the last point inside, marching forward */
function frontAt(distance, y) {
  let z = FOREMOST;
  while (z > REARMOST && distance(0, y, z) > 0) z -= 0.25;
  return z;
}

/** the middle of the face, a line a height */
function printProfile(distance, [from, to, step]) {
  console.log(`${CLS}: the face's middle, how far forward (mm) by height (mm up from the chin)`);
  for (let y = from; y <= to; y += step) {
    console.log(String(y).padStart(6) + frontAt(distance, y).toFixed(2).padStart(9));
  }
}

/** the head's half-width at each height and depth, a table */
function printSections(distance, heights, depths) {
  const cell = (width) => (Number.isNaN(width) ? '-' : width.toFixed(0)).padStart(5);
  console.log(`${CLS}: the head's half-width (mm) by height (rows, mm up from the chin) and depth (columns, mm ` +
    'forward)');
  console.log('  y \\ z' + depths.map((z) => String(z).padStart(5)).join(''));
  for (const y of heights) {
    console.log(String(y).padStart(6) + depths.map((z) => cell(sideAt(distance, y, z))).join(''));
  }
}

const { face, close } = await loadFace();
const shape = face.FACES[CLS];
if (!shape) throw new Error(`section: no face ${CLS}`);
const distance = (x, y, z) => face.headSDF(x, y, z, shape);
if (ROWS === 'profile') printProfile(distance, listOr(COLUMNS, [0, 140, 2]));
else printSections(distance, listOr(ROWS, [60, 75, 90, 100, 110]), listOr(COLUMNS, DEPTHS));
await close();
