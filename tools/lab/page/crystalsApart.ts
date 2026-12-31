// `lab trialcrystals`' crystals apart from everything else in the chamber (round 23, Kenneth: crystals "must not
// float or intersect other props"): no shaft of one cluster runs into a shaft of another, and none into a rock the
// island lays (its boulders, the rim's stones, the stalagmites, the kerb: `ROCKS_LAID`). A shaft is read as a capsule
// along its middle from where it shows (`SHOWN`) to near its tip, its radius a share of its foot's; two clusters'
// capsules meet where their middles come nearer than their radii added. A rock is met by the parity of the faces rays
// from a point cross (`Faces`, as `trialsCrystals.ts` reads rock), each rock tested only where its box holds the
// point. Shafts of one cluster cross at their feet as a cluster grows, so those are never judged. Its canaries plant a
// copy of a shaft through another cluster's and one through the largest rock: both must be found.
import { Vec3, type Geometry } from './sceneApi.ts';
import { Faces, footOf, shaftOf, type Shaft } from './trialsCrystals';
import { CRYSTALS_GROWN } from '../../../src/world/trials/crystals';
import { ROCKS_LAID } from '../../../src/world/houses/trials';

/** What the crystals' overlap check found. */
export interface ApartFound { lines: string[]; problems: string[]; caught: boolean }

/** where along a shaft its capsule starts (a share of its length: under it, it's in its rock) and ends */
const SHOWN = { from: 0.35, to: 0.92 } as const;
/** a shaft's capsule's radius, as a share of its foot's mean reach (it narrows toward its shoulder) */
const RADIUS_SHARE = 0.7;
/** the points read along a shaft's capsule against the rocks */
const ALONG = 8;
/** how far a capsule may reach into another before it counts (m): two shafts brushing */
const SLACK = 0.01;

/** A shaft as its capsule: its middle's two ends and its radius, and the cluster it's of. */
interface Capsule { from: Vec3; to: Vec3; radius: number; cluster: number; kind: string }

/** One rock laid on the island, with its box and its faces once they're needed. */
interface Rock { geometry: Geometry; min: Vec3; max: Vec3; faces: Faces | null }

/** `shaft`'s capsule, of cluster `cluster`. */
function capsuleOf(shaft: Shaft, cluster: number, kind: string): Capsule {
  const foot = footOf(shaft), way = shaft.tip.clone().sub(foot);
  const reach = shaft.foot.reduce((sum, corner) => sum + corner.distanceTo(foot), 0) / shaft.foot.length;
  return {
    from: foot.clone().addScaledVector(way, SHOWN.from),
    to: foot.clone().addScaledVector(way, SHOWN.to),
    radius: reach * RADIUS_SHARE,
    cluster,
    kind,
  };
}

/** The least distance between segments `a` and `b` (m). */
function segmentsApart(a: Capsule, b: Capsule): number {
  const d1 = a.to.clone().sub(a.from), d2 = b.to.clone().sub(b.from), r = a.from.clone().sub(b.from);
  const aa = d1.dot(d1), ee = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), bb = d1.dot(d2);
  const denom = aa * ee - bb * bb;
  let s = denom > 1e-12 ? Math.min(1, Math.max(0, (bb * f - c * ee) / denom)) : 0;
  let t = (bb * s + f) / ee;
  if (t < 0) {
    t = 0;
    s = Math.min(1, Math.max(0, -c / aa));
  } else if (t > 1) {
    t = 1;
    s = Math.min(1, Math.max(0, (bb - c) / aa));
  }
  const p = a.from.clone().addScaledVector(d1, s), q = b.from.clone().addScaledVector(d2, t);
  return p.distanceTo(q);
}

/** How far capsules `a` and `b` reach into each other (m; under 0 apart). */
function overlapOf(a: Capsule, b: Capsule): number {
  return a.radius + b.radius - segmentsApart(a, b);
}

/** The chamber's laid rocks, each with its box. */
function rocksLaid(): Rock[] {
  const laid = ROCKS_LAID.trials;
  if (!laid) return [];
  return laid.rocks.map((geometry) => {
    const p = geometry.attributes.position;
    const min = new Vec3(Infinity, Infinity, Infinity), max = new Vec3(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < p.count; i++) {
      const point = new Vec3(p.getX(i), p.getY(i), p.getZ(i));
      min.min(point);
      max.max(point);
    }
    return { geometry, min, max, faces: null };
  });
}

/** Whether `point` is inside `rock` (its faces made as first needed). */
function insideRock(rock: Rock, point: Vec3): boolean {
  const held = point.x >= rock.min.x && point.x <= rock.max.x && point.y >= rock.min.y && point.y <= rock.max.y
    && point.z >= rock.min.z && point.z <= rock.max.z;
  if (!held) return false;
  rock.faces ??= new Faces([rock.geometry]);
  return rock.faces.oddFrom(point);
}

/** Where `capsule`'s middle first runs into one of `rocks`, and the rock, if it does. */
function metIn(capsule: Capsule, rocks: readonly Rock[]): { point: Vec3; rock: Rock } | null {
  for (let k = 0; k <= ALONG; k++) {
    const point = capsule.from.clone().lerp(capsule.to, k / ALONG);
    const rock = rocks.find((each) => insideRock(each, point));
    if (rock) return { point, rock };
  }
  return null;
}

/** Whether `capsule`'s middle runs through any of `rocks`. */
function inRocks(capsule: Capsule, rocks: readonly Rock[]): boolean {
  return metIn(capsule, rocks) !== null;
}

/** A point in a line. */
const at = (p: Vec3): string => `(${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;

/** Where `capsule` meets a rock, in a line. */
function whereMet(capsule: Capsule, rocks: readonly Rock[]): string {
  const met = metIn(capsule, rocks);
  if (!met) return '';
  return `  a ${capsule.kind} shaft from ${at(capsule.from)} to ${at(capsule.to)} meets a rock at ${at(met.point)}, `
    + `its box ${at(met.rock.min)} to ${at(met.rock.max)}`;
}

/** Every grown shaft as a capsule, a cluster's index each. */
function capsulesGrown(): Capsule[] {
  return CRYSTALS_GROWN.flatMap((grown, cluster) =>
    grown.shafts.map(g => capsuleOf(shaftOf(g), cluster, grown.kind))
  );
}

/** Pairs of shafts of different clusters reaching into each other, and the deepest (m). */
function crossings(capsules: readonly Capsule[]): { pairs: number; deepest: number } {
  let pairs = 0, deepest = 0;
  for (let i = 0; i < capsules.length; i++) {
    for (let j = i + 1; j < capsules.length; j++) {
      if (capsules[i].cluster === capsules[j].cluster) continue;
      const overlap = overlapOf(capsules[i], capsules[j]);
      if (overlap <= SLACK) continue;
      pairs++;
      deepest = Math.max(deepest, overlap);
    }
  }
  return { pairs, deepest };
}

/** A copy of `capsule` moved so its middle stands at `at`, of no cluster grown (a canary's plant). */
function plantedAt(capsule: Capsule, at: Vec3): Capsule {
  const middle = capsule.from.clone().lerp(capsule.to, 0.5), move = at.clone().sub(middle);
  return { ...capsule, from: capsule.from.clone().add(move), to: capsule.to.clone().add(move), cluster: -1 };
}

/** The largest of `rocks`, by its box. */
function largest(rocks: readonly Rock[]): Rock | null {
  const size = (rock: Rock): number => rock.max.clone().sub(rock.min).length();
  return rocks.reduce<Rock | null>((best, rock) => (!best || size(rock) > size(best) ? rock : best), null);
}

/** Every grown shaft against the other clusters' and the laid rocks (`canary`: a shaft planted through another
 *  cluster's and one through the largest rock, both of which must be found). */
export function crystalsApart(canary: boolean): ApartFound {
  const capsules = capsulesGrown(), rocks = rocksLaid(), lines: string[] = [], problems: string[] = [];
  if (!capsules.length) problems.push('crystals: none recorded as the room was built (a dev build records them)');
  if (!rocks.length) problems.push('crystals: no rocks recorded as the chamber was built (a dev build records them)');
  const crossed = crossings(capsules);
  const intoRocks = capsules.filter((capsule) => inRocks(capsule, rocks)), intoRock = intoRocks.length;
  const kinds = [...new Set(intoRocks.map((capsule) => capsule.kind))].join(', ');
  lines.push(`crystals apart: ${capsules.length} shafts, ${crossed.pairs} pairs of different clusters crossing `
    + `(deepest ${crossed.deepest.toFixed(3)} m), ${intoRock} running into a rock laid on the island `
    + `(of ${rocks.length})`);
  if (crossed.pairs) problems.push(`crystals: ${crossed.pairs} pairs of shafts of different clusters cross`);
  for (const capsule of intoRocks) lines.push(whereMet(capsule, rocks));
  if (intoRock) problems.push(`crystals: ${intoRock} shafts run into a rock laid on the island (${kinds})`);
  if (!canary || !capsules.length) return { lines, problems: canary ? [] : problems, caught: false };
  const target = capsules[Math.floor(capsules.length / 2)];
  const throughShaft = plantedAt(capsules[0], target.from.clone().lerp(target.to, 0.5));
  const shaftCaught = overlapOf(throughShaft, target) > SLACK;
  const rock = largest(rocks);
  const throughRock = rock ? plantedAt(capsules[0], rock.min.clone().lerp(rock.max, 0.5)) : null;
  const rockCaught = throughRock !== null && inRocks(throughRock, rocks);
  lines.push(`canary, a shaft through another cluster's: ${shaftCaught ? 'caught' : 'missed'}; `
    + `through the largest rock: ${rockCaught ? 'caught' : 'missed'}`);
  return { lines, problems: [], caught: shaftCaught && rockCaught };
}
