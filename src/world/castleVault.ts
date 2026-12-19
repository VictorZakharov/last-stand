// The keep's hall's vault (world/castleKeep.ts lays the hall, castleHall.ts shows it): nine square bays of
// quadripartite rib vaults on four free-standing round columns and on pilasters along the walls, as a Romanesque
// undercroft is built. Every arch has one profile, a pointed arch springing at the capitals' abaci and crowning just
// under the hall's ceiling; a bay's vault is two pointed barrels crossing (its height over a point the higher of the
// two's: `vaultAt`), so its groins run along the diagonals, where its ribs follow them. Pointed transverse arches
// between the bays, wall arches along the walls, the ribs on the diagonals, each of stones laid along its curve
// (`tilt`); the webs between them a limewashed plaster (`vaultWebs`), as the masons left them.
import { Attribute, Geometry } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import type { StoneKind } from './castlePieces';
import type { Core, Placed } from './castleLayout';

/** a column's shaft's radius, a joint, a drum's (m) */
const SHAFT = 0.32, JOINT = 0.015, FINE = 0.006;
/** a column's courses from the floor (m): its plinth, the torus at its foot, its drums, the ring at its neck, its
 *  capital and abacus, up to where the arches spring */
const COLUMN = { plinth: 0.4, torus: 0.18, drums: 6, neck: 0.1, capital: 0.55, abacus: 0.15 };
const DRUM = (4.2 - COLUMN.plinth - COLUMN.torus - COLUMN.neck - COLUMN.capital - COLUMN.abacus) / COLUMN.drums;
/** the hall's inner half (m) and a bay's half: three bays across */
const INNER = 8;
export const BAY = INNER / 3;
/** where the arches spring (the abaci's tops) and their crowns (m) */
export const SPRING = 4.2, CROWN = 7.7;
/** a pointed arch's radius over a bay's half span: its two arcs each centred on the far side of its middle */
const RADIUS = ((CROWN - SPRING) ** 2 + BAY ** 2) / (2 * BAY);

/** A column's kinds of stone, as a column of shaft `radius` is built (m): its plinth, the torus at its foot, a drum,
 *  the ring at its neck, its cushion capital and its abacus, `square` across its capital and `abacus` across that. */
function columnKinds(radius: number, square: number, abacus: number, seed: number): StoneKind[] {
  const round = (r: number, high: number, edge: number, n: number): StoneKind =>
    ({ size: [2 * Math.PI * r, high - FINE, r], round: edge, seed: seed + n, drum: true, plain: true });
  const flat = { across: 0.004, along: 0.008 };
  return [
    { size: [square + 0.02, COLUMN.plinth - JOINT, square + 0.02], round: 0.012, seed },
    round(radius + 0.09, COLUMN.torus, 0.06, 1),
    round(radius, DRUM, 0.006, 2),
    round(radius + 0.03, COLUMN.neck, 0.03, 3),
    { size: [square, COLUMN.capital - FINE, square], round: 0.02, seed: seed + 4, cushion: radius + 0.03 },
    { size: [abacus, COLUMN.abacus - JOINT, abacus], round: 0.008, seed: seed + 5, rows: flat },
  ];
}
/** an engaged column's shaft's radius (m): the wall's responds, half in the wall */
const ENGAGED = 0.22;

/** The vault's kinds of stone: a free column's (`columnKinds`), an engaged column's, a transverse or wall arch's
 *  stone, a rib's and a boss where a bay's ribs cross. */
export const VAULT_KINDS: StoneKind[] = [
  ...columnKinds(SHAFT, 0.84, 1.0, 64),
  ...columnKinds(ENGAGED, 0.58, 0.8, 76),
  { size: [0.42 - JOINT, 0.32, 0.42], round: 0.014, seed: 71, rows: { across: 0.006, along: 0.01 } },
  { size: [0.42 - JOINT, 0.2, 0.22], round: 0.012, seed: 72, rows: { across: 0.006, along: 0.01 } },
  { size: [0.4, 0.26, 0.4], round: 0.05, seed: 75 },
];
/** where each column's kinds start, and the arch's, the rib's and the boss's */
const FREE = 0, WALL = 6, ARCH = 12, RIB = 13, BOSS = 14;

/** How high the arch over a bay's line stands `t` m from its middle (m), and how steeply (its slope). */
export function arch(t: number): { y: number; slope: number } {
  const c = BAY - RADIUS, along = Math.min(Math.abs(t), BAY) - c;
  const rise = Math.sqrt(Math.max(RADIUS ** 2 - along ** 2, 1e-6));
  return { y: SPRING + rise, slope: -Math.sign(t) * along / rise };
}

/** how high a web domes over its barrel between its ribs (m), at its middle: its highest under the hall's top */
const DOME = 0.2;

/** The vault's soffit over (x, z) in the hall (m): its bay's two barrels' higher (the one across the nearer
 *  side's), domed up between the groins and the arch it springs from, as a web laid freehand on its ribs is. */
export function vaultAt(x: number, z: number): number {
  const u = x - Math.round(x / (2 * BAY)) * 2 * BAY, v = z - Math.round(z / (2 * BAY)) * 2 * BAY;
  const out = Math.max(Math.abs(u), Math.abs(v)), across = Math.min(Math.abs(u), Math.abs(v));
  const bulge = out > 1e-6 ? DOME * (1 - (across / out) ** 2) * Math.sin(Math.PI * Math.min(out / BAY, 1)) : 0;
  return arch(across).y + bulge;
}

/** What the vault's laying is given: the castle's lists, its tints, and where its kinds start in the castle's. */
export interface VaultKit {
  stones: Placed[];
  cores: Core[];
  solid: Obstacle[];
  shade: () => number;
  warmth: () => number;
  random: () => number;
  first: number;
}

/** The vault's stones and the circles round its columns and pilasters, added to the kit's lists. */
export function layVault(kit: VaultKit): void {
  const put = (kind: number, x: number, y: number, z: number, turn: number, tilt = 0, top = false): void => {
    kit.stones.push({ kind: kit.first + kind, x, y, z, turn, tilt, top, shade: kit.shade(), warm: kit.warmth() });
  };
  const size = (kind: number): [number, number, number] => VAULT_KINDS[kind].size;
  /** a column of the kinds from `first` at (x, z), turned `turn` (a square's), its core `radius` */
  const column = (x: number, z: number, first: number, turn: number, radius: number): void => {
    let y = 0;
    const stack = (kind: number, high: number, spin = turn): void => {
      put(first + kind, x, y + high / 2, z, spin);
      y += high;
    };
    stack(0, COLUMN.plinth);
    stack(1, COLUMN.torus, kit.random() * Math.PI * 2);
    const shaft = y;
    for (let drum = 0; drum < COLUMN.drums; drum++) stack(2, DRUM, kit.random() * Math.PI * 2);
    stack(3, COLUMN.neck, kit.random() * Math.PI * 2);
    // (the shaft's core: what the drums' joints show behind them)
    kit.cores.push({ cylinder: [x, (shaft + y) / 2, z, radius - 0.03, y - shaft] });
    stack(4, COLUMN.capital);
    stack(5, COLUMN.abacus);
  };
  // --- the four free columns ---
  for (const [x, z] of [[-BAY, -BAY], [BAY, -BAY], [-BAY, BAY], [BAY, BAY]]) {
    column(x, z, FREE, 0, SHAFT);
    kit.solid.push({ x, z, r: 0.6, h: SPRING });
  }
  // --- the responds: engaged columns along the walls under the transverse arches, and one in each corner, each
  // its shaft standing proud of the wall by its radius and a little more ---
  for (const [nx, nz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
    const turn = Math.atan2(-nx, -nz), dx = -nz, dz = nx;
    for (const along of [-BAY, BAY]) {
      const x = nx * (INNER - 0.04) + dx * along, z = nz * (INNER - 0.04) + dz * along;
      column(x, z, WALL, turn, ENGAGED);
      kit.solid.push({ x, z, r: 0.4, h: SPRING });
    }
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const corner = INNER - 0.12;
    column(sx * corner, sz * corner, WALL, Math.atan2(-sx, -sz), ENGAGED);
  }
    // --- the arches: transverse between the bays, along the walls, and the ribs on each bay's diagonals ---
  const centres = [-2 * BAY, 0, 2 * BAY];
  /** stones of `kind` along the arch over the line through (x, z) along (dx, dz), `reach` m each way, its height
   *  `at` its distance along: each stone's top on the curve */
  const along = (x: number, z: number, dx: number, dz: number, reach: number, at: (s: number) => number,
    kind: number): void => {
    const steps = 600, points: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const s = -reach + 2 * reach * i / steps;
      points.push([s, at(s)]);
    }
    const lengths = [0];
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    const total = lengths[lengths.length - 1], [long, high] = size(kind);
    const count = Math.max(1, Math.round(total / (long + JOINT)));
    const turn = Math.atan2(-dz, dx);
    let i = 0;
    for (let n = 0; n < count; n++) {
      const middle = (n + 0.5) * total / count;
      while (i < lengths.length - 2 && lengths[i + 1] < middle) i++;
      const f = (middle - lengths[i]) / Math.max(lengths[i + 1] - lengths[i], 1e-9);
      const s = points[i][0] + (points[i + 1][0] - points[i][0]) * f;
      const y = points[i][1] + (points[i + 1][1] - points[i][1]) * f;
      const th = points[i + 1][0] - points[i][0], ty = points[i + 1][1] - points[i][1];
      const length = Math.hypot(th, ty), tilt = Math.atan2(ty, th);
      // (hung under the curve: its top on it)
      const down = high / 2, outH = -ty / length, outY = th / length;
      put(kind, x + dx * (s - outH * down), y - outY * down, z + dz * (s - outH * down), turn, tilt, true);
    }
  };
  for (const c of centres) {
    for (const line of [-BAY, BAY]) {
      along(line, c, 0, 1, BAY, (s) => arch(s).y, ARCH);
      along(c, line, 1, 0, BAY, (s) => arch(s).y, ARCH);
    }
    const wall = INNER - size(RIB)[2] / 2;
    for (const side of [-1, 1]) {
      along(side * wall, c, 0, 1, BAY, (s) => arch(s).y, RIB);
      along(c, side * wall, 1, 0, BAY, (s) => arch(s).y, RIB);
    }
  }
  for (const cx of centres) for (const cz of centres) {
    put(BOSS, cx, CROWN - 0.16, cz, Math.PI / 4, 0, true);
    for (const sign of [-1, 1]) {
      along(cx, cz, Math.SQRT1_2, sign * Math.SQRT1_2, BAY * Math.SQRT2, (s) => arch(s * Math.SQRT1_2).y, RIB);
    }
  }
}

/** The vault's webs between its ribs: each bay four triangles from its middle to its sides, each a domed pointed
 *  barrel's soffit (`vaultAt`), their normals facing down, sharp along the groins. */
export function vaultWebs(rows = 40): Geometry {
  const positions: number[] = [], normals: number[] = [], index: number[] = [];
  const centres = [-2 * BAY, 0, 2 * BAY];
  for (const cx of centres) for (const cz of centres) {
    // (each triangle: toward +x, -x, +z, -z from the bay's middle; its height the arch across it)
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const first = positions.length / 3;
      for (let j = 0; j <= rows; j++) {
        const out = j / rows * BAY;
        for (let i = 0; i <= rows; i++) {
          const across = (i / rows * 2 - 1) * out;
          // (across runs along the side: (-uz, ux))
          const x = cx + ux * out - uz * across, z = cz + uz * out + ux * across;
          positions.push(x, vaultAt(x, z), z);
          // (down: across the surface's slopes, each by a step either way)
          const e = 0.01, sx = (vaultAt(x + e, z) - vaultAt(x - e, z)) / (2 * e);
          const sz = (vaultAt(x, z + e) - vaultAt(x, z - e)) / (2 * e), length = Math.hypot(sx, 1, sz);
          normals.push(sx / length, -1 / length, sz / length);
        }
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < rows; i++) {
        const a = first + j * (rows + 1) + i, b = a + 1, c = a + rows + 1, d = c + 1;
        // (wound to face down: across then out turns up, whichever way the triangle points)
        index.push(a, d, b, a, c, d);
      }
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  geometry.setIndex(new Uint32Array(index));
  return geometry;
}
