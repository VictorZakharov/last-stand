// The ward's ground: its trodden earth, the cobbled ways between their kerbs, the recruits' sand, the grass that comes up
// along the walls' feet, and the hill it all stands on, with the ridges of the pass round it.
import { Attribute, DoubleSide, Geometry, LitMaterial, Material, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { PLACES, SAND_R, WARD, WAY_BACK, type WardSpot } from '../../data/castle';
import { POSTERN } from '../../data/castleGarden';
import type { Obstacle } from '../../types';
import { mulberry, TAU } from '../../util';
import { COVERED, earthworks, SAND_TILE, SAND_TINT, TILE, turfAt } from './earthworks';
import { Laid } from './eased';
import type { Planting } from './greenery';
import { LAND, land } from './land';
import type { CastleMats } from './mats';
import { put } from './wallwork';

type Line = readonly WardSpot[];
/** something paved: its outline (a `hole` in it if one), and the lines of it that take a kerb (a way's ends run on into what
 *  it comes to) */
export interface Paved { outline: Line; hole?: Line; kerbs: readonly Line[] }

/** A way `half` wide each side of its middle and `long`, about (x, z), turned `turn` from running along z, its edges wandering. */
export function way(half: number, long: number, by: number, x: number, z: number, turn = 0): Paved {
  const steps = Math.round(long / 0.7);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const edge = (side: number): WardSpot[] => Array.from({ length: steps + 1 }, (_, k) => {
    const share = (k / steps) * long;
    const across = side * (half + by * Math.sin(share * 0.55 + side * 2) + by * 0.5 * Math.sin(share * 1.3 + side + x));
    const along = (k / steps - 0.5) * long;
    return [x + across * c - along * s, z - across * s - along * c] as const;
  });
  const [left, right] = [edge(-1), edge(1)];
  return { outline: [...right, ...left.slice().reverse()], kerbs: [left, right] };
}

/** An apron of radius `r` about (x, z), its edge ragged by a share `by`. */
export function apron(r: number, by: number, seed: number, x: number, z: number): Paved {
  const steps = Math.max(28, Math.round(r * 16));
  const outline = Array.from({ length: steps }, (_, k) => {
    const angle = (TAU * k) / steps;
    const out = r * (1 + by * 0.25 * (Math.sin(angle * 3 + seed) + Math.sin(angle * 5 + seed * 2.3) * 0.6));
    return [x + Math.cos(angle) * out, z - Math.sin(angle) * out] as const;
  });
  return { outline, kerbs: [[...outline, outline[0]]] };
}

/** the ward's cobbles: from the gate to the keep, round the fire and the well, from the arch to the well and from the road to
 *  the postern */
const COBBLED: readonly Paved[] = [
  way(1.75, 37.4, 0.16, 0, 2.3), apron(4.3, 0.22, 5, ...PLACES.fire), apron(2.5, 0.2, 9, ...PLACES.well),
  way(0.95, 9.6, 0.12, -11.9, WAY_BACK.z, Math.PI / 2), way(0.95, 18.6, 0.12, 10.4, POSTERN.z + 0.3, Math.PI / 2 + 0.035),
];
const SAND = apron(SAND_R + 0.5, 0.12, 3, ...PLACES.sand);

/** Whether (x, z) is inside `outline`. */
export function within(outline: Line, x: number, z: number): boolean {
  let inside = false;
  outline.forEach(([ax, az], k) => {
    const [bx, bz] = outline[(k + 1) % outline.length];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  });
  return inside;
}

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
  COBBLED.forEach((paved, k) => lay(flatOf(paved), mats.cobbles, [0.012, 0.02, 0.016, 0.008, 0.006][k], 2.4));
  const sand = lay(flatOf(SAND), mats.sand, 0.014, SAND_TILE).geometry;
  sand.setAttribute('color', new Attribute(new Float32Array(Array.from({ length: sand.attributes.position.count }, () => SAND_TINT).flat()), 3));
  // (what's slopped out of the trough: standing in two hollows, the earth dark round them)
  for (const [r, x, z, seed] of [[0.4, 12.18, -5.75, 4], [0.2, 12.0, -6.75, 1]]) {
    lay(flatOf(apron(r * 1.32, 0.42, seed, x, z)), mats.damp, 0.0055, TILE);
    lay(flatOf(apron(r, 0.42, seed, x, z)), mats.puddle, 0.0085, 1);
  }
  kerbs(parent, mats, COBBLED);
  land(parent, mats);
  ridges(parent, mats);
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

const GRASSES = [0x54702f, 0x647a38, 0x7f8444, 0x496428], WEEDS = [0x5f7d3a, 0x6b8542, 0x4f6d33];

/** A clump of grass about (x, z), thickest at its middle, a weed or a flower among it now and then. */
export function clump(planting: Planting, x: number, z: number, rng: () => number, tall = 0.27, greens: readonly number[] = GRASSES): void {
  const pick = Math.floor(rng() * greens.length), blades = 3 + Math.floor(rng() * 4);
  for (let k = 0; k < blades; k++) {
    const [round, out] = [rng() * TAU, k * 0.035];
    planting.grass(x + Math.cos(round) * out, 0, z + Math.sin(round) * out, tall - out * 0.5 + rng() * 0.1, greens[(pick + (k > 2 ? 1 : 0)) % greens.length]);
  }
}

/** The grass and weeds that come up where nobody treads: thick along the walls' feet, thinner about what stands in the ward,
 *  and in worn islands between the ways. */
export function verges(planting: Planting, obstacles: readonly Obstacle[]): void {
  const rng = mulberry(4711);
  const reach = WARD.half;
  const bare = (x: number, z: number): boolean => obstacles.some((one) => Math.hypot(x - one.x, z - one.z) < one.r + 0.03)
    || COVERED.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)
    || within(SAND.outline, x, z) || COBBLED.some((paved) => onPaving(paved, x, z));
  const grow = (x: number, z: number): void => {
    if (bare(x, z)) return;
    const kind = rng();
    if (kind < 0.8) clump(planting, x, z, rng);
    else for (const off of [0, 0.09]) planting.tuft(x + off, 0.05, z + off, 0.2 + rng() * 0.16, WEEDS[Math.floor(rng() * 3)]);
    if (rng() < 0.12) planting.flower(x + 0.05, 0.19 + rng() * 0.07, z, 0.06, rng() < 0.55 ? 0xd9a92c : 0xb9b3a2);
  };
  // --- along the walls' feet, in drifts ---
  for (const [turn, from, to, out] of [[0, -reach, reach, reach], [1, -reach, reach, reach], [2, -reach, reach, reach], [3, -reach, -10.4, reach], [3, 10.4, reach, reach], [3, -7.6, -3.1, 16.45], [3, 3.1, 7.6, 16.45]]) {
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
    const near = obstacles.reduce((least, one) => Math.min(least, Math.hypot(x - one.x, z - one.z) - one.r), Infinity);
    const island = 0.5 * turfAt(x, z) ** 2;
    if (rng() < Math.max(0.75 * Math.exp(-near / 0.12), island)) grow(x, z);
  }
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

/** The hills round the pass, two rings of ridges fading into the haze. */
function ridges(parent: Node, mats: CastleMats): void {
  const rng = mulberry(77);
  const far = new LitMaterial({ color: 0x5d7a63, roughness: 1, side: DoubleSide });
  for (const [r, high, material] of [[96, 13, mats.grass], [142, 34, far]] as const) {
    const peaks = 72;
    const tops = Array.from({ length: peaks }, () => 0.45 + rng() * 0.55);
    const profile = shapes.lathe([new Vec2(r - 26, -0.4), new Vec2(r - 9, high * 0.42), new Vec2(r, high), new Vec2(r + 8, 0)],
      peaks);
    const { position } = profile.attributes;
    for (let i = 0; i < position.count; i++) {
      const around = Math.round((Math.atan2(position.getZ(i), position.getX(i)) / TAU + 1) * peaks) % peaks;
      const share = (tops[around] + tops[(around + 1) % peaks] + tops[(around + 2) % peaks]) / 3;
      position.setY(i, position.getY(i) * share);
    }
    profile.computeVertexNormals();
    const ridge = put(parent, profile, material, LAND.x, 0, 0);
    ridge.castShadow = ridge.receiveShadow = false;
  }
}

