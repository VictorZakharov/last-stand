// A surface broken into plates (the Cinder Brute's rock): the borders of random cells, for grooves between them, and each
// cell's own number, for a plate standing prouder than the next (form/bodyForm.ts's `lumps`).
import { smooth } from './cloth';

/** a cell's own number along `axis`, 0 to 1 */
function own(x: number, y: number, z: number, seed: number, axis: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed + axis * 101, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A point's plate: how far it is from the plate's border (m), and the plate's own number (0 to 1). */
export interface Plate { off: number; own: number }

/** Plates about `size` m across: `at(x, y, z)` gives a point's, the same object each time. */
export function platesOf(size: number, seed: number): (x: number, y: number, z: number) => Plate {
  const plate: Plate = { off: 0, own: 0 };
  return (x, y, z) => {
    const [px, py, pz] = [x / size, y / size, z / size];
    const [cx, cy, cz] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
    let [first, second] = [9, 9];
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (let k = cz - 1; k <= cz + 1; k++) {
          const dx = i + 0.15 + 0.7 * own(i, j, k, seed, 0) - px;
          const dy = j + 0.15 + 0.7 * own(i, j, k, seed, 1) - py;
          const dz = k + 0.15 + 0.7 * own(i, j, k, seed, 2) - pz;
          const d = dx * dx + dy * dy + dz * dz;
          if (d < first) {
            [first, second] = [d, first];
            plate.own = own(i, j, k, seed, 3);
          } else if (d < second) second = d;
        }
      }
    }
    plate.off = (Math.sqrt(second) - Math.sqrt(first)) * 0.5 * size;
    return plate;
  };
}

/** how many cells of facets there are before they come round again, less one (a power of two, less one) */
const ROUND = 15;

/** Each cell's facet: its middle, its lean and how far it stands out, seven numbers a cell (worked out at each point
 *  asked, they were half a giant's sculpting). */
function facetCells(seed: number, lean: number): Float64Array {
  const count = ROUND + 1;
  const cells = new Float64Array(count ** 3 * 7);
  for (let k = 0; k < count; k++) {
    for (let j = 0; j < count; j++) {
      for (let i = 0; i < count; i++) {
        const numbers = Array.from({ length: 7 }, (_, axis) => own(i, j, k, seed, axis));
        const middle = numbers.slice(0, 3).map((share) => 0.15 + 0.7 * share);
        const leaning = numbers.slice(3, 6).map((share) => 2 * lean * (share - 0.5));
        cells.set([...middle, ...leaning, 0.12 * numbers[6]], (i + count * (j + count * k)) * 7);
      }
    }
  }
  return cells;
}

/**
 * Rock chipped into facets about `size` m across: how far out its surface stands at a point, 0 to about 0.3 of `size`,
 * each facet a shallow bowl leaning its own way, the edges between them sharp ridges with no step across.
 */
export function facetsOf(size: number, seed: number, lean = 0.22): (x: number, y: number, z: number) => number {
  const cells = facetCells(seed, lean);
  return (x, y, z) => {
    const [px, py, pz] = [x / size, y / size, z / size];
    const [cx, cy, cz] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
    let least = 9;
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (let k = cz - 1; k <= cz + 1; k++) {
          const at = ((i & ROUND) + (ROUND + 1) * ((j & ROUND) + (ROUND + 1) * (k & ROUND))) * 7;
          const dx = px - i - cells[at];
          const dy = py - j - cells[at + 1];
          const dz = pz - k - cells[at + 2];
          const height = 0.4 * (dx * dx + dy * dy + dz * dz) + dx * cells[at + 3] + dy * cells[at + 4] + dz * cells[at + 5]
            + cells[at + 6];
          if (height < least) least = height;
        }
      }
    }
    return (least + 0.05) * size;
  };
}

/** A groove along a border: its depth (m) at `off` from it, `wide` m either side, its floor flat. */
export const groove = (off: number, wide: number, deep: number): number => deep * smooth(wide, wide * 0.35, off);
