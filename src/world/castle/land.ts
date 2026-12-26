// The land the castle stands on, seen over its walls and its garden's balustrade: pasture in every green rolling off to the
// ridges, bare where the rock comes through, and the rough grass, thistles and stones nearest the garden.
import { valueNoise3 } from '../../core/patterns';
import { WARD } from '../../data/castle';
import { byFountain, RAIL_LINE } from '../../data/castleGarden';
import { Attribute, Vec3, type Node } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { boulderGeo } from '../props';
import { Laid } from './eased';
import type { Planting } from './greenery';
import type { CastleMats } from './mats';
import { put } from './wallwork';

/** the middle of the castle's land, the ward and its garden (m): the hills stand round it */
export const LAND = { x: 13 };
/** the rounds of the land's sheet, from its middle out (m), and how many corners each has */
const ROUNDS = [0, 14, 20, 25, 30, 35, 40, 45, 50, 56, 63, 71, 80, 92, 108, 135, 190, 420], AROUND = 104;
/** how far out the land is level, for what stands on it, and how far on from there it's rolling in full (m) */
const LEVEL = 41, ROLLS = 26;

/** How high the land rolls at a spot (m). */
export function landHigh(x: number, z: number): number {
  const out = Math.hypot(x - LAND.x, z);
  const share = Math.min(1, Math.max(0, (out - LEVEL) / ROLLS));
  return -0.03 + share * share * (3 - 2 * share) * ((valueNoise3(x * 0.045, 2.2, z * 0.045, 21) - 0.42) * 6 + (valueNoise3(x * 0.13, 5.1, z * 0.13, 22) - 0.5) * 1.3);
}

/** The pasture. */
export function land(parent: Node, mats: CastleMats): void {
  const laid = new Laid();
  const colours: number[] = [];
  const spots: Vec3[] = [];
  const rows = ROUNDS.map((r) => Array.from({ length: AROUND + 1 }, (_, k) => {
    const way = (TAU * k) / AROUND;
    const [x, z] = [LAND.x + Math.sin(way) * r, Math.cos(way) * r];
    const at = new Vec3(x, landHigh(x, z), z);
    const [broad, near] = [valueNoise3(x * 0.07, 8.3, z * 0.07, 31), valueNoise3(x * 0.31, 4.9, z * 0.31, 32)];
    // (hay-coloured where it's dry, dark where it lies wet, worn to earth along the walls' feet)
    const dry = Math.min(1, Math.max(0, (broad - 0.5) * 3.2)), wet = Math.min(1, Math.max(0, (0.42 - broad) * 3.4));
    const light = 0.7 + 0.22 * (near - 0.5);
    const foot = Math.max(0, 1 - Math.abs(Math.max(Math.abs(x), Math.abs(z)) - WARD.half - WARD.thick) / 2.4);
    colours.push(light * (0.86 + 0.42 * dry - 0.22 * wet + 0.1 * foot), light * (1 + 0.04 * dry - 0.16 * wet - 0.12 * foot), light * (0.78 - 0.08 * dry - 0.12 * wet));
    spots.push(at);
    return laid.corner(at, new Vec3(0, 1, 0), x / 5, -z / 5);
  }));
  const covered = (k: number): boolean => Math.abs(spots[k].x) < WARD.half - 0.5 && Math.abs(spots[k].z) < WARD.half - 0.5;
  for (let row = 1; row < rows.length; row++) {
    for (let k = 1; k <= AROUND; k++) {
      const corners = [rows[row - 1][k - 1], rows[row - 1][k], rows[row][k], rows[row][k - 1]] as const;
      if (!corners.every(covered)) laid.quad(...corners, new Vec3(0, 1, 0));
    }
  }
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  made.computeVertexNormals();
  put(parent, made, mats.pasture, 0, 0, 0).castShadow = false;
}

/** What grows rough and lies about just past the garden's balustrade. */
export function roughGround(parent: Node, planting: Planting, mats: CastleMats): void {
  const rng = mulberry(5150);
  const line = RAIL_LINE.map(([x, z]) => byFountain(x, z));
  const [mx, mz] = byFountain(0, 0);
  for (let k = 0; k < 330; k++) {
    const nth = Math.min(line.length - 2, Math.floor(rng() * (line.length - 1))), share = rng();
    const [ax, az] = line[nth], [bx, bz] = line[nth + 1];
    const [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
    const long = Math.hypot(x - mx, z - mz), off = 1.1 + rng() * rng() * 15;
    const [px, pz] = [x + ((x - mx) / long) * off, z + ((z - mz) / long) * off];
    const y = landHigh(px, pz);
    if (k % 22 === 0) {
      const size = 0.24 + rng() * 0.5;
      put(parent, boulderGeo(900 + k, size, 1), mats.rubble, px, y + size * 0.1, pz, rng() * TAU).castShadow = false;
    } else if (k % 7 === 0) for (let n = 0; n < 5; n++) planting.tuft(px + (rng() - 0.5) * 0.7, y + 0.15 + n * 0.1, pz + (rng() - 0.5) * 0.7, 0.75, n % 2 ? 0x55703a : 0x6d8a46);
    else planting.tuft(px, y + 0.1, pz, 0.34 + rng() * 0.3, [0x7d8f45, 0x65823c, 0x8f9450, 0x587338][k % 4]);
  }
}
