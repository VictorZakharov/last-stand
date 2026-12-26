// The ward's ground: its trodden earth, the cobbled ways between their kerbs, the recruits' sand, the grass that comes up
// along the walls' feet, and the hill it all stands on, with the ridges of the pass round it.
import { valueNoise3 } from '../../core/patterns';
import { PLACES, SAND_R, WARD, WAY_BACK, type WardSpot } from '../../data/castle';
import { POSTERN } from '../../data/castleGarden';
import { Attribute, Geometry, Material, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import { COVERED, earthworks, SAND_TILE, sandTint, TILE, turfAt } from './earthworks';
import { Laid } from './eased';
import type { GreenMats, Planting } from './greenery';
import { hills } from './hills';
import { land } from './land';
import type { CastleMats } from './mats';
import { standingOn, within, type Line } from './plots';
import { turf } from './turf';
import { put } from './wallwork';

/** something paved: its outline (a `hole` in it if one), and the lines of it that take a kerb (a way's ends run on into what
 *  it comes to) */
export interface Paved { outline: Line; hole?: Line; kerbs: readonly Line[]; rows?: readonly Row[] }
/** a row of spots across what's paved, each with how near it is to the edge, 0 its middle to 1 */
export type Row = readonly { at: WardSpot; edge: number }[];

/** how many cells a way's paving is laid across in */
const ACROSS = 9;

/** A way `half` wide each side of its middle and `long`, about (x, z), turned `turn` from running along z, its edges wandering. */
export function way(half: number, long: number, by: number, x: number, z: number, turn = 0): Paved {
  const steps = Math.round(long / 0.5);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const edge = (side: number): WardSpot[] => Array.from({ length: steps + 1 }, (_, k) => {
    const share = (k / steps) * long;
    const across = side * (half + by * Math.sin(share * 0.55 + side * 2) + by * 0.5 * Math.sin(share * 1.3 + side + x));
    const along = (k / steps - 0.5) * long;
    return [x + across * c - along * s, z - across * s - along * c] as const;
  });
  const [left, right] = [edge(-1), edge(1)];
  const rows = left.map(([lx, lz], k): Row => Array.from({ length: ACROSS + 1 }, (_, column) => {
    const share = column / ACROSS;
    return { at: [lx + (right[k][0] - lx) * share, lz + (right[k][1] - lz) * share], edge: Math.abs(share * 2 - 1) };
  }));
  return { outline: [...right, ...left.slice().reverse()], kerbs: [left, right], rows };
}

/** An apron of radius `r` about (x, z), its edge ragged by a share `by`. */
function apron(r: number, by: number, seed: number, x: number, z: number): Paved {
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

/** the ward's cobbles: from the gate to the keep, round the fire and the well, from the arch to the well and from the road to
 *  the postern */
const COBBLED: readonly Paved[] = [
  way(1.75, 37.4, 0.16, 0, 2.3), apron(4.3, 0.22, 5, ...PLACES.fire), apron(2.5, 0.2, 9, ...PLACES.well),
  way(0.95, 9.6, 0.12, -11.9, WAY_BACK.z, Math.PI / 2), way(0.95, 18.6, 0.12, 10.4, POSTERN.z + 0.3, Math.PI / 2 + 0.035),
];
const SAND = apron(SAND_R + 0.5, 0.12, 3, ...PLACES.sand);

/** The ground: the ward's trodden earth, its cobbled ways, the recruits' sand, a wet patch by the trough, and the hill
 *  outside running off into the haze with its ridges. */
export function ground(parent: Node, mats: CastleMats): void {
  const lay = (geometry: Geometry, material: Material, y: number, metres: number): Mesh => {
    const flat = geometry.rotateX(-Math.PI / 2);
    const { position, uv } = flat.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / metres, -position.getZ(i) / metres);
    const mesh = put(parent, flat, material, 0, y, 0);
    mesh.castShadow = false;
    return mesh;
  };
  const flatOf = ({ outline }: Paved): Geometry => shapes.flat(new shapes.Outline(outline.map(([x, z]) => new Vec2(x, -z))), 1);
  earthworks(parent, mats, (x, z) => within(SAND.outline, x, z) || COBBLED.some((paved) => onPaving(paved, x, z)));
  COBBLED.forEach((paved, k) => put(parent, trampled(paved), mats.cobbles, 0, [0.012, 0.02, 0.016, 0.008, 0.006][k], 0).castShadow = false);
  put(parent, tintedRows(SAND.rows!, SAND_TILE, sandTint), mats.sand, 0, 0.014, 0).castShadow = false;
  // (what's slopped out of the trough: standing in two hollows, the earth dark round them)
  for (const [r, x, z, seed] of [[0.4, 12.18, -5.75, 4], [0.2, 12.0, -6.75, 1]]) {
    lay(flatOf(apron(r * 1.32, 0.42, seed, x, z)), mats.damp, 0.0055, TILE);
    put(parent, standingWater(apron(r, 0.42, seed, x, z), x, z), mats.puddle, 0, 0.0085, 0).castShadow = false;
  }
  kerbs(parent, mats, COBBLED);
  land(parent, mats);
  hills(parent);
}

/** a puddle's colour where the mud shows through at its edge, and where the sky lies on it */
const MUDDY = [0.085, 0.065, 0.042], SKY_ON_IT = [0.13, 0.165, 0.185];

/** Water stood in a hollow of the ground round (x, z): mud at its edge, the sky on the rest, more to one side of it. */
function standingWater({ outline }: Paved, x: number, z: number): Geometry {
  const laid = new Laid();
  const colours: number[] = [];
  const up = new Vec3(0, 1, 0);
  const rings = 5;
  let before: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const line = [...outline, outline[0]].map(([edgeX, edgeZ]) => {
      const [px, pz] = [x + (edgeX - x) * share, z + (edgeZ - z) * share];
      const deep = Math.min(1, (1 - share) * 2.4);
      const sky = deep * deep * (3 - 2 * deep) * (0.72 + 0.28 * Math.sin((px - x) * 4.6 - (pz - z) * 3.1 + 0.7));
      colours.push(...MUDDY.map((mud, k) => mud + (SKY_ON_IT[k] - mud) * sky));
      return laid.corner(new Vec3(px, 0, pz), up, px, -pz);
    });
    if (before.length) for (let k = 1; k < line.length; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], up);
    before = line;
  }
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  return made;
}

/** how much ground one tile of the cobbles' picture covers (m) */
const COBBLES = 2.4;
/** what a cobble's colour is where it's worn clean, where earth's trodden into it, where moss has it, and wet or sooty */
const TRODDEN = { worn: [1.16, 1.13, 1.08], earthy: [0.78, 0.62, 0.42], mossy: [0.7, 0.84, 0.44], wet: 0.66, soot: 0.5 } as const;

/** What's paved in cobbles, as feet and weather have left them: clean down their middle, earth trodden in from the edges,
 *  moss where nobody steps, dark by the well and black round the fire. */
function trampled({ rows }: Paved): Geometry {
  const mixed = (from: readonly number[], to: readonly number[], share: number): number[] => from.map((part, k) => part + (to[k] - part) * share);
  const within01 = (share: number): number => Math.min(1, Math.max(0, share));
  return tintedRows(rows!, COBBLES, (x, z, edge) => {
    const [broad, near] = [valueNoise3(x * 0.5, 2.7, z * 0.5, 41), valueNoise3(x * 1.7, 6.1, z * 1.7, 42)];
    const earth = within01((edge - 0.66) * 2.4 + (near - 0.5) * 1.5 + (broad - 0.55) * 1.1);
    const moss = within01((edge - 0.5) * 1.2 + (valueNoise3(x * 0.8, 9.4, z * 0.8, 43) - 0.6) * 4) * 0.75;
    const near2 = ([px, pz]: WardSpot, r: number): number => within01((r - Math.hypot(x - px, z - pz) + (near - 0.5) * 0.9) / 0.9);
    const dark = (1 - (1 - TRODDEN.wet) * near2(PLACES.well, 1.9) * near) * (1 - (1 - TRODDEN.soot) * near2(PLACES.fire, 2.1));
    const tint = mixed(mixed(TRODDEN.worn, TRODDEN.mossy, moss), TRODDEN.earthy, earth);
    return tint.map((part) => part * dark * (0.88 + 0.24 * near));
  });
}

/** Ground laid flat by its rows, its picture `metres` a repeat, each corner the colour `tint` gives it. */
export function tintedRows(rows: readonly Row[], metres: number, tint: (x: number, z: number, edge: number) => readonly number[]): Geometry {
  const laid = new Laid();
  const colours: number[] = [];
  const up = new Vec3(0, 1, 0);
  const corners = rows.map((row) => row.map(({ at: [x, z], edge }) => {
    colours.push(...tint(x, z, edge));
    return laid.corner(new Vec3(x, 0, z), up, x / metres, -z / metres);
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
export function kerbs(parent: Node, mats: CastleMats, laidOut: readonly Paved[], seed = 203): void {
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
          if (laidOut.some((other, k) => k !== own && onPaving(other, x, z))) continue;
          kerbstone(laid, x, z, dx, dz, rng);
        }
      }
    }
  });
  put(parent, laid.geometry(), mats.trim, 0, 0, 0).castShadow = false;
}

/** One kerbstone about (x, z) along (dx, dz): its worn top and its four splayed sides. */
function kerbstone(laid: Laid, x: number, z: number, dx: number, dz: number, rng: () => number): void {
  const [long, wide, high] = [0.165 + rng() * 0.008, 0.062 + rng() * 0.016, 0.034 + rng() * 0.012];
  const lean = (rng() - 0.5) * 0.012;
  const u = rng() * 3, v = rng() * 3;
  const corner = (along: number, across: number, up: boolean, face: Vec3): number => {
    const [a, b] = up ? [along * (long - 0.016), across * (wide - 0.016)] : [along * long, across * wide];
    return laid.corner(new Vec3(x + dx * a - dz * b, up ? high + lean * along : -0.01, z + dz * a + dx * b), face, u + a * 0.5, v + b * 0.5);
  };
  const up = new Vec3(0, 1, 0);
  laid.quad(corner(-1, -1, true, up), corner(1, -1, true, up), corner(1, 1, true, up), corner(-1, 1, true, up), up);
  for (const [along, across] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const face = new Vec3(dx * along - dz * across, 0.5, dz * along + dx * across).normalize();
    const [a, b]: [number, number][] = along ? [[along, -1], [along, 1]] : [[-1, across], [1, across]];
    laid.quad(corner(...a, false, face), corner(...b, false, face), corner(...b, true, face), corner(...a, true, face), face);
  }
}

const GRASSES = [0x54702f, 0x647a38, 0x7f8444, 0x496428], AMONG = [0x7d8a3c, 0x8a9444, 0x74823a, 0x869048];
/** the weeds' own, over their picture's: a green already, so a green here came out emerald */
const WEEDS = [0xa0935a, 0xac9d62, 0x8f8650];

/** A clump of grass about (x, z), thickest at its middle, a weed or a flower among it now and then. */
export function clump(planting: Planting, x: number, z: number, rng: () => number, tall = 0.27, greens: readonly number[] = GRASSES): void {
  const pick = Math.floor(rng() * greens.length), blades = 1 + Math.floor(rng() ** 2 * 3);
  for (let k = 0; k < blades; k++) {
    const [round, out] = [rng() * TAU, k * 0.09];
    planting.grass(x + Math.cos(round) * out, 0, z + Math.sin(round) * out, tall - out * 0.5 + rng() * 0.1, greens[(pick + (k > 2 ? 1 : 0)) % greens.length]);
  }
}

/** The grass and weeds that come up where nobody treads: thick along the walls' feet, thinner about what stands in the ward,
 *  and in worn islands between the ways. */
export function verges(parent: Node, planting: Planting, green: GreenMats, obstacles: readonly Obstacle[]): void {
  const rng = mulberry(4711);
  const reach = WARD.half;
  const stood = standingOn(obstacles);
  const bare = (x: number, z: number): boolean => stood.on(x, z, 0.03)
    || COVERED.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)
    || within(SAND.outline, x, z) || COBBLED.some((paved) => onPaving(paved, x, z));
  const grow = (x: number, z: number): void => {
    if (bare(x, z)) return;
    const kind = rng();
    // (among the turf a clump is as low and as green as it is, or it reads as set on it)
    const among = turfAt(x, z) > 0.3;
    if (kind < 0.8) clump(planting, x, z, rng, among ? 0.07 : undefined, among ? AMONG : undefined);
    else for (const off of [0, 0.09]) planting.tuft(x + off, 0.05, z + off, 0.2 + rng() * 0.16, WEEDS[Math.floor(rng() * 3)]);
    if (rng() < 0.12) planting.flower(x + 0.05, 0.13 + rng() * 0.06, z, 0.06, rng() < 0.55 ? 0xd9a92c : 0xb9b3a2);
  };
  // --- along the walls' feet, in drifts ---
  for (const [turn, from, to, out] of [[0, -reach, reach, reach], [1, -reach, reach, reach], [2, -reach, reach, reach], [3, -reach, -10.4, reach],
    [3, 10.4, reach, reach], [3, -7.6, -3.1, 16.45], [3, 3.1, 7.6, 16.45]]) {
    for (let along = from; along < to; along += 0.13) {
      const drift = 0.5 + 0.5 * Math.sin(along * 0.9 + turn * 2) * Math.sin(along * 0.37 + turn);
      if (rng() > 0.15 + 0.75 * drift) continue;
      const off = out - 0.17 - rng() * rng() * 0.7;
      const [x, z] = [[off, along], [along, off], [-off, along], [along, -off]][turn];
      grow(x, z);
    }
  }
  // --- about what stands in it, and in islands ---
  for (let tries = 0; tries < 5200; tries++) {
    const [x, z] = [(rng() * 2 - 1) * reach, (rng() * 2 - 1) * (reach - 2)];
    const near = stood.nearest(x, z);
    const island = 0.16 * turfAt(x, z) ** 2;
    if (rng() < Math.max(0.75 * Math.exp(-near / 0.12), island)) grow(x, z);
  }
  // --- and short grass where it's green ---
  turf(parent, green.turf, [-reach, reach, -reach, reach], (x, z) => {
    if (bare(x, z)) return null;
    const foot = 1 - (reach - Math.max(Math.abs(x), Math.abs(z))) / 1.3;
    const thick = Math.max(turfAt(x, z), foot * 0.8);
    if (thick < 0.12) return null;
    const dry = valueNoise3(x * 0.5, 5.2, z * 0.5, 51), light = 0.7 + 0.35 * valueNoise3(x * 1.9, 3.3, z * 1.9, 52);
    // (closest round the cook's fire, where one stands to talk to him, and close to its very edge there: elsewhere it's crossed)
    const byFire = Math.min(1, Math.max(0, (8 - Math.hypot(x - PLACES.cauldron[0], z - PLACES.cauldron[1])) / 3));
    const closed = Math.min(1, Math.max(0, (thick - 0.12) / 0.3));
    const sheets = 2 * thick * (1 - byFire) + 10 * closed ** 0.7 * byFire;
    return { thick: thick + (closed - thick) * byFire, sheets, tint: [light * (0.66 + 0.5 * dry), light * (0.68 + 0.15 * dry), light * (0.7 - 0.08 * dry)] };
  }, 881);
}

/** Ivy up a wall's face (its frame: x along it, z out of it) from its foot at x, `high` and spreading `wide` each side. */
export function ivy(planting: Planting, x: number, high: number, wide: number, seed: number, face: (x: number) => number = () => 0): void {
  const rng = mulberry(seed);
  const stems = 13;
  for (let stem = 0; stem < stems; stem++) {
    let [at, y] = [x + ((stem + 0.5) / stems - 0.5) * wide * 0.9, 0.05];
    const lean = ((stem + 0.5) / stems - 0.5) * 2 * wide;
    const top = high * (0.55 + 0.45 * rng()) * (1 - 0.25 * Math.abs((stem + 0.5) / stems - 0.5));
    for (let step = 0; y < top; step++) {
      const share = y / top;
      y += 0.11 + rng() * 0.05;
      at += (lean / (top / 0.13)) * 0.8 + (rng() - 0.5) * 0.16;
      const leaves = share < 0.8 ? 3 : 2;
      for (let leaf = 0; leaf < leaves; leaf++) {
        const px = at + (rng() - 0.5) * (0.34 - share * 0.16);
        planting.tuft(px, y + (rng() - 0.5) * 0.1, face(px) + 0.045 + rng() * 0.05, 0.36 - share * 0.13, [0x4a6a34, 0x587a3c, 0x426030, 0x6f7f3e][(step + leaf) % 4]);
      }
    }
  }
}
