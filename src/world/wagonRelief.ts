// A single grid between the slanting edge of the meadow and the bridge.
// The pass uses the same samples along the river bank.
import { EAST_SILL, roadCut, roadHalf, roadLimits, roadX } from '../data/wagon.ts';
import { CROFT, HALT, SCREE, SNAG } from '../data/wagonStops.ts';
import { eased, noiseAt, ridgesAt } from './castle/pass/noise.ts';

const { left, right, far, near } = roadLimits;
const half = [0, 0.42, 0.9, 1.33, 1.6, 1.8, 1.98, 2.15, 2.32, 2.5, 2.7, 3, 3.35, 3.85, 4.4,
  ...Array.from({ length: 32 }, (_, i) => 5 + 0.72 * i), 28.5, 30, 33, 36, 39, 42, 45];
const lanes = [...half.slice(1).reverse().map(v => -v), ...half];
const bend = roadCut(left);
export const roadRows = Array.from({ length: (near - far) * 2 + 1 }, (_, i) => far + i / 2);
roadRows.splice(Math.ceil((bend - far) * 2), 0, bend);

export function roadRow(z: number) {
  const start = Math.max(left, roadX(EAST_SILL) + (z - EAST_SILL) * 0.75);
  const mid = roadX(z);
  return [start, ...lanes.map(d => Math.max(start, mid + d)), right];
}

export const bridgeRow = roadRow(far);

// The glades and footings stay level. Round the corners of their banks
// so a walker never crosses a crease where two slopes meet.
const clearings = [CROFT, HALT, SNAG, SCREE];
function underfoot(x: number, z: number, off: number) {
  if (off <= 6.5 || z <= 2 || z >= 132) return 0;
  let edge = eased((off - 6.5) / 5.9) * eased((z - 2) / 10) * eased((132 - z) / 10);
  for (const site of clearings) {
    const wide = site === CROFT || site === HALT;
    const dx = Math.abs(x - site.x) - (wide ? 5.9 : 2.9);
    const dz = Math.abs(z - site.z) - (wide ? 5.7 : 4.3);
    if (dx <= 0 && dz <= 0) return 0;
    const skirt = wide ? 8.8 : 5.4;
    if (dx < skirt && dz < skirt) edge *= eased(Math.hypot(Math.max(0, dx), Math.max(0, dz)) / skirt);
  }
  // Broad folds run diagonally across the valley. Vary the two sides
  // independently, letting some parts of the woodland dip below the road.
  const fold = noiseAt((x + z * 0.34) / 15, (z - x * 0.34) / 19, 482);
  const knoll = noiseAt(x / 9.5, z / 12, 617);
  const roots = noiseAt(x / 4.6, z / 5.3, 127);
  return edge * (0.64 + 1.72 * fold + 0.58 * knoll + 0.12 * roots);
}

export function roadHeight(x: number, z: number) {
  const d = x - roadX(z), off = Math.abs(d);
  // The steeper outer walls start beyond the walkable banks.
  const room = Math.max(roadHalf(z), roadHalf(z - 0.5), roadHalf(z + 0.5));
  const floor = underfoot(x, z, off);
  if (off <= room + 1.15 && floor === 0) return 0;
  const side = eased((off - room - 1.15) / 7.4);
  // Set the taller ridges back from the gate. The meadows there meet
  // the distant tree line, without a cliff along the edge of the field.
  const ridge = eased((off - 28) / 27) * eased((near - z) / 36);
  const vale = d > 0 ? 0.6 - 2.2 * Math.cos(z * 0.13) : 3.7 + 1.7 * Math.cos(z * 0.34);
  const peaks = ridge ? 21 * ridgesAt(d / 19, z / 19, 911, 4) + 2.6 : 0;
  const meadow = eased(Math.min(roadCut(x) - z, x - left, right - x) / 12);
  const slope = side * (vale + 2.6 * noiseAt(d / 9, z / 8, 67)
    + 0.65 * noiseAt(d / 2.6, z / 3.1, 26)) + ridge * peaks;
  // The tall ridge used to start right at the river cut. Its first row
  // rose 2.6 m above the pass in full view through the portcullis.
  const inland = eased((z - far) / 15);
  const shoulder = inland < 1 ? side * (0.59 + 0.29 * noiseAt(x / 6, z / 9, 112)) : 0;
  return meadow * (floor + shoulder * (1 - inland) + slope * inland);
}

// Find the grade in world space. Holding the road offset constant instead
// of x would twist the fallen leaves and lift the downhill edge of trunks.
export function bankPatch(surface: (d: number, z: number) => number, x: number, z: number, r: number) {
  const d = x - roadX(z), y = surface(d, z);
  const west = surface(d - r, z), east = surface(d + r, z);
  const north = surface(x - roadX(z - r), z - r), south = surface(x - roadX(z + r), z + r);
  const dx = (east - west) / (2 * r), dz = (south - north) / (2 * r);
  return { y, dx, dz, foot: Math.min(y - r * Math.hypot(dx, dz), west, east, north, south) };
}

/** Sample the same triangles as the trees and rocks under walkers' feet. */
export function footGrid(surface: (d: number, z: number) => number) {
  const half = 147, cell = 0.25, n = 2 * half / cell + 1;
  const heights = new Float32Array(n * n);
  for (let z = 1; z <= 133; z += cell) {
    const centre = roadX(z);
    const first = (z + half) / cell * n + half / cell;
    // Follow the bends and leave room for interpolation and a planted
    // foot beyond the navigable span.
    const radius = roadHalf(z) + 1.25;
    const end = Math.ceil((centre + radius) / cell) * cell;
    for (let x = Math.floor((centre - radius) / cell) * cell; x <= end; x += cell) {
      if (Math.abs(x - centre) <= 6) continue;
      heights[first + x / cell] = surface(x - centre, z);
    }
  }
  return { half, cell, n, heights, dais: false };
}
