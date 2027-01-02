// The bare limbs the village's birds perch on (data/villageBirds.ts says on which trees): a dead side branch out from
// the trunk under its crown, near enough level, a twig or two on it. From Kenneth, of a goldfinch stood on a trunk's
// top: "birds should land on branches for trees, not on vertical stumps". Each is in its own tree's bark, so it adds no
// material, and it's told as grown (`LimbGrown`): where along it a bird's feet come down, and how thick it is there.
import { CatmullRom3, Geometry, floats, mergeGeometries, Vec3 } from '../engine/api/index.ts';
import { mulberry } from '../util';
import type { TreeKind } from './ezTrees';

/** A limb on the tree at (x, z): how high up it, which way it goes (rad, 0 along +z) and how far (m). */
export interface PerchLimb { x: number; z: number; high: number; way: number; long: number }
/** Where a bird stands on a limb: on top of it, how thick the limb is there (its radius, m) and the way it runs (rad). */
export interface PerchSpot { x: number; y: number; z: number; round: number; runs: number }
export interface LimbGrown { geometry: Geometry; /** `along` m out from the trunk's middle */ spot(along: number): PerchSpot }

/** a limb's radius at the trunk and at its tip, and a twig's (m) */
const THICK = [0.066, 0.019], TWIG = [0.013, 0.004];

/** The middle of a tree's trunk `high` m up it, by the two of its rings either side of there; it stands at (x, y, z),
 *  `tall` m, turned `turn`. */
export function trunkMiddle(kind: TreeKind, at: { x: number; y: number; z: number; tall: number; turn: number }, high: number): Vec3 {
  const p = kind.trunk.attributes.position, round = kind.branches[0]?.round ?? 0, rings: Vec3[] = [];
  for (let from = 0; round > 1 && from + round <= p.count; from += round) {
    const mid = new Vec3();
    for (let j = 0; j < round - 1; j++) mid.add(new Vec3(p.getX(from + j), p.getY(from + j), p.getZ(from + j)));
    rings.push(mid.divideScalar(round - 1).multiplyScalar(at.tall));
  }
  const over = rings.findIndex(({ y }) => at.y + y >= high), a = rings[Math.max(0, over - 1)], b = rings[over];
  if (!a || !b || a === b) return new Vec3(at.x, high, at.z);
  const mid = a.clone().lerp(b, (high - at.y - a.y) / (b.y - a.y)).applyAxisAngle(new Vec3(0, 1, 0), at.turn);
  return new Vec3(at.x + mid.x, high, at.z + mid.z);
}

/** A tapering round of wood along `line`, `thick` at its foot and its tip, its bark a tile as long as it's round. */
function wood(line: CatmullRom3, rows: number, sides: number, thick: (t: number) => number): Geometry {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], long = line.getLength();
  const side = new Vec3(), over = new Vec3(), out = new Vec3();
  let v = 0;
  for (let k = 0; k <= rows; k++) {
    const t = k / rows, p = line.getPoint(t), way = line.getTangent(t), r = thick(t);
    side.set(0, 1, 0).cross(way).normalize();
    over.copy(way).cross(side).normalize();
    v += long / rows / (2 * Math.PI * r);
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * Math.PI * 2;
      out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a));
      at.push(p.x + out.x * r, p.y + out.y * r, p.z + out.z * r);
      normal.push(out.x, out.y, out.z);
      uv.push(i / sides, v);
      if (k && i) { const d = k * (sides + 1) + i, b = d - sides - 1; index.push(b - 1, b, d - 1, b, d, d - 1); }
    }
  }
  // (its end, broken off short)
  const tip = line.getPoint(1), way = line.getTangent(1), first = at.length / 3, last = rows * (sides + 1);
  at.push(tip.x + way.x * thick(1), tip.y + way.y * thick(1), tip.z + way.z * thick(1));
  normal.push(way.x, way.y, way.z);
  uv.push(0.5, v);
  for (let i = 1; i <= sides; i++) index.push(last + i - 1, last + i, first);
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('normal', floats(normal, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(index);
  return g;
}

/** `limb` grown out from `foot`, the middle of its trunk there. */
export function growLimb(limb: PerchLimb, foot: Vec3): LimbGrown {
  const rng = mulberry(Math.round(Math.abs(limb.x * 131 + limb.z * 17))), sx = Math.sin(limb.way), cz = Math.cos(limb.way);
  const on = (along: number, up: number, aside: number): Vec3 => new Vec3(foot.x + sx * along + cz * aside, foot.y + up, foot.z + cz * along - sx * aside);
  // (up out of the trunk and then level, a little crooked: a limb that has lost its leaves)
  const bends = [0.03, -0.035, 0.03, -0.02].map((b) => b * (0.6 + rng() * 0.8)), { long } = limb;
  const line = new CatmullRom3([on(0, -0.1, 0), on(long * 0.25, 0.015, bends[0]), on(long * 0.5, 0.05, bends[1]), on(long * 0.75, 0.055, bends[2]), on(long, 0.085, bends[3])], false, 'centripetal');
  const thick = (t: number): number => (THICK[0] + (THICK[1] - THICK[0]) * t ** 0.7) * (1 + 0.07 * Math.sin(t * 23 + limb.x));
  const parts = [wood(line, 12, 7, thick)];
  for (const [t, turn, rise, far] of [[0.4, 0.9, 0.5, 0.3], [0.93, -0.8, 0.35, 0.24]]) {
    const from = line.getPoint(t), a = limb.way + turn, to = (k: number, up: number): Vec3 => new Vec3(from.x + Math.sin(a) * far * k, from.y + up * far, from.z + Math.cos(a) * far * k);
    parts.push(wood(new CatmullRom3([from, to(0.5, rise * 0.35), to(0.95, rise)], false, 'centripetal'), 4, 5, (k) => TWIG[0] + (TWIG[1] - TWIG[0]) * k));
  }
  return {
    geometry: mergeGeometries(parts),
    spot(along) {
      // (by how far out it is over the ground: its line's own length runs a little longer)
      let t = along / long;
      for (let k = 0; k < 4; k++) { const p = line.getPoint(t); t = Math.min(1, Math.max(0, t + (along - ((p.x - foot.x) * sx + (p.z - foot.z) * cz)) / long)); }
      const p = line.getPoint(t), way = line.getTangent(t), round = thick(t);
      return { x: p.x, y: p.y + round, z: p.z, round, runs: Math.atan2(way.x, way.z) };
    },
  };
}
