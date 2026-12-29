// `lab targets`: each ranger skill held aimed at a foe, and the foes it outlines in red as the ones it would strike
// (combat/skills/targetOutline.ts) read against those it should: the foe aimed at, the one behind it for a shot through
// foes, the one beside it for an area, never one far off; and the outline gone once the key is let go.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Frame, Lab, Pictured, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { TARGET_OUTLINE, targetsOutlined } from '../../../src/combat/skills/targetOutline';

/** What `lab targets` is asked. */
export interface TargetsOptions {
  /** the hero as the set-up makes him */
  fixture: Fixture;
  /** the outlines turned off, which every case must catch */
  canary: boolean;
}

/** The foes stood for a case, by what each is to the aim: on it, behind it on the shot's line, beside it, far off. */
type Spot = 'aimed' | 'behind' | 'beside' | 'far';

/** where each stands: metres along the line from the hero, and across it */
const SPOTS: Record<Spot, [along: number, across: number]> = {
  aimed: [12, 0],
  behind: [15, 0],
  beside: [12, 2.5],
  far: [6, -9],
};

/** A skill held: its key as a frame holds it, the foes it must outline and those it may, and what stands there. */
interface Case {
  name: string;
  hold: Frame;
  must: Spot[];
  may: Spot[];
  /** Dummies stand still. Strawman calls only foes that think. */
  foe: 'dummy' | 'husk';
}

const CASES: Case[] = [
  { name: 'Nockshot', hold: { m0: true }, must: ['aimed'], may: [], foe: 'dummy' },
  { name: 'Briarflight', hold: { m2: true }, must: ['aimed'], may: ['beside', 'behind'], foe: 'dummy' },
  { name: 'Lancewood Shot', hold: { keys: ['1'] }, must: ['aimed', 'behind'], may: [], foe: 'husk' },
  { name: 'Hailfletch', hold: { keys: ['2'] }, must: ['aimed', 'behind', 'beside'], may: [], foe: 'dummy' },
  { name: 'Snarebloom Arrow', hold: { keys: ['3'] }, must: ['aimed', 'behind', 'beside'], may: [], foe: 'dummy' },
  { name: 'Strawman', hold: { keys: ['4'] }, must: ['aimed', 'behind', 'beside'], may: [], foe: 'husk' },
];

/** frames each key is held before its outline is read (a drawn shot past its least draw), and after letting go (a
 *  drawn shot's outline stays until its arrow is loosed, Snarebloom's 0.7 s after) */
const HELD = 40;
const LET_GO = 60;
/** how far from a prop's circle the shot's line and each foe must stand (m), and how far in from the arena's edge */
const CLEAR = 1.5;
const EDGE = 2;
/** the ways from the hero tried for a line clear of props, a step apart (rad) */
const WAY_STEP = Math.PI / 36;
/** how high on a foe the aim is (m): its chest */
const CHEST = 1.1;

/** Where a spot is from `from` along `way`. */
function spotAt(from: Vec3, way: Vec3, [along, side]: [number, number]): Vec3 {
  return new Vec3(from.x + way.x * along - way.z * side, 0, from.z + way.z * along + way.x * side);
}

/** How far (x, z) is from the segment from `a` to `b` on the floor. */
function offSegment(x: number, z: number, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

/** Whether a prop stands within `CLEAR` of the shot's line past the furthest spot or of a spot, or a spot is near
 *  the arena's edge, for `way`. */
function blocked(from: Vec3, way: Vec3): boolean {
  const spots = Object.values(SPOTS).map((spot) => spotAt(from, way, spot));
  if (spots.some((spot) => Math.hypot(spot.x, spot.z) > G.arena.radius - EDGE)) return true;
  const end = spotAt(from, way, [SPOTS.behind[0] + 3, 0]);
  return G.arena.obstacles.some((prop) => prop.h > 0.2 && (offSegment(prop.x, prop.z, from, end) < prop.r + CLEAR
    || spots.some((spot) => Math.hypot(spot.x - prop.x, spot.z - prop.z) < prop.r + CLEAR)));
}

/** The first way from the hero, round from the arena's middle, whose line and spots stand clear of the props. */
export function clearWay(from: Vec3): Vec3 {
  const middle = Math.atan2(-from.x, -from.z);
  for (let step = 0; step < 72; step++) {
    const turn = middle + Math.ceil(step / 2) * WAY_STEP * (step % 2 ? 1 : -1);
    const way = new Vec3(Math.sin(turn), 0, Math.cos(turn));
    if (!blocked(from, way)) return way;
  }
  throw new Error('lab: targets: no way from the hero clear of the props');
}

/** The foes stood at each spot along a line from the hero clear of props, and the aim on the aimed foe's chest (it
 *  follows a husk as it walks). */
export function standFoes(lab: Lab, kind: Case['foe']): { foes: Map<Spot, Enemy>; aim: () => Vec3 } {
  const from = G.player.pos.clone();
  const way = clearWay(from);
  const foes = new Map<Spot, Enemy>();
  for (const [spot, place] of Object.entries(SPOTS) as [Spot, [number, number]][]) {
    foes.set(spot, lab.spawnFoe(kind, spotAt(from, way, place), { facing: Math.atan2(-way.x, -way.z) }));
  }
  const aimed = foes.get('aimed')!;
  return { foes, aim: () => new Vec3(aimed.pos.x, CHEST, aimed.pos.z) };
}

/** The spots whose foes are outlined now. */
function outlinedSpots(foes: Map<Spot, Enemy>): Spot[] {
  const roots = new Set(targetsOutlined());
  return [...foes].filter(([, foe]) => roots.has(foe.obj)).map(([spot]) => spot);
}

/** One skill held at the aimed foe: its outline's foes against the case's, and none left once let go. */
async function runCase(lab: Lab, options: TargetsOptions, test: Case, lines: string[], problems: string[]) {
  await lab.setup({ ...options.fixture, fresh: true });
  const { foes, aim } = standFoes(lab, test.foe);
  await lab.step(30, () => ({ aim: aim() }));
  await lab.step(HELD, () => ({ ...test.hold, aim: aim() }));
  const shown = outlinedSpots(foes);
  await lab.step(LET_GO, () => ({ aim: aim() }));
  const left = outlinedSpots(foes);
  lines.push(`${test.name}: outlined ${shown.join(', ') || 'none'}; let go, ${left.join(', ') || 'none'}`);
  const missing = test.must.filter((spot) => !shown.includes(spot));
  const extra = shown.filter((spot) => !test.must.includes(spot) && !test.may.includes(spot));
  if (options.canary) {
    if (missing.length !== test.must.length) problems.push(`${test.name}: canary left outlines on`);
  } else if (missing.length) problems.push(`${test.name}: the ${missing.join(', ')} foe not outlined`);
  if (extra.length) problems.push(`${test.name}: the ${extra.join(', ')} foe outlined, which it wouldn't strike`);
  if (left.length) problems.push(`${test.name}: still outlined ${LET_GO} frames after the key was let go`);
}

/** The second post is just off the shaft, inside Lancewood's line. Read real hits from the dummies after release. */
async function piercePosts(
  lab: Lab, options: TargetsOptions, lines: string[], problems: string[], moments: Pictured[],
): Promise<void> {
  await lab.setup({ yaw: -1, ...options.fixture, fresh: true });
  const from = G.player.pos.clone();
  const way = clearWay(from);
  const posts = [[6, 0], [9, 0.55], [9, -2]] as const;
  const foes = posts.map(([along, side]) => lab.spawnFoe('dummy', spotAt(from, way, [along, side])));
  const aim = foes[0].pos.clone();
  aim.y = CHEST;
  await lab.step(30, () => ({ aim }));
  await lab.step(120, () => ({ keys: ['1'], aim }));
  const shown = new Set(targetsOutlined());
  const outlined = foes.map(foe => shown.has(foe.obj));
  if (!options.canary) moments.push(await lab.screenNow('Lancewood held at two posts'));
  await lab.step(LET_GO, () => ({ aim }));
  const hits = foes.map(foe => !!foe.meter?.burst.hits);
  const line = `Lancewood posts (near, rear, wide): outlined ${outlined.join(', ')} / hit ${hits.join(', ')}`;
  lines.push(line);
  if (!hits[0] || !hits[1] || hits[2]) throw new Error(`lab: expected two hits: ${line}`);
  const mismatch = hits.some((hit, index) => hit !== outlined[index]);
  if (mismatch !== options.canary) problems.push(line);
  if (targetsOutlined().length) problems.push('Lancewood posts still outlined after release');
}

/** Every ranger skill held at a foe, its outlined targets read. */
export async function measureTargets(lab: Lab, options: TargetsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  const moments: Pictured[] = [];
  TARGET_OUTLINE.on = !options.canary;
  try {
    for (const test of CASES) await runCase(lab, options, test, lines, problems);
    await piercePosts(lab, options, lines, problems, moments);
  } finally {
    TARGET_OUTLINE.on = true;
  }
  return { text: lines.join('\n'), problems, moments };
}
