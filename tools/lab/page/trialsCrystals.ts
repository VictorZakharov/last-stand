// `lab trials`' crystals against the rock they grow out of (`src/world/trials/crystals.ts`): every shaft's foot must
// lie inside rock, and no shaft may run on into rock again past where it comes out (Kenneth's round 17, "Some crystals
// appear to be floating still": a tower's face cluster seen from below, its shafts' open feet in the air before the
// face, one stabbing in through it). Read off what the room's build recorded in dev builds (`CRYSTALS_GROWN`): each
// cluster's shafts as laid, its own rock, and the rock it grows out of as drawn (a tower's skin, the island's floor and
// cliffs, a wall's slice and the roof): never the shape the game roots them by (`Ground`), which this checks.
// A shaft's foot is its first six points' corners (`shaft`: six sides of nine, a side's first point a corner of its
// foot, its last the tip). A point is inside rock by the parity of the faces a ray climbing from it crosses: an odd
// count inside a solid's skin (a tower, the island, a cluster's own rock, all open only far below), an even count
// past a shell round the air (the walls and roof: from the air a ray crosses them once more). The faces' winding is
// never read (the towers' are wound facing in). Three rays vote, climbing at about 45 degrees three ways round: a
// ray straight up ran along the towers' near upright facets, and their wobbles flipped its count deep in the
// air. Its canary lifts one tower shaft out along itself till its foot is `CANARY_LIFT` m out of the rock:
// it must be found.
import { Vec3, type Geometry } from './sceneApi.ts';
import { CRYSTALS_GROWN, type Grown } from '../../../src/world/trials/crystals';

/** What the crystals' check found. */
export interface CrystalsFound { lines: string[]; problems: string[]; caught: boolean }

/** the points of a shaft's side, its corner of the foot, and its tip (`shaft` in crystals.ts) */
const SHAFT = { side: 9, foot: 0, tip: 8 } as const;
/** how far inside the rock each foot corner must be (m, along the shaft) */
const SUNK = 0.02;
/** how far short of its tip a shaft may meet rock again without counting (m): a tip brushing a face */
const TIP_SLACK = 0.05;
/** the points read along a shaft for where it comes out and whether it goes in again */
const ALONG = 16;
/** how far back along a shaft its gap to the rock is looked for (m), and the step */
const GAP = { most: 4, step: 0.05 } as const;
/** how far the canary lifts a tower shaft off its foot (m, along it) */
const CANARY_LIFT = 0.3;
/** the rays' ways: climbing about 45 degrees, three ways round, off every axis (unit once made) */
const UPS: readonly Vec3[] = [new Vec3(0.97, 1, 0.26), new Vec3(-0.71, 1, 0.71), new Vec3(-0.26, 1, -0.97)]
  .map((v) => v.normalize());
/** how far a ray goes (m): past the walls and the roof */
const UP_TO = 200;

/** Triangles a ray is counted across: each one's three corners, and its box across (x, z). */
export class Faces {
  private readonly points: number[] = [];
  private readonly across: number[] = [];

  /** The faces of `geometries`, in the room's frame as they're laid. */
  constructor(geometries: readonly Geometry[]) {
    for (const g of geometries) this.add(g);
  }

  /** Every triangle of `g`. */
  private add(g: Geometry): void {
    const p = g.attributes.position, index = g.index, count = index ? index.count : p.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const corners = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
      const xs = corners.map((c) => p.getX(c)), zs = corners.map((c) => p.getZ(c));
      for (const c of corners) this.points.push(p.getX(c), p.getY(c), p.getZ(c));
      this.across.push(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs));
    }
  }

  /** Whether most of the rays from `p` cross these faces an odd number of times. */
  oddFrom(p: Vec3): boolean {
    let odd = 0;
    for (const up of UPS) if (this.crossings(p, up) % 2 === 1) odd++;
    return odd * 2 > UPS.length;
  }

  /** How many of these faces the ray from `p` along `up` crosses within `UP_TO` m. */
  private crossings(p: Vec3, up: Vec3): number {
    const end = p.clone().addScaledVector(up, UP_TO);
    const x0 = Math.min(p.x, end.x), x1 = Math.max(p.x, end.x), z0 = Math.min(p.z, end.z), z1 = Math.max(p.z, end.z);
    let count = 0;
    for (let tri = 0; tri < this.across.length / 4; tri++) {
      const box = tri * 4;
      if (
        this.across[box] > x1 ||
        this.across[box + 1] < x0 ||
        this.across[box + 2] > z1 ||
        this.across[box + 3] < z0
      ) {
        continue;
      }
      const t = this.cross(tri, p, up);
      if (t !== null && t > 0 && t <= UP_TO) count++;
    }
    return count;
  }

  /** How far along the ray from `o` along `d` it meets triangle `tri`, if it does (Möller and Trumbore). */
  private cross(tri: number, o: Vec3, d: Vec3): number | null {
    const q = this.points, at = tri * 9, ax = q[at], ay = q[at + 1], az = q[at + 2];
    const e1x = q[at + 3] - ax, e1y = q[at + 4] - ay, e1z = q[at + 5] - az;
    const e2x = q[at + 6] - ax, e2y = q[at + 7] - ay, e2z = q[at + 8] - az;
    const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) return null;
    const tx = o.x - ax, ty = o.y - ay, tz = o.z - az;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) return null;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (d.x * qx + d.y * qy + d.z * qz) / det;
    if (v < 0 || u + v > 1) return null;
    return (e2x * qx + e2y * qy + e2z * qz) / det;
  }
}

/** The rock round one cluster: its own and what it grows out of. */
interface Rock {
  /** whether `p` is inside the cluster's own rock or what it grows out of */
  inside(p: Vec3): boolean;
  /** whether `p` is inside what it grows out of (a tower, a wall...), not its own rock */
  inGround(p: Vec3): boolean;
}

/** The faces of each set of geometries met so far, made once (a tower's clusters share its skin). */
const facesMade = new Map<Geometry, Faces>();

/** The faces of `geometries`, made once a set (keyed by its first). */
function facesOf(geometries: readonly Geometry[]): Faces {
  const made = facesMade.get(geometries[0]) ?? new Faces(geometries);
  facesMade.set(geometries[0], made);
  return made;
}

/** The rock round `grown`: inside its own rock, or inside the rock it grows out of. */
function rockOf(grown: Grown): Rock {
  const own = grown.rock ? new Faces([grown.rock]) : null;
  const ground = grown.ground ? facesOf(grown.ground.geometries) : null;
  const shell = grown.ground?.shell ?? false;
  const inGround = (p: Vec3): boolean => ground !== null && ground.oddFrom(p) !== shell;
  return { inGround, inside: (p) => inGround(p) || (own?.oddFrom(p) ?? false) };
}

/** A shaft as laid: its foot's six corners and its tip, in the room's frame. */
export interface Shaft { foot: Vec3[]; tip: Vec3 }

/** Shaft `g` as laid (`shaft`'s points). */
export function shaftOf(g: Geometry): Shaft {
  const p = g.attributes.position, at = (i: number): Vec3 => new Vec3(p.getX(i), p.getY(i), p.getZ(i));
  return { foot: [0, 1, 2, 3, 4, 5].map((k) => at(k * SHAFT.side + SHAFT.foot)), tip: at(SHAFT.tip) };
}

/** The middle of `shaft`'s foot. */
export function footOf(shaft: Shaft): Vec3 {
  return shaft.foot.reduce((sum, c) => sum.add(c), new Vec3()).multiplyScalar(1 / shaft.foot.length);
}

/** What one shaft was found to be: how many of its foot's corners stand out of the rock (and the furthest of them
 *  out, m back along it to the rock), how far short of its tip it runs into the rock it grows out of again (m), if it
 *  does, and whether it crosses a dent of its own lump on its way out (its rock round its foot is lumpy: no fault). */
interface Judged { open: number; gap: number; stabs: number | null; dented: boolean }

/** How far back along `way` from `corner` the rock is (m; `GAP.most` where it's further). */
function gapUnder(rock: Rock, corner: Vec3, way: Vec3): number {
  for (let back = GAP.step; back < GAP.most; back += GAP.step) {
    if (rock.inside(corner.clone().addScaledVector(way, -back))) return back;
  }
  return GAP.most;
}

/** `shaft` judged against `rock`. */
function judged(rock: Rock, shaft: Shaft): Judged {
  const middle = footOf(shaft), long = shaft.tip.distanceTo(middle);
  const way = shaft.tip.clone().sub(middle).normalize();
  let open = 0, gap = 0;
  for (const corner of shaft.foot) {
    if (rock.inside(corner.clone().addScaledVector(way, SUNK))) continue;
    open++;
    gap = Math.max(gap, gapUnder(rock, corner, way));
  }
  // (from its foot out: once out of the rock, the first point in what it grows out of again short of its tip)
  let out = false, stabs: number | null = null, dented = false;
  for (let k = 1; k <= ALONG && stabs === null; k++) {
    const t = (k / ALONG) * long, at = middle.clone().addScaledVector(way, t);
    if (!rock.inside(at)) out = true;
    else if (out && t < long - TIP_SLACK && rock.inGround(at)) stabs = long - t;
    else if (out) dented = true;
  }
  return { open, gap, stabs, dented };
}

/** `shaft` moved out along itself till its foot's middle is out of `rock`, and `by` m on (the canary's plant). */
function lifted(rock: Rock, shaft: Shaft, by: number): void {
  const way = shaft.tip.clone().sub(footOf(shaft)).normalize();
  let out = 0;
  while (rock.inside(footOf(shaft).addScaledVector(way, out)) && out < GAP.most) out += GAP.step;
  const move = way.multiplyScalar(out + by);
  for (const point of [...shaft.foot, shaft.tip]) point.add(move);
}

/** A kind's tally: its shafts, those with a foot in the air and running into rock, the worst of each. */
interface Tally {
  shafts: number;
  floating: number;
  stabbing: number;
  dented: number;
  worstGap: number;
  worstStab: number;
}

/** `judgement` added to `tally`. */
function counted(tally: Tally, judgement: Judged): void {
  tally.shafts++;
  if (judgement.open) tally.floating++;
  if (judgement.stabs !== null) tally.stabbing++;
  if (judgement.dented) tally.dented++;
  tally.worstGap = Math.max(tally.worstGap, judgement.open ? judgement.gap : 0);
  tally.worstStab = Math.max(tally.worstStab, judgement.stabs ?? 0);
}

/** A kind's line. */
function lineOf(kind: string, tally: Tally): string {
  return `${kind}: ${tally.shafts} shafts, ${tally.floating} with a foot out of the rock`
    + ` (worst ${tally.worstGap.toFixed(2)} m from it), ${tally.stabbing} running into rock again`
    + ` (worst ${tally.worstStab.toFixed(2)} m short of its tip), ${tally.dented} through a dent of its own lump`;
}

/** Every cluster's shafts against its rock (`canary`: one tower shaft lifted off its foot first). */
export function crystalsChecked(canary: boolean): CrystalsFound {
  const tallies = new Map<string, Tally>(), problems: string[] = [];
  let planted = canary, caught = false;
  for (const grown of CRYSTALS_GROWN) {
    const rock = rockOf(grown);
    const tally = tallies.get(grown.kind) ?? {
      shafts: 0,
      floating: 0,
      stabbing: 0,
      dented: 0,
      worstGap: 0,
      worstStab: 0,
    };
    tallies.set(grown.kind, tally);
    for (const g of grown.shafts) {
      const shaft = shaftOf(g), plant = planted && grown.kind === 'tower crystals';
      if (plant) lifted(rock, shaft, CANARY_LIFT);
      const judgement = judged(rock, shaft);
      if (plant) {
        planted = false;
        caught = judgement.open > 0;
        continue;
      }
      counted(tally, judgement);
    }
  }
  const lines = [...tallies.keys()].sort().map((kind) => lineOf(kind, tallies.get(kind)!));
  for (const [kind, tally] of tallies) {
    if (tally.floating) problems.push(`${kind}: ${tally.floating} shafts with a foot in the air`);
    if (tally.stabbing) problems.push(`${kind}: ${tally.stabbing} shafts running into rock`);
  }
  if (!CRYSTALS_GROWN.length)
    problems.push('crystals: none recorded as the room was built (a dev build records them)');
  if (canary)
    lines.push(
      `canary, a tower shaft lifted out till its foot is ${CANARY_LIFT} m out of the rock: ` +
      `${caught ? 'caught' : 'missed'}`
    );
  return { lines, problems: canary ? [] : problems, caught };
}
