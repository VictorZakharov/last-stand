// The keep's stone balustrades (storey.ts' galleries, greatStair.ts' flights, the garden's terrace): their moulded rails
// carried along a line, their turned balusters and their posts, and the plates they stand on.
import { mergeGeometries, Node, Vec2, Vec3, type Geometry, type Mat4, type Material, type Mesh, type Outline } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { boxWithUV } from '../propKit';
import { Laid } from './eased';
import { board, fine, framed, frieze, SECTIONS, trim } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** a baluster's turning, between its square foot and its square head: a ring, a belly, a neck, a collar and a bell */
const BALUSTER = [[0.054, 0.05], [0.056, 0.066], [0.036, 0.088], [0.04, 0.112], [0.071, 0.2], [0.072, 0.262], [0.05, 0.42], [0.031, 0.556], [0.049, 0.578],
  [0.049, 0.6], [0.032, 0.622], [0.045, 0.7], [0.057, 0.756]] as const;
/** its foot and its head, each run on into the stone it meets, which a flight's slope lifts off it at one side */
const BLOCKS = [{ wide: 0.128, from: -0.05, to: 0.052 }, { wide: 0.118, from: 0.755, to: 0.86 }] as const;
let made: Geometry | null = null;
function baluster(): Geometry {
  const turned = shapes.lathe(BALUSTER.map(([r, y]) => new Vec2(r, y)), 12);
  const blocks = BLOCKS.map(({ wide, from, to }) => boxWithUV(wide, to - from, wide, 0.7).translate(0, (from + to) / 2, 0));
  return mergeGeometries([turned, ...blocks].map((part) => (part.index ? part.toNonIndexed() : part)))!;
}
/** The balustrades: their height, how far apart their balusters and at most their posts are (m), and a baluster. */
export const RAIL = {
  high: 0.98, gap: 0.27, newels: 2.6,
  turned: (): Geometry => (made ??= baluster()).clone(),
};
type Half = readonly (readonly [across: number, up: number])[];
/** What's run along a line, one half of it from under its middle round to over it (m): the rail a hand is laid on, its
 *  top at `RAIL.high`; the course the balusters stand on; and the coping of a stair's string. */
export const RUN: Record<'rail' | 'course' | 'coping', Half> = {
  rail: [[0, -0.115], [0.05, -0.115], [0.062, -0.1], [0.05, -0.082], [0.052, -0.066], [0.088, -0.052], [0.102, -0.03], [0.102, -0.008], [0.09, 0.016],
    [0.058, 0.032], [0, 0.036]],
  course: [[0, 0], [0.092, 0], [0.092, 0.03], [0.08, 0.046], [0.076, 0.07], [0, 0.07]],
  coping: [[0, -0.045], [0.15, -0.045], [0.158, -0.02], [0.176, -0.008], [0.18, 0.012], [0.172, 0.028], [0.13, 0.05], [0, 0.05]],
};
/** the stairs' closed strings: how thick, and how far their tops stand over the steps' edges (m) */
export const STRING = { thick: 0.26, over: 0.1 };
/** metres of wall a repeat of its stones covers, as keep.ts' */
const TEXEL = 0.5;

/** A solid that keeps a body off alone, on the upper floor (`aloft`), the lower, or both. */
export interface KeepOff { geometry: Geometry; at: Mat4; name: string; aloft?: boolean }

/** An outline's plate, `thick` deep about z = 0, its stones laid as the walls'. */
export function plate(outline: Outline, thick: number): Geometry {
  const geometry = shapes.extrude(outline, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return geometry;
}

/** how alike two facets of a moulding must face to be one round (the cosine between them) */
const ROUND = 0.62;

/** A moulding carried along `line`, upright across it: `half` its one half, the other its mirror; its ends are left open. */
export function carried(parent: Node, line: readonly Vec3[], half: Half, material: Material): Mesh {
  const section = [...half, ...half.slice(1, -1).reverse().map(([across, up]) => [-across, up] as const)];
  const facets = section.map(([across, up], k) => {
    const [nextAcross, nextUp] = section[(k + 1) % section.length];
    return new Vec2(nextUp - up, across - nextAcross).normalize();
  });
  const laid = new Laid();
  let round = 0;
  facets.forEach((facet, k) => {
    const [before, after] = [facets.at(k - 1)!, facets[(k + 1) % facets.length]];
    const ends = [section[k], section[(k + 1) % section.length]] as const;
    const ways = [before, after].map((other) => (other.dot(facet) > ROUND ? facet.clone().add(other).normalize() : facet));
    const deep = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]);
    let run = 0;
    let last: number[] = [];
    line.forEach((at, step) => {
      const ahead = line[Math.min(line.length - 1, step + 1)].clone().sub(line[Math.max(0, step - 1)]).setY(0).normalize();
      const across = new Vec3(ahead.z, 0, -ahead.x);
      if (step) run += at.distanceTo(line[step - 1]);
      const corners = ends.map(([out, up], end) => laid.corner(at.clone().addScaledVector(across, out).add(new Vec3(0, up, 0)),
        across.clone().multiplyScalar(ways[end].x).add(new Vec3(0, ways[end].y, 0)), run * TEXEL, (round + end * deep) * TEXEL));
      if (step) laid.quad(last[0], last[1], corners[1], corners[0], across.multiplyScalar(facet.x).add(new Vec3(0, facet.y, 0)));
      last = corners;
    });
    round += deep;
  });
  return add(parent, laid.geometry(), material);
}

/** a post's ball on its neck, turned in one */
const BALL = [[0.062, 0], [0.066, 0.012], [0.04, 0.024], [0.032, 0.042], [0.05, 0.05], [0.078, 0.082], [0.088, 0.12], [0.078, 0.158], [0.05, 0.19],
  [0.018, 0.206], [0.014, 0.22], [0, 0.226]] as const;

/** A post of a balustrade: a moulded foot, a vine cut up each face, a cornice, and a gilt ball. */
export function newel(parent: Node, mats: CastleMats, x: number, y: number, z: number, { side = 0.22, high = RAIL.high + 0.12 } = {}): void {
  const node = framed(parent, x, y, z);
  board(node, side, high - 0.005, side, 0, 0.005, 0, mats.marble, { ease: 0.008 });
  trim(node, SECTIONS.foot, side, side, 0.036, 0.13, 0, 0.003, -side / 2, mats.marble, false);
  trim(node, SECTIONS.cornice, side, side, 0.046, 0.085, 0, high - 0.075, -side / 2, mats.marble, false);
  board(node, side + 0.082, 0.03, side + 0.082, 0, high + 0.0085, 0, mats.marble, { ease: 0.008 });
  for (let k = 0; k < 4; k++) {
    const face = framed(node, 0, 0, 0, (k * Math.PI) / 2);
    frieze(face, mats, 'vine', high - 0.38, Math.min(0.17, side * 0.6), 0, 0.15 + (high - 0.24) / 2, side / 2, { material: mats.carvedStone }).rotation.z = Math.PI / 2;
  }
  fine(add(node, shapes.lathe(BALL.map(([r, up]) => new Vec2(r, up)), 28), mats.gold, 0, high + 0.037, 0)).scale.setScalar(side > 0.3 ? 1.4 : 1);
}

/** A balustrade from `a` to `b` (on the floor or up a stair's string), its posts between them, not at them. */
export function balustrade(parent: Node, mats: CastleMats, a: Vec3, b: Vec3): void {
  const along = b.clone().sub(a);
  const flat = Math.hypot(along.x, along.z);
  const lift = (by: number): [Vec3, Vec3] => [a.clone().add(new Vec3(0, by, 0)), b.clone().add(new Vec3(0, by, 0))];
  carried(parent, lift(0), RUN.course, mats.marble);
  carried(parent, lift(RAIL.high), RUN.rail, mats.marble);
  const posts = along.y ? 0 : Math.max(0, Math.ceil(flat / RAIL.newels) - 1);
  for (let k = 1; k <= posts; k++) {
    const at = a.clone().addScaledVector(along, k / (posts + 1));
    newel(parent, mats, at.x, at.y, at.z);
  }
  const count = Math.max(1, Math.round(flat / RAIL.gap));
  // A straight run has one bearing. Leave the separate turns to the curved stair.
  const turned = RAIL.turned().rotateY(Math.atan2(along.x, along.z));
  for (let k = 0; k < count; k++) {
    const share = (k + 0.5) / count;
    if (posts && Math.abs(((share * (posts + 1)) % 1) - 0.5) > 0.5 - 0.18 / (flat / (posts + 1))) continue;
    const at = a.clone().addScaledVector(along, share);
    add(parent, turned, mats.marble, at.x, at.y + 0.062, at.z);
  }
}
