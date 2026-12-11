// `lab trialcrystals`: the stone chamber's crystals (round 23, Kenneth: "redo crystal columns/towers: faceted clusters
// with depth, bevels and inner glow, growing out of rock; dimly lit but visible"; they "must not float or intersect
// other props"): every shaft rooted in the rock it grows out of (`trialsCrystals.ts`, as `lab trials` reads it) and
// apart from the other clusters and the rocks laid on the island (`crystalsApart.ts`), then pictured: the towers from
// back on the island and from the rim at a man's eyes, and close on the largest floor cluster. Its
// canary lifts a tower shaft off its foot and plants shafts through another cluster's and the largest rock: all three
// must be found.
import type { Lab, Pictured, Report } from './lab';
import { Vec3, type Geometry } from './sceneApi.ts';
import { crystalsChecked } from './trialsCrystals';
import { crystalsApart } from './crystalsApart';
import { intoChamber } from './trialTunnel';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { guardReach } from '../../../src/world/trials/shape';
import { CRYSTALS_GROWN, type Grown } from '../../../src/world/trials/crystals';

/** What `lab trialcrystals` is asked. */
export interface TrialCrystalsOptions { canary: boolean }

/** the way round the island the towers are looked at by (rad, as `lab trials`' `trials-towers`) */
const TOWER_WAY = 1.45;
/** how far the close-up's eye stands from its cluster (m: out toward the island's middle and up) */
const CLOSE = { back: 3.2, up: 1.4 } as const;
/** the frames a free camera is given to settle before its picture */
const SETTLE = 4;

/** A free camera's picture from `from` toward `to`. */
async function freeShot(lab: Lab, label: string, from: Vec3, to: Vec3, note: string): Promise<Pictured> {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  placeFreeCam(from, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
  await lab.step(SETTLE);
  return lab.screen(label, [note]);
}

/** The middle of `geometries`' points and how far they reach round it (m). */
function boundsOf(geometries: readonly Geometry[]): { middle: Vec3; reach: number } {
  const min = new Vec3(Infinity, Infinity, Infinity), max = new Vec3(-Infinity, -Infinity, -Infinity);
  for (const g of geometries) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const point = new Vec3(p.getX(i), p.getY(i), p.getZ(i));
      min.min(point);
      max.max(point);
    }
  }
  return { middle: min.clone().lerp(max, 0.5), reach: max.distanceTo(min) / 2 };
}

/** The cluster of `kind` that reaches furthest (the largest), if any grew. */
function largestOf(kind: string): Grown | null {
  const grown = CRYSTALS_GROWN.filter((cluster) => cluster.kind === kind && cluster.shafts.length);
  return grown.reduce<Grown | null>((best, cluster) =>
    (!best || boundsOf(cluster.shafts).reach > boundsOf(best.shafts).reach ? cluster : best), null);
}

/** An eye on `cluster` from toward the island's middle, `back` m off and `up` m over its middle. */
function closeOn(cluster: Grown, back: number, up: number): [Vec3, Vec3] {
  const { middle } = boundsOf(cluster.shafts);
  const inward = new Vec3(-middle.x, 0, -middle.z).normalize();
  return [middle.clone().addScaledVector(inward, back).add(new Vec3(0, up, 0)), middle];
}

/** The crystals pictured: the towers wide and from the rim, and the largest floor cluster close. */
async function pictured(lab: Lab): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  const back = guardReach(TOWER_WAY) - 5, rim = guardReach(TOWER_WAY) - 0.3;
  const way = new Vec3(Math.sin(TOWER_WAY), 0, Math.cos(TOWER_WAY));
  moments.push(await freeShot(lab, 'trialcrystals-towers', way.clone().multiplyScalar(back).setY(10),
    way.clone().multiplyScalar(38).setY(-20), 'the towers and their crystals from back on the island, up 10 m'));
  moments.push(await freeShot(lab, 'trialcrystals-towers-eye', way.clone().multiplyScalar(rim).setY(1.7),
    way.clone().multiplyScalar(34).setY(-6), 'the towers from the rim at a man\'s eyes'));
  const floor = largestOf('floor crystals');
  if (floor) {
    const [eye, at] = closeOn(floor, CLOSE.back, CLOSE.up);
    moments.push(await freeShot(lab, 'trialcrystals-floor', eye, at, 'close on the largest cluster on the island'));
  }
  return moments;
}

/** `lab trialcrystals`: every crystal rooted and apart, and pictured. */
export async function trialCrystals(lab: Lab, options: TrialCrystalsOptions): Promise<Report> {
  await intoChamber(lab);
  const rooted = crystalsChecked(options.canary), apart = crystalsApart(options.canary);
  const lines = [...rooted.lines, ...apart.lines], problems = [...rooted.problems, ...apart.problems];
  if (options.canary) {
    const caught = rooted.caught && apart.caught;
    lines.push(`canary: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary missed: a shaft lifted off its foot, or one planted through another, unseen');
    return { text: lines.join('\n'), problems, moments: [] };
  }
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: trialcrystals: the free camera never came on (a dev build has it)');
  try {
    const moments = await pictured(lab);
    return { text: lines.join('\n'), problems, moments };
  } finally {
    setFreeCam(false);
    await lab.step(2);
  }
}
