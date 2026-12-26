// What's paved: ways along a line, aprons round what stands in them, laid by rows so each corner can be tinted, and the kerbs
// of long stones set on edge along them. The ward's (wardWays.ts) and the garden's walks (gardenGround.ts).
import type { WardSpot } from '../../data/castle';
import { smoothLine } from '../../data/castleGarden';
import { Attribute, Geometry, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import type { CastleMats } from './mats';
import { within, type Line } from './plots';

/** the ground's height at a spot */
export type Floor = (x: number, z: number) => number;
const LEVEL: Floor = () => 0;

/** something paved: its outline (a `hole` in it if one), and the lines of it that take a kerb (a way's ends run on into what
 *  it comes to) */
export interface Paved { outline: Line; hole?: Line; kerbs: readonly Line[]; rows?: readonly Row[] }
/** a row of spots across what's paved, each with how near it is to the edge, 0 its middle to 1 */
export type Row = readonly { at: WardSpot; edge: number }[];

/** how many cells a way's paving is laid across in */
const ACROSS = 9;

/** over how much of a way's end it widens to what it comes to (m) */
const WIDENS = 2.6;

/** A way `half` wide each side of its middle, smoothly along `through`, its edges wandering `by`; as wide as the steps or the
 *  gate it leaves (`from`) or comes to (`to`), its edges steady there. */
export function way(half: number, by: number, through: readonly WardSpot[], { from, to }: { from?: number; to?: number } = {}): Paved {
  const line = smoothLine(through, 24);
  // (its spots half a metre apart, whatever the bends)
  const spots: WardSpot[] = [line[0]];
  for (const spot of line) if (Math.hypot(spot[0] - spots[spots.length - 1][0], spot[1] - spots[spots.length - 1][1]) >= 0.5) spots.push(spot);
  // (its end in place of a spot right by it: laid twice, the last step had no length, and no way to go)
  const end = line[line.length - 1], before = spots[spots.length - 1];
  if (spots.length > 1 && Math.hypot(end[0] - before[0], end[1] - before[1]) < 0.1) spots.pop();
  spots.push(end);
  const seed = through[0][0];
  const edge = (side: number): WardSpot[] => spots.map(([x, z], k) => {
    const [[ax, az], [bx, bz]] = [spots[Math.max(0, k - 1)], spots[Math.min(spots.length - 1, k + 1)]];
    const long = Math.hypot(bx - ax, bz - az);
    const share = k * 0.5;
    let wide = half + by * Math.sin(share * 0.55 + side * 2) + by * 0.5 * Math.sin(share * 1.3 + side + seed);
    for (const [end, away] of [[from, k * 0.5], [to, (spots.length - 1 - k) * 0.5]] as const) {
      if (end !== undefined && away < WIDENS) wide += (end - wide) * (0.5 + 0.5 * Math.cos((Math.PI * away) / WIDENS));
    }
    const across = side * wide;
    return [x - ((bz - az) / long) * across, z + ((bx - ax) / long) * across] as const;
  });
  const [left, right] = [edge(-1), edge(1)];
  const rows = left.map(([lx, lz], k): Row => Array.from({ length: ACROSS + 1 }, (_, column) => {
    const share = column / ACROSS;
    return { at: [lx + (right[k][0] - lx) * share, lz + (right[k][1] - lz) * share], edge: Math.abs(share * 2 - 1) };
  }));
  return { outline: [...right, ...left.slice().reverse()], kerbs: [left, right], rows };
}

/** An apron of radius `r` about (x, z), its edge ragged by a share `by`. */
export function apron(r: number, by: number, seed: number, x: number, z: number): Paved {
  const steps = Math.max(28, Math.round(r * 16));
  const outline = Array.from({ length: steps }, (_, k) => {
    const angle = (TAU * k) / steps;
    const out = r * (1 + by * 0.25 * (Math.sin(angle * 3 + seed) + Math.sin(angle * 5 + seed * 2.3) * 0.6));
    return [x + Math.cos(angle) * out, z - Math.sin(angle) * out] as const;
  });
  const rows = (r > 5 ? Array.from({ length: 17 }, (_, k) => k / 16) : [0, 0.3, 0.55, 0.75, 0.88, 1]).map((edge): Row => [...outline, outline[0]].map(([ox, oz]) => (
    { at: [x + (ox - x) * edge, z + (oz - z) * edge], edge })));
  return { outline, kerbs: [[...outline, outline[0]]], rows };
}

/** Ground laid flat by its rows, its picture `metres` a repeat, each corner the colour `tint` gives it. */
export function tintedRows(rows: readonly Row[], metres: number, tint: (x: number, z: number, edge: number) => readonly number[],
  floor = LEVEL): Geometry {
  const laid = new Laid();
  const colours: number[] = [];
  const up = new Vec3(0, 1, 0);
  const corners = rows.map((row) => row.map(({ at: [x, z], edge }) => {
    colours.push(...tint(x, z, edge));
    return laid.corner(new Vec3(x, floor(x, z), z), up, x / metres, -z / metres);
  }));
  corners.forEach((row, k) => row.forEach((corner, column) => {
    if (k && column) laid.quad(corners[k - 1][column - 1], corners[k - 1][column], corner, row[column - 1], up);
  }));
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  return made;
}

/** Whether (x, z) is on what's `paved`. */
export const onPaving = ({ outline, hole }: Paved, x: number, z: number): boolean => within(outline, x, z) && !(hole && within(hole, x, z));

/** A kerb of long stones set on edge along every way and round every apron, none where one runs out over another. */
export function kerbs(parent: Node, mats: CastleMats, laidOut: readonly Paved[], seed = 203, floor = LEVEL,
  bare: (x: number, z: number) => boolean = () => false): void {
  const rng = mulberry(seed);
  const laid = new Laid();
  laidOut.forEach((paved, own) => {
    for (const line of paved.kerbs) {
      let left = 0;
      for (let k = 1; k < line.length; k++) {
        const [ax, az] = line[k - 1], [bx, bz] = line[k];
        const long = Math.hypot(bx - ax, bz - az);
        const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
        for (let at = left; at < long; at += 0.36) {
          const [x, z] = [ax + dx * (at + 0.17), az + dz * (at + 0.17)];
          left = at + 0.36 - long;
          if (bare(x, z) || laidOut.some((other, k) => k !== own && onPaving(other, x, z))) continue;
          kerbstone(laid, x, floor(x, z), z, dx, dz, rng);
        }
      }
    }
  });
  const kerb = new Mesh(laid.geometry(), mats.trim);
  kerb.receiveShadow = true;
  parent.add(kerb);
}

/** One kerbstone about (x, z), on ground `foot` high, along (dx, dz): its worn top and its four splayed sides. */
function kerbstone(laid: Laid, x: number, foot: number, z: number, dx: number, dz: number, rng: () => number): void {
  const [long, wide, high] = [0.165 + rng() * 0.008, 0.062 + rng() * 0.016, 0.034 + rng() * 0.012];
  const lean = (rng() - 0.5) * 0.012;
  const u = rng() * 3, v = rng() * 3;
  const corner = (along: number, across: number, up: boolean, face: Vec3): number => {
    const [a, b] = up ? [along * (long - 0.016), across * (wide - 0.016)] : [along * long, across * wide];
    return laid.corner(new Vec3(x + dx * a - dz * b, foot + (up ? high + lean * along : -0.01), z + dz * a + dx * b), face, u + a * 0.5, v + b * 0.5);
  };
  const up = new Vec3(0, 1, 0);
  laid.quad(corner(-1, -1, true, up), corner(1, -1, true, up), corner(1, 1, true, up), corner(-1, 1, true, up), up);
  for (const [along, across] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const face = new Vec3(dx * along - dz * across, 0.5, dz * along + dx * across).normalize();
    const [a, b]: [number, number][] = along ? [[along, -1], [along, 1]] : [[-1, across], [1, across]];
    laid.quad(corner(...a, false, face), corner(...b, false, face), corner(...b, true, face), corner(...a, true, face), face);
  }
}
