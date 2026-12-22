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

/** A groove along a border: its depth (m) at `off` from it, `wide` m either side, its floor flat. */
export const groove = (off: number, wide: number, deep: number): number => deep * smooth(wide, wide * 0.35, off);
