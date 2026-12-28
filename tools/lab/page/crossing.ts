// `lab crossing`: whether every foe of a crowd sets off after a hero across the arena (from the owner: "some foes were
// stuck behind obstacles and not moving with the crowd... like 7-8 foes out of 1000"). Foes are stood where a crowd
// pushes them, against the wall all the way round and against each side of every prop, the hero at one end of the
// arena and then the other. The far ones are steered by the Rust swarm straight from the flow field, which had no way
// out of a cell too narrow for a body: each of them must have set off after him, and none may stand in the wall.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import type { BiomeId } from '../../../src/data/biomes';
import { Player } from '../../../src/entities/player';
import { loadProfile } from '../../../src/loot/profile';
import type { Enemy } from '../../../src/entities/enemy';
import { ENEMIES, type EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { NAV_CANARY } from '../../../src/world/navigation';
import { heroUnhurt } from './crowdTimes';

/** What `lab crossing` is asked. */
export interface CrossingOptions {
  biomes: BiomeId[];
  foe: EnemyId;
  /** the cells too narrow for a body left with no way out: the check must catch it */
  canary: boolean;
}

/** the foes along the wall, this far apart (m), and how hard each is knocked at it (m/s) */
const ALONG_WALL = 1.6;
const KNOCK = 8;
/** the sides of a prop a foe is stood against, and the gap it's left (m) */
const SIDES = 4;
const GAP = 0.02;
/** where the hero stands: this far from the middle, at one end and then the other (m) */
const HERO_OUT = 20;
/** the foes at least this far from him are judged (m): nearer ones think for themselves, the swarm steers these */
const FAR = 17;
/** how long they're given (s), and the least share of what they'd walk in it at their pace they must have come */
const GIVEN = 3;
const LEAST_SHARE = 0.3;
/** how far into the wall counts as standing in it (m): a corner's face lies nearer than its line from the middle */
const IN_WALL = 0.15;
const FRAMES_A_SECOND = 60;
/** the frames given to the foes' rising */
const RISE_WAIT = 300;
/** the seed the run's props are rolled with, the same on both sides of an A/B */
const ROLL_SEED = 1234;
/** the most foes named of those found wrong in a run */
const NAMED = 6;

/** Where a foe is stood: its place, and the way it's knocked (none by a prop). */
interface Spot {
  x: number;
  z: number;
  by: 'wall' | 'prop';
}

/** How far a body at (x, z) stands from the wall's line, less its radius (m): under 0, it's in the wall. */
const offWall = (x: number, z: number, radius: number): number =>
  G.arena.wall.reachAt(x, z) - Math.hypot(x, z) - radius;

/** Whether a body fits at (x, z): clear of every obstacle and short of the wall. */
function fits(x: number, z: number, radius: number): boolean {
  if (offWall(x, z, radius) < 0) return false;
  return G.arena.obstacles.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r + radius);
}

/** The spots all round the wall and round every obstacle that a body of `radius` fits in. */
function spotsFor(radius: number): Spot[] {
  const { wall, obstacles } = G.arena;
  const spots: Spot[] = [];
  const along = Math.floor(2 * Math.PI * wall.near / ALONG_WALL);
  for (let at = 0; at < along; at++) {
    const turn = at / along * 2 * Math.PI;
    const x = Math.cos(turn);
    const z = Math.sin(turn);
    const out = wall.reachAt(x, z) - radius - GAP;
    spots.push({ x: x * out, z: z * out, by: 'wall' });
  }
  for (const obstacle of obstacles) {
    for (let side = 0; side < SIDES; side++) {
      const turn = side / SIDES * 2 * Math.PI;
      const out = obstacle.r + radius + GAP;
      spots.push({ x: obstacle.x + Math.cos(turn) * out, z: obstacle.z + Math.sin(turn) * out, by: 'prop' });
    }
  }
  return spots.filter((spot) => fits(spot.x, spot.z, radius));
}

/** Each foe stood at its spot, still, those by the wall knocked at it. */
function standAt(foes: Enemy[], spots: Spot[]): void {
  foes.forEach((foe, at) => {
    const { x, z, by } = spots[at];
    foe.pos.set(x, foe.pos.y, z);
    foe.vel.set(0, 0, 0);
    const out = by === 'wall' ? KNOCK / Math.hypot(x, z) : 0;
    foe.knock.set(x * out, 0, z * out);
  });
}

/** What a run came to: the foes judged, those the swarm steered, the ones still standing, the ones in the wall. */
interface Found {
  judged: number;
  steered: number;
  still: string[];
  inWall: string[];
}

/** The hero stood at an end of the arena and the foes given their time: those that didn't set off. */
async function crossed(lab: Lab, foes: Enemy[], spots: Spot[], end: number): Promise<Found> {
  const hero = G.player.pos;
  hero.set(0, hero.y, end * HERO_OUT);
  standAt(foes, spots);
  const far = foes.map((_, at) => Math.hypot(spots[at].x - hero.x, spots[at].z - hero.z) >= FAR);
  await lab.step(GIVEN * FRAMES_A_SECOND);
  const found: Found = { judged: 0, steered: 0, still: [], inWall: [] };
  foes.forEach((foe, at) => {
    const spot = spots[at];
    const says = `(${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}) by the ${spot.by}`;
    const into = -offWall(foe.pos.x, foe.pos.z, foe.radius);
    if (into > IN_WALL) found.inWall.push(`${says}, ${into.toFixed(2)} m in`);
    if (!far[at]) return;
    found.judged++;
    if (foe.swarmFastPath) found.steered++;
    const came = Math.hypot(foe.pos.x - spot.x, foe.pos.z - spot.z);
    if (came < foe.speed * GIVEN * LEAST_SHARE) found.still.push(`${says}, came ${came.toFixed(2)} m`);
  });
  return found;
}

/** `list`'s first few, and how many more. */
const named = (list: string[]): string =>
  list.slice(0, NAMED).join('; ') + (list.length > NAMED ? `; and ${list.length - NAMED} more` : '');

/** One biome's foes stood and watched, the hero at each end in turn. */
async function inBiome(lab: Lab, biome: BiomeId, kind: EnemyId): Promise<Report> {
  if (G.arena.biome !== biome) G.arena.setBiome(biome);
  await lab.setup({ view: 'top', facing: 0, fresh: true });
  G.arena.restoreProps();
  G.arena.rollProps(ROLL_SEED);
  const spots = spotsFor(ENEMIES[kind].radius);
  const foes = spots.map((spot) => lab.spawnFoe(kind, new Vec3(spot.x, 0, spot.z)));
  const lines: string[] = [];
  const problems: string[] = [];
  await lab.until(() => foes.every((foe) => foe.spawning <= 0), RISE_WAIT, 'the foes never rose');
  for (const end of [1, -1]) {
    const found = await crossed(lab, foes, spots, end);
    const where = `${biome}, the hero at ${end * HERO_OUT} m`;
    lines.push(`${where}: ${found.judged} ${kind}s far from him (${found.steered} steered by the swarm), `
      + `${found.still.length} stayed where they stood, ${found.inWall.length} in the wall`);
    if (!found.steered) problems.push(`${where}: the swarm steered none of them, so it measured nothing`);
    if (found.still.length) problems.push(`${where}: ${found.still.length} never set off: ${named(found.still)}`);
    if (found.inWall.length) problems.push(`${where}: ${found.inWall.length} in the wall: ${named(found.inWall)}`);
  }
  return { text: lines.join('\n'), problems };
}

/** Two targets and two size/policy classes in one step. Compare the ids the bridge
 *  actually sends. The old single-field path could only fill one of these four groups. */
async function mixed(lab: Lab, canary: boolean): Promise<Report> {
  await lab.setup({ view: 'top', facing: 0, fresh: true });
  const hero = G.player;
  const other = new Player('mage', loadProfile('mage').equipped, false);
  G.players.push(other);
  try {
    other.reset();
    other.slot = canary ? hero.slot : hero.slot === 0 ? 1 : 0;
    hero.pos.set(-10, hero.pos.y, 0);
    other.pos.set(10, other.pos.y, 0);
    const spots = spotsFor(ENEMIES.brute.radius).filter(({ x, z }) => Math.abs(x) > 2 && Math.abs(z) > 18);
    const foes = spots.map(({ x, z }, i) => lab.spawnFoe(i % 2 ? 'husk' : 'brute', new Vec3(x, 0, z)));
    await lab.until(() => foes.every(foe => foe.spawning <= 0), RISE_WAIT, 'mixed crowd never rose');
    standAt(foes, spots);
    for (const foe of foes) foe.target = foe.pos.x < 0 ? hero : other;
    await lab.step(2);
    const groups = new Map<string, number>();
    let used = 0;
    const problems: string[] = [];
    for (const foe of foes) {
      if (!foe.wasmFlowSteer || !foe.target) continue;
      const key = (foe.target === hero ? 'local' : 'partner') + '-' + foe.type;
      const previous = groups.get(key);
      if (previous !== undefined && previous !== foe.swarmField) problems.push(key + ' changed field within a step');
      groups.set(key, foe.swarmField);
      used++;
    }
    const fields = new Set(groups.values()).size;
    const text = `mixed crowd, ${used}/${foes.length} steered, ${groups.size} groups, ${fields} distinct fields`;
    if (groups.size !== 4 || fields !== (canary ? 2 : 4)) problems.push(text);
    return { text, problems };
  } finally {
    for (const foe of G.enemies) if (foe.target === other) foe.target = null;
    G.players.splice(G.players.indexOf(other), 1);
    other.dispose();
  }
}

/** `lab crossing`: in each biome, whether every far foe sets off after the hero. */
export async function crossing(lab: Lab, options: CrossingOptions): Promise<Report> {
  if (!(options.foe in ENEMIES)) throw new Error(`crossing: no foe called ${options.foe}`);
  const reports: Report[] = [];
  const hurtBack = heroUnhurt();
  const drawing = lab.drawing;
  lab.drawing = false;
  NAV_CANARY.noWayOut = options.canary;
  try {
    for (const biome of options.biomes) reports.push(await inBiome(lab, biome, options.foe));
    NAV_CANARY.noWayOut = false;
    reports.push(await mixed(lab, options.canary));
  } finally {
    NAV_CANARY.noWayOut = false;
    lab.drawing = drawing;
    hurtBack();
    G.arena.restoreProps();
  }
  const text = reports.map((report) => report.text).join('\n');
  const problems = reports.flatMap((report) => report.problems ?? []);
  if (!options.canary) return { text, problems };
  const mixedFaults = reports.at(-1)?.problems ?? [];
  if (mixedFaults.length) return { text, problems: mixedFaults };
  const caught = problems.find((problem) => problem.includes('never set off'));
  if (!caught) return { text, problems: ['canary: no way out of the narrow cells, unseen'] };
  return { text: `${text}\ncanary caught: ${caught}`, problems: [] };
}
